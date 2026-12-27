const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Menu Condividi di iOS se accetta il file, altrimenti download. */
export async function shareFile(name: string, text: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  for (const type of ['application/json', 'text/plain']) {
    const data = { files: [new File([text], name, { type })] };
    if (!navigator.canShare?.(data)) continue;
    try {
      await navigator.share(data);
      return 'shared';
    } catch (e) {
      if (isAbort(e)) return 'cancelled';
      throw e; // meglio riprovare che segnare come fatto un backup incerto
    }
  }
  download(name, text);
  return 'downloaded';
}
