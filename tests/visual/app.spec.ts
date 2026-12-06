import { expect, test } from '@playwright/test';

let browserErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  browserErrors = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
});

test.afterEach(() => {
  expect(browserErrors).toEqual([]);
});

async function openApp(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/?test=1');
  await page.waitForFunction(() => window.__TESSERACT__ !== undefined);
  await page.evaluate(() => window.__TESSERACT__?.ready);
}

async function nextFrames(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

test('ready, fixed-time state, budgets and no browser errors', async ({ page }) => {
  await openApp(page);
  const state = await page.evaluate(() => {
    const hooks = window.__TESSERACT__;
    hooks?.setTime(1.25);
    return hooks?.getState();
  });
  expect(state?.rotation).toHaveLength(8);
  expect(state?.principalAngles.every(Number.isFinite)).toBe(true);
  expect(state?.angularMomentum).toHaveLength(6);
  const diagnostics = await page.evaluate(() => window.__TESSERACT__?.getDiagnostics());
  expect(diagnostics?.drawCalls ?? Infinity).toBeLessThan(60);
  expect(diagnostics?.triangles ?? Infinity).toBeLessThan(10_000);
});

test('Frame mode owns constraints and remains stable', async ({ page }) => {
  await openApp(page);
  const state = await page.evaluate(() => {
    const hooks = window.__TESSERACT__;
    hooks?.setMode('frame');
    hooks?.setTime(0.5);
    return hooks?.getState();
  });
  expect(state?.constraintResidual).toBeLessThan(1e-5);
  expect(state?.position).toEqual([0, 0, 0, 0]);
});

test('keyboard controls and ARIA states work', async ({ page }) => {
  await openApp(page);
  await page.locator('canvas').click({ position: { x: 700, y: 250 } });
  await page.keyboard.press('3');
  await page.getByText('生成元与主角度', { exact: true }).click();
  await expect(page.locator('.isoclinic-badge')).toBeVisible();
  await page.keyboard.press('c');
  await expect(page.getByRole('button', { name: '胞面', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('o');
  await expect(page.getByRole('button', { name: '正交', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('d');
  await expect(page.locator('.diagnostics')).toBeVisible();
  await expect(page.locator('.accessory-section')).toHaveAttribute('open', '');
});

test('Reset synchronizes free drift, damping and angular velocity controls', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: '约束网', exact: true }).click();
  await page.getByText('力探针 · 0.2 秒', { exact: true }).click();
  const free = page.getByLabel('允许质心自由漂移');
  const damping = page.getByLabel('约束网阻尼');
  await free.check();
  await damping.evaluate((input: HTMLInputElement) => {
    input.value = '1.3';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.getByRole('button', { name: '重置', exact: true }).click();
  await expect(free).not.toBeChecked();
  await expect(damping).toHaveValue('0.5');
  await page.getByRole('button', { name: '刚体', exact: true }).click();
  await page.getByText('角速度生成元', { exact: true }).click();
  const omega = page.getByLabel('角速度 ω_XW');
  await omega.fill('0.9');
  await page.getByRole('button', { name: '重置', exact: true }).click();
  await expect(omega).toHaveValue('0.3');
});

test('paused reduced-motion mode performs no redundant GPU renders', async ({ page }) => {
  await openApp(page);
  await page.waitForTimeout(120);
  const before = await page.evaluate(() => window.__TESSERACT__?.getDiagnostics().renderCount ?? 0);
  await page.waitForTimeout(350);
  const after = await page.evaluate(() => window.__TESSERACT__?.getDiagnostics().renderCount ?? 0);
  expect(after).toBe(before);
  await page.getByRole('button', { name: '继续', exact: true }).click();
  await page.waitForTimeout(350);
  const resumed = await page.evaluate(() => window.__TESSERACT__?.getDiagnostics().renderCount ?? 0);
  expect(resumed).toBeGreaterThan(after);
});

test('single step advances once while remaining paused', async ({ page }) => {
  await openApp(page);
  const before = await page.evaluate(() => window.__TESSERACT__?.getState().rotation);
  await page.getByRole('button', { name: '单步', exact: true }).click();
  const after = await page.evaluate(() => window.__TESSERACT__?.getState().rotation);
  expect(after).not.toEqual(before);
  await expect(page.getByRole('button', { name: '继续', exact: true })).toBeVisible();
});

test('Resize preserves camera orbit direction and pan target', async ({ page }) => {
  await openApp(page);
  await page.mouse.move(700, 300);
  await page.mouse.down();
  await page.mouse.move(840, 390, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const before = await page.evaluate(() => window.__TESSERACT__?.getDiagnostics());
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.waitForTimeout(150);
  const after = await page.evaluate(() => window.__TESSERACT__?.getDiagnostics());
  if (!before || !after) throw new Error('Missing diagnostics');
  const direction = (position: number[], target: number[]): number[] => {
    const offset = position.map((value, index) => value - (target[index] ?? 0));
    const length = Math.hypot(...offset);
    return offset.map((value) => value / length);
  };
  const a = direction(before.cameraPosition, before.cameraTarget);
  const b = direction(after.cameraPosition, after.cameraTarget);
  const dot = a.reduce((sum, value, index) => sum + value * (b[index] ?? 0), 0);
  expect(dot).toBeCloseTo(1, 8);
  expect(after.cameraTarget).toEqual(before.cameraTarget);
});

test('unified console collapse preserves controls and disclosure state', async ({ page }) => {
  await openApp(page);
  const panel = page.getByTestId('unified-console');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-collapsed', 'false');
  const desktopBounds = await panel.boundingBox();
  expect(desktopBounds?.width).toBeGreaterThanOrEqual(340);
  expect(desktopBounds?.width).toBeLessThanOrEqual(380);
  await expect(page.locator('.masthead, .control-dock')).toHaveCount(0);
  await expect(page.locator('.ui-mount > .depth-legend, .ui-mount > .diagnostics')).toHaveCount(0);
  await expect(page.locator('.accessory-host .depth-legend')).toHaveCount(1);
  await expect(page.locator('.accessory-host .diagnostics')).toHaveCount(1);
  await expect(page.locator('.view-section')).toHaveAttribute('open', '');
  await expect(page.locator('.advanced[open]')).toHaveCount(0);

  await page.getByRole('button', { name: '胞面', exact: true }).click();
  await page.getByText('角速度生成元', { exact: true }).click();
  const omega = page.getByLabel('角速度 ω_XW');
  await omega.fill('0.42');
  await page.getByRole('button', { name: '收起控制台', exact: true }).click();
  await expect(panel).toHaveAttribute('data-collapsed', 'true');
  await expect(page.locator('.console-body')).toBeHidden();
  await page.getByRole('button', { name: '展开控制台', exact: true }).click();

  await expect(panel).toHaveAttribute('data-collapsed', 'false');
  await expect(page.locator('.console-body')).toBeVisible();
  await expect(page.getByRole('button', { name: '胞面', exact: true }))
    .toHaveAttribute('aria-pressed', 'true');
  await expect(omega).toHaveValue('0.42');
  await expect(page.locator('details:has(input[aria-label="角速度 ω_XW"])'))
    .toHaveAttribute('open', '');
});

test('reduced motion starts paused and mobile console is operable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await openApp(page);
  const panel = page.getByTestId('unified-console');
  await expect(panel).toHaveAttribute('data-collapsed', 'true');
  await expect(page.getByRole('button', { name: '继续', exact: true })).toBeHidden();
  await page.getByRole('button', { name: '展开控制台', exact: true }).click();
  await expect(page.getByRole('button', { name: '继续', exact: true })).toBeVisible();
  await expect(panel).toHaveAttribute('data-collapsed', 'false');
  const layout = await page.evaluate(() => ({
    width: innerWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(layout.scroll).toBe(layout.width);
  await page.getByRole('button', { name: '收起控制台', exact: true }).click();
  await expect(panel).toHaveAttribute('data-collapsed', 'true');
  await expect(page.locator('canvas')).toBeVisible();
});

test('unified energy network capture', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'The requested capture uses Chromium');
  await openApp(page);
  await page.evaluate(() => window.__TESSERACT__?.setTime(1.25));
  await nextFrames(page);
  await page.screenshot({ path: 'artifacts/unified-energy.png' });
});

test('flowing silk capture', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'The requested capture uses Chromium');
  await openApp(page);
  await page.evaluate(() => window.__TESSERACT__?.setTime(1.25));
  await nextFrames(page);
  await page.screenshot({ path: 'artifacts/flowing-silk.png' });
});

test('unified UI desktop capture', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'The requested capture uses Chromium');
  await openApp(page);
  await page.evaluate(() => window.__TESSERACT__?.setTime(1.25));
  await nextFrames(page);
  await page.screenshot({ path: 'artifacts/unified-ui.png' });
});

test('unified UI mobile capture', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'The requested capture uses Chromium');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await openApp(page);
  await page.getByRole('button', { name: '展开控制台', exact: true }).click();
  await page.evaluate(() => window.__TESSERACT__?.setTime(1.25));
  await nextFrames(page);
  await page.screenshot({ path: 'artifacts/unified-ui-mobile.png' });
});

test('wire golden image', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Golden images are Chromium-only');
  await openApp(page);
  await page.evaluate(() => window.__TESSERACT__?.setTime(1.25));
  await nextFrames(page);
  await expect(page).toHaveScreenshot('wire.png');
});

test('cells golden image', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Golden images are Chromium-only');
  await openApp(page);
  await page.evaluate(() => window.__TESSERACT__?.setTime(1.25));
  await page.getByRole('button', { name: '胞面', exact: true }).click();
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await nextFrames(page);
  await expect(page).toHaveScreenshot('cells.png');
});