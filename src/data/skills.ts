import type { Skill, SkillLevel } from '../domain/types';
import { EXERCISES, slug } from './exercises';

const measureOf = new Map(EXERCISES.map((e) => [e.id, e.measure]));

/** Ogni livello porta il nome del suo esercizio nel catalogo. */
function skill(id: string, name: string, levels: string[]): Skill {
  return {
    id, name,
    levels: levels.map((level): SkillLevel => {
      const exerciseId = slug(level);
      return { name: level, exerciseId, sets: 3, amount: measureOf.get(exerciseId) === 'hold_seconds' ? 10 : 5 };
    }),
  };
}

export const SKILLS: Skill[] = [
  skill('planche', 'Planche',
    ['Planche lean', 'Tuck planche', 'Advanced tuck planche', 'Straddle planche', 'Full planche']),
  skill('front-lever', 'Front lever',
    ['Tuck front lever', 'Advanced tuck front lever', 'One leg front lever', 'Straddle front lever', 'Full front lever']),
  skill('back-lever', 'Back lever',
    ['Tenuta skin the cat', 'Tuck back lever', 'Advanced tuck back lever', 'Straddle back lever', 'Full back lever']),
  skill('verticale', 'Verticale',
    ['Verticale al muro petto al muro', 'Verticale al muro', 'Verticale libera', 'Verticale libera stretta', 'Verticale a un braccio assistita']),
  skill('piegamenti-in-verticale', 'Piegamenti in verticale',
    ['Pike push-up', 'Pike push-up rialzati', 'Piegamenti in verticale negativi', 'Piegamenti in verticale al muro', 'Piegamenti in verticale liberi']),
  skill('muscle-up', 'Muscle-up',
    ['Trazioni alte al petto', 'Muscle-up con elastico', 'Muscle-up negativo', 'Muscle-up', 'Muscle-up stretto', 'Muscle-up agli anelli']),
  skill('l-sit-v-sit', 'L-sit e V-sit',
    ['L-sit a gambe raccolte', 'L-sit a una gamba', 'L-sit', 'Straddle L-sit', 'V-sit']),
  skill('human-flag', 'Human flag',
    ['Human flag raccolta', 'Human flag avanzata raccolta', 'Human flag a gambe divaricate', 'Human flag completa']),
  skill('trazione-un-braccio', 'Trazione a un braccio',
    ['Trazioni arciere', 'Trazione a un braccio con elastico', 'Trazione negativa a un braccio', 'Trazione a un braccio']),
  skill('pistol-squat', 'Pistol squat',
    ['Pistol squat su box', 'Pistol squat assistito', 'Pistol squat negativo', 'Pistol squat']),
];
