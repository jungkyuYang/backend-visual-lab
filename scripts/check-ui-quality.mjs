import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const rulesUrl = pathToFileURL(
  path.resolve(currentDir, '../server/dist/quality/ui-quality-rules.js'),
).href;
const { evaluateUiQualitySnapshot } = await import(rulesUrl);

const targetUrl = process.env.LAB_URL ?? 'http://localhost:5173';
const task = await createTaskSpace('backend-visual-lab-ui-gate');
const page = task.page('p1');

async function collectSnapshot(viewName) {
  return page.evaluate((name) => {
    const activeBtn = document.querySelector('.sidebar .stage-btn.active');
    const ariaCurrentValid = activeBtn?.getAttribute('aria-current') === 'page';
    const hasOfflineBanner = document.body.innerText.includes('OFFLINE');

    // Footer Primary CTA conflict check (step footer + global app footer)
    const footerPrimaryCtaTexts = Array.from(
      document.querySelectorAll('.bp-step-footer .btn.primary, main > footer .btn.primary'),
    )
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => el.textContent?.trim() ?? '');

    // Interactive label truncation check (stepper titles, topic tabs, buttons, pills)
    const labels = [];
    for (const selector of ['.bp-stepper-title', '.bp-mode-btn', '.bp-service-pill']) {
      for (const el of Array.from(document.querySelectorAll(selector))) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        labels.push({
          selector,
          text: el.textContent?.trim() ?? '',
          scrollWidth: Math.round(el.scrollWidth),
          clientWidth: Math.round(el.clientWidth),
        });
      }
    }

    // SVG node-box vs active edge-label collision check (within BlueprintTopologySvg)
    const svgNodeBoxes = [];
    const svgEdgeLabelBoxes = [];
    const bpSvg = document.querySelector('svg[aria-label*="동적으로 변형되는"]');
    if (bpSvg) {
      for (const g of Array.from(bpSvg.querySelectorAll('g[style*="cursor: pointer"]'))) {
        if (Number(g.getAttribute('opacity') ?? '1') < 0.8) continue;
        const rect = g.querySelector('rect[rx="11"]');
        const title = g.querySelectorAll('text')[1]?.textContent?.trim() ?? 'node';
        if (rect) {
          const b = rect.getBoundingClientRect();
          svgNodeBoxes.push({ id: title, x: b.x, y: b.y, width: b.width, height: b.height });
        }
      }
      for (const pillRect of Array.from(bpSvg.querySelectorAll('rect[rx="8"][height="16"]'))) {
        const parent = pillRect.parentElement;
        const text = parent?.querySelector('text')?.textContent?.trim() ?? 'edge';
        const b = pillRect.getBoundingClientRect();
        svgEdgeLabelBoxes.push({ id: text, x: b.x, y: b.y, width: b.width, height: b.height });
      }
    }

    return {
      viewName: name,
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      ariaCurrentValid,
      hasOfflineBanner,
      footerPrimaryCtaTexts,
      labels,
      svgNodeBoxes,
      svgEdgeLabelBoxes,
    };
  }, viewName);
}

try {
  await page.cdp('Emulation.setDeviceMetricsOverride', {
    width: 1360,
    height: 920,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await page.goto(targetUrl);
  await new Promise((r) => setTimeout(r, 1100));

  const allViolations = [];
  let checkedViews = 0;

  // 1. Check all 6 Blueprint steps (including Step 2 Full Scale SVG collision check across all 6 domains!)
  for (let s = 0; s < 6; s++) {
    await page.click(`css=.bp-stepper-btn >> nth=${s}`);
    await new Promise((r) => setTimeout(r, 250));
    if (s === 1) {
      for (let d = 0; d < 6; d++) {
        await page.click(`css=.bp-service-pill >> nth=${d}`);
        await new Promise((r) => setTimeout(r, 250));
        await page.evaluate(() => {
          const btns = Array.from(document.querySelectorAll('button'));
          btns.find((b) => b.textContent?.includes('풀 스케일'))?.click();
        });
        await new Promise((r) => setTimeout(r, 250));
        const snap = await collectSnapshot(`Blueprint Step 2 Full-Scale Domain #${d + 1}`);
        checkedViews += 1;
        allViolations.push(...evaluateUiQualitySnapshot(snap));
      }
    } else {
      const snap = await collectSnapshot(`Blueprint Step ${s + 1}`);
      checkedViews += 1;
      allViolations.push(...evaluateUiQualitySnapshot(snap));
    }
  }

  // 2. Check all 6 Field Guide topics
  await page.click('css=.sidebar .stage-btn >> nth=2');
  await new Promise((r) => setTimeout(r, 300));
  for (let t = 0; t < 6; t++) {
    await page.click(`css=.bp-stepper-btn >> nth=${t}`);
    await new Promise((r) => setTimeout(r, 200));
    const snap = await collectSnapshot(`Field Guide Topic ${t + 1}`);
    checkedViews += 1;
    allViolations.push(...evaluateUiQualitySnapshot(snap));
  }

  // 3. Check Overview + Stage 0..7
  for (let i = 1; i < 11; i++) {
    if (i === 2) continue; // Already checked Field Guide above
    await page.click(`css=.sidebar .stage-btn >> nth=${i}`);
    await new Promise((r) => setTimeout(r, 280));
    const snap = await collectSnapshot(`Sidebar View #${i}`);
    checkedViews += 1;
    allViolations.push(...evaluateUiQualitySnapshot(snap));
  }

  // 4. Mobile 390x844 overflow + truncation check on Blueprints, Overview, Field Guide
  await page.cdp('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });
  for (const idx of [0, 1, 2]) {
    await page.click(`css=.sidebar .stage-btn >> nth=${idx}`);
    await new Promise((r) => setTimeout(r, 300));
    const snap = await collectSnapshot(`Mobile 390px View #${idx}`);
    checkedViews += 1;
    allViolations.push(...evaluateUiQualitySnapshot(snap));
  }

  console.log(
    JSON.stringify(
      {
        ok: allViolations.length === 0,
        checkedViews,
        violationCount: allViolations.length,
        violations: allViolations,
      },
      null,
      2,
    ),
  );

  if (allViolations.length > 0) {
    process.exitCode = 1;
  }
} finally {
  await task.finish({ keep: [] });
}
