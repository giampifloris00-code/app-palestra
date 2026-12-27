/** Tiene acceso lo schermo finché non si chiama la funzione restituita. Dove non è supportato non fa nulla. */
export function keepAwake(): () => void {
  let lock: { release(): Promise<void> } | null = null;
  let stopped = false;
  const acquire = async () => {
    try {
      const next = await navigator.wakeLock?.request('screen');
      if (stopped) await next?.release();
      else lock = next ?? null;
    } catch {
      // Negato, per esempio con la batteria quasi scarica: l'app funziona lo stesso.
    }
  };
  // Il sistema rilascia il blocco ogni volta che l'app passa in secondo piano.
  const onVisible = () => { if (document.visibilityState === 'visible') void acquire(); };
  document.addEventListener('visibilitychange', onVisible);
  void acquire();
  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', onVisible);
    void lock?.release().catch(() => {});
  };
}
