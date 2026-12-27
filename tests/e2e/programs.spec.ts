import { expect, test } from '@playwright/test';
import { settled } from './helpers';

test('dalle schede pronte si guarda un programma, si aggiunge e si inizia', async ({ page }) => {
  await page.goto('./#/allenamento');
  await page.getByRole('link', { name: 'Schede pronte' }).click();
  await expect(page.getByRole('heading', { name: 'Schede pronte' })).toBeVisible();
  await page.getByRole('link', { name: 'Streetlifting', exact: true }).click();
  await expect(page.getByRole('link', { name: /^SBD intermedio/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'SBD', exact: true }).click();
  await page.getByRole('link', { name: /^SBD intermedio/ }).click();

  const day = page.getByRole('region', { name: /^1 / });
  await expect(day.getByRole('listitem').first()).toContainText('Squat');
  await expect(day.getByRole('listitem').first()).toContainText('4 × 3–5');
  await expect(day.getByRole('listitem').first()).toContainText('RPE 8');
  await expect(day.getByRole('listitem').first()).toContainText('recupero 3 min');
  const why = page.getByRole('region', { name: 'Perché è fatta così' });
  await expect(why.getByRole('link').first()).toHaveAttribute('href', /^https:/);

  await page.getByRole('button', { name: 'Aggiungi alle mie schede' }).click();
  await expect(page.getByRole('heading', { name: 'Allenamento' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^SBD intermedio · / })).toHaveCount(4);
  await settled(page);
  await page.goto('./#/oggi');
  await page.getByRole('button', { name: /^Inizia SBD intermedio · 1/ }).click();
  await expect(page.getByRole('region', { name: 'Squat', exact: true })).toContainText('Obiettivo 4 × 3–5 @8');
});

test('aggiungerla due volte chiede conferma', async ({ page }) => {
  await page.goto('./#/programma/calisthenics-base');
  await page.getByRole('button', { name: 'Aggiungi alle mie schede' }).click();
  await expect(page.getByRole('link', { name: /^Calisthenics base · / })).toHaveCount(3);
  await page.goBack();
  await expect(page.getByText('Queste schede le hai già')).toBeVisible();
  await page.getByRole('button', { name: 'Aggiungi alle mie schede' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Chiudi' }).click();
  await page.goto('./#/allenamento');
  await expect(page.getByRole('link', { name: /^Calisthenics base · / })).toHaveCount(3);
});

test('un programma che non esiste riporta all’elenco', async ({ page }) => {
  await page.goto('./#/programma/boh');
  await page.getByRole('link', { name: 'Torna alle schede pronte' }).click();
  await expect(page.getByRole('heading', { name: 'Schede pronte' })).toBeVisible();
});
