import { expect, test, type Page } from '@playwright/test';
import { entry, nutrients, open, profile, settled } from './helpers';

// Mercoledì 14 gennaio 2026, ore 20 in Italia
test.beforeEach(({ page }) => page.clock.install({ time: new Date('2026-01-14T19:00:00Z') }));

const goal = { nutrition: [profile()], settings: { sex: 'M' as const }, bodyweights: [{ date: '2026-01-10', kg: 80 }] };
const meal = (page: Page, name: string) => page.getByRole('region', { name });

test('totali del giorno e quello che resta', async ({ page }) => {
  await open(page, {
    ...goal, diary: [
      entry('Yogurt greco', 99, { meal: 'colazione', grams: 170, nutrients: nutrients(99, 17, 6, 0.7, 0) }),
      entry('Avena', 311, { meal: 'colazione', grams: 80, nutrients: nutrients(311, 11, 48, 5, 8) }),
      entry('Pasta', 600, { nutrients: nutrients(600, 20, 110, 6, 6) }),
      entry('Ieri', 999, { date: '2026-01-13' }),
    ],
  }, '/nutrizione');
  await expect(page.getByRole('heading', { name: 'Oggi, mercoledì 14' })).toBeVisible();
  const summary = meal(page, 'Riepilogo');
  await expect(summary).toContainText('1.749 rimaste di 2.759'); // 1.780 x 1,55 = 2.759
  await expect(summary).toContainText('stimato');
  await expect(summary).toContainText('Proteine 48/160 g');
  await expect(summary).toContainText('Fibre 14/39 g');
  await expect(meal(page, 'Colazione')).toContainText('410 kcal');
  await expect(meal(page, 'Pranzo')).toContainText('600 kcal');
});

test('oltre l’obiettivo lo dice senza allarme, e le fibre mancanti si vedono', async ({ page }) => {
  await open(page, { ...goal, diary: [entry('Festa', 2879, { nutrients: nutrients(2879, 100, 300, 100, null) }), entry('Mela', 0, { nutrients: nutrients(0, 0, 0, 0, 14) })] }, '/nutrizione');
  await expect(meal(page, 'Riepilogo')).toContainText('120 oltre 2.759');
  await expect(meal(page, 'Riepilogo')).toContainText('Fibre almeno 14/39 g');
});

test('senza obiettivo il diario funziona e invita a impostarlo', async ({ page }) => {
  await open(page, { diary: [entry('Pasta', 600)] }, '/nutrizione');
  await expect(meal(page, 'Riepilogo')).toContainText('600 kcal');
  await expect(page.getByRole('link', { name: 'Imposta il tuo obiettivo' })).toBeVisible();
});

test('si cambia giorno, e resta quello scelto anche dopo mezzanotte', async ({ page }) => {
  await open(page, { diary: [entry('Ieri', 500, { date: '2026-01-13' })] }, '/nutrizione');
  await page.getByRole('link', { name: 'Giorno precedente' }).click();
  await expect(page.getByRole('heading', { name: 'Ieri, martedì 13' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Ieri/ })).toBeVisible();
  await page.clock.fastForward(5 * 3_600_000);
  await expect(page.getByRole('heading', { name: 'Martedì 13 gennaio' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Aggiungi a cena' })).toHaveAttribute('href', '#/nutrizione/2026-01-13/aggiungi/cena');
  await page.getByRole('link', { name: 'Giorno successivo' }).click();
  await page.getByRole('link', { name: 'Giorno successivo' }).click();
  await expect(page.getByRole('heading', { name: 'Oggi, giovedì 15' })).toBeVisible();
});

test('modifica la quantità di una voce, o la elimina', async ({ page }) => {
  await open(page, { diary: [entry('Pasta', 359, { nutrients: nutrients(359, 13, 71, 2, 3) })] }, '/nutrizione');
  await page.getByRole('button', { name: /^Pasta/ }).click();
  await expect(page.getByLabel('Quantità')).toHaveValue('100');
  await page.getByLabel('Quantità').fill('80');
  await expect(page.getByRole('dialog')).toContainText('287 kcal');
  await page.getByRole('button', { name: 'Salva', exact: true }).click();
  await expect(meal(page, 'Pranzo')).toContainText('287 kcal');
  await settled(page);
  await page.reload();
  await page.getByRole('button', { name: /^Pasta 80 g/ }).click();
  await page.getByRole('button', { name: 'Elimina' }).click();
  await expect(page.getByRole('button', { name: /^Pasta/ })).toHaveCount(0);
});

test('copia da ieri un pasto o tutto, senza doppioni', async ({ page }) => {
  await open(page, { diary: [
    entry('Avena', 300, { date: '2026-01-13', meal: 'colazione' }), entry('Riso', 400, { date: '2026-01-13' }), entry('Uova', 200, { date: '2026-01-13', meal: 'cena' }),
  ] }, '/nutrizione');
  await meal(page, 'Pranzo').getByRole('button', { name: 'Copia da ieri' }).click();
  await expect(meal(page, 'Pranzo')).toContainText('400 kcal');
  await expect(meal(page, 'Colazione')).toContainText('0 kcal');
  await page.getByRole('button', { name: 'Copia tutto da ieri' }).dblclick();
  await expect(meal(page, 'Colazione')).toContainText('300 kcal');
  await expect(meal(page, 'Cena')).toContainText('200 kcal');
  await expect(meal(page, 'Pranzo')).toContainText('400 kcal');
  await expect(page.getByRole('button', { name: /Copia/ })).toHaveCount(0);
});

test('giornata completa: resta segnata e avvisa se è quasi vuota', async ({ page }) => {
  await open(page, { diary: [entry('Mela', 80), entry('Tanto', 2000, { date: '2026-01-13' })] }, '/nutrizione');
  await page.getByRole('button', { name: 'Giornata completa' }).click();
  await expect(page.getByRole('dialog')).toContainText('80 kcal');
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.getByRole('button', { name: 'Giornata completa' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Giornata completa' }).click();
  await page.getByRole('button', { name: 'È completa' }).click();
  await expect(page.getByRole('button', { name: 'Giornata completa' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Giorno precedente' }).click();
  await page.getByRole('button', { name: 'Giornata completa' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await settled(page);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Giornata completa' })).toHaveAttribute('aria-pressed', 'true');
});

test('il futuro si può preparare ma non segnare completo; una data sbagliata porta a oggi', async ({ page }) => {
  await open(page, {}, '/nutrizione/2026-01-15');
  await expect(page.getByRole('heading', { name: 'Domani, giovedì 15' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Giornata completa' })).toHaveCount(0);
  await page.goto('./#/nutrizione/2026-99-99');
  await expect(page.getByRole('heading', { name: 'Oggi, mercoledì 14' })).toBeVisible();
});

test('confermando dopo mezzanotte si segna il giorno di cui si parlava', async ({ page }) => {
  await open(page, { diary: [entry('Mela', 80)] }, '/nutrizione');
  await page.getByRole('button', { name: 'Giornata completa' }).click();
  await page.clock.fastForward(5 * 3_600_000);
  await page.getByRole('button', { name: 'È completa' }).click();
  await page.goto('./#/nutrizione/2026-01-14');
  await expect(page.getByRole('button', { name: 'Giornata completa' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('./#/nutrizione/2026-01-15');
  await expect(page.getByRole('button', { name: 'Giornata completa' })).toHaveAttribute('aria-pressed', 'false');
});
