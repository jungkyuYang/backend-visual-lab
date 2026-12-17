import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { evaluateUiQualitySnapshot } from '@backend-visual-lab/shared';
import { chromium } from 'playwright';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, '..');
const serverEntry = path.resolve(repoRoot, 'server/dist/index.js');
const staticWebDir = path.resolve(repoRoot, 'web/dist');
const failureArtifactsDir = path.resolve(repoRoot, 'artifacts/qa-failures');

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close(() => reject(new Error('Failed to allocate ephemeral TCP port')));
        return;
      }
      const { port } = address;
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForServerHealth(baseUrl, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) {
        const body = await res.json();
        if (body.ok === true) return body;
      }
    } catch {
      // Server still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Timed out waiting for ${baseUrl}/api/health after ${timeoutMs}ms`);
}

async function verifyServerContracts(baseUrl) {
  const healthRes = await fetch(`${baseUrl}/api/health`);
  if (!healthRes.ok) {
    throw new Error(`/api/health returned HTTP ${healthRes.status}`);
  }
  if (healthRes.headers.get('x-content-type-options') !== 'nosniff') {
    throw new Error('Missing X-Content-Type-Options: nosniff header');
  }
  if (!healthRes.headers.get('x-request-id')) {
    throw new Error('Missing X-Request-Id header on /api/health');
  }

  const notFoundRes = await fetch(`${baseUrl}/api/nonexistent-e2e-check`);
  if (notFoundRes.status !== 404) {
    throw new Error(`Expected 404 for unknown API route, received ${notFoundRes.status}`);
  }
  const notFoundBody = await notFoundRes.json();
  if (notFoundBody.ok !== false || notFoundBody.code !== 'NOT_FOUND') {
    throw new Error(`Unexpected 404 payload: ${JSON.stringify(notFoundBody)}`);
  }
}

async function collectSnapshot(page, viewName) {
  return page.evaluate((name) => {
    const activeBtn = document.querySelector('.sidebar .stage-btn.active');
    const ariaCurrentValid = activeBtn?.getAttribute('aria-current') === 'page';
    const hasOfflineBanner = document.body.innerText.includes('OFFLINE');

    const footerPrimaryCtaTexts = Array.from(
      document.querySelectorAll('.bp-step-footer .btn.primary, main > footer .btn.primary'),
    )
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => el.textContent?.trim() ?? '');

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

async function run() {
  if (!fs.existsSync(serverEntry) || !fs.existsSync(path.join(staticWebDir, 'index.html'))) {
    throw new Error('Build artifacts missing. Run `npm run build` before `npm run qa:ui`.');
  }

  const externalUrl = process.env.LAB_URL?.trim();
  const tempDbPath = path.join(os.tmpdir(), `backend-visual-lab-qa-${Date.now()}.db`);
  let serverProc = null;
  let targetUrl = externalUrl;

  if (!targetUrl) {
    const port = await findFreePort();
    targetUrl = `http://127.0.0.1:${port}`;
    serverProc = spawn(process.execPath, [serverEntry], {
      cwd: repoRoot,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(port),
        DB_PATH: tempDbPath,
        STATIC_WEB_DIR: staticWebDir,
        LOG_REQUESTS: 'false',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    serverProc.stderr.on('data', (chunk) => {
      const text = String(chunk);
      if (!text.includes('ExperimentalWarning')) {
        process.stderr.write(text);
      }
    });

    await waitForServerHealth(targetUrl);
    await verifyServerContracts(targetUrl);
  }

  const browser = await chromium.launch({ headless: true });
  const consoleErrors = [];
  const pageErrors = [];
  const failedNetworkRequests = [];
  const allViolations = [];
  let checkedViews = 0;

  try {
    const context = await browser.newContext({ viewport: { width: 1360, height: 920 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('nonexistent-e2e-check')) {
        failedNetworkRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    const recordView = async (viewName) => {
      const snap = await collectSnapshot(page, viewName);
      checkedViews += 1;
      const found = evaluateUiQualitySnapshot(snap);
      if (found.length > 0) {
        fs.mkdirSync(failureArtifactsDir, { recursive: true });
        const safeName = viewName.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase();
        await page.screenshot({
          path: path.join(failureArtifactsDir, `${safeName}.png`),
          fullPage: false,
        });
        allViolations.push(...found);
      }
    };

    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.locator('.bp-stepper-btn').first().waitFor({ state: 'visible', timeout: 10000 });

    // 1. Check all 6 Blueprint steps (including Step 2 Full Scale SVG collision check across all 6 domains)
    for (let s = 0; s < 6; s++) {
      await page.locator('.bp-stepper-btn').nth(s).click();
      await page.waitForTimeout(220);
      if (s === 1) {
        for (let d = 0; d < 6; d++) {
          await page.locator('.bp-service-pill').nth(d).click();
          await page.waitForTimeout(220);
          await page.getByRole('button', { name: /풀 스케일/ }).click();
          await page.waitForTimeout(250);
          await recordView(`Blueprint Step 2 Full-Scale Domain #${d + 1}`);
        }
      } else {
        await recordView(`Blueprint Step ${s + 1}`);
      }
    }

    // 2. Check all 6 Field Guide topics
    await page.locator('.sidebar .stage-btn').nth(2).click();
    await page.waitForTimeout(260);
    for (let t = 0; t < 6; t++) {
      await page.locator('.bp-stepper-btn').nth(t).click();
      await page.waitForTimeout(180);
      await recordView(`Field Guide Topic ${t + 1}`);
    }

    // 3. Check Overview + Stage 0..7
    for (let i = 1; i < 11; i++) {
      if (i === 2) continue;
      await page.locator('.sidebar .stage-btn').nth(i).click();
      await page.waitForTimeout(260);
      await recordView(`Sidebar View #${i}`);
    }

    // 4. Mobile 390x844 overflow + truncation check on Blueprints, Overview, Field Guide
    await page.setViewportSize({ width: 390, height: 844 });
    for (const idx of [0, 1, 2]) {
      await page.locator('.sidebar .stage-btn').nth(idx).click();
      await page.waitForTimeout(280);
      await recordView(`Mobile 390px View #${idx}`);
    }

    const ok =
      allViolations.length === 0 &&
      consoleErrors.length === 0 &&
      pageErrors.length === 0 &&
      failedNetworkRequests.length === 0;

    console.log(
      JSON.stringify(
        {
          ok,
          targetUrl,
          checkedViews,
          violationCount: allViolations.length,
          consoleErrorCount: consoleErrors.length,
          pageErrorCount: pageErrors.length,
          failedNetworkCount: failedNetworkRequests.length,
          violations: allViolations,
          consoleErrors,
          pageErrors,
          failedNetworkRequests,
        },
        null,
        2,
      ),
    );

    if (!ok) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    if (serverProc && serverProc.exitCode === null) {
      const exited = new Promise((resolve) => {
        serverProc.once('exit', () => resolve());
        setTimeout(() => {
          if (serverProc.exitCode === null) {
            serverProc.kill('SIGKILL');
          }
          resolve();
        }, 3000);
      });
      serverProc.kill('SIGTERM');
      await exited;
    }
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        fs.rmSync(`${tempDbPath}${suffix}`, { force: true });
      } catch {
        // Ignore transient OS handle release delay on temp files
      }
    }
  }
}

run().catch((err) => {
  console.error('[qa:ui] fatal error:', err);
  process.exitCode = 1;
});
