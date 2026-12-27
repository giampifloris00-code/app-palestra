import { expect, test } from '@playwright/test';
import { entry, open, profile, settled } from './helpers';

test.beforeEach(({ page }) => page.clock.install({ time: new Date('2026-01-14T12:00:00Z') }));

test('dal diario si imposta l’obiettivo, e il diario lo usa', async ({ page }) => {
  await open(page, { diary: [entry('Pasta', 600)] }, '/nutrizione');
  await page.getByRole('link', { name: 'Imposta il tuo obiettivo' }).click();
  await expect(page.getByRole('button', { name: 'Salva obiettivo' })).toBeDisabled();
  await page.getByLabel('Sesso').selectOption('M');
  await page.getByLabel('Peso di oggi').fill('80');
  await page.getByLabel('Anno di nascita').fill('1996');
  await page.getByLabel('Altezza').fill('180');
  await page.getByLabel('Attività').selectOption('1.55');
  await page.getByText('Mantenere').click();
  await expect(page.getByRole('region', { name: 'Consumo' })).toContainText('2.760 kcal');
  await expect(page.getByRole('region', { name: 'Consumo' })).toContainText('stimato');
  await expect(page.getByRole('region', { name: 'Consumo' })).toContainText('10 giorni completi e 5 pesate');
  await page.getByText('Perdere peso').click();
  await page.getByText('0,5%', { exact: true }).click();
  await expect(page.getByRole('main')).toContainText('0,4 kg a settimana');
  await expect(page.getByRole('region', { name: 'Obiettivo di oggi' })).toContainText('2.319');
  await page.getByRole('button', { name: 'Salva obiettivo' }).click();
  await expect(page.getByRole('region', { name: 'Riepilogo' })).toContainText('1.719 rimaste di 2.319');
  await settled(page);
  await page.goto('./#/oggi');
  await expect(page.getByLabel('Peso di oggi')).toHaveValue('80');
});

test('sesso e peso già noti non si richiedono, e i ritmi dipendono dall’obiettivo', async ({ page }) => {
  await open(page, { settings: { sex: 'F' }, bodyweights: [{ date: '2026-01-10', kg: 60 }] }, '/nutrizione/obiettivo');
  await expect(page.getByLabel('Anno di nascita')).toBeVisible();
  await expect(page.getByLabel('Sesso')).toHaveCount(0);
  await expect(page.getByLabel('Peso di oggi')).toHaveCount(0);
  await page.getByText('Aumentare').click();
  await expect(page.getByRole('group', { name: 'Ritmo' })).toContainText('0,1%');
  await expect(page.getByRole('group', { name: 'Ritmo' })).not.toContainText('0,75%');
  await page.getByText('Mantenere').click();
  await expect(page.getByRole('group', { name: 'Ritmo' })).toHaveCount(0);
});

test('spiega quando il limite del metabolismo basale ferma l’obiettivo', async ({ page }) => {
  await open(page, { nutrition: [profile({ activity: 1.2, goal: 'perdere', weeklyRate: 0.01 })], settings: { sex: 'M' }, bodyweights: [{ date: '2026-01-10', kg: 80 }] }, '/nutrizione/obiettivo');
  await expect(page.getByRole('region', { name: 'Obiettivo di oggi' })).toContainText('1.780');
  await expect(page.getByRole('region', { name: 'Obiettivo di oggi' })).toContainText('metabolismo basale');
});

test('dopo tre settimane di dati il consumo viene da ciò che mangi e pesi', async ({ page }) => {
  // Da lunedì 15 dicembre: 2.300 kcal al giorno e peso fermo, quindi il consumo vero è 2.300.
  const days = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2025, 11, 15 + i, 12)).toISOString().slice(0, 10));
  await open(page, {
    nutrition: [profile()], settings: { sex: 'M' }, bodyweights: days.map((date) => ({ date, kg: 80 })),
    diary: days.map((date) => entry('Tutto', 2300, { date })), diaryDays: days.map((date) => ({ date, complete: true })),
  }, '/nutrizione/obiettivo');
  const box = page.getByRole('region', { name: 'Consumo' });
  // 2.759, meno al massimo 150 a settimana nei lunedì 29/12, 5/1 e 12/1
  await expect(box).toContainText('2.310 kcal');
  await expect(box).toContainText('Dal 22 dicembre all’11 gennaio: 21 giorni completi, 21 pesate');
});

test('se manca solo il sesso basta sceglierlo per salvare', async ({ page }) => {
  await open(page, { nutrition: [profile()], bodyweights: [{ date: '2026-01-10', kg: 80 }] }, '/nutrizione/obiettivo');
  await page.getByLabel('Sesso').selectOption('M');
  await page.getByRole('button', { name: 'Salva obiettivo' }).click();
  await expect(page.getByRole('region', { name: 'Riepilogo' })).toContainText('rimaste di 2.759');
});
