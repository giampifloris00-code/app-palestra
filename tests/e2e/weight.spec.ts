import { expect, test } from '@playwright/test';
import { entry, nutrients, open, profile, set, settled, workout } from './helpers';

const DAY = 86_400_000;
const NOW = Date.parse('2026-01-14T12:00:00Z');
test.beforeEach(({ page }) => page.clock.install({ time: NOW }));

const goal = { nutrition: [profile()], settings: { sex: 'M' as const }, bodyweights: [{ date: '2026-01-10', kg: 80 }] };

test('Oggi mostra calorie e proteine rimaste e porta al diario', async ({ page }) => {
  await open(page, { ...goal, diary: [entry('Pranzo', 759, { nutrients: nutrients(759, 60, 80, 20) })] });
  const card = page.getByRole('link', { name: /rimaste/ });
  await expect(card).toContainText('2.000 kcal rimaste');
  await expect(card).toContainText('100 g di proteine');
  await card.click();
  await expect(page.getByRole('heading', { name: 'Oggi, mercoledì 14' })).toBeVisible();
});

test('senza obiettivo Oggi invita a registrare', async ({ page }) => {
  await open(page);
  await page.getByRole('link', { name: /Registra cosa mangi/ }).click();
  await expect(page.getByRole('heading', { name: 'Oggi, mercoledì 14' })).toBeVisible();
});

test('Progressi: peso e massimale sullo stesso periodo', async ({ page }) => {
  const day = (n: number) => new Date(NOW - n * DAY).toISOString().slice(0, 10);
  await open(page, {
    ...goal, bodyweights: [40, 30, 20, 10, 0].map((n) => ({ date: day(n), kg: 80 - (40 - n) / 20 })),
    workouts: [workout(NOW - 25 * DAY, { squat: [set({ weightKg: 150, reps: 1 })] }), workout(NOW - 5 * DAY, { squat: [set({ weightKg: 160, reps: 1 })] }),
      workout(NOW - 6 * DAY, { 'panca-piana': [set({ weightKg: 100, reps: 1 })] })],
  }, '/progressi/peso');
  const weight = page.getByRole('region', { name: 'Peso corporeo' });
  await expect(weight.getByRole('img')).toHaveAttribute('aria-label', /5 pesate/);
  await expect(weight).toContainText('tendenza');
  const lift = page.getByRole('region', { name: 'Massimale stimato' });
  await page.getByLabel('Esercizio').selectOption({ label: 'Squat' });
  await expect(lift).toContainText('160 kg');
  // Stesso asse del tempo: le date agli estremi coincidono.
  const ends = (r: typeof weight) => r.locator('svg text[data-time]').allTextContents();
  expect(await ends(lift)).toEqual(await ends(weight));
  await page.getByText('Tutto', { exact: true }).click();
  await expect(weight.getByRole('img')).toBeVisible();
});

test('con poche pesate o nessun allenamento lo dice', async ({ page }) => {
  await open(page, {}, '/progressi/peso');
  await expect(page.getByRole('main')).toContainText('Registra il peso in Oggi');
});

test('il dettaglio di un allenamento stima le calorie, senza sommarle', async ({ page }) => {
  const w = workout(NOW - DAY, { squat: [set({ weightKg: 150, reps: 3 })] }, { bodyweightKg: 80 });
  await open(page, { workouts: [w] }, `/storico/${w.id}`);
  await expect(page.getByRole('main')).toContainText('Circa 400 kcal, già comprese nel consumo');
});

test('le fonti dei dati sono nelle impostazioni', async ({ page }) => {
  await open(page, {}, '/impostazioni');
  await expect(page.getByRole('region', { name: 'Fonti dei dati' })).toContainText('Open Food Facts');
  await expect(page.getByRole('region', { name: 'Fonti dei dati' })).toContainText('USDA');
});

test('una pesata sbagliata si corregge o si elimina, e se ne aggiunge una passata', async ({ page }) => {
  await open(page, { ...goal, bodyweights: [{ date: '2026-01-12', kg: 80 }, { date: '2026-01-13', kg: 58 }, { date: '2026-01-14', kg: 90 }] }, '/progressi/peso');
  const list = page.getByRole('region', { name: 'Pesate' });
  await list.getByRole('button', { name: /13 gennaio/ }).click();
  await page.getByLabel('Peso', { exact: true }).fill('80,2');
  await page.getByRole('button', { name: 'Salva', exact: true }).click();
  await expect(list).toContainText('80,2 kg');
  await list.getByRole('button', { name: /14 gennaio/ }).click();
  await page.getByRole('button', { name: 'Elimina' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await list.getByRole('button', { name: 'Aggiungi una pesata' }).click();
  await page.getByLabel('Giorno').fill('2026-01-15');
  await page.getByLabel('Peso', { exact: true }).fill('79,5');
  await expect(page.getByRole('button', { name: 'Salva', exact: true })).toBeDisabled();
  await page.getByLabel('Giorno').fill('2026-01-05');
  await page.getByRole('button', { name: 'Salva', exact: true }).click();
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await settled(page);
  await page.goto('./#/oggi');
  await expect(page.getByLabel('Peso di oggi')).toHaveValue('');
});
