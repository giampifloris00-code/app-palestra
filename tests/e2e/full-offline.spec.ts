import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { settled } from './helpers';

const NOW = new Date(2026, 0, 14, 18, 0).getTime();

async function addExercise(page: Page, name: string) {
  await page.getByRole('button', { name: 'Aggiungi esercizio' }).click();
  await page.getByLabel('Cerca esercizio').fill(name);
  await page.getByRole('button', { name, exact: true }).click();
}
const records = async (page: Page, id: string) => {
  await page.goto(`./#/progressi/esercizio/${id}`);
  await expect(page.getByLabel('Sessioni')).toContainText('1');
  return page.locator('.stats').innerText();
};

test('un allenamento completo in modalità aereo, fino al ripristino del backup', async ({ page, context }) => {
  test.setTimeout(45_000);
  await page.clock.install({ time: NOW });
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();

  // Scheda
  await page.getByRole('link', { name: 'Allenamento' }).click();
  await page.getByRole('button', { name: 'Nuova scheda' }).click();
  await page.getByLabel('Nome della scheda').fill('Completa');
  for (const name of ['Squat', 'Trazioni zavorrate', 'Tuck planche']) await addExercise(page, name);
  await page.getByRole('button', { name: 'Inizia allenamento' }).click();

  // Peso, zavorra, tenuta
  const squat = page.getByRole('region', { name: 'Squat' });
  await squat.getByLabel('Peso serie 1').fill('142,5');
  await squat.getByLabel('Ripetizioni serie 1').fill('5');
  await squat.getByLabel('RPE serie 1').selectOption('8');
  await squat.getByRole('button', { name: 'Conferma serie 1' }).click();
  await page.clock.runFor(181_000);
  await expect(page.getByText('Recupero finito')).toBeVisible();

  const pull = page.getByRole('region', { name: 'Trazioni zavorrate' });
  await pull.getByLabel('Peso serie 1').fill('30');
  await pull.getByLabel('Ripetizioni serie 1').fill('5');
  await pull.getByRole('button', { name: 'Conferma serie 1' }).click();
  await page.getByLabel('Peso corporeo').fill('80');
  await page.getByRole('button', { name: 'Salva e conferma' }).click();

  const planche = page.getByRole('region', { name: 'Tuck planche' });
  await planche.getByLabel('Secondi serie 1').fill('12');
  await planche.getByRole('button', { name: 'Conferma serie 1' }).click();

  await page.getByRole('button', { name: 'Termina' }).click();
  await page.getByRole('button', { name: 'Salva allenamento' }).click();
  await expect(page.getByText('Recupero 3:01')).toBeVisible();

  // Progressi
  const ids = ['squat', 'trazioni-zavorrate', 'tuck-planche'];
  const before: string[] = [];
  for (const id of ids) before.push(await records(page, id));
  expect(before[0]).toContain('175,8'); // 142,5 x (1 + 7/30)
  expect(before[1]).toContain('48,3'); // 110 x (1 + 5/30) - 80
  expect(before[2]).toContain('12');

  // Backup, telefono nuovo, ripristino
  await page.goto('./#/impostazioni');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Fai il backup' }).click();
  const file = readFileSync(await (await download).path());
  await settled(page);
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('app-palestra');
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction([...db.objectStoreNames], 'readwrite');
    for (const name of db.objectStoreNames) tx.objectStore(name).clear();
    await new Promise((resolve) => { tx.oncomplete = resolve; });
    db.close();
  });
  await page.reload();
  await page.getByRole('link', { name: 'Progressi' }).click();
  await expect(page.getByLabel('Totale stimato')).toContainText('–');

  await page.goto('./#/impostazioni');
  await page.getByLabel('Scegli un file di backup').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: file });
  await page.getByRole('button', { name: 'Ripristina', exact: true }).click();
  await expect(page.getByText('Dati ripristinati')).toBeVisible();
  const after: string[] = [];
  for (const id of ids) after.push(await records(page, id));
  expect(after).toEqual(before);
});
