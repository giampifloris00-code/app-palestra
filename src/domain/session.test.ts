import { describe, expect, test } from 'vitest';
import { aSet, aTarget, aTemplate, aWorkout, aWorkoutExercise } from '../test-utils';
import {
  addExercise, addSet, addWarmup, confirmSet, finishWorkout, matchPrevious, previousSets, removeSet,
  removeWorkoutExercise, startWorkout, unconfirmSet, updateSet,
} from './session';

const NOW = 1_000_000;
const lastTime = aWorkout({
  startedAt: 500,
  exercises: [aWorkoutExercise('squat', [
    aSet({ kind: 'warmup', weightKg: 60, reps: 5 }),
    aSet({ weightKg: 90, reps: 5, rpe: 7 }),
    aSet({ weightKg: 90, reps: 5, rpe: 8 }),
    aSet({ weightKg: 92.5, reps: 4, rpe: 9 }),
    aSet({ weightKg: 200, reps: 5, completedAt: null }),
  ])],
});
const values = (sets: { weightKg: number | null; reps: number | null }[]) => sets.map((s) => [s.weightKg, s.reps]);

describe('avvio', () => {
  test('propone i valori della volta precedente, da confermare', () => {
    const w = startWorkout({ template: aTemplate('squat', { sets: 3 }), history: [lastTime], bodyweightKg: 80, now: NOW });
    expect(w).toMatchObject({ startedAt: NOW, endedAt: null, bodyweightKg: 80, name: 'Scheda', rest: null });
    expect(values(w.exercises[0]!.sets)).toEqual([[90, 5], [90, 5], [92.5, 4]]);
    expect(w.exercises[0]!.sets.every((s) => s.completedAt === null && s.rpe === null)).toBe(true);
  });
  test('le serie in più copiano l’ultima', () => {
    const w = startWorkout({ template: aTemplate('squat', { sets: 4 }), history: [lastTime], bodyweightKg: null, now: NOW });
    expect(values(w.exercises[0]!.sets)[3]).toEqual([92.5, 4]);
  });
  test('ripropone anche back-off e cedimento, con il loro peso', () => {
    const before = aWorkout({ exercises: [aWorkoutExercise('panca', [
      aSet({ weightKg: 100, reps: 1 }), aSet({ kind: 'backoff', weightKg: 80, reps: 5 }), aSet({ kind: 'failure', weightKg: 70, reps: 12 })])] });
    const w = startWorkout({ template: aTemplate('panca', { sets: 3 }), history: [before], bodyweightKg: null, now: NOW });
    expect(w.exercises[0]!.sets.map((s) => [s.kind, s.weightKg])).toEqual([['normal', 100], ['backoff', 80], ['failure', 70]]);
  });
  test('senza storico i valori sono vuoti', () => {
    const w = startWorkout({ template: aTemplate('squat', { sets: 2 }), history: [], bodyweightKg: null, now: NOW });
    expect(values(w.exercises[0]!.sets)).toEqual([[null, null], [null, null]]);
  });
  test('si può partire senza scheda', () => {
    expect(startWorkout({ template: null, history: [], bodyweightKg: null, now: NOW })).toMatchObject({ templateId: null, exercises: [] });
  });
});

describe('volta precedente', () => {
  test('usa l’ultima sessione con serie confermate, anche se lo storico è in disordine', () => {
    const older = aWorkout({ startedAt: 100, exercises: [aWorkoutExercise('squat', [aSet({ weightKg: 50, reps: 5 })])] });
    const emptyNewer = aWorkout({ startedAt: 900, exercises: [aWorkoutExercise('squat', [aSet({ completedAt: null })])] });
    expect(previousSets([older, emptyNewer, lastTime], 'squat').map((s) => s.weightKg)).toEqual([60, 90, 90, 92.5]);
    expect(previousSets([lastTime], 'panca-piana')).toEqual([]);
  });
  test('abbina le serie per posizione tra quelle dello stesso tipo', () => {
    const prev = [aSet({ kind: 'warmup', weightKg: 60 }), aSet({ weightKg: 100 }), aSet({ kind: 'backoff', weightKg: 80 })];
    const now = [aSet({ weightKg: 1 }), aSet({ kind: 'backoff' }), aSet({ kind: 'warmup' }), aSet({ kind: 'warmup' })];
    expect(now.map((_, i) => matchPrevious(prev, now, i)?.weightKg)).toEqual([100, 80, 60, undefined]);
  });
});

