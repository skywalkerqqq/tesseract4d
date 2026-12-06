import { expect, test } from '@playwright/test';

test('300-frame warmup and 300-frame performance capture', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Performance capture uses Chromium');
  // Six hundred software-rendered frames can exceed the generic 90-second budget.
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/?test=1');
  await page.waitForFunction(() => window.__TESSERACT__ !== undefined);
  await page.getByRole('button', { name: '继续', exact: true }).click();
  const result = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas');
    const gl = canvas?.getContext('webgl2');
    const extension = gl?.getExtension('WEBGL_debug_renderer_info');
    const backend = gl && extension
      ? String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL))
      : 'unknown';
    const sample = (count: number): Promise<number[]> => new Promise((resolve) => {
      const values: number[] = [];
      let last = performance.now();
      const frame = (now: number): void => {
        values.push(now - last);
        last = now;
        if (values.length >= count) resolve(values);
        else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    await sample(300);
    const values = await sample(300);
    values.sort((a, b) => a - b);
    const medianMs = values[149] ?? 0;
    const p95Ms = values[284] ?? 0;
    return {
      backend,
      samples: values.length,
      medianMs,
      p95Ms,
      medianFps: medianMs > 0 ? 1000 / medianMs : 0,
      diagnostics: window.__TESSERACT__?.getDiagnostics(),
    };
  });
  await test.info().attach('performance.json', {
    body: JSON.stringify(result, null, 2),
    contentType: 'application/json',
  });
  expect(result.samples).toBe(300);
  expect(result.medianMs).toBeGreaterThan(0);
  expect(result.diagnostics?.drawCalls ?? Infinity).toBeLessThan(60);
  expect(result.diagnostics?.triangles ?? Infinity).toBeLessThan(10_000);
  // FPS thresholds are evaluated from the attached backend-specific evidence;
  // SwiftShader and hardware GPU results must not be conflated.
});