import { useEffect, useRef, type ReactNode } from 'react';

/** Pannello dal basso. `dialog` gestisce da solo focus ed Esc. */
export function Sheet({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet-body">
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Chiudi" onClick={onClose}>✕</button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function ConfirmSheet(p: { title: string; text: string; confirm: string; onConfirm(): void; onClose(): void; danger?: boolean }) {
  return (
    <Sheet title={p.title} onClose={p.onClose}>
      <p>{p.text}</p>
      <div className="row">
        <button type="button" className="btn" onClick={p.onClose}>Annulla</button>
        <button type="button" className={p.danger ? 'btn danger' : 'btn primary'} onClick={p.onConfirm}>{p.confirm}</button>
      </div>
    </Sheet>
  );
}
