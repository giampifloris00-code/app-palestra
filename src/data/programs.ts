import type { Discipline } from '../domain/types';
import { slug } from './exercises';

export type Level = 'Principiante' | 'Intermedio' | 'Avanzato';

export interface ProgramRow {
  exerciseId: string;
  sets: number;
  min: number;
  max: number;
  rpe: number | null;
  restSeconds: number;
  note: string;
}
export interface ProgramDay { name: string; rows: ProgramRow[] }
export interface Program {
  id: string;
  name: string;
  discipline: Exclude<Discipline, 'accessori'>;
  level: Level;
  goal: string;
  /** Per chi è e che cosa serve saper fare prima di iniziare. */
  who: string;
  progress: string;
  evidence: EvidenceId[];
  days: ProgramDay[];
}

/** Solo risultati letti nel riassunto dello studio: qui non si aggiungono numeri a memoria. */
export const EVIDENCE = {
  carichi: {
    finding: 'Per alzare di più su una ripetizione servono carichi pesanti. Per la massa, carichi leggeri e pesanti danno risultati simili se le serie arrivano al cedimento.',
    source: 'Schoenfeld e altri, 2017, 21 studi', url: 'https://pubmed.ncbi.nlm.nih.gov/28834797/',
  },
  volume: {
    finding: 'Più serie a settimana portano più forza e più massa, ma ogni serie in più rende sempre meno, soprattutto per la forza. Allenare un’alzata più volte a settimana aiuta la forza.',
    source: 'Pelland e altri, 2025, Sports Medicine', url: 'https://doi.org/10.1007/s40279-025-02344-w',
  },
  cedimento: {
    finding: 'Per la forza conta poco quanto ci si avvicina al cedimento. Per la massa rende di più finire le serie vicino al limite.',
    source: 'Robinson e altri, 2024, Sports Medicine', url: 'https://doi.org/10.1007/s40279-024-02069-2',
  },
  varieta: {
    finding: 'A parità di lavoro, variare carichi e ripetizioni nel programma aumenta il massimale più che tenerli sempre uguali. Per la massa non cambia.',
    source: 'Moesgaard e altri, 2022, Sports Medicine', url: 'https://pubmed.ncbi.nlm.nih.gov/35044672/',
  },
  minimo: {
    finding: 'A chi fa powerlifting possono bastare 3–6 serie a settimana per alzata, da 1–5 ripetizioni sopra l’80% del massimale a RPE 7,5–9,5, per migliorare in 6–12 settimane.',
    source: 'Androulakis-Korakakis e altri, 2021', url: 'https://pubmed.ncbi.nlm.nih.gov/34527944/',
  },
  recuperi: {
    finding: 'Per la massa non si vedono differenze importanti oltre i 90 secondi di recupero. Per la forza gli studi non sono d’accordo: i 3 minuti sono una scelta prudente per tenere alti i carichi.',
    source: 'Singer e altri, 2024', url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11349676/',
  },
  corpolibero: {
    finding: 'In 4 settimane, passare a varianti di piegamenti sempre più difficili ha aumentato il massimale di panca, come ha fatto la panca stessa.',
    source: 'Kotarsky e altri, 2018, 23 uomini', url: 'https://pubmed.ncbi.nlm.nih.gov/29466268/',
  },
  isometria: {
    finding: 'Per la forza nelle tenute si consigliano sforzi intensi e brevi, per 30–90 secondi totali a seduta, nella posizione che si vuole migliorare.',
    source: 'Lum e Barbosa, 2019, rassegna', url: 'https://www.bisp-surf.de/Record/PU201907005018',
  },
  linee: {
    finding: 'Le linee guida americane consigliano di allenare tutti i grandi gruppi muscolari almeno due volte a settimana. Costanza e semplicità contano più di un programma complicato.',
    source: 'American College of Sports Medicine, 2026', url: 'https://acsm.org/resistance-training-guidelines-update-2026/',
  },
  streetlifting: {
    finding: 'Sullo streetlifting gli studi diretti sono ancora pochissimi: qui si applicano i principi validi per la forza in generale.',
    source: 'Stranieri e altri, 2026, Nutrients', url: 'https://pubmed.ncbi.nlm.nih.gov/41515221/',
  },
} as const satisfies Record<string, { finding: string; source: string; url: string }>;
export type EvidenceId = keyof typeof EVIDENCE;

