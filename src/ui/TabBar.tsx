const TABS = [
  { path: '/oggi', label: 'Oggi', icon: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z' },
  { path: '/allenamento', label: 'Allenamento', icon: 'M2 10h2v4H2zM5 7h3v10H5zM16 7h3v10h-3zM20 10h2v4h-2zM8 11h8v2H8z' },
  { path: '/progressi', label: 'Progressi', icon: 'M4 19h16v2H2V4h2zM7 15l4-5 3 3 5-7 1.6 1.2L14.3 16l-3-3L8.6 16.2z' },
  { path: '/nutrizione', label: 'Nutrizione', icon: 'M7 2v7a2 2 0 001 1.7V22h2V10.7A2 2 0 0011 9V2h-1.3v6H9.6V2H8.4v6h-.1V2zM16 2c-2 1.5-3 4-3 7v5h2v8h2V2z' },
] as const;

export function TabBar({ path }: { path: string }) {
  return (
    <nav className="tabbar" aria-label="Sezioni">
      {TABS.map((t) => (
        <a key={t.path} href={`#${t.path}`} aria-current={path === t.path ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
          {t.label}
        </a>
      ))}
    </nav>
  );
}
