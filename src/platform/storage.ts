/** Chiede al browser di non eliminare i dati da solo. Non è una garanzia: resta il backup. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
