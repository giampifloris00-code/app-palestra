import { expect, test, type Page } from '@playwright/test';
import { entry, food, nutrients, open } from './helpers';

test.beforeEach(({ page }) => page.clock.install({ time: new Date('2026-01-14T12:00:00Z') }));

const LUNCH = '/nutrizione/2026-01-14/aggiungi/pranzo';
const lunch = (page: Page) => page.getByRole('region', { name: 'Pranzo' });

async function fillFood(page: Page, name: string, [kcal, protein, carbs, fat]: number[]) {
  await page.getByLabel('Nome', { exact: true }).fill(name);
  await page.getByLabel('Calorie').fill(String(kcal));
  await page.getByLabel('Proteine').fill(String(protein));
  await page.getByLabel('Carboidrati').fill(String(carbs));
  await page.getByLabel('Grassi').fill(String(fat));
}

test('crea un alimento e lo usa subito', async ({ page }) => {
  await open(page, {}, LUNCH);
  await page.getByLabel('Cerca un alimento').fill('Bresaola');
  await page.getByRole('button', { name: 'Crea “Bresaola”' }).click();
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Bresaola');
  await fillFood(page, 'Bresaola', [151, 32, 0, 2.6]);
  await page.getByRole('button', { name: 'Salva alimento' }).click();
  await page.getByLabel('Quantità').fill('50');
  await page.getByRole('button', { name: 'Aggiungi a pranzo' }).click();
  await page.getByRole('link', { name: 'Diario' }).click();
  await expect(lunch(page)).toContainText('76 kcal');
});

test('correggere un alimento non cambia il diario; il nome doppio viene segnalato', async ({ page }) => {
  const mine = food('Bresaola', nutrients(151, 32, 0, 2.6));
  await open(page, { foods: [mine, food('Skyr', nutrients(60, 11, 4, 0))], diary: [entry('Bresaola', 151, { foodId: mine.id, nutrients: mine.per100 })] }, '/alimenti');
  await page.getByRole('button', { name: /^Bresaola/ }).click();
  await page.getByLabel('Nome', { exact: true }).fill('skyr ');
  await page.getByRole('button', { name: 'Salva alimento' }).click();
  await expect(page.getByRole('alert')).toContainText('Esiste già');
  await page.getByLabel('Nome', { exact: true }).fill('Bresaola');
  await page.getByLabel('Calorie').fill('160');
  await page.getByRole('button', { name: 'Salva alimento' }).click();
  await expect(page.getByRole('button', { name: /^Bresaola/ })).toContainText('160');
  await page.goto('./#/nutrizione');
  await expect(lunch(page)).toContainText('151 kcal');
});

test('eliminato sparisce dalla ricerca, resta nel diario e si ripristina', async ({ page }) => {
  const mine = food('Bresaola', nutrients(151, 32, 0, 2.6));
  await open(page, { foods: [mine], diary: [entry('Bresaola', 151, { foodId: mine.id })] }, '/alimenti');
  await page.getByRole('button', { name: /^Bresaola/ }).click();
  await page.getByRole('button', { name: 'Elimina alimento' }).click();
  await page.getByRole('button', { name: 'Elimina', exact: true }).click();
  await page.goto(`./#${LUNCH}`);
  await page.getByLabel('Cerca un alimento').fill('bresaola');
  await expect(page.getByRole('button', { name: /^Bresaola/ })).toHaveCount(0);
  await page.goto('./#/nutrizione');
  await expect(lunch(page)).toContainText('Bresaola');
  await page.goto('./#/alimenti');
  await page.getByText('Eliminati (1)').click();
  await page.getByRole('button', { name: 'Ripristina Bresaola' }).click();
  await expect(page.getByRole('button', { name: /^Bresaola/ })).toBeVisible();
});

test('modificare un alimento di base crea una copia propria', async ({ page }) => {
  await open(page, {}, '/alimenti');
  await page.getByLabel('Cerca un alimento').fill('banana');
  await page.getByRole('button', { name: 'Banana', exact: false }).first().click();
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Banana (mia versione)');
  await page.getByRole('button', { name: 'Salva alimento' }).click();
  await page.getByLabel('Cerca un alimento').fill('');
  await expect(page.getByRole('button', { name: /^Banana \(mia versione\)/ })).toBeVisible();
});

