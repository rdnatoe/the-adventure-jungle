import { test, expect } from '@playwright/test';

// Hard privacy requirement: the game must collect no data and contact no
// external server. This enforces it — any non-local request fails the build.
test('makes zero external network requests', async ({ page }) => {
  const external: string[] = [];
  const allowedHosts = ['localhost', '127.0.0.1', '::1'];

  page.on('request', (req) => {
    let url: URL;
    try {
      url = new URL(req.url());
    } catch {
      return;
    }
    if (url.protocol === 'data:' || url.protocol === 'blob:') return;
    if (url.protocol === 'ws:' || url.protocol === 'wss:') return; // vite HMR in dev
    if (allowedHosts.includes(url.hostname)) return;
    external.push(req.url());
  });

  await page.goto('/');
  await page.waitForFunction(() => window.__tj?.currentScene() === 'menu', undefined, { timeout: 20_000 });
  await page.evaluate(() => window.__tj!.start('easy', false));
  await page.waitForTimeout(2500);

  expect(external, `Unexpected external requests:\n${external.join('\n')}`).toEqual([]);
});
