import { useRegisterSW } from 'virtual:pwa-register/react';
import { ExercisesScreen } from './features/workout/ExercisesScreen';
import { TemplateEditor } from './features/workout/TemplateEditor';
import { TemplatesScreen } from './features/workout/TemplatesScreen';
import { ActiveWorkoutProvider } from './features/workout/ActiveWorkout';
import { RestBar } from './features/workout/RestBar';
import { SessionScreen } from './features/workout/SessionScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { TodayScreen } from './features/today/TodayScreen';
import { ExerciseProgress } from './features/progress/ExerciseProgress';
import { ProgressScreen } from './features/progress/ProgressScreen';
import { WorkoutDetail } from './features/progress/WorkoutDetail';
import { TabBar } from './ui/TabBar';
import { UpdateBanner } from './ui/UpdateBanner';
import { useSaveFailed } from './ui/saveError';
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
  const [, section, id, detail] = path.split('/');
  switch (section) {
    case 'allenamento': return <TemplatesScreen />;
    case 'scheda': return <TemplateEditor key={id} id={id ?? ''} />;
    case 'sessione': return <SessionScreen />;
    case 'esercizi': return <ExercisesScreen />;
    case 'progressi': return id === 'esercizio' ? <ExerciseProgress key={detail} id={detail ?? ''} /> : <ProgressScreen tab={id} />;
    case 'storico': return <WorkoutDetail key={id} id={id ?? ''} />;
    case 'nutrizione':
      return <Placeholder title="Nutrizione" text="Arriva nella fase 2: diario, scanner e fabbisogno calcolato sui tuoi dati." />;
    case 'impostazioni': return <SettingsScreen />;
    default: return <TodayScreen />;
  }
}

const TAB_OF: Record<string, string> = { scheda: '/allenamento', esercizi: '/allenamento', sessione: '/allenamento', storico: '/progressi', impostazioni: '/oggi' };

export function App() {
  const { path } = useHashRoute();
  const section = path.split('/')[1] ?? '';
  const saveFailed = useSaveFailed();
  const { needRefresh: [updateReady], updateServiceWorker } = useRegisterSW({
    // Un'app in Home può restare aperta per giorni: si controlla a ogni ritorno in primo piano.
    onRegisteredSW(_url, registration) {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void registration?.update().catch(() => {});
      });
    },
  });
  return (
    <ActiveWorkoutProvider>
      {saveFailed && (
        <p className="banner" role="alert">L’ultima modifica non è stata salvata. Controlla lo spazio libero sul telefono e riprova.</p>
      )}
      <UpdateBanner ready={updateReady} onUpdate={() => void updateServiceWorker(true)} />
      <Screen path={path} />
      <RestBar />
      <TabBar path={TAB_OF[section] ?? `/${section}`} />
    </ActiveWorkoutProvider>
  );
}
