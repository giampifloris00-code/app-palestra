import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { seedCatalog } from './db/repositories';
import { requestPersistence } from './platform/storage';
import './styles.css';

const root = createRoot(document.getElementById('root')!);
void requestPersistence();
seedCatalog().then(
  () => root.render(<StrictMode><App /></StrictMode>),
  (error: unknown) => root.render(
    <main className="screen">
      <h1>I dati non si aprono</h1>
      <p>Chiudi e riapri l’app. Se succede ancora, controlla lo spazio libero sul telefono.</p>
      <p className="muted small">{String(error)}</p>
    </main>,
  ),
);
