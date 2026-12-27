import { expect, test, type Page } from '@playwright/test';
import { open, set, template, workout } from './helpers';

const NOW = new Date(2026, 0, 14, 18, 0).getTime();
const DAY = 86_400_000;
const breakWrites = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { put: IDBObjectStore['put'] };
  w.put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = () => { throw new DOMException('pieno', 'QuotaExceededError'); };
});
const fixWrites = (page: Page) => page.evaluate(() => {
  IDBObjectStore.prototype.put = (window as unknown as { put: IDBObjectStore['put'] }).put;
});
const running = (sets = [set({ weightKg: 90, reps: 5 }), set({ weightKg: 90, reps: 5, completedAt: null })]) =>
  workout(NOW - 600_000, { 'panca-piana': sets }, { endedAt: null });

test.beforeEach(({ page }) => page.clock.install({ time: NOW }));

test('non conferma una serie se sullo schermo c’è un peso non valido', async ({ page }) => {
  await open(page, { workouts: [running()] }, '/sessione');
  await page.getByLabel('Peso serie 2').fill('92,,5');
  await page.getByRole('button', { name: 'Conferma serie 2' }).click();
  await expect(page.getByText('Correggi il valore evidenziato')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Conferma serie 2' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByLabel('Peso serie 2').fill('92,5');
  await page.getByRole('button', { name: 'Conferma serie 2' }).click();
  await expect(page.getByRole('button', { name: 'Conferma serie 2' })).toHaveAttribute('aria-pressed', 'true');
});

test('se il salvataggio finale fallisce la sessione resta aperta e si può riprovare', async ({ page }) => {
  await open(page, { workouts: [running()] }, '/sessione');
  await breakWrites(page);
  await page.getByLabel('Peso serie 2').fill('95');
  await page.getByRole('button', { name: 'Conferma serie 2' }).click();
  await page.getByRole('button', { name: 'Termina' }).click();
  await page.getByRole('button', { name: 'Salva allenamento' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('non è stato salvato');
  await fixWrites(page);
  await page.getByRole('button', { name: 'Salva allenamento' }).click();
  await expect(page.getByLabel('Peso serie 2')).toHaveValue('95');
  await expect(page.getByRole('link', { name: 'Storico' })).toBeVisible();
  await expect(page.getByText('L’ultima modifica non è stata salvata')).toHaveCount(0);
});

test('scartare un allenamento con serie fatte chiede conferma', async ({ page }) => {
  await open(page, { workouts: [running()] }, '/sessione');
  await page.getByRole('button', { name: 'Termina' }).click();
  await page.getByRole('button', { name: 'Scarta allenamento' }).click();
  await expect(page.getByRole('dialog', { name: 'Scartare l’allenamento?' })).toBeVisible();
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.getByLabel('Peso serie 1')).toHaveValue('90');
});

test('togliere un esercizio con serie fatte chiede conferma', async ({ page }) => {
  await open(page, { workouts: [running()] }, '/sessione');
  await page.getByRole('button', { name: 'Altro: Panca piana' }).click();
  await page.getByRole('button', { name: 'Togli esercizio' }).click();
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.getByLabel('Peso serie 1')).toHaveValue('90');
});

test('eliminare una serie dallo storico chiede conferma', async ({ page }) => {
  const w = workout(NOW - DAY, { squat: [set({ weightKg: 150, reps: 3 }), set({ weightKg: 155, reps: 3 })] });
  await open(page, { workouts: [w] }, `/storico/${w.id}`);
  await page.getByRole('button', { name: 'Elimina serie 1' }).click();
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.getByLabel('Peso serie 2')).toBeVisible();
  await page.getByRole('button', { name: 'Elimina serie 1' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Elimina' }).click();
  await expect(page.getByLabel('Peso serie 1')).toHaveValue('155');
});

test('un esercizio eliminato si recupera con il suo storico', async ({ page }) => {
  await open(page, { workouts: [workout(NOW - DAY, { squat: [set({ weightKg: 150, reps: 3 })] })] }, '/esercizi');
  await page.getByLabel('Cerca esercizio').fill('Squat');
  await page.getByRole('button', { name: 'Squat', exact: true }).click();
  await page.getByRole('button', { name: 'Elimina esercizio' }).click();
  await page.getByRole('button', { name: 'Elimina', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Squat', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Crea “Squat”' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ripristina “Squat”' }).click();
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.getByRole('button', { name: 'Squat', exact: true })).toBeVisible();
});

test('riaprendo l’app il giorno dopo, Oggi è davvero oggi', async ({ page }) => {
  await open(page, { bodyweights: [{ date: '2026-01-14', kg: 80 }] });
  await expect(page.getByRole('heading', { name: 'Mercoledì 14 gennaio' })).toBeVisible();
  await page.clock.fastForward(16 * 3_600_000);
  await expect(page.getByRole('heading', { name: 'Giovedì 15 gennaio' })).toBeVisible();
  await expect(page.getByLabel('Peso di oggi')).toHaveValue('');
});

test('il peso registrato durante la sessione vale anche per la sessione', async ({ page }) => {
  const w = workout(NOW - 600_000, { 'trazioni-zavorrate': [set({ weightKg: 20, reps: 5 })] }, { endedAt: null, bodyweightKg: 90 });
  await open(page, { workouts: [w] });
  await page.getByLabel('Peso di oggi').fill('80');
  await page.getByRole('button', { name: 'Salva peso' }).click();
  await page.getByRole('button', { name: 'Riprendi allenamento' }).click();
  await page.getByRole('button', { name: 'Termina' }).click();
  await page.getByRole('button', { name: 'Salva allenamento' }).click();
  await expect(page.getByLabel('Peso corporeo')).toHaveValue('80');
});

test('dalla scheda Allenamento si torna alla sessione aperta', async ({ page }) => {
  await open(page, { workouts: [running()], templates: [template('Forza A', { squat: [3, 5, 5, null] })] }, '/progressi');
  await page.getByRole('link', { name: 'Allenamento' }).click();
  await page.getByRole('button', { name: 'Riprendi allenamento' }).click();
  await expect(page.getByLabel('Peso serie 1')).toHaveValue('90');
});
