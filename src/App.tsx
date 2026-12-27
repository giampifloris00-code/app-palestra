import { TabBar } from './ui/TabBar';
import { useHashRoute } from './ui/route';

function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <main className="screen">
      <header className="screen-head"><h1>{title}</h1></header>
      <p className="empty">{text}</p>
    </main>
  );
}

function Screen({ path }: { path: string }) {
  if (path === '/allenamento') return <Placeholder title="Allenamento" text="Nessuna scheda" />;
  if (path === '/progressi') return <Placeholder title="Progressi" text="Ancora nessun dato" />;
  if (path === '/nutrizione')
    return <Placeholder title="Nutrizione" text="Arriva nella fase 2: diario, scanner e fabbisogno calcolato sui tuoi dati." />;
  return <Placeholder title="Oggi" text="Nessun allenamento" />;
}

export function App() {
  const { path } = useHashRoute();
  return (
    <>
      <Screen path={path} />
      <TabBar path={path} />
    </>
  );
}
