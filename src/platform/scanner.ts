import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { normalizeBarcode } from '../domain/barcode';

/** Senza `locateFile` la libreria scaricherebbe il motore di lettura da un altro sito. */
async function load() {
  const { prepareZXingModule, readBarcodes } = await import('zxing-wasm/reader');
  await prepareZXingModule({ overrides: { locateFile: () => wasmUrl }, fireImmediately: true });
  return readBarcodes;
}
let reader: ReturnType<typeof load> | null = null;

export async function readBarcode(image: ImageData): Promise<string | null> {
  reader ??= load().catch((e: unknown) => { reader = null; throw e; });
  const found = await (await reader)(image, { formats: ['EAN-13', 'EAN-8', 'UPC-A'], tryHarder: true, maxNumberOfSymbols: 1 });
  return found[0]?.isValid ? normalizeBarcode(found[0].text) : null;
}

export async function openCamera(video: HTMLVideoElement): Promise<{ stop(): void }> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  video.srcObject = stream;
  // Se il pannello è già stato chiuso `play` fallisce: chi chiama ferma comunque le tracce.
  void video.play().catch(() => {});
  return { stop: () => { stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; } };
}

export function frameOf(video: HTMLVideoElement, canvas: HTMLCanvasElement): ImageData | null {
  const { videoWidth: width, videoHeight: height } = video;
  if (!width || !height) return null;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(video, 0, 0);
  return context.getImageData(0, 0, width, height);
}
