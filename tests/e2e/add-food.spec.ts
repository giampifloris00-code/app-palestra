import { expect, test, type Page } from '@playwright/test';
import { entry, food, nutrients, open, settled } from './helpers';

test.beforeEach(({ page }) => page.clock.install({ time: new Date('2026-01-14T12:00:00Z') }));

const LUNCH = '/nutrizione/2026-01-14/aggiungi/pranzo';
const search = (page: Page) => page.getByLabel('Cerca un alimento');
const hit = (p: object) => ({ code: '8000000000019', product_name: 'Fette Croccanti', brands: ['xx:mulino'], ...p });
const good = { 'energy-kcal_100g': 400, proteins_100g: 11, carbohydrates_100g: 75, fat_100g: 5, fiber_100g: 4 };

/** Risponde al posto di Open Food Facts e conta le richieste. */
async function online(page: Page, hits: object[]) {
  const seen: string[] = [];
  await page.route('https://search.openfoodfacts.org/**', (route) => {
    seen.push(route.request().url());
    return route.fulfill({ json: { hits } });
  });
  return seen;
}

test('cerca tra gli alimenti di base e aggiunge, restando pronti per il prossimo', async ({ page }) => {
  await open(page, {}, '/nutrizione/2026-01-14');
  await page.getByRole('link', { name: 'Aggiungi a pranzo' }).click();
  await search(page).fill('cruda semola');
  await page.getByRole('button', { name: 'Pasta di semola, cruda' }).click();
  await page.getByText('Grammi').click();
  await page.getByLabel('Quantità').fill('80');
  await expect(page.getByRole('dialog')).toContainText('297 kcal');
  await page.getByRole('button', { name: 'Aggiungi a pranzo' }).click();
  await expect(page.getByRole('status')).toContainText('Pasta di semola, cruda');
  await expect(search(page)).toHaveValue('');
  await search(page).fill('nutella');
  await page.getByRole('button', { name: /^Crema spalmabile/ }).click();
  await page.getByRole('button', { name: 'Aggiungi a pranzo' }).click();
  await page.getByRole('link', { name: 'Diario' }).click();
  await expect(page.getByRole('region', { name: 'Pranzo' }).getByRole('listitem')).toHaveCount(2);
});

test('prima di scrivere mostra i frequenti, con l’ultima quantità', async ({ page }) => {
  await open(page, { diary: [entry('Riso bianco, crudo', 350, { foodId: 'base:riso-bianco-crudo', grams: 90, date: '2026-01-12' })] }, LUNCH);
  await page.getByRole('button', { name: /^Riso bianco, crudo/ }).click();
  await expect(page.getByLabel('Quantità')).toHaveValue('90');
  await page.getByLabel('Quantità').fill('0');
  await expect(page.getByRole('button', { name: 'Aggiungi a pranzo' })).toBeDisabled();
  await page.getByLabel('Quantità').fill('9a');
  await expect(page.getByRole('button', { name: 'Aggiungi a pranzo' })).toBeDisabled();
});

test('le porzioni diventano grammi', async ({ page }) => {
  await open(page, {}, LUNCH);
  await search(page).fill('uovo intero');
  await page.getByRole('button', { name: /^Uovo intero/ }).click();
  await page.getByLabel('Quantità').fill('2');
  await expect(page.getByRole('dialog')).toContainText(/1[4-7]\d kcal/);
  await page.getByText('Grammi').click();
  await expect(page.getByLabel('Quantità')).toHaveValue(/^1[0-2]\d$/);
});

