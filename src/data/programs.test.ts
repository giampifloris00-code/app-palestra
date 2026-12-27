import { describe, expect, test } from 'vitest';
import type { Muscle } from '../domain/types';
import { EXERCISES } from './exercises';
import { EVIDENCE, PROGRAMS, type Program, type ProgramRow } from './programs';

const byId = new Map(EXERCISES.map((e) => [e.id, e]));
const rows = (p: Program) => p.days.flatMap((d) => d.rows);
const holds = (r: ProgramRow) => byId.get(r.exerciseId)!.measure === 'hold_seconds';
const works = (r: ProgramRow, m: Muscle) => { const e = byId.get(r.exerciseId)!; return e.primary.includes(m) ? 1 : e.secondary.includes(m) ? 0.5 : 0; };
const weeklySets = (p: Program, m: Muscle) => rows(p).reduce((sum, r) => sum + r.sets * works(r, m), 0);

test('ogni disciplina ha schede dal principiante in su, con id e nomi unici', () => {
  for (const d of ['sbd', 'streetlifting', 'calisthenics'] as const) {
    const mine = PROGRAMS.filter((p) => p.discipline === d);
    expect(mine.length, d).toBeGreaterThanOrEqual(3);
    expect(mine.map((p) => p.level), d).toEqual(expect.arrayContaining(['Principiante', 'Intermedio']));
  }
  expect(new Set(PROGRAMS.map((p) => p.id)).size).toBe(PROGRAMS.length);
  expect(new Set(PROGRAMS.map((p) => p.name)).size).toBe(PROGRAMS.length);
});

describe.each(PROGRAMS.map((p) => [p.name, p] as const))('%s', (_, p) => {
  test('usa esercizi del catalogo, con serie e recuperi sensati', () => {
    for (const r of rows(p)) {
      expect(byId.has(r.exerciseId), r.exerciseId).toBe(true);
      expect(r.min, r.exerciseId).toBeLessThanOrEqual(r.max);
      expect(r.sets, r.exerciseId).toBeGreaterThanOrEqual(2);
      expect(r.sets, r.exerciseId).toBeLessThanOrEqual(5);
      expect(r.restSeconds, r.exerciseId).toBeGreaterThanOrEqual(60);
      expect(r.max, r.exerciseId).toBeLessThanOrEqual(holds(r) ? 60 : 20);
    }
    for (const d of p.days) expect(new Set(d.rows.map((r) => r.exerciseId)).size, d.name).toBe(d.rows.length);
  });

  // L'app ricorda l'ultima volta per esercizio: due obiettivi diversi darebbero carichi sbagliati.
  test('lo stesso esercizio ha sempre lo stesso obiettivo', () => {
    const seen = new Map<string, string>();
    for (const { exerciseId, ...target } of rows(p)) {
      const text = JSON.stringify(target);
      expect(seen.get(exerciseId) ?? text, exerciseId).toBe(text);
      seen.set(exerciseId, text);
    }
  });

  test('spiega per chi è, come progredire e su quali studi si basa', () => {
    expect(p.who.length).toBeGreaterThan(20);
    expect(p.progress.length).toBeGreaterThan(20);
    expect(p.evidence.length).toBeGreaterThanOrEqual(2);
    for (const k of p.evidence) expect(EVIDENCE[k], k).toBeDefined();
  });

  test.skipIf(p.id === 'sbd-dose-minima')('petto, dorso e gambe almeno due giorni a settimana, con un volume utile e non eccessivo', () => {
    for (const m of ['petto', 'dorso', 'quadricipiti'] as const) {
      expect(p.days.filter((d) => d.rows.some((r) => works(r, m) > 0)).length, m).toBeGreaterThanOrEqual(2);
      expect(weeklySets(p, m), m).toBeGreaterThanOrEqual(6);
      expect(weeklySets(p, m), m).toBeLessThanOrEqual(26);
    }
  });
});

test('la dose minima rispetta lo studio: 3–6 serie a settimana per alzata, 1–5 ripetizioni, RPE 7,5–9,5', () => {
  const p = PROGRAMS.find((x) => x.id === 'sbd-dose-minima')!;
  for (const id of ['squat', 'panca-piana', 'stacco']) {
    const lift = rows(p).filter((r) => r.exerciseId === id);
    const sets = lift.reduce((n, r) => n + r.sets, 0);
    expect(sets, id).toBeGreaterThanOrEqual(3);
    expect(sets, id).toBeLessThanOrEqual(6);
    for (const r of lift) {
      expect(r.max, id).toBeLessThanOrEqual(5);
      expect(r.rpe, id).toBeGreaterThanOrEqual(7.5);
      expect(r.rpe, id).toBeLessThanOrEqual(9.5);
    }
  }
});

test('le alzate di gara si allenano pesanti e con l’RPE', () => {
  for (const p of PROGRAMS.filter((x) => x.discipline !== 'calisthenics'))
    for (const r of rows(p).filter((x) => ['squat', 'panca-piana', 'stacco', 'trazioni-zavorrate', 'dip-zavorrati', 'muscle-up-zavorrato'].includes(x.exerciseId))) {
      expect(r.max, `${p.name} ${r.exerciseId}`).toBeLessThanOrEqual(6);
      expect(r.rpe, `${p.name} ${r.exerciseId}`).not.toBeNull();
    }
});

test('nelle skill le tenute sommano 30–90 secondi a seduta', () => {
  const skill = /planche|front-lever/;
  for (const r of rows(PROGRAMS.find((p) => p.id === 'calisthenics-skill')!).filter((x) => holds(x) && skill.test(x.exerciseId))) {
    expect(r.sets * r.min, r.exerciseId).toBeGreaterThanOrEqual(30);
    expect(r.sets * r.max, r.exerciseId).toBeLessThanOrEqual(90);
  }
});

test('ogni studio ha titolo, sintesi e un collegamento sicuro', () => {
  for (const e of Object.values(EVIDENCE)) {
    expect(e.finding.length).toBeGreaterThan(20);
    expect(e.source).toMatch(/20\d\d/);
    expect(e.url).toMatch(/^https:\/\//);
  }
});
