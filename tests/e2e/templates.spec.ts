import { expect, test } from '@playwright/test';
import { settled } from './helpers';

test('crea una scheda e la ritrova dopo aver ricaricato', async ({ page }) => {
  await page.goto('./#/allenamento');
  await page.getByRole('button', { name: 'Nuova scheda' }).click();
  await page.getByLabel('Nome della scheda').fill('Forza A');

  await page.getByRole('button', { name: 'Aggiungi esercizio' }).click();
  await page.getByLabel('Cerca esercizio').fill('pan');
  await page.getByRole('button', { name: 'Panca piana', exact: true }).click();
  const bench = page.getByRole('region', { name: 'Panca piana' });
  await bench.getByLabel('Serie', { exact: true }).fill('3');
  await bench.getByLabel('Minimo').fill('5');
  await bench.getByLabel('Massimo').fill('5');
  await bench.getByLabel('RPE obiettivo').selectOption('8');

  await page.getByRole('button', { name: 'Aggiungi esercizio' }).click();
  await page.getByLabel('Cerca esercizio').fill('trazioni zav');
  await page.getByRole('button', { name: 'Trazioni zavorrate', exact: true }).click();
  await page.getByRole('region', { name: 'Trazioni zavorrate' }).getByRole('button', { name: 'Sposta su' }).click();

  await settled(page);
  await page.reload();
  await expect(page.getByLabel('Nome della scheda')).toHaveValue('Forza A');
  await expect(page.getByRole('region')).toHaveCount(2);
  await expect(page.getByRole('region').first()).toHaveAccessibleName('Trazioni zavorrate');
  await expect(bench.getByLabel('RPE obiettivo')).toHaveValue('8');

  await expect(page.getByRole('button', { name: 'Inizia allenamento' })).toBeVisible();
  await page.getByRole('link', { name: 'Allenamento' }).click();
  await expect(page.getByRole('link', { name: /Forza A/ })).toBeVisible();
});

test('la ricerca ignora maiuscole e accenti e filtra per disciplina', async ({ page }) => {
  await page.goto('./#/esercizi');
  await page.getByLabel('Cerca esercizio').fill('PÀN');
  await expect(page.getByRole('button', { name: 'Panca piana', exact: true })).toBeVisible();
  await page.getByLabel('Cerca esercizio').fill('');
  await page.getByRole('radio', { name: 'Calisthenics' }).check({ force: true });
  await expect(page.getByRole('button', { name: 'Full planche', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Leg press', exact: true })).toHaveCount(0);
});

test('crea un esercizio proprio e lo usa in una scheda', async ({ page }) => {
  await page.goto('./#/allenamento');
  await page.getByRole('button', { name: 'Nuova scheda' }).click();
  await page.getByRole('button', { name: 'Aggiungi esercizio' }).click();
  await page.getByLabel('Cerca esercizio').fill('Zercher');
  await page.getByRole('button', { name: 'Crea “Zercher”' }).click();
  await page.getByRole('group', { name: 'Muscoli principali' }).getByLabel('Quadricipiti').check({ force: true });
  await page.getByRole('button', { name: 'Salva esercizio' }).click();
  await expect(page.getByRole('region', { name: 'Zercher' })).toBeVisible();
});

test('elimina una scheda solo dopo conferma', async ({ page }) => {
  await page.goto('./#/allenamento');
  await page.getByRole('button', { name: 'Nuova scheda' }).click();
  await page.getByLabel('Nome della scheda').fill('Vecchia');
  await page.getByRole('button', { name: 'Elimina scheda' }).click();
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.getByLabel('Nome della scheda')).toHaveValue('Vecchia');
  await page.getByRole('button', { name: 'Elimina scheda' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Elimina' }).click();
  await expect(page.getByRole('link', { name: /Vecchia/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nuova scheda' })).toBeVisible();
});

test('registra il peso corporeo da Oggi', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('Peso di oggi').fill('80,4');
  await page.getByRole('button', { name: 'Salva peso' }).click();
  await settled(page);
  await page.reload();
  await expect(page.getByLabel('Peso di oggi')).toHaveValue('80,4');
});

test('le impostazioni restano salvate', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Impostazioni' }).click();
  await page.getByLabel('Sesso').selectOption('F');
  await page.getByLabel('Recupero fondamentali').fill('240');
  await settled(page);
  await page.reload();
  await expect(page.getByLabel('Sesso')).toHaveValue('F');
  await expect(page.getByLabel('Recupero fondamentali')).toHaveValue('240');
});
