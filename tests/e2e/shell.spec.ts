import { expect, test } from '@playwright/test';

test('mostra le quattro schede', async ({ page }) => {
  await page.goto('./');
  for (const n of ['Oggi', 'Allenamento', 'Progressi', 'Nutrizione'])
    await expect(page.getByRole('navigation').getByRole('link', { name: n })).toBeVisible();
});

test('passa da una scheda all’altra', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('navigation').getByRole('link', { name: 'Nutrizione' }).click();
  await expect(page.getByRole('heading', { name: 'Colazione' })).toBeVisible();
});

test('si riapre senza rete', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('navigation')).toBeVisible();
});

test('usa solo cache con il proprio nome', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  const names = await page.evaluate(() => caches.keys());
  expect(names.length).toBeGreaterThan(0);
  for (const n of names) expect(n).toMatch(/^app-palestra/);
});
