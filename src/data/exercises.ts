import type { Discipline, Exercise, Measure, Muscle } from '../domain/types';

/** L'id nasce dal nome ed è salvato nello storico: non rinominare gli esercizi già pubblicati. */
export function slug(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const M: Record<string, Muscle> = {
  pe: 'petto', do: 'dorso', sp: 'spalle', bi: 'bicipiti', tr: 'tricipiti', av: 'avambracci',
  ad: 'addome', lo: 'lombari', gl: 'glutei', qu: 'quadricipiti', fe: 'femorali', po: 'polpacci',
};
const muscles = (s: string) => s.split(' ').filter(Boolean).map((k) => M[k]!);

/** Righe: `Nome | principali | secondari`. */
function group(disciplines: Discipline[], measure: Measure, rows: string, restSeconds: number | null = null): Exercise[] {
  return rows.trim().split('\n').map((row) => {
    const [name, primary, secondary] = row.split('|').map((x) => x.trim()) as [string, string, string];
    return {
      id: slug(name), name, disciplines, measure, primary: muscles(primary), secondary: muscles(secondary),
      restSeconds, incrementKg: 2.5, custom: false, archived: false,
    };
  });
}

export const EXERCISES: Exercise[] = [
  ...group(['sbd', 'streetlifting'], 'weight_reps', `
    Squat | qu gl | fe lo ad`, 180),
  ...group(['sbd'], 'weight_reps', `
    Panca piana | pe | tr sp
    Stacco | fe gl lo | do qu av`, 180),
  ...group(['streetlifting'], 'added_weight_reps', `
    Muscle-up zavorrato | do pe | tr bi sp av
    Trazioni zavorrate | do | bi av
    Dip zavorrati | pe tr | sp`, 180),

  ...group(['sbd'], 'weight_reps', `
    Squat low bar | gl qu | fe lo
    Squat con fermo | qu gl | fe lo
    Squat tempo | qu gl | fe lo
    Box squat | gl qu | fe lo
    Front squat | qu | gl ad do
    Panca con fermo | pe | tr sp
    Panca stretta | tr | pe sp
    Panca tempo | pe | tr sp
    Spoto press | pe | tr sp
    Panca con board | tr pe | sp
    Larsen press | pe | tr sp
    Stacco sumo | gl qu | fe lo do av
    Stacco dal deficit | fe gl | lo qu do av
    Stacco dai blocchi | gl lo | fe do av
    Stacco con fermo | fe gl | lo do av
    Stacco rumeno | fe gl | lo av
    Good morning | fe lo | gl`),
  ...group(['streetlifting'], 'added_weight_reps', `
    Trazioni supine zavorrate | do bi | av
    Trazioni neutre zavorrate | do | bi av
    Trazioni zavorrate con fermo | do | bi av
    Dip zavorrati con fermo | pe tr | sp
    Dip coreani zavorrati | sp tr | pe
    Trazioni esplosive zavorrate | do | bi av
    Piegamenti zavorrati | pe | tr sp ad`),

  ...group(['calisthenics'], 'hold_seconds', `
    Planche lean | sp | pe tr ad
    Tuck planche | sp | pe tr ad
    Advanced tuck planche | sp | pe tr ad
    Straddle planche | sp | pe tr ad lo
    Full planche | sp | pe tr ad lo gl
    Tuck front lever | do | ad av
    Advanced tuck front lever | do | ad av
    One leg front lever | do | ad av
    Straddle front lever | do | ad av gl
    Full front lever | do | ad av gl
    Skin the cat hold | sp do | av
    Tuck back lever | sp do | bi lo
    Advanced tuck back lever | sp do | bi lo
    Straddle back lever | sp do | bi lo gl
    Full back lever | sp do | bi lo gl
    Verticale al muro petto al muro | sp | tr ad
    Verticale al muro | sp | tr ad
    Verticale libera | sp | tr ad av
    Verticale libera stretta | sp | tr ad av
    Verticale a un braccio assistita | sp | tr ad av
    L-sit a gambe raccolte | ad | tr qu
    L-sit a una gamba | ad | tr qu
    L-sit | ad | tr qu
    Straddle L-sit | ad | tr qu
    V-sit | ad | tr qu
    Human flag raccolta | do ad | sp av
    Human flag avanzata raccolta | do ad | sp av
    Human flag a gambe divaricate | do ad | sp av
    Human flag completa | do ad | sp av gl
    Sospensione alla sbarra | av | do
    Sospensione a un braccio | av | do
    Isometria in trazione | do bi | av
    Isometria a un braccio in trazione | do bi | av
    Plank | ad | sp gl
    Plank laterale | ad | sp gl
    Hollow body hold | ad | qu
    Arch hold | lo gl | fe
    Wall sit | qu | gl
    Tenuta in appoggio alle parallele | tr sp | pe
    Tenuta in appoggio agli anelli | tr sp | pe`),
  ...group(['calisthenics'], 'bodyweight_reps', `
    Trazioni | do | bi av
    Trazioni supine | do bi | av
    Trazioni neutre | do | bi av
    Trazioni australiane | do | bi sp
    Trazioni esplosive | do | bi av
    Trazioni alte al petto | do | bi av
    Trazioni arciere | do | bi av
    Trazioni typewriter | do | bi av
    Trazione a un braccio con elastico | do bi | av
    Trazione negativa a un braccio | do bi | av
    Trazione a un braccio | do bi | av
    Muscle-up con elastico | do pe | tr bi av
    Muscle-up negativo | do pe | tr bi av
    Muscle-up | do pe | tr bi sp av
    Muscle-up stretto | do pe | tr bi sp av
    Muscle-up agli anelli | do pe | tr bi sp av
    Dip alle parallele | pe tr | sp
    Dip alla sbarra | pe tr | sp
    Dip coreani | sp tr | pe
    Dip agli anelli | pe tr | sp
    Dip bulgari agli anelli | pe tr | sp
    Dip tra panche | tr | pe sp
    Piegamenti | pe | tr sp ad
    Piegamenti declinati | pe | sp tr
    Piegamenti inclinati | pe | tr sp
    Piegamenti diamante | tr | pe sp
    Piegamenti arciere | pe | tr sp
    Piegamenti pseudo planche | sp pe | tr ad
    Piegamenti agli anelli | pe | tr sp ad
    Piegamenti a un braccio | pe tr | sp ad
    Pike push-up | sp | tr pe
    Pike push-up rialzati | sp | tr pe
    Piegamenti in verticale negativi | sp | tr
    Piegamenti in verticale al muro | sp tr | ad
    Piegamenti in verticale liberi | sp tr | ad
    Piegamenti in tuck planche | sp pe | tr ad
    Trazioni in tuck front lever | do | bi ad
    Front lever raises | do | ad
    Skin the cat | do sp | ad bi
    Leg raises alla sbarra | ad | av qu
    Knee raises alla sbarra | ad | av
    Toes to bar | ad | av do
    Dragon flag | ad | lo
    Tergicristalli alla sbarra | ad | do av
    Ab wheel | ad | do sp
    Pistol squat su box | qu gl | ad
    Pistol squat assistito | qu gl | ad
    Pistol squat negativo | qu gl | ad
    Pistol squat | qu gl | ad fe
    Shrimp squat | qu gl | fe
    Squat a corpo libero | qu gl | fe
    Nordic curl | fe | gl
    Reverse nordic curl | qu | ad
    Burpees | qu pe | sp tr ad`),

  ...group(['accessori'], 'weight_reps', `
    Panca inclinata con bilanciere | pe | sp tr
    Panca con manubri | pe | tr sp
    Panca inclinata con manubri | pe | sp tr
    Croci con manubri | pe | sp
    Croci ai cavi | pe | sp
    Chest press | pe | tr sp
    Lento avanti con bilanciere | sp | tr ad
    Lento con manubri | sp | tr
    Push press | sp | tr qu
    Alzate laterali | sp |
    Alzate laterali ai cavi | sp |
    Alzate posteriori | sp | do
    Face pull | sp do | bi
    Extrarotazioni ai cavi | sp |
    Scrollate | do | av
    Rematore con bilanciere | do | bi lo
    Rematore Pendlay | do | bi lo
    Rematore con manubrio | do | bi
    Rematore al petto con supporto | do | bi
    Pulley basso | do | bi
    Lat machine | do | bi av
    Pulldown a braccia tese | do | tr
    Curl con bilanciere | bi | av
    Curl con manubri | bi | av
    Curl su panca inclinata | bi | av
    Curl alla panca Scott | bi | av
    Curl ai cavi | bi | av
    Curl a martello | bi av |
    Curl dei polsi | av |
    French press | tr |
    Push down ai cavi | tr |
    Estensioni sopra la testa ai cavi | tr |
    Leg press | qu gl | fe
    Hack squat | qu | gl
    Affondi | qu gl | fe
    Squat bulgaro | qu gl | fe
    Step up | qu gl | fe
    Leg extension | qu |
    Leg curl sdraiato | fe | po
    Leg curl seduto | fe | po
    Hip thrust | gl | fe
    Abductor machine | gl |
    Adductor machine | qu | gl
    Iperestensioni zavorrate | lo gl | fe
    Calf in piedi | po |
    Calf seduto | po |
    Crunch ai cavi | ad |
    Pallof press | ad | sp
    Farmer walk | av | do ad`),
];
