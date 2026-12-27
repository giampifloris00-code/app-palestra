let context: AudioContext | null = null;

/** iOS permette l'audio solo dopo un tocco: va chiamata durante uno. */
export function primeSound(): void {
  try {
    if (!context) {
      // "transient" suona sopra la musica di altre app invece di interromperla.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'transient';
      context = new AudioContext();
    }
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch {
    context = null;
  }
}

/** Tornando nell'app dopo averne usata un'altra, iOS può aver sospeso l'audio. */
export function resumeSound(): void {
  if (context && context.state !== 'running') void context.resume().catch(() => {});
}

const LATE_MS = 1500;

export function playRestDone(): void {
  if (!context) return;
  if (context.state === 'running') return playTones();
  // Da sospeso i suoni resterebbero in coda fino al tocco successivo, anche minuti dopo.
  const asked = Date.now();
  void context.resume().then(() => { if (Date.now() - asked < LATE_MS) playTones(); }, () => {});
}

function playTones(): void {
  if (!context) return;
  const start = context.currentTime + 0.02;
  [880, 880, 1320].forEach((frequency, i) => {
    const at = start + i * 0.22;
    const tone = context!.createOscillator();
    const volume = context!.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.5, at + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
    tone.connect(volume).connect(context!.destination);
    tone.start(at);
    tone.stop(at + 0.2);
  });
}
