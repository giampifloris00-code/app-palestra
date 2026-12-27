import { useState } from 'react';
import { db } from '../../db/db';
import type { Exercise } from '../../domain/types';
import { Sheet } from '../../ui/Sheet';
import { ExerciseEditor } from './ExerciseEditor';
import { ExercisePicker } from './ExercisePicker';

export function ExercisesScreen() {
  const [editing, setEditing] = useState<Exercise | null>(null);
  const close = () => setEditing(null);
  return (
    <main className="screen">
      <header className="screen-head"><a className="back" href="#/allenamento">Schede</a></header>
      <h1>Esercizi</h1>
      <ExercisePicker onPick={(id) => void db.exercises.get(id).then((e) => setEditing(e ?? null))} />
      {editing && (
        <Sheet title={editing.name} onClose={close}>
          <ExerciseEditor exercise={editing} onSaved={close} onCancel={close} onRemoved={close} />
        </Sheet>
      )}
    </main>
  );
}
