import { expect, test, type Page } from '@playwright/test';
import { max, open, set, settled, workout } from './helpers';

const NOW = new Date(2026, 0, 14, 18, 0).getTime(); // mercoledì
const DAY = 86_400_000;
const sheet = (page: Page) => page.getByRole('dialog');
const save = (page: Page) => sheet(page).getByRole('button', { name: 'Salva', exact: true });

test.beforeEach(({ page }) => page.clock.install({ time: NOW }));

test('senza allenamenti, tre massimali inseriti a mano danno totale e DOTS', async ({ page }) => {
  await open(page, { bodyweights: [{ date: '2026-01-10', kg: 80 }], settings: { sex: 'M' } }, '/progressi');
  for (const [lift, kg] of [['Squat', '180'], ['Panca piana', '120'], ['Stacco', '200']] as const) {
    await page.getByRole('button', { name: 'Inserisci un massimale' }).click();
    await expect(sheet(page).getByLabel('Esercizio').getByRole('option')).toHaveCount(3);
    await sheet(page).getByLabel('Esercizio').selectOption({ label: lift });
    await expect(sheet(page).getByLabel('Giorno')).toHaveValue('2026-01-14');
    await sheet(page).getByLabel('Peso', { exact: true }).fill(kg);
    await save(page).click();
    await expect(sheet(page)).toHaveCount(0);
  }
  await expect(page.getByLabel('Totale stimato')).toContainText('500');
  await expect(page.getByLabel('DOTS')).toContainText('344,8');
  await expect(page.getByRole('link', { name: /Squat/ })).toContainText('Reale 180 kg');
  await settled(page);
  await page.reload();
  await expect(page.getByLabel('Totale stimato')).toContainText('500');
  await page.getByRole('link', { name: 'Storico' }).click();
  await expect(page.getByText('Nessun allenamento in questo mese')).toBeVisible();
});

test('dalla pagina dell’esercizio si corregge e si elimina', async ({ page }) => {
  await open(page, { workouts: [workout(NOW - 5 * DAY, { squat: [set({ weightKg: 140, reps: 1 })] })], maxes: [max('squat', NOW - DAY, { weightKg: 1800 })] }, '/progressi/esercizio/squat');
  const list = page.getByRole('region', { name: 'Massimali inseriti a mano' });
  await expect(page.getByLabel('Sessioni')).toContainText('1');
  await list.getByRole('button', { name: /13 gennaio/ }).click();
  await sheet(page).getByLabel('Peso', { exact: true }).fill('180');
  await save(page).click();
  await expect(page.getByLabel('Massimo reale')).toContainText('180 kg');
  await list.getByRole('button', { name: /13 gennaio/ }).click();
  await sheet(page).getByRole('button', { name: 'Elimina' }).click();
  await expect(page.getByLabel('Massimo reale')).toContainText('140');
  await expect(list.getByRole('listitem')).toHaveCount(0);
});

test('un giorno futuro non si salva e uno vecchio avvisa che resta fuori dal totale', async ({ page }) => {
  await open(page, {}, '/progressi/streetlifting');
  await page.getByRole('button', { name: 'Inserisci un massimale' }).click();
  await sheet(page).getByLabel('Esercizio').selectOption({ label: 'Trazioni zavorrate' });
  await expect(save(page)).toBeDisabled();
  await sheet(page).getByLabel('Zavorra', { exact: true }).fill('62,5');
  await sheet(page).getByLabel('Giorno').fill('2026-01-15');
  await expect(save(page)).toBeDisabled();
  await sheet(page).getByLabel('Giorno').fill('2025-06-01');
  await expect(sheet(page)).toContainText('più di 90 giorni');
  await save(page).click();
  const lift = page.getByRole('link', { name: /Trazioni zavorrate/ });
  await expect(lift).toContainText('Reale +62,5 kg');
  await expect(lift).toContainText('–');
});

test('da Esercizi si inserisce per qualunque esercizio, anche a ripetizioni', async ({ page }) => {
  await open(page, {}, '/progressi/esercizi');
  await page.getByRole('button', { name: 'Inserisci un massimale' }).click();
  await sheet(page).getByLabel('Esercizio').selectOption({ label: 'Trazioni' });
  await sheet(page).getByLabel('Ripetizioni').fill('20');
  await save(page).click();
  const row = page.getByRole('link', { name: /^Trazioni/ });
  await expect(row).toContainText('Massimale inserito a mano');
  await row.click();
  await expect(page.getByLabel('Record ripetizioni')).toContainText('20');
});

test('in allenamento una serie sotto il massimale inserito non è un record e i carichi suggeriti non cambiano', async ({ page }) => {
  const done = workout(NOW - 5 * DAY, { squat: [set({ weightKg: 130, reps: 1 })] });
  const live = workout(NOW - 600_000, { squat: [set({ weightKg: 140, reps: 1, completedAt: null }), set({ weightKg: 155, reps: 1, completedAt: null })] }, { endedAt: null });
  await open(page, { workouts: [done, live], maxes: [max('squat', NOW - DAY, { weightKg: 150 })] }, '/sessione');
  await expect(page.getByRole('region', { name: 'Squat' })).toContainText('130');
  await page.getByRole('button', { name: 'Conferma serie 1' }).click();
  await expect(page.getByRole('button', { name: 'Conferma serie 1' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/Nuovo record/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Conferma serie 2' }).click();
  await expect(page.getByText(/Nuovo record/)).toBeVisible();
});
