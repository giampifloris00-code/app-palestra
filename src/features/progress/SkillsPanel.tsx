import { useState } from 'react';
import { SKILLS } from '../../data/skills';
import { saveSkill } from '../../db/repositories';
import { skillStatus } from '../../domain/skills';
import type { Skill, SkillProgress } from '../../domain/types';
import { NumberField } from '../../ui/NumberField';
import { guardSave } from '../../ui/saveError';
import { Sheet } from '../../ui/Sheet';
import type { ProgressData } from './useProgressData';

function SkillSheet({ skill, initial, holds, onClose }: { skill: Skill; initial: SkillProgress; holds(level: number): boolean; onClose(): void }) {
  const [progress, setProgress] = useState(initial);
  const change = (p: SkillProgress) => { setProgress(p); guardSave(`skill:${p.skillId}`, () => saveSkill(p)); };
  const level = progress.level;
  const target = progress.targets[level] ?? skill.levels[level]!;
  const setTarget = (patch: { sets?: number; amount?: number }) =>
    change({ ...progress, targets: { ...progress.targets, [level]: { sets: target.sets, amount: target.amount, ...patch } } });
  return (
    <Sheet title={skill.name} onClose={onClose}>
      <label className="field">Livello attuale
        <select value={level} onChange={(e) => change({ ...progress, level: Number(e.target.value) })}>
          {skill.levels.map((l, i) => <option key={l.exerciseId} value={i}>{i + 1}. {l.name}</option>)}
        </select>
      </label>
      <div className="grid2">
        <NumberField key={`s${level}`} label="Serie" integer required min={1} max={20} value={target.sets} onChange={(v) => setTarget({ sets: v! })} />
        <NumberField key={`a${level}`} label={holds(level) ? 'Secondi' : 'Ripetizioni'} integer required min={1} max={600} value={target.amount}
          onChange={(v) => setTarget({ amount: v! })} />
      </div>
      <p className="muted small">Il traguardo va raggiunto in una sola sessione, con l’esercizio “{skill.levels[level]!.name}”.</p>
    </Sheet>
  );
}

export function SkillsPanel({ data }: { data: ProgressData }) {
  const [editing, setEditing] = useState<Skill | null>(null);
  const isHold = (id: string) => data.exercises.find((e) => e.id === id)?.measure === 'hold_seconds';
  const progressOf = (s: Skill): SkillProgress =>
    data.skills.find((p) => p.skillId === s.id) ?? { skillId: s.id, level: 0, targets: {} };

  return (
    <>
      {SKILLS.map((skill) => {
        const progress = progressOf(skill);
        const s = skillStatus(skill, progress, data.workouts, data.exercises);
        const level = skill.levels[s.level]!;
        const unit = isHold(level.exerciseId) ? 's' : 'rip.';
        const next = skill.levels[s.level + 1];
        return (
          <section key={skill.id} className="card" aria-label={skill.name}>
            <header className="card-head">
              <h2>{skill.name}</h2>
              <button type="button" className="icon-btn" aria-label={`Modifica: ${skill.name}`} onClick={() => setEditing(skill)}>⋯</button>
            </header>
            <div className="steps" aria-hidden="true">
              {skill.levels.map((l, i) => <i key={l.exerciseId} data-on={i < s.level || s.completed || undefined} data-now={(i === s.level && !s.completed) || undefined} />)}
            </div>
            <div>
              <p><b>{level.name}</b> <span className="muted">Livello {s.level + 1} di {skill.levels.length}</span></p>
              <p className="muted">Traguardo {s.target.sets} × {s.target.amount} {unit}{s.bestAmount > 0 && ` · Migliore ${s.bestAmount} ${unit}`}</p>
            </div>
            {s.completed && <p className="record">Skill completata</p>}
            {s.canAdvance && next && (
              <button type="button" className="btn primary" onClick={() => guardSave(`skill:${progress.skillId}`, () => saveSkill({ ...progress, level: s.level + 1 }))}>
                Passa a {next.name}
              </button>
            )}
          </section>
        );
      })}
      {editing && (
        <SkillSheet skill={editing} initial={progressOf(editing)} onClose={() => setEditing(null)}
          holds={(i) => isHold(editing.levels[i]!.exerciseId)} />
      )}
    </>
  );
}
