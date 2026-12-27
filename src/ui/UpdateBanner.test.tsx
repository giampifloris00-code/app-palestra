// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { db } from '../db/db';
import { saveWorkout } from '../db/repositories';
import { ActiveWorkoutProvider } from '../features/workout/ActiveWorkout';
import { aWorkout } from '../test-utils';
import { UpdateBanner } from './UpdateBanner';

beforeEach(() => db.workouts.clear());
afterEach(cleanup);
const show = (ready: boolean) => render(<ActiveWorkoutProvider><UpdateBanner ready={ready} onUpdate={vi.fn()} /><p>pronto</p></ActiveWorkoutProvider>);

test('propone l’aggiornamento quando c’è', async () => {
  show(true);
  await waitFor(() => screen.getByRole('button', { name: 'Aggiorna' }));
});
test('mai durante una sessione aperta', async () => {
  await saveWorkout(aWorkout({ endedAt: null }));
  show(true);
  await new Promise((r) => setTimeout(r, 100));
  expect(screen.queryByRole('button', { name: 'Aggiorna' })).toBeNull();
});
test('non compare se non c’è nulla da aggiornare', async () => {
  show(false);
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByRole('button', { name: 'Aggiorna' })).toBeNull();
});