test('valori impossibili non si salvano, quelli incoerenti si confermano', async ({ page }) => {
  await open(page, {}, '/alimenti');
  await page.getByRole('button', { name: 'Crea un alimento' }).click();
  await fillFood(page, 'Prova', [300, 60, 50, 5]);
  await page.getByRole('button', { name: 'Salva alimento' }).click();
  await expect(page.getByRole('alert')).toContainText('100 g');
  await fillFood(page, 'Prova', [40, 20, 50, 5]);
  await page.getByRole('button', { name: 'Salva alimento' }).click();
  await expect(page.getByRole('alert')).toContainText('non tornano');
  await page.getByRole('button', { name: 'Salva comunque' }).click();
  await expect(page.getByRole('button', { name: /^Prova/ })).toBeVisible();
});

test('una ricetta pesata da cotta, poi 200 g nel diario', async ({ page }) => {
  await open(page, { foods: [food('Pasta mia', nutrients(359, 13, 71, 2, 3)), food('Passata mia', nutrients(30, 1.5, 5, 0.2, 1.5))] }, '/alimenti');
  await page.getByRole('button', { name: 'Crea una ricetta' }).click();
  await page.getByLabel('Nome della ricetta').fill('Pasta al pomodoro');
  for (const name of ['Pasta mia', 'Passata mia']) {
    await page.getByRole('button', { name: 'Aggiungi ingrediente' }).click();
    await page.getByLabel('Cerca un alimento').fill(name);
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await page.getByLabel('Quantità').fill('100');
    await page.getByRole('button', { name: 'Aggiungi alla ricetta' }).click();
  }
  await expect(page.getByRole('main')).toContainText('195 kcal per 100 g');
  await page.getByLabel('Peso da cotta').fill('250');
  await expect(page.getByRole('main')).toContainText('156 kcal per 100 g');
  await page.getByLabel('Porzioni').fill('2');
  await page.goto(`./#${LUNCH}`);
  await page.getByLabel('Cerca un alimento').fill('pomodoro pasta');
  await page.getByRole('button', { name: /^Pasta al pomodoro/ }).click();
  await expect(page.getByRole('dialog')).toContainText('1 porzione (125 g)');
  await page.getByText('Grammi').click();
  await page.getByLabel('Quantità').fill('200');
  await page.getByRole('button', { name: 'Aggiungi a pranzo' }).click();
  await page.getByRole('link', { name: 'Diario' }).click();
  await expect(lunch(page)).toContainText('311 kcal');
});

test('una ricetta aperta e lasciata vuota non resta in giro', async ({ page }) => {
  await open(page, {}, '/alimenti');
  await page.getByRole('button', { name: 'Crea una ricetta' }).click();
  await page.getByRole('link', { name: 'Alimenti' }).click();
  await expect(page.getByText('Ancora nessun alimento tuo')).toBeVisible();
});

test('salva un pranzo come pasto e lo reinserisce un altro giorno', async ({ page }) => {
  await open(page, { diary: [entry('Riso', 300), entry('Pollo', 200)] }, '/nutrizione');
  await lunch(page).getByRole('button', { name: 'Salva come pasto' }).click();
  await page.getByLabel('Nome del pasto').fill('Pranzo solito');
  await page.getByRole('button', { name: 'Salva pasto' }).click();
  await page.goto('./#/nutrizione/2026-01-15/aggiungi/cena');
  await page.getByRole('button', { name: /^Pranzo solito/ }).click();
  await page.getByRole('link', { name: 'Diario' }).click();
  await expect(page.getByRole('region', { name: 'Cena' })).toContainText('500 kcal');
  await page.goto('./#/alimenti');
  await page.getByRole('button', { name: 'Elimina pasto Pranzo solito' }).click();
  await page.getByRole('button', { name: 'Elimina', exact: true }).click();
  await expect(page.getByText('Pranzo solito')).toHaveCount(0);
});
