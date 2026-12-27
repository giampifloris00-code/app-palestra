import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { food, nutrients, open } from './helpers';

const CODE = '8076800195057';

/** Le 95 barre di un EAN-13: `1` è nera. */
function ean13(code: string): string {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const flip = (s: string) => [...s].map((b) => (b === '1' ? '0' : '1')).join('');
  const d = [...code].map(Number);
  const left = d.slice(1, 7).map((x, i) => (PARITY[d[0]!]![i] === 'L' ? L[x]! : [...flip(L[x]!)].reverse().join('')));
  return `101${left.join('')}01010${d.slice(7).map((x) => flip(L[x]!)).join('')}101`;
}

/** Il filmato che la fotocamera finta di Chromium mostra di continuo. */
function writeVideo(path: string) {
  const [w, h, bar] = [640, 480, 4];
  const bars = ean13(CODE);
  const y = Buffer.alloc(w * h, 235);
  const x0 = Math.floor((w - bars.length * bar) / 2);
  for (let row = 140; row < 340; row++)
    for (let i = 0; i < bars.length; i++) if (bars[i] === '1') y.fill(16, row * w + x0 + i * bar, row * w + x0 + (i + 1) * bar);
  const frame = Buffer.concat([Buffer.from('FRAME\n'), y, Buffer.alloc((w * h) / 2, 128)]);
  writeFileSync(path, Buffer.concat([Buffer.from(`YUV4MPEG2 W${w} H${h} F10:1 Ip A1:1 C420jpeg\n`), frame, frame]));
}
mkdirSync('node_modules/.cache', { recursive: true });
const VIDEO = 'node_modules/.cache/codice.y4m';
writeVideo(VIDEO);

