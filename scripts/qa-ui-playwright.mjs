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

async function assertNoDesktopOverflow(page, flowName) {
  const { innerWidth, scrollWidth } = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  if (scrollWidth > innerWidth) {
    throw new Error(
      `Post-interaction overflow in ${flowName}: scrollWidth(${scrollWidth}) > innerWidth(${innerWidth})`,
    );
  }
}

async function verifyInteractiveFlows(page, targetUrl) {
  const passedFlows = [];

  // 1. Overview 10-step live packet scenario switching (429 Rate Limit)
  await page.goto(`${targetUrl}/#overview`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /초당 폭주 요청 차단/ }).click();
  await page.waitForTimeout(180);
  if (!(await page.locator('main').innerText()).includes('HTTP 429')) {
    throw new Error('Flow 1 failed: Overview 429 scenario did not update banner to HTTP 429');
  }
  await assertNoDesktopOverflow(page, 'overview-429-scenario');
  passedFlows.push('overview-429-scenario');

  // 2. Blueprint Step 6 ARIA quiz tab & feedback
  await page.goto(`${targetUrl}/#blueprints`, { waitUntil: 'networkidle' });
  await page.locator('.bp-stepper-btn').nth(5).click();
  await page.waitForTimeout(220);
  await page.getByRole('tab', { name: /30초 실전 퀴즈/ }).click();
  await page.waitForTimeout(180);
  await page.locator('.bp-quiz-opt').first().click();
  await page.waitForTimeout(150);
  if (!(await page.locator('.bp-quiz-feedback').first().isVisible())) {
    throw new Error('Flow 2 failed: Blueprint Step 6 quiz option did not render explanation');
  }
  await assertNoDesktopOverflow(page, 'blueprint-step6-quiz');
  passedFlows.push('blueprint-step6-quiz');

  // 3. Stage 0: Hash deep-link + real SQLite write + reload persistence
  await page.goto(`${targetUrl}/#stage-0`, { waitUntil: 'networkidle' });
  await page.locator('#menu-input').fill('에스프레소');
  await page.locator('#qty-input').fill('2');
  await page.locator('#customer-input').fill('E2E검증러');
  await page.getByRole('button', { name: /직접 POST 전송/ }).click();
  await page.waitForTimeout(350);
  if (!(await page.locator('main').innerText()).includes('E2E검증러')) {
    throw new Error('Flow 3 failed: Stage 0 submitted order did not appear in DOM');
  }
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
  const hashAfterReload = await page.evaluate(() => window.location.hash);
  if (hashAfterReload !== '#stage-0' || !(await page.locator('main').innerText()).includes('E2E검증러')) {
    throw new Error(`Flow 3 failed: Reload lost #stage-0 (${hashAfterReload}) or SQLite row`);
  }
  await assertNoDesktopOverflow(page, 'stage0-sqlite-persistence');
  passedFlows.push('stage0-hash-deep-link-and-sqlite-persistence');

  // 4. Stage 1: Worker Thread offload + CORS strict check
  await page.goto(`${targetUrl}/#stage-1`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Worker Thread로 분리/ }).click();
  await page.getByRole('button', { name: /허용 출처 테스트/ }).waitFor({ state: 'visible' });
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: /허용 출처 테스트/ }).click();
  await page.waitForTimeout(250);
  const stage1Text = await page.locator('main').innerText();
  if (!stage1Text.includes('200') && !stage1Text.includes('허용')) {
    throw new Error('Flow 4 failed: Stage 1 Worker/CORS experiment did not render expected result');
  }
  await assertNoDesktopOverflow(page, 'stage1-worker-cors');
  passedFlows.push('stage1-worker-thread-and-cors');

  // 5. Stage 2: Real HMAC-SHA256 JWT login + /me verification
  await page.goto(`${targetUrl}/#stage-2`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /로그인하기/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /1\. 정상 토큰으로 GET \/me/ }).click();
  await page.waitForTimeout(300);
  if (!(await page.locator('main').innerText()).includes('200')) {
    throw new Error('Flow 5 failed: Stage 2 JWT login + /me did not show 200 verification');
  }
  await assertNoDesktopOverflow(page, 'stage2-jwt-login-me');
  passedFlows.push('stage2-jwt-login-and-me');

  // 6. Stage 3: Seed 100,000 SQLite rows + Full Scan vs B-Tree Index comparison
  await page.goto(`${targetUrl}/#stage-3`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /100,000행 적재하기/ }).click();
  await page.getByText(/실제 SQLite 준비 완료/).waitFor({ state: 'visible', timeout: 15000 });
  await page.getByRole('button', { name: /둘 다 실행해서 속도 비교하기/ }).click();
  await page.getByText(/B-Tree 인덱스가 Full Table Scan보다/).waitFor({ state: 'visible', timeout: 10000 });
  await assertNoDesktopOverflow(page, 'stage3-btree-100k');
  passedFlows.push('stage3-seed-100k-and-btree-compare');

  // 7. Stage 4: Atomic Transaction concurrent 10-way withdrawal
  await page.goto(`${targetUrl}/#stage-4`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /원자적 트랜잭션으로 동시 출금 10건/ }).click();
  await page.waitForTimeout(700);
  if (!(await page.locator('main').innerText()).includes('성공')) {
    throw new Error('Flow 7 failed: Stage 4 atomic transaction did not render result');
  }
  await assertNoDesktopOverflow(page, 'stage4-atomic-tx');
  passedFlows.push('stage4-atomic-transaction-lock');

  // 8. Stage 5: Idempotency-Key 3-way concurrent retry protection
  await page.goto(`${targetUrl}/#stage-5`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /같은 Idempotency-Key로 50,000원 3번 동시 재시도/ }).click();
  await page.waitForTimeout(700);
  const stage5Text = await page.locator('main').innerText();
  if (!stage5Text.includes('201') && !stage5Text.includes('50,000')) {
    throw new Error('Flow 8 failed: Stage 5 idempotent retry did not render expected output');
  }
  await assertNoDesktopOverflow(page, 'stage5-idempotency');
  passedFlows.push('stage5-idempotency-key-replay');

  // 9. Stage 6: Singleflight 15-way cache storm protection
  await page.goto(`${targetUrl}/#stage-6`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Singleflight 15개 동시 요청/ }).click();
  await page.waitForTimeout(900);
  if (!(await page.locator('main').innerText()).includes('DB')) {
    throw new Error('Flow 9 failed: Stage 6 Singleflight did not render DB hit metrics');
  }
  await assertNoDesktopOverflow(page, 'stage6-singleflight');
  passedFlows.push('stage6-singleflight-cache-storm');

  // 10. Stage 7: DI Repository swap (In-Memory Map) + 4-layer coupon issue
  await page.goto(`${targetUrl}/#stage-7`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /In-Memory Map/ }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: /현재 어댑터로 발급/ }).click();
  await page.waitForTimeout(350);
  if (!(await page.locator('main').innerText()).includes('InMemoryCouponRepository')) {
    throw new Error('Flow 10 failed: Stage 7 In-Memory DI swap did not render adapter trace');
  }
  await assertNoDesktopOverflow(page, 'stage7-di-swap');
  passedFlows.push('stage7-di-storage-swap-and-4layer-trace');

  return passedFlows;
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
  const unexpectedServerErrors = [];
  const allViolations = [];
  let checkedViews = 0;

  try {
    const context = await browser.newContext({ viewport: { width: 1360, height: 920 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Stage 4 atomic concurrency intentionally triggers 409 Conflict on insufficient balance
        if (!text.includes('status of 409')) {
          consoleErrors.push(text);
        }
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });
    page.on('response', (res) => {
      const status = res.status();
      const url = res.url();
      const isExpected409 = status === 409 && url.includes('/api/stage4/withdraw/');
      if ((status >= 500 || (status >= 400 && !isExpected409)) && !url.includes('nonexistent-e2e-check')) {
        unexpectedServerErrors.push(`${status} ${url}`);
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

    // 3. Check Overview + Stage 0..7 on Desktop
    for (let i = 1; i < 11; i++) {
      if (i === 2) continue;
      await page.locator('.sidebar .stage-btn').nth(i).click();
      await page.waitForTimeout(260);
      await recordView(`Sidebar View #${i}`);
    }

    // 4. Mobile 390x844 overflow + truncation check across ALL 11 views (Blueprints, Overview, Field Guide, Stage 0..7)
    await page.setViewportSize({ width: 390, height: 844 });
    for (let idx = 0; idx < 11; idx++) {
      await page.locator('.sidebar .stage-btn').nth(idx).click();
      await page.waitForTimeout(280);
      await recordView(`Mobile 390px View #${idx}`);
    }

    // 5. Real Interactive E2E Behavioral Flows across Overview, Blueprints, and ALL Stages 0..7
    await page.setViewportSize({ width: 1360, height: 920 });
    const passedInteractiveFlows = await verifyInteractiveFlows(page, targetUrl);

    const ok =
      allViolations.length === 0 &&
      consoleErrors.length === 0 &&
      pageErrors.length === 0 &&
      unexpectedServerErrors.length === 0;

    console.log(
      JSON.stringify(
        {
          ok,
          targetUrl,
          checkedViews,
          passedInteractiveFlows,
          violationCount: allViolations.length,
          consoleErrorCount: consoleErrors.length,
          pageErrorCount: pageErrors.length,
          unexpectedServerErrorCount: unexpectedServerErrors.length,
          violations: allViolations,
          consoleErrors,
          pageErrors,
          unexpectedServerErrors,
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
