import { expect, test, type Page } from '@playwright/test';
import { open, set, workout } from './helpers';

const NOW = new Date(2026, 0, 14, 18, 0).getTime(); // mercoledì
const DAY = 86_400_000;
const single = (weightKg: number) => [set({ weightKg, reps: 1, rpe: 10 })];
const meet = (at: number, squat = 180) =>
  workout(at, { squat: single(squat), 'panca-piana': single(120), stacco: single(200) }, { name: 'Test' });

test.beforeEach(({ page }) => page.clock.install({ time: NOW }));
const dots = (page: Page) => page.locator('figure svg circle[data-point]');

test('SBD: stimati, reali, totale e DOTS', async ({ page }) => {
  await open(page, { workouts: [meet(NOW - DAY)], bodyweights: [{ date: '2026-01-10', kg: 80 }], settings: { sex: 'M' } }, '/progressi');
  await expect(page.getByLabel('Totale stimato')).toContainText('500');
  await expect(page.getByLabel('DOTS')).toContainText('344,8');
  const squat = page.getByRole('link', { name: /Squat/ });
  await expect(squat).toContainText('180');
  await expect(squat).toContainText('Reale');
});

test('SBD senza dati spiega cosa manca', async ({ page }) => {
  await open(page, { workouts: [workout(NOW - DAY, { squat: single(180) })] }, '/progressi');
  await expect(page.getByText(/Per il totale mancano Panca piana e Stacco/)).toBeVisible();
});

test('streetlifting: totale e rapporto con il peso corporeo', async ({ page }) => {
  const w = workout(NOW - DAY, { 'muscle-up-zavorrato': single(20), 'trazioni-zavorrate': single(60), 'dip-zavorrati': single(80), squat: single(160) });
  await open(page, { workouts: [w], bodyweights: [{ date: '2026-01-10', kg: 80 }] }, '/progressi');
  await page.getByRole('link', { name: 'Streetlifting' }).click();
  await expect(page.getByLabel('Totale stimato')).toContainText('320');
  await expect(page.getByLabel('Rapporto con il peso')).toContainText('4');
});

test('i periodi cambiano i punti del grafico', async ({ page }) => {
  const ws = [10, 60, 150, 300, 500].map((d) => workout(NOW - d * DAY, { squat: single(100 + (500 - d) / 10) }));
  await open(page, { workouts: ws }, '/progressi/esercizio/squat');
  for (const [name, n] of [['1 mese', 1], ['3 mesi', 2], ['6 mesi', 3], ['12 mesi', 4], ['Tutto', 5]] as const) {
    await page.getByRole('radio', { name }).check({ force: true });
    await expect(dots(page)).toHaveCount(n);
  }
});

test('correggere una serie dal calendario aggiorna il record', async ({ page }) => {
  await open(page, { workouts: [meet(NOW - DAY, 1800)] }, '/progressi/storico');
  await page.getByRole('link', { name: '13 gennaio, Test' }).click();
  await page.getByRole('region', { name: 'Squat' }).getByLabel('Peso serie 1').fill('180');
  await page.getByRole('link', { name: 'Progressi' }).click();
  await expect(page.getByRole('link', { name: /Squat/ })).toContainText('180');
  await expect(page.getByRole('link', { name: /Squat/ })).not.toContainText('1800');
});

test('elimina un allenamento solo dopo conferma', async ({ page }) => {
  const w = meet(NOW - DAY);
  await open(page, { workouts: [w] }, `/storico/${w.id}`);
  await page.getByRole('button', { name: 'Elimina allenamento' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Elimina' }).click();
  await expect(page.getByText('Nessun allenamento in questo mese')).toBeVisible();
});

test('una skill propone il livello successivo e avanza solo se lo scelgo', async ({ page }) => {
  const w = workout(NOW - DAY, { 'planche-lean': [10, 10, 11].map((seconds) => set({ seconds })) });
  await open(page, { workouts: [w] }, '/progressi/skill');
  const planche = page.getByRole('region', { name: 'Planche', exact: true });
  await expect(planche).toContainText('Planche lean');
  await expect(planche).toContainText('11 s');
  await planche.getByRole('button', { name: 'Passa a Tuck planche' }).click();
  await expect(planche).toContainText('Livello 2 di 5');
  await planche.getByRole('button', { name: 'Modifica: Planche' }).click();
  await page.getByRole('dialog').getByLabel('Secondi').fill('8');
  await page.getByRole('button', { name: 'Chiudi' }).click();
  await expect(planche).toContainText('3 × 8 s');
});

test('serie settimanali per muscolo', async ({ page }) => {
  await open(page, { workouts: [workout(NOW - DAY, { 'panca-piana': [1, 2, 3].map(() => set({ weightKg: 90, reps: 5 })) })] }, '/progressi/settimana');
  await expect(page.getByRole('listitem').filter({ hasText: 'Petto' })).toContainText('3');
  await expect(page.getByRole('listitem').filter({ hasText: 'Tricipiti' })).toContainText('1,5');
  await page.getByRole('button', { name: 'Settimana precedente' }).click();
  await expect(page.getByText('Nessuna serie in questa settimana')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Settimana', exact: true })).toBeInViewport({ ratio: 1 });
});