test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${process.cwd()}/${VIDEO}`] } });

const LUNCH = '/nutrizione/2026-01-14/aggiungi/pranzo';
const PRODUCT = { code: CODE, product_name: 'Spaghetti n.5', brands: 'Barilla', quantity: '500 g',
  nutriments: { 'energy-kcal_100g': 359, proteins_100g: 13, carbohydrates_100g: 71, fat_100g: 2, fiber_100g: 3 } };

async function online(page: Page, status: number, body: object) {
  const seen: string[] = [];
  await page.route('https://world.openfoodfacts.org/**', (r) => { seen.push(r.request().url()); return r.fulfill({ status, json: body }); });
  return seen;
}
/** Tiene d'occhio ogni traccia video aperta dalla pagina. */
const watchTracks = (page: Page) => page.addInitScript(() => {
  const tracks: MediaStreamTrack[] = [];
  Object.assign(window, { tracks });
  const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => { const s = await original(c); tracks.push(...s.getTracks()); return s; };
});
const trackStates = (page: Page) => page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map((t) => t.readyState));
const scan = (page: Page) => page.getByRole('button', { name: 'Scansiona' }).click();

test.describe('con la fotocamera', () => {
  test.use({ permissions: ['camera'] });
  test.beforeEach(({ page }) => watchTracks(page));

  test('legge il codice, apre il prodotto e spegne la fotocamera', async ({ page }) => {
    const seen = await online(page, 200, { status: 1, product: PRODUCT });
    await open(page, {}, LUNCH);
    await scan(page);
    await expect(page.getByRole('dialog', { name: 'Spaghetti n.5' })).toBeVisible({ timeout: 10_000 });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toContain(CODE);
    expect(await trackStates(page)).toEqual(['ended']);
    await page.getByRole('button', { name: 'Aggiungi a pranzo' }).click();
    await expect(page.getByRole('status')).toContainText('Spaghetti n.5');
  });

  test('un prodotto già sul telefono si riconosce anche senza rete', async ({ page, context }) => {
    await open(page, { foods: [food('I miei spaghetti', nutrients(359, 13, 71, 2, 3), { barcode: CODE })] }, LUNCH);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await context.setOffline(true);
    await scan(page);
    await expect(page.getByRole('dialog', { name: 'I miei spaghetti' })).toBeVisible({ timeout: 10_000 });
  });

  test('chiudendo, cambiando schermata o andando in secondo piano si spegne', async ({ page }) => {
    await online(page, 500, {});
    // Un codice da leggere chiuderebbe da solo: la lettura si ferma impedendo il disegno del fotogramma.
    await page.addInitScript(() => { CanvasRenderingContext2D.prototype.drawImage = () => {}; });
    await open(page, {}, LUNCH);
    const live = () => expect.poll(() => trackStates(page).then((s) => s.at(-1))).toBe('live');
    await scan(page);
    await live();
    await page.getByRole('button', { name: 'Chiudi' }).click();
    expect(await trackStates(page)).toEqual(['ended']);
    await scan(page);
    await live();
    await page.evaluate(() => { location.hash = '/oggi'; });
    await expect.poll(() => trackStates(page)).toEqual(['ended', 'ended']);
    await page.goBack();
    await scan(page);
    await live();
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(() => trackStates(page)).toEqual(['ended', 'ended', 'ended']);
    await page.getByRole('button', { name: 'Riprendi' }).click();
    await live();
  });

  test('chiuso mentre la fotocamera si sta ancora aprendo, si spegne lo stesso', async ({ page }) => {
    await page.addInitScript(() => {
      const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (c) => { await new Promise((r) => setTimeout(r, 500)); return open(c); };
    });
    await open(page, {}, LUNCH);
    await scan(page);
    await page.getByRole('button', { name: 'Chiudi' }).click();
    await expect.poll(() => trackStates(page)).toEqual(['ended']);
  });
});

const deny = (page: Page) => page.addInitScript(() => {
  navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError'));
});

test('senza permesso spiega e lascia scrivere il codice', async ({ page }) => {
  await deny(page);
  await online(page, 404, { status: 0 });
  await open(page, {}, LUNCH);
  await scan(page);
  await expect(page.getByRole('alert')).toContainText('La fotocamera non è permessa');
  await page.getByLabel('Codice a barre').fill('8076800195058');
  await page.getByRole('button', { name: 'Cerca codice' }).click();
  await expect(page.getByRole('alert').last()).toContainText('non è valido');
  await page.getByLabel('Codice a barre').fill('8076 8001 95057');
  await page.getByRole('button', { name: 'Cerca codice' }).click();
  await expect(page.getByRole('dialog')).toContainText('non è in Open Food Facts');
  await expect(page.getByRole('dialog')).toContainText(`Codice a barre ${CODE}`);
  await page.getByLabel('Nome', { exact: true }).fill('Spaghetti');
  for (const [k, v] of Object.entries({ Calorie: '359', Proteine: '13', Carboidrati: '71', Grassi: '2' })) await page.getByLabel(k).fill(v);
  await page.getByRole('button', { name: 'Salva alimento' }).click();
  await page.getByRole('button', { name: 'Aggiungi a pranzo' }).click();
  await scan(page);
  await page.getByLabel('Codice a barre').fill(CODE);
  await page.getByRole('button', { name: 'Cerca codice' }).click();
  await expect(page.getByRole('dialog', { name: 'Spaghetti' })).toBeVisible();
});

test('se la rete manca si riprova con lo stesso codice', async ({ page }) => {
  await deny(page);
  await page.route('https://world.openfoodfacts.org/**', (r) => r.abort());
  await open(page, {}, LUNCH);
  await scan(page);
  await page.getByLabel('Codice a barre').fill(CODE);
  await page.getByRole('button', { name: 'Cerca codice' }).click();
  await expect(page.getByRole('dialog')).toContainText('Nessuna connessione');
  await page.unroute('https://world.openfoodfacts.org/**');
  await online(page, 200, { status: 1, product: PRODUCT });
  await page.getByRole('button', { name: 'Riprova' }).click();
  await expect(page.getByRole('dialog', { name: 'Spaghetti n.5' })).toBeVisible();
});