/** Righe: `Esercizio | serie | min-max | RPE o – | recupero in secondi | nota`. */
function day(name: string, rows: string): ProgramDay {
  return {
    name,
    rows: rows.trim().split('\n').map((line) => {
      const [exercise, sets, range, rpe, rest, note] = line.split('|').map((x) => x.trim()) as [string, string, string, string, string, string?];
      const [min, max] = range.split('-').map(Number) as [number, number];
      return { exerciseId: slug(exercise), sets: Number(sets), min, max, rpe: rpe === '–' ? null : Number(rpe), restSeconds: Number(rest), note: note ?? '' };
    }),
  };
}

const WEIGHTS = 'Scegli un peso che ti lasci nell’RPE indicato e segna l’RPE di ogni serie. Quando tutte le serie arrivano al numero più alto senza superarlo, l’app ti propone il peso successivo. Negli esercizi senza RPE fermati 1–2 ripetizioni prima del limite.';
const BODYWEIGHT = 'Fermati 1–2 ripetizioni prima del limite. Quando tutte le serie arrivano al numero più alto, passa a una variante più difficile: nella scheda togli l’esercizio e aggiungi il successivo.';

export const PROGRAMS: Program[] = [
  {
    id: 'sbd-base', name: 'SBD base', discipline: 'sbd', level: 'Principiante',
    goal: 'Imparare squat, panca e stacco e salire di peso con regolarità.',
    who: 'Per chi ha meno di un anno di allenamento costante sulle tre alzate. Fai i tre giorni non consecutivi.',
    progress: WEIGHTS, evidence: ['carichi', 'volume', 'cedimento', 'linee'],
    days: [
      day('Squat e panca', `
        Squat | 3 | 4-6 | 7.5 | 180
        Panca piana | 3 | 4-6 | 7.5 | 180
        Rematore con manubrio | 3 | 8-12 | – | 120
        Plank | 3 | 30-60 | – | 60`),
      day('Stacco e panca', `
        Stacco | 3 | 3-5 | 7.5 | 180
        Panca piana | 3 | 4-6 | 7.5 | 180
        Lat machine | 3 | 8-12 | – | 120
        Leg press | 3 | 8-12 | – | 120`),
      day('Completo', `
        Squat | 3 | 4-6 | 7.5 | 180
        Panca piana | 3 | 4-6 | 7.5 | 180
        Stacco rumeno | 3 | 6-10 | – | 120
        Pulley basso | 3 | 8-12 | – | 120`),
    ],
  },
  {
    id: 'sbd-dose-minima', name: 'SBD dose minima', discipline: 'sbd', level: 'Intermedio',
    goal: 'Continuare a migliorare con il minor tempo possibile.',
    who: 'Per chi conosce già le tre alzate e ha solo due giorni a settimana. È il minimo che funziona, non il massimo: con più tempo rende di più “SBD intermedio”.',
    progress: WEIGHTS, evidence: ['minimo', 'carichi', 'volume'],
    days: [
      day('Squat e panca', `
        Squat | 4 | 2-4 | 8.5 | 180
        Panca piana | 3 | 2-4 | 8.5 | 180
        Pulley basso | 3 | 8-12 | – | 90`),
      day('Stacco e panca', `
        Stacco | 3 | 2-4 | 8.5 | 180
        Panca piana | 3 | 2-4 | 8.5 | 180
        Lat machine | 3 | 8-12 | – | 90`),
    ],
  },
  {
    id: 'sbd-intermedio', name: 'SBD intermedio', discipline: 'sbd', level: 'Intermedio',
    goal: 'Alzare i massimali con un giorno pesante e uno più leggero per ogni alzata.',
    who: 'Per chi si allena da almeno un anno e non riesce più ad aumentare a ogni seduta. Lascia un giorno libero a metà settimana.',
    progress: WEIGHTS, evidence: ['volume', 'varieta', 'carichi', 'cedimento', 'recuperi'],
    days: [
      day('Squat e panca pesanti', `
        Squat | 4 | 3-5 | 8 | 180
        Panca piana | 4 | 3-5 | 8 | 180
        Rematore con bilanciere | 3 | 6-10 | – | 120
        Leg press | 3 | 8-12 | – | 120`),
      day('Stacco e panca volume', `
        Stacco | 4 | 2-4 | 8 | 180
        Panca stretta | 3 | 6-8 | 8 | 150
        Lat machine | 3 | 8-12 | – | 120
        Crunch ai cavi | 3 | 10-15 | – | 90`),
      day('Panca con fermo e squat leggero', `
        Panca con fermo | 4 | 4-6 | 8 | 180 | Fermo di 1–2 secondi al petto
        Squat con fermo | 3 | 4-6 | 7.5 | 180 | Fermo di 2 secondi in basso
        Alzate laterali | 3 | 12-20 | – | 90
        Curl con manubri | 3 | 8-12 | – | 90`),
      day('Richiamo stacco e schiena', `
        Stacco rumeno | 3 | 6-8 | 8 | 150
        Squat bulgaro | 3 | 8-10 | – | 120
        Panca inclinata con manubri | 3 | 8-12 | – | 120
        Pulley basso | 3 | 8-12 | – | 120`),
    ],
  },
  {
    id: 'sbd-avanzato', name: 'SBD avanzato', discipline: 'sbd', level: 'Avanzato',
    goal: 'Più lavoro specifico sulle tre alzate, distribuito su cinque giorni.',
    who: 'Per chi ha anni di esperienza, recupera bene e ha già smesso di migliorare con quattro giorni. Se dormi poco o sei a dieta stretta scegli quella intermedia.',
    progress: WEIGHTS, evidence: ['volume', 'varieta', 'carichi', 'cedimento', 'recuperi'],
    days: [
      day('Squat pesante', `
        Squat | 5 | 2-4 | 8.5 | 210
        Panca con fermo | 4 | 4-6 | 8 | 180 | Fermo di 1–2 secondi al petto
        Rematore al petto con supporto | 3 | 8-12 | – | 120`),
      day('Panca pesante', `
        Panca piana | 5 | 2-4 | 8.5 | 210
        Stacco rumeno | 3 | 6-8 | 8 | 150
        Lat machine | 3 | 8-12 | – | 120
        Push down ai cavi | 3 | 10-15 | – | 90`),
      day('Stacco pesante', `
        Stacco | 4 | 2-4 | 8.5 | 210
        Larsen press | 3 | 6-8 | 8 | 150
        Crunch ai cavi | 3 | 10-15 | – | 90`),
      day('Squat e panca volume', `
        Squat con fermo | 4 | 4-6 | 8 | 180 | Fermo di 2 secondi in basso
        Panca stretta | 3 | 6-8 | 8 | 150
        Leg curl seduto | 3 | 8-12 | – | 90
        Alzate laterali | 3 | 12-20 | – | 90`),
      day('Tecnica stacco e schiena', `
        Stacco con fermo | 3 | 3-5 | 7.5 | 180 | Fermo di 1–2 secondi sotto il ginocchio
        Leg press | 3 | 8-12 | – | 120
        Pulley basso | 3 | 8-12 | – | 120
        Curl con manubri | 3 | 8-12 | – | 90`),
    ],
  },

  {
    id: 'streetlifting-base', name: 'Streetlifting base', discipline: 'streetlifting', level: 'Principiante',
    goal: 'Iniziare con la zavorra su trazioni, dip e squat e costruire la tirata per il muscle-up.',
    who: 'Serve saper fare almeno 8 trazioni e 10 dip a corpo libero, puliti. Se non ci arrivi parti da “Calisthenics base”.',
    progress: WEIGHTS, evidence: ['streetlifting', 'carichi', 'volume', 'linee'],
    days: [
      day('Trazioni e squat', `
        Trazioni zavorrate | 3 | 4-6 | 7.5 | 180
        Squat | 3 | 4-6 | 7.5 | 180
        Piegamenti | 3 | 10-20 | – | 90
        Hollow body hold | 3 | 20-40 | – | 60`),
      day('Dip e potenza', `
        Trazioni esplosive | 4 | 3-5 | – | 150 | Più in alto e più veloce che puoi
        Dip zavorrati | 3 | 4-6 | 7.5 | 180
        Stacco rumeno | 3 | 6-10 | – | 120
        Face pull | 3 | 12-20 | – | 90`),
      day('Completo', `
        Trazioni zavorrate | 3 | 4-6 | 7.5 | 180
        Dip zavorrati | 3 | 4-6 | 7.5 | 180
        Squat | 3 | 4-6 | 7.5 | 180
        Leg raises alla sbarra | 3 | 6-12 | – | 90`),
    ],
  },
  {
    id: 'streetlifting-intermedio', name: 'Streetlifting intermedio', discipline: 'streetlifting', level: 'Intermedio',
    goal: 'Alzare le quattro alzate di gara: muscle-up, trazioni, dip e squat.',
    who: 'Serve saper fare almeno 3 muscle-up puliti e usare già la zavorra su trazioni e dip. Lascia un giorno libero a metà settimana.',
    progress: WEIGHTS, evidence: ['streetlifting', 'volume', 'varieta', 'carichi', 'recuperi'],
    days: [
      day('Muscle-up e dip pesanti', `
        Muscle-up zavorrato | 4 | 2-3 | 8 | 180 | Se non sei ancora pronto per la zavorra lascia 0 kg
        Dip zavorrati | 4 | 3-5 | 8 | 180
        Lento con manubri | 3 | 8-10 | – | 120
        Estensioni sopra la testa ai cavi | 3 | 10-15 | – | 90`),
      day('Trazioni e squat pesanti', `
        Trazioni zavorrate | 4 | 3-5 | 8 | 180
        Squat | 4 | 3-5 | 8 | 180
        Rematore al petto con supporto | 3 | 8-12 | – | 120
        Leg curl sdraiato | 3 | 8-12 | – | 90`),
      day('Tecnica muscle-up e dip volume', `
        Muscle-up | 4 | 2-4 | – | 150 | Cura la tecnica, fermati quando rallenti
        Dip zavorrati con fermo | 3 | 5-7 | 8 | 150 | Fermo di 1 secondo in basso
        Panca con manubri | 3 | 8-12 | – | 120
        Alzate laterali | 3 | 12-20 | – | 90`),
      day('Trazioni e squat volume', `
        Trazioni zavorrate con fermo | 3 | 5-7 | 8 | 150 | Fermo di 1 secondo in alto
        Squat con fermo | 3 | 4-6 | 7.5 | 180 | Fermo di 2 secondi in basso
        Lat machine | 3 | 8-12 | – | 120
        Leg raises alla sbarra | 3 | 6-12 | – | 90`),
    ],
  },
  {
    id: 'streetlifting-avanzato', name: 'Streetlifting avanzato', discipline: 'streetlifting', level: 'Avanzato',
    goal: 'Cinque giorni con un’alzata di gara al centro di ognuno.',
    who: 'Per chi fa già muscle-up zavorrati e ha anni di esperienza. Se gomiti o spalle danno fastidio, torna alla scheda intermedia.',
    progress: WEIGHTS, evidence: ['streetlifting', 'volume', 'varieta', 'carichi', 'recuperi'],
    days: [
      day('Muscle-up e dip pesanti', `
        Muscle-up zavorrato | 5 | 1-3 | 8.5 | 210
        Dip zavorrati | 5 | 2-4 | 8.5 | 210
        Estensioni sopra la testa ai cavi | 3 | 10-15 | – | 90`),
      day('Trazioni pesanti', `
        Trazioni zavorrate | 5 | 2-4 | 8.5 | 210
        Rematore al petto con supporto | 3 | 8-12 | – | 120
        Curl a martello | 3 | 8-12 | – | 90
        Face pull | 3 | 12-20 | – | 90`),
      day('Squat pesante', `
        Squat | 5 | 2-4 | 8.5 | 210
        Stacco rumeno | 3 | 6-8 | 8 | 150
        Leg raises alla sbarra | 3 | 6-12 | – | 90`),
      day('Potenza e dip volume', `
        Trazioni esplosive zavorrate | 4 | 2-4 | 7.5 | 180 | Ogni ripetizione veloce
        Dip zavorrati con fermo | 4 | 5-7 | 8 | 150 | Fermo di 1 secondo in basso
        Panca inclinata con manubri | 3 | 8-12 | – | 120
        Alzate laterali | 3 | 12-20 | – | 90`),
      day('Trazioni e squat volume', `
        Trazioni zavorrate con fermo | 4 | 5-7 | 8 | 150 | Fermo di 1 secondo in alto
        Squat con fermo | 3 | 4-6 | 8 | 180 | Fermo di 2 secondi in basso
        Leg curl seduto | 3 | 8-12 | – | 90
        Curl con manubri | 3 | 8-12 | – | 90`),
    ],
  },

  {
    id: 'calisthenics-base', name: 'Calisthenics base', discipline: 'calisthenics', level: 'Principiante',
    goal: 'Costruire la forza per le prime trazioni e i primi dip.',
    who: 'Non serve saper fare trazioni. Bastano una sbarra bassa o anelli, una sbarra alta e due panche. Fai i tre giorni non consecutivi.',
    progress: `${BODYWEIGHT} Per esempio: piegamenti inclinati, poi normali, poi diamante; trazioni australiane, poi trazioni.`,
    evidence: ['corpolibero', 'linee', 'volume', 'cedimento'],
    days: [
      day('Completo 1', `
        Trazioni australiane | 4 | 6-12 | – | 120
        Piegamenti | 4 | 6-12 | – | 120
        Squat a corpo libero | 3 | 12-20 | – | 90
        Plank | 3 | 20-45 | – | 60`),
      day('Completo 2', `
        Trazioni australiane | 4 | 6-12 | – | 120
        Dip tra panche | 3 | 6-12 | – | 120
        Pistol squat su box | 3 | 5-8 | – | 120 | Per gamba
        Sospensione alla sbarra | 3 | 20-40 | – | 90`),
      day('Completo 3', `
        Trazioni australiane | 4 | 6-12 | – | 120
        Piegamenti | 4 | 6-12 | – | 120
        Squat a corpo libero | 3 | 12-20 | – | 90
        Knee raises alla sbarra | 3 | 6-12 | – | 90`),
    ],
  },
  {
    id: 'calisthenics-forza', name: 'Calisthenics forza', discipline: 'calisthenics', level: 'Intermedio',
    goal: 'Più forza in trazioni, dip, piegamenti e gambe, senza pesi.',
    who: 'Serve saper fare almeno 5 trazioni e 8 dip. Lascia un giorno libero a metà settimana.',
    progress: `${BODYWEIGHT} Quando trazioni e dip diventano facili puoi anche passare a quelli zavorrati.`,
    evidence: ['corpolibero', 'volume', 'cedimento', 'recuperi'],
    days: [
      day('Spinta e gambe', `
        Dip alle parallele | 4 | 5-10 | – | 150
        Pike push-up | 3 | 5-8 | – | 120
        Pistol squat assistito | 4 | 5-8 | – | 120 | Per gamba
        L-sit a gambe raccolte | 3 | 10-20 | – | 90`),
      day('Trazione', `
        Trazioni | 4 | 4-8 | – | 150
        Trazioni esplosive | 3 | 3-5 | – | 150 | Più in alto e più veloce che puoi
        Trazioni australiane | 3 | 8-12 | – | 90
        Hollow body hold | 3 | 20-40 | – | 60`),
      day('Gambe e verticale', `
        Verticale al muro petto al muro | 3 | 20-40 | – | 120
        Shrimp squat | 3 | 5-8 | – | 120 | Per gamba
        Nordic curl | 3 | 3-6 | – | 150 | Scendi più lento che puoi
        Leg raises alla sbarra | 3 | 6-12 | – | 90`),
      day('Completo', `
        Trazioni | 4 | 4-8 | – | 150
        Dip alle parallele | 4 | 5-10 | – | 150
        Piegamenti pseudo planche | 3 | 6-10 | – | 120
        Pistol squat assistito | 4 | 5-8 | – | 120 | Per gamba`),
    ],
  },
  {
    id: 'calisthenics-muscle-up', name: 'Primo muscle-up', discipline: 'calisthenics', level: 'Intermedio',
    goal: 'Arrivare al primo muscle-up pulito.',
    who: 'Serve saper fare almeno 8 trazioni e 10 dip. Ti servono una sbarra alta e un elastico.',
    progress: 'Cura altezza e velocità della tirata: fermati quando rallenti. Usa elastici via via più leggeri. Quando porti la sbarra al petto per 4 ripetizioni in tutte le serie, prova il muscle-up intero da riposato.',
    evidence: ['volume', 'carichi', 'cedimento', 'linee'],
    days: [
      day('Tirata alta', `
        Trazioni alte al petto | 5 | 2-4 | – | 180 | Porta la sbarra il più in basso possibile sul petto
        Muscle-up con elastico | 4 | 2-4 | – | 180
        Dip alla sbarra | 3 | 5-8 | – | 120
        Pistol squat assistito | 3 | 5-8 | – | 120 | Per gamba`),
      day('Forza', `
        Trazioni | 4 | 5-8 | – | 150
        Dip alle parallele | 4 | 6-10 | – | 150
        Nordic curl | 3 | 3-6 | – | 150 | Scendi più lento che puoi
        Hollow body hold | 3 | 20-40 | – | 60`),
      day('Transizione', `
        Muscle-up negativo | 4 | 2-3 | – | 180 | Scendi lento nel passaggio tra dip e trazione
        Trazioni esplosive | 4 | 3-5 | – | 150 | Più in alto e più veloce che puoi
        Dip alla sbarra | 3 | 5-8 | – | 120
        Pistol squat assistito | 3 | 5-8 | – | 120 | Per gamba`),
    ],
  },
  {
    id: 'calisthenics-skill', name: 'Planche e front lever', discipline: 'calisthenics', level: 'Avanzato',
    goal: 'Avanzare nelle due skill di tenuta senza perdere forza nelle ripetizioni.',
    who: 'Serve tenere almeno 6 secondi il tuck planche e il tuck front lever. Se sei più avanti, nella scheda sostituisci la tenuta con il tuo livello. Se polsi o gomiti fanno male, fermati.',
    progress: 'Quando tieni 12 secondi in tutte le serie passa al livello successivo della skill: nella scheda togli la tenuta e aggiungi la nuova. Nelle ripetizioni fermati 1–2 prima del limite. Sulle skill non ci sono confronti scientifici tra programmi: i tempi di tenuta seguono gli studi sull’allenamento isometrico.',
    evidence: ['isometria', 'corpolibero', 'volume', 'recuperi'],
    days: [
      day('Planche', `
        Tuck planche | 5 | 6-12 | – | 180
        Piegamenti pseudo planche | 4 | 5-8 | – | 150
        Dip alle parallele | 3 | 6-10 | – | 120
        Pistol squat | 3 | 4-8 | – | 120 | Per gamba`),
      day('Front lever', `
        Tuck front lever | 5 | 6-12 | – | 180
        Trazioni in tuck front lever | 4 | 4-8 | – | 150
        Trazioni | 3 | 5-8 | – | 150
        L-sit | 3 | 10-20 | – | 90`),
      day('Planche e verticale', `
        Planche lean | 4 | 10-20 | – | 150
        Piegamenti in verticale al muro | 3 | 3-6 | – | 150 | Se non ci riesci usa i pike push-up rialzati
        Verticale al muro petto al muro | 3 | 20-40 | – | 120
        Nordic curl | 3 | 3-6 | – | 150 | Scendi più lento che puoi`),
      day('Front lever e gambe', `
        Tuck front lever | 5 | 6-12 | – | 180
        Front lever raises | 3 | 3-6 | – | 150
        Dip alle parallele | 3 | 6-10 | – | 120
        Pistol squat | 3 | 4-8 | – | 120 | Per gamba`),
    ],
  },
];
