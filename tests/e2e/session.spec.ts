import { expect, test, type Page } from '@playwright/test';
import { open, set, settled, template, workout } from './helpers';

const NOW = new Date(2026, 0, 14, 18, 0).getTime();
const DAY = 86_400_000;
const forzaA = () => template('Forza A', { 'panca-piana': [3, 5, 5, 8] });

const countSounds = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { sounds: number };
  w.sounds = 0;
  const original = AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator = function () { w.sounds++; return original.call(this); };
});
const sounds = (page: Page) => page.evaluate(() => (window as unknown as { sounds: number }).sounds);
const timer = (page: Page) => page.getByRole('timer');

test.beforeEach(async ({ page }) => {
  await countSounds(page);
  await page.clock.install({ time: NOW });
});

async function fillFirstSet(page: Page) {
  await page.getByLabel('Peso serie 1').fill('92,5');
  await page.getByLabel('Ripetizioni serie 1').fill('5');
  await page.getByLabel('RPE serie 1').selectOption('8');
}

test('registra una serie e fa partire il recupero', async ({ page }) => {
  await open(page, { templates: [forzaA()] });
  await page.getByRole('button', { name: 'Inizia Forza A' }).click();
  await fillFirstSet(page);
  await page.getByRole('button', { name: 'Conferma serie 1' }).click();
  await expect(page.getByRole('button', { name: 'Conferma serie 1' })).toHaveAttribute('aria-pressed', 'true');
  await expect(timer(page)).toHaveText(/^(3:00|2:59)$/);
  await page.clock.runFor(60_000);
  await expect(timer(page)).toHaveText(/^(2:00|1:5\d)$/);
  await page.getByRole('button', { name: '+15 s' }).click();
  await expect(timer(page)).toHaveText(/^2:1\d$/);
  await page.getByRole('button', { name: '−15 s' }).click();
  await expect(timer(page)).toHaveText(/^(2:00|1:5\d)$/);
  await page.getByRole('button', { name: 'Salta' }).click();
  await expect(timer(page)).toHaveCount(0);
});

test('suona alla fine del recupero, una volta sola, anche da un’altra scheda', async ({ page }) => {
  await open(page, { templates: [forzaA()] });
  await page.getByRole('button', { name: 'Inizia Forza A' }).click();
  await fillFirstSet(page);
  await page.getByRole('button', { name: 'Conferma serie 1' }).click();
  await page.getByRole('link', { name: 'Progressi' }).click();
  await page.clock.runFor(178_000);
  expect(await sounds(page)).toBe(0);
  await page.clock.runFor(4_000);
  await expect(page.getByText('Recupero finito')).toBeVisible();
  const once = await sounds(page);
  expect(once).toBeGreaterThan(0);
  await page.clock.runFor(20_000);
  expect(await sounds(page)).toBe(once);
});

test('ricaricando a metà ritrova valori e timer', async ({ page }) => {
  await open(page, { templates: [forzaA()] });
  await page.getByRole('button', { name: 'Inizia Forza A' }).click();
  await fillFirstSet(page);
  await page.getByRole('button', { name: 'Conferma serie 1' }).click();
  await page.getByLabel('Peso serie 2').fill('95');
  await page.clock.runFor(30_000);
  await settled(page);
  await page.reload();
  await expect(page.getByLabel('Peso serie 1')).toHaveValue('92,5');
  await expect(page.getByLabel('Peso serie 2')).toHaveValue('95');
  await expect(timer(page)).toHaveText(/^2:[23]\d$/);
});

test('riaprendo a recupero scaduto lo dice senza suonare in ritardo', async ({ page }) => {
  const w = workout(NOW - 600_000, { 'panca-piana': [set({ id: 'x', weightKg: 90, reps: 5 }), set({ completedAt: null })] },
    { endedAt: null, rest: { setId: 'x', startedAt: NOW - 500_000, endsAt: NOW - 320_000 } });
  await open(page, { workouts: [w] }, '/sessione');
  await expect(page.getByText('Recupero finito')).toBeVisible();
  await page.clock.runFor(3_000);
  expect(await sounds(page)).toBe(0);
});

test('un doppio tocco conferma una volta sola', async ({ page }) => {
  await open(page, { templates: [forzaA()] });
  await page.getByRole('button', { name: 'Inizia Forza A' }).click();
  await fillFirstSet(page);
  await page.getByRole('button', { name: 'Conferma serie 1' }).dblclick();
  await expect(page.getByRole('button', { name: 'Conferma serie 1' })).toHaveAttribute('aria-pressed', 'true');
  await expect(timer(page)).toBeVisible();
  // Passato il tempo di un doppio tocco, un altro tocco annulla e ferma il recupero.
  await page.clock.runFor(2_000);
  await page.getByRole('button', { name: 'Conferma serie 1' }).click();
  await expect(page.getByRole('button', { name: 'Conferma serie 1' })).toHaveAttribute('aria-pressed', 'false');
  await expect(timer(page)).toHaveCount(0);
});

