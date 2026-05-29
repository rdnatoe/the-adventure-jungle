import { test, expect } from '@playwright/test';

declare global {
  interface Window {
    __tj?: { currentScene(): string; start(d?: string, p?: boolean): void; snapshot(): unknown };
  }
}

test('boots to the menu with no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.waitForFunction(() => window.__tj?.currentScene() === 'menu', undefined, { timeout: 20_000 });

  expect(errors, errors.join('\n')).toEqual([]);
});

test('can start a game and the simulation advances', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__tj?.currentScene() === 'menu', undefined, { timeout: 20_000 });

  await page.evaluate(() => {
    const tj = window.__tj!;
    tj.start('easy', false);
    tj.start('easy', false);
  });
  await page.evaluate(() => {
    (window as unknown as { __tj: { press(a: string, d: boolean): void } }).__tj.press('right', true);
  });
  await page.waitForTimeout(1500);

  const x = await page.evaluate(() => {
    const s = window.__tj!.snapshot() as { player: { x: number } } | null;
    return s ? s.player.x : -1;
  });
  expect(x).toBeGreaterThan(100);
});