test('cerca online solo al tocco; il prodotto scelto resta senza rete', async ({ page }) => {
  await open(page, {}, LUNCH);
  const seen = await online(page, [hit({ nutriments: good })]);
  await search(page).fill('fette croccanti');
  await page.waitForTimeout(300);
  expect(seen).toHaveLength(0);
  await page.getByRole('button', { name: 'Cerca tra i confezionati' }).click();
  await expect(page.getByText('Open Food Facts')).toBeVisible();
  await page.getByRole('button', { name: /^Fette Croccanti/ }).click();
  await page.getByRole('button', { name: 'Aggiungi a pranzo' }).click();
  await expect(page.getByRole('status')).toContainText('400 kcal');
  expect(seen).toHaveLength(1);
  expect(new URL(seen[0]!).searchParams.get('q')).toBe('fette croccanti');

  await settled(page);
  await page.route('https://*.openfoodfacts.org/**', (r) => r.abort());
  await page.reload();
  await search(page).fill('fette croc');
  await expect(page.getByRole('button', { name: /^Fette Croccanti/ })).toBeVisible();
});

test('senza rete lo dice e tiene i risultati del telefono', async ({ page }) => {
  await open(page, {}, LUNCH);
  await page.route('https://search.openfoodfacts.org/**', (r) => r.abort());
  await search(page).fill('banana');
  await page.getByRole('button', { name: 'Cerca tra i confezionati' }).click();
  await expect(page.getByRole('alert')).toContainText('connessione');
  await expect(page.getByRole('button', { name: /^Banana/ }).first()).toBeVisible();
});

test('un prodotto con dati mancanti o sbagliati va prima corretto', async ({ page }) => {
  await open(page, {}, LUNCH);
  await online(page, [
    hit({ nutriments: { ...good, fat_100g: undefined } }),
    hit({ code: '8000000000026', product_name: 'Barretta Strana', nutriments: { ...good, 'energy-kcal_100g': 90 } }),
  ]);
  await search(page).fill('zzz');
  await page.getByRole('button', { name: 'Cerca tra i confezionati' }).click();
  await page.getByRole('button', { name: /^Fette Croccanti/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Mancano i grassi');
  await expect(page.getByLabel('Grassi')).toHaveValue('');
  await page.getByRole('button', { name: 'Salva alimento' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('Grassi').fill('5');
  await page.getByRole('button', { name: 'Salva alimento' }).click();
  await expect(page.getByLabel('Quantità')).toBeVisible();
  await page.getByRole('button', { name: 'Chiudi' }).click();
  await page.getByRole('button', { name: /^Barretta Strana/ }).click();
  await expect(page.getByRole('dialog')).toContainText('non tornano');
});

test('una correzione propria non viene sovrascritta dalla ricerca online', async ({ page }) => {
  await open(page, { foods: [food('Fette corrette', nutrients(300, 10, 50, 5, 5), { id: 'off:8000000000019', source: 'off', barcode: '8000000000019' })] }, LUNCH);
  await online(page, [hit({ nutriments: good })]);
  await search(page).fill('zzz');
  await page.getByRole('button', { name: 'Cerca tra i confezionati' }).click();
  await page.getByRole('button', { name: /^Fette/ }).click();
  await expect(page.getByRole('dialog', { name: 'Fette corrette' })).toContainText('300 kcal');
});

test('aggiunta rapida di sole calorie, poi modificata', async ({ page }) => {
  await open(page, {}, LUNCH);
  await page.getByRole('button', { name: 'Aggiunta rapida' }).click();
  await expect(page.getByRole('button', { name: 'Aggiungi a pranzo' })).toBeDisabled();
  await page.getByLabel('Calorie').fill('650');
  await page.getByLabel('Nome').fill('Pizzeria');
  await page.getByRole('button', { name: 'Aggiungi a pranzo' }).click();
  await page.getByRole('link', { name: 'Diario' }).click();
  await page.getByRole('button', { name: /^Pizzeria/ }).click();
  await page.getByLabel('Calorie').fill('700');
  await page.getByRole('button', { name: 'Salva', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Pranzo' })).toContainText('700 kcal');
});

test('dice in quale giorno si sta aggiungendo, anche dopo mezzanotte', async ({ page }) => {
  await open(page, {}, LUNCH);
  await expect(page.getByRole('main')).toContainText('Oggi, mercoledì 14');
  await page.clock.fastForward(18 * 3_600_000);
  await expect(page.getByRole('main')).toContainText('Ieri, mercoledì 14');
});
