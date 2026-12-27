import { useRegisterSW } from 'virtual:pwa-register/react';
import { ExercisesScreen } from './features/workout/ExercisesScreen';
import { ProgramScreen } from './features/workout/ProgramScreen';
import { ProgramsScreen } from './features/workout/ProgramsScreen';
import { TemplateEditor } from './features/workout/TemplateEditor';
import { TemplatesScreen } from './features/workout/TemplatesScreen';
import { ActiveWorkoutProvider } from './features/workout/ActiveWorkout';
import { RestBar } from './features/workout/RestBar';
import { SessionScreen } from './features/workout/SessionScreen';
import { AddFood } from './features/nutrition/AddFood';
import { DiaryScreen, isDate } from './features/nutrition/DiaryScreen';
import { GoalScreen } from './features/nutrition/GoalScreen';
import { FoodsScreen } from './features/nutrition/FoodsScreen';
import { RecipeEditor } from './features/nutrition/RecipeEditor';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { TodayScreen } from './features/today/TodayScreen';
import { ExerciseProgress } from './features/progress/ExerciseProgress';
import { ProgressScreen } from './features/progress/ProgressScreen';
import { WorkoutDetail } from './features/progress/WorkoutDetail';
import { MEALS } from './domain/diary';
import { TabBar } from './ui/TabBar';
import { UpdateBanner } from './ui/UpdateBanner';
import { useSaveFailed } from './ui/saveError';
import { useHashRoute } from './ui/route';

function Screen({ path }: { path: string }) {
  const [, section, id, detail, extra] = path.split('/');
  switch (section) {
    case 'allenamento': return <TemplatesScreen />;
    case 'scheda': return <TemplateEditor key={id} id={id ?? ''} />;
    case 'programmi': return <ProgramsScreen tab={id} />;
    case 'programma': return <ProgramScreen key={id} id={id ?? ''} />;
    case 'sessione': return <SessionScreen />;
    case 'esercizi': return <ExercisesScreen />;
    case 'progressi': return id === 'esercizio' ? <ExerciseProgress key={detail} id={detail ?? ''} /> : <ProgressScreen tab={id} />;
    case 'storico': return <WorkoutDetail key={id} id={id ?? ''} />;
    case 'nutrizione': {
      if (id === 'obiettivo') return <GoalScreen />;
      const meal = MEALS.find((m) => m === extra);
      return detail === 'aggiungi' && isDate(id) && meal ? <AddFood key={path} date={id} meal={meal} /> : <DiaryScreen key={id} day={id} />;
    }
    case 'alimenti': return <FoodsScreen />;
    case 'ricetta': return <RecipeEditor key={id} id={id ?? ''} />;
    case 'impostazioni': return <SettingsScreen />;
    default: return <TodayScreen />;
  }
}

const TAB_OF: Record<string, string> = {
  scheda: '/allenamento', programmi: '/allenamento', programma: '/allenamento', esercizi: '/allenamento', sessione: '/allenamento', storico: '/progressi', impostazioni: '/oggi',
  alimenti: '/nutrizione', ricetta: '/nutrizione',
};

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