test('mostra l’ultima volta e propone l’aumento, applicato solo se richiesto', async ({ page }) => {
  const last = workout(NOW - 7 * DAY, { 'panca-piana': [1, 2, 3].map(() => set({ weightKg: 92.5, reps: 5, rpe: 8 })) });
  await open(page, { templates: [forzaA()], workouts: [last] });
  await page.getByRole('button', { name: 'Inizia Forza A' }).click();
  const bench = page.getByRole('region', { name: 'Panca piana' });
  await expect(bench.getByText('92,5 × 5').first()).toBeVisible();
  await expect(page.getByLabel('Peso serie 1')).toHaveValue('92,5');
  await bench.getByRole('button', { name: 'Usa 95 kg' }).click();
  await expect(page.getByLabel('Peso serie 1')).toHaveValue('95');
  await expect(page.getByLabel('Peso serie 3')).toHaveValue('95');
  await expect(bench.getByRole('button', { name: 'Usa 95 kg' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Conferma serie 1' }).click();
  await expect(bench.getByText(/Nuovo record/)).toBeVisible();
});

test('per la zavorra chiede il peso corporeo se manca', async ({ page }) => {
  await open(page, { templates: [template('Tirata', { 'trazioni-zavorrate': [2, 5, 5, null] })] });
  await page.getByRole('button', { name: 'Inizia Tirata' }).click();
  await page.getByLabel('Peso serie 1').fill('20');
  await page.getByLabel('Ripetizioni serie 1').fill('5');
  await page.getByRole('button', { name: 'Conferma serie 1' }).click();
  const dialog = page.getByRole('dialog', { name: 'Quanto pesi oggi?' });
  await dialog.getByLabel('Peso corporeo').fill('80,5');
  await dialog.getByRole('button', { name: 'Salva e conferma' }).click();
  await expect(page.getByRole('button', { name: 'Conferma serie 1' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Oggi' }).click();
  await expect(page.getByLabel('Peso di oggi')).toHaveValue('80,5');
});

test('non conferma una serie senza i dati necessari', async ({ page }) => {
  await open(page, { templates: [forzaA()] });
  await page.getByRole('button', { name: 'Inizia Forza A' }).click();
  await page.getByRole('button', { name: 'Conferma serie 1' }).click();
  await expect(page.getByText('Inserisci peso e ripetizioni')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Conferma serie 1' })).toHaveAttribute('aria-pressed', 'false');
});

test('una sessione vuota si può solo scartare', async ({ page }) => {
  await open(page, { templates: [forzaA()] });
  await page.getByRole('button', { name: 'Inizia Forza A' }).click();
  await page.getByRole('button', { name: 'Termina' }).click();
  await page.getByRole('button', { name: 'Scarta allenamento' }).click();
  await expect(page.getByRole('button', { name: 'Inizia Forza A' })).toBeVisible();
  await expect(page.getByText('Riprendi allenamento')).toHaveCount(0);
});

test('tipo di serie, dischi, riscaldamento e serie in più', async ({ page }) => {
  await open(page, { templates: [forzaA()] });
  await page.getByRole('button', { name: 'Inizia Forza A' }).click();
  await page.getByLabel('Peso serie 1').fill('100');
  await page.getByRole('button', { name: 'Dischi' }).click();
  await expect(page.getByRole('dialog')).toContainText('25 + 15');
  await page.getByRole('button', { name: 'Chiudi' }).click();
  await page.getByRole('button', { name: 'Altro: Panca piana' }).click();
  await page.getByRole('button', { name: 'Aggiungi riscaldamento' }).click();
  await expect(page.getByLabel('Peso serie R1')).toHaveValue('20');
  await expect(page.getByLabel('Peso serie R4')).toHaveValue('80');
  await page.getByRole('button', { name: 'Aggiungi serie' }).click();
  await page.getByRole('button', { name: 'Opzioni serie 4' }).click();
  await page.getByRole('radio', { name: 'Back-off' }).check({ force: true });
  await page.getByRole('button', { name: 'Chiudi' }).click();
  await expect(page.getByLabel('Peso serie B1')).toBeVisible();
});

test('allenamento libero, ripreso da Oggi e terminato', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Allenamento libero' }).click();
  await page.getByRole('button', { name: 'Aggiungi esercizio' }).click();
  await page.getByLabel('Cerca esercizio').fill('tuck planche');
  await page.getByRole('button', { name: 'Tuck planche', exact: true }).click();
  await page.getByLabel('Secondi serie 1').fill('12');
  await page.getByRole('button', { name: 'Conferma serie 1' }).click();
  await page.getByRole('link', { name: 'Oggi' }).click();
  await page.getByRole('button', { name: 'Riprendi allenamento' }).click();
  await page.getByRole('button', { name: 'Termina' }).click();
  await page.getByRole('button', { name: 'Salva allenamento' }).click();
  await expect(page.getByRole('region', { name: 'Tuck planche' }).getByLabel('Secondi serie 1')).toHaveValue('12');
  await expect(timer(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'Oggi' }).click();
  await expect(page.getByRole('button', { name: 'Allenamento libero' })).toBeVisible();
});

test('se il salvataggio fallisce lo dice', async ({ page }) => {
  await open(page, { templates: [forzaA()] });
  await page.getByRole('button', { name: 'Inizia Forza A' }).click();
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => { throw new DOMException('pieno', 'QuotaExceededError'); };
  });
  await page.getByLabel('Peso serie 1').fill('100');
  await expect(page.getByRole('alert')).toContainText('non è stata salvata');
});
