import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { food, nutrients, open, profile, settled } from './helpers';

test.beforeEach(({ page }) => page.clock.install({ time: new Date('2026-01-14T19:00:00Z') }));

const CODE = '8076800195057';
const add = async (page: Page, grams: string, meal: string) => {
  const inGrams = page.getByText('Grammi', { exact: true });
  if (await inGrams.count()) await inGrams.click();
  await page.getByLabel('Quantità').fill(grams);
  await page.getByRole('button', { name: `Aggiungi a ${meal}` }).click();
  await expect(page.getByRole('status')).toContainText('Aggiunto');
};

test('una giornata intera, poi backup e ripristino con gli stessi totali', async ({ page }) => {
  await page.route('https://world.openfoodfacts.org/**', (r) => r.fulfill({ json: { status: 1, product: {
    code: CODE, product_name: 'Spaghetti n.5', brands: 'Barilla', nutriments: { 'energy-kcal_100g': 359, proteins_100g: 13, carbohydrates_100g: 71, fat_100g: 2, fiber_100g: 3 },
  } } }));
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError')); });
  await open(page, { settings: { sex: 'M' }, foods: [food('Skyr', nutrients(60, 11, 4, 0))] });

  await page.getByLabel('Peso di oggi').fill('80');
  await page.getByRole('button', { name: 'Salva peso' }).click();
  await page.getByRole('link', { name: /Registra cosa mangi/ }).click();

  await page.getByRole('link', { name: 'Aggiungi a colazione' }).click();
  await page.getByLabel('Cerca un alimento').fill('skyr');
  await page.getByRole('button', { name: /^Skyr/ }).click();
  await add(page, '200', 'colazione');
  await page.getByLabel('Cerca un alimento').fill('banana');
  await page.getByRole('button', { name: /^Banana/ }).first().click();
  await add(page, '120', 'colazione');
  await page.getByRole('link', { name: 'Diario' }).click();
  await page.getByRole('region', { name: 'Colazione' }).getByRole('button', { name: 'Salva come pasto' }).click();
  await page.getByLabel('Nome del pasto').fill('Colazione solita');
  await page.getByRole('button', { name: 'Salva pasto' }).click();

  await page.getByRole('link', { name: 'Aggiungi a pranzo' }).click();
  await page.getByRole('button', { name: 'Scansiona' }).click();
  await page.getByLabel('Codice a barre').fill(CODE);
  await page.getByRole('button', { name: 'Cerca codice' }).click();
  await add(page, '200', 'pranzo');
  await page.getByRole('link', { name: 'Diario' }).click();
  await page.getByRole('link', { name: 'Aggiungi a spuntini' }).click();
  await page.getByRole('button', { name: /^Colazione solita/ }).click();
  await expect(page.getByRole('status')).toContainText('Colazione solita');
  await page.getByRole('link', { name: 'Diario' }).click();

  await page.getByRole('link', { name: 'Imposta il tuo obiettivo' }).click();
  await page.getByLabel('Anno di nascita').fill('1996');
  await page.getByLabel('Altezza').fill('180');
  await page.getByLabel('Attività').selectOption('1.55');
  await page.getByRole('button', { name: 'Salva obiettivo' }).click();
  // 120 + 107 a colazione, 718 a pranzo, di nuovo 227 agli spuntini
  const summary = page.getByRole('region', { name: 'Riepilogo' });
  await expect(summary).toContainText('1.587 rimaste di 2.759');
  await page.getByRole('button', { name: 'Giornata completa' }).click();
  await settled(page);

  await page.goto('./#/impostazioni');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /backup/i }).first().click();
  const file = await (await download).path();
  expect(JSON.parse(readFileSync(file, 'utf8')).version).toBe(2);

  // Telefono nuovo
  await page.goto('about:blank');
  const fresh = await page.context().browser()!.newContext({ locale: 'it-IT', timezoneId: 'Europe/Rome', baseURL: 'http://localhost:4173/app-palestra/', viewport: { width: 390, height: 844 } });
  const other = await fresh.newPage();
  await other.clock.install({ time: new Date('2026-01-14T19:30:00Z') });
  await other.goto('./#/impostazioni');
  await other.locator('input[type=file]').setInputFiles(file);
  await expect(other.getByRole('dialog')).toContainText('1 giorno di diario alimentare');
  await other.getByRole('dialog').getByRole('button', { name: /Ripristina|Sostituisci/ }).click();
  await expect(other.getByRole('dialog')).toHaveCount(0);
  await other.goto('./#/nutrizione');
  await expect(other.getByRole('region', { name: 'Riepilogo' })).toContainText('1.587 rimaste di 2.759');
  await expect(other.getByRole('button', { name: 'Giornata completa' })).toHaveAttribute('aria-pressed', 'true');
  await fresh.close();
});

test('nessuna richiesta esterna finché non si cerca o si scansiona', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4173/') && !r.url().startsWith('blob:') && r.url() !== 'about:blank') outside.push(r.url()); });
  await open(page, { nutrition: [profile()], settings: { sex: 'M' }, bodyweights: [{ date: '2026-01-10', kg: 80 }] });
  for (const hash of ['/nutrizione', '/nutrizione/2026-01-14/aggiungi/cena', '/alimenti', '/nutrizione/obiettivo', '/progressi/peso']) await page.goto(`./#${hash}`);
  await page.goto('./#/nutrizione/2026-01-14/aggiungi/cena');
  await page.getByLabel('Cerca un alimento').fill('pollo');
  await expect(page.getByRole('button', { name: /^Petto di pollo/ }).first()).toBeVisible();
  expect(outside).toEqual([]);
});
