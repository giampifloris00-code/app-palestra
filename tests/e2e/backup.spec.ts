import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { open, set, workout } from './helpers';

const NOW = new Date(2026, 0, 14, 18, 0).getTime();
const DAY = 86_400_000;
const squat = () => workout(NOW - DAY, { squat: [set({ weightKg: 150, reps: 3 })] });

test.beforeEach(({ page }) => page.clock.install({ time: NOW }));

async function exportFile(page: Page) {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Fai il backup' }).click();
  return download;
}

test('esporta, elimina, ripristina e ritrova', async ({ page }) => {
  await open(page, { workouts: [squat()] }, '/impostazioni');
  const download = await exportFile(page);
  expect(download.suggestedFilename()).toBe('palestra-backup-2026-01-14.json');
  const file = await download.path();
  expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ app: 'app-palestra', version: 2 });
  await expect(page.getByText('Ultimo backup: oggi')).toBeVisible();

  await page.getByRole('link', { name: 'Progressi' }).click();
  await page.getByRole('link', { name: 'Storico' }).click();
  await page.getByRole('link', { name: /13 gennaio/ }).click();
  await page.getByRole('button', { name: 'Elimina allenamento' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Elimina' }).click();
  await expect(page.getByText('Nessun allenamento in questo mese')).toBeVisible();

  await page.goto('./#/impostazioni');
  await page.getByLabel('Scegli un file di backup').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: readFileSync(file) });
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('1 allenamento');
  await dialog.getByRole('button', { name: 'Ripristina' }).click();
  await expect(page.getByText('Dati ripristinati')).toBeVisible();
  await page.goto('./#/progressi/storico');
  await expect(page.getByRole('link', { name: /13 gennaio/ })).toBeVisible();
});

test('un file non valido non cambia nulla', async ({ page }) => {
  await open(page, { workouts: [squat()] }, '/impostazioni');
  await page.getByLabel('Scegli un file di backup').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"altro"}') });
  await expect(page.getByRole('alert')).toContainText('non è un backup di Palestra');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('./#/progressi/storico');
  await expect(page.getByRole('link', { name: /13 gennaio/ })).toBeVisible();
});

test('ricorda il backup dopo una settimana', async ({ page }) => {
  await open(page, { workouts: [squat()], settings: { firstUseAt: NOW - 8 * DAY } });
  await expect(page.getByText('Non hai ancora fatto un backup')).toBeVisible();
  await exportFile(page);
  await expect(page.getByRole('button', { name: 'Fai il backup' })).toHaveCount(0);
});

test('annullare la condivisione non conta come backup', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(Navigator.prototype, {
      canShare: () => true,
      share: () => Promise.reject(new DOMException('annullato', 'AbortError')),
    });
  });
  await open(page, { workouts: [squat()], settings: { firstUseAt: NOW - 8 * DAY } });
  await page.getByRole('button', { name: 'Fai il backup' }).click();
  await page.reload();
  await expect(page.getByText('Non hai ancora fatto un backup')).toBeVisible();
});