describe('modifica della sessione', () => {
  const base = aWorkout({ endedAt: null, exercises: [aWorkoutExercise('squat', [aSet({ id: 'a', completedAt: null, weightKg: 90, reps: 5 })])] });
  test('aggiunge un esercizio con le serie della volta precedente, riscaldamento escluso', () => {
    const w = addExercise(aWorkout({ endedAt: null }), 'squat', [lastTime]);
    expect(values(w.exercises[0]!.sets)).toEqual([[90, 5], [90, 5], [92.5, 4]]);
    expect(addExercise(w, 'stacco', []).exercises[1]!.sets).toHaveLength(3);
  });
  test('modifica una serie senza toccare l’originale', () => {
    expect(updateSet(base, 'a', { weightKg: 95 }).exercises[0]!.sets[0]!.weightKg).toBe(95);
    expect(base.exercises[0]!.sets[0]!.weightKg).toBe(90);
  });
  test('la nuova serie copia l’ultima e va confermata', () => {
    const w = addSet(confirmSet(base, 'a', 90, NOW), base.exercises[0]!.id);
    expect(w.exercises[0]!.sets[1]).toMatchObject({ weightKg: 90, reps: 5, rpe: null, completedAt: null, restTakenSeconds: null });
    expect(w.exercises[0]!.sets[1]!.id).not.toBe('a');
  });
  test('il riscaldamento va in testa e sostituisce quello non ancora fatto', () => {
    const once = addWarmup(base, base.exercises[0]!.id, [{ weightKg: 20, reps: 10 }]);
    const twice = addWarmup(once, base.exercises[0]!.id, [{ weightKg: 40, reps: 5 }]);
    expect(twice.exercises[0]!.sets.map((s) => [s.kind, s.weightKg])).toEqual([['warmup', 40], ['normal', 90]]);
  });
  test('togliendo una serie o un esercizio il suo recupero si ferma', () => {
    const resting = confirmSet(base, 'a', 90, NOW);
    expect(removeSet(resting, 'a')).toMatchObject({ rest: null, exercises: [{ sets: [] }] });
    expect(removeWorkoutExercise(resting, base.exercises[0]!.id)).toMatchObject({ rest: null, exercises: [] });
  });
});

describe('conferma', () => {
  const two = aWorkout({ endedAt: null, exercises: [aWorkoutExercise('squat', [aSet({ id: 'a', completedAt: null }), aSet({ id: 'b', completedAt: null })])] });
  const find = (w: typeof two, id: string) => w.exercises.flatMap((e) => e.sets).find((s) => s.id === id)!;

  test('segna la serie e avvia il recupero', () => {
    const w = confirmSet(two, 'a', 180, NOW);
    expect(find(w, 'a').completedAt).toBe(NOW);
    expect(w.rest).toEqual({ setId: 'a', startedAt: NOW, endsAt: NOW + 180_000 });
  });
  test('un doppio tocco non cambia nulla', () => {
    const w = confirmSet(two, 'a', 180, NOW);
    expect(confirmSet(w, 'a', 180, NOW + 300)).toBe(w);
  });
  test('la serie successiva registra il recupero reale della precedente', () => {
    const w = confirmSet(confirmSet(two, 'a', 180, NOW), 'b', 180, NOW + 200_400);
    expect(find(w, 'a').restTakenSeconds).toBe(200);
  });
  test('annullare la conferma ferma solo il recupero di quella serie', () => {
    const w = confirmSet(confirmSet(two, 'a', 180, NOW), 'b', 180, NOW + 200_000);
    expect(unconfirmSet(w, 'b')).toMatchObject({ rest: null });
    expect(find(unconfirmSet(w, 'b'), 'b').completedAt).toBeNull();
    expect(unconfirmSet(w, 'a').rest).toEqual(w.rest);
  });
  test('in superserie il recupero parte dopo l’ultimo esercizio del giro', () => {
    const t = aTarget({ superset: 'A' });
    const w = aWorkout({ endedAt: null, exercises: [
      aWorkoutExercise('trazioni', [aSet({ id: 'a1', completedAt: null }), aSet({ id: 'a2', completedAt: null })], t),
      aWorkoutExercise('piegamenti', [aSet({ id: 'b1', completedAt: null })], t),
      aWorkoutExercise('squat', [aSet({ id: 'c1', completedAt: null })]),
    ] });
    const first = confirmSet(w, 'a1', 90, NOW);
    expect(first.rest).toBeNull();
    const second = confirmSet(first, 'b1', 90, NOW + 30_000);
    expect(second.rest?.setId).toBe('b1');
    expect(confirmSet(second, 'a2', 90, NOW + 60_000).rest?.setId).toBe('a2');
  });
  test('in superserie il riscaldamento non sfasa i giri', () => {
    const t = aTarget({ superset: 'A' });
    const w = aWorkout({ endedAt: null, exercises: [
      aWorkoutExercise('panca', [aSet({ kind: 'warmup' }), aSet({ id: 'a1', completedAt: null })], t),
      aWorkoutExercise('rematore', [aSet({ id: 'b1', completedAt: null })], t),
    ] });
    expect(confirmSet(w, 'a1', 90, NOW).rest).toBeNull();
  });
});

describe('fine', () => {
  test('tiene solo ciò che è stato confermato', () => {
    const w = aWorkout({ endedAt: null, rest: { setId: 'a', startedAt: 1, endsAt: 2 }, exercises: [
      aWorkoutExercise('squat', [aSet({ id: 'a' }), aSet({ completedAt: null })]),
      aWorkoutExercise('stacco', [aSet({ completedAt: null })]),
    ] });
    const done = finishWorkout(w, NOW)!;
    expect(done).toMatchObject({ endedAt: NOW, rest: null });
    expect(done.exercises.map((e) => [e.exerciseId, e.sets.length])).toEqual([['squat', 1]]);
  });
  test('senza serie confermate non c’è nulla da salvare', () => {
    expect(finishWorkout(aWorkout({ endedAt: null, exercises: [aWorkoutExercise('squat', [aSet({ completedAt: null })])] }), NOW)).toBeNull();
  });
});
