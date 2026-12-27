# Fase 1 Allenamento: piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** una web app installabile su iPhone che registra allenamenti e recuperi, anche offline, e mostra i progressi in SBD, streetlifting e calisthenics.

**Architecture:** i calcoli sono funzioni pure in `src/domain`, senza dipendenze da React o dal database. `src/db` è l'unico punto che parla con IndexedDB. Le schermate in `src/features` leggono dal database e passano i dati al dominio; record, massimali e grafici sono sempre ricalcolati, mai salvati.

**Tech Stack:** TypeScript, React, Vite, Dexie + dexie-react-hooks, vite-plugin-pwa, Vitest + fake-indexeddb + Testing Library, Playwright 1.63.0 (la versione del browser già presente). Grafici in SVG, senza librerie.

**Spec:** `docs/superpowers/specs/2026-12-27-app-palestra-design.md` (solo "Fase 1" e sezioni generali)

## Global Constraints

- Interfaccia in italiano, kg, tema scuro, bersagli tattili di almeno 44 px, uso con una mano.
- Tutto funziona offline. Nessun account, server, tracciamento o risorsa caricata da altri domini.
- Percorso base `/app-palestra/`. Database `app-palestra`, cache con prefisso `app-palestra`. L'origine è condivisa con la dashboard aeroponica: mai `localStorage.clear()` né cancellazioni di cache altrui.
- Le stime sono etichettate "stimato" e tenute distinte dai massimi reali.
- Ogni modifica a una sessione è salvata subito.
- Le serie di riscaldamento non contano in volume, record e progressione.
- Date dei giorni come `YYYY-MM-DD` in ora locale; istanti come millisecondi epoch. La settimana inizia lunedì. Una sessione appartiene al giorno in cui è iniziata.
- Nessun dato personale nel repository, che è pubblico: solo dati di esempio inventati.

## Review Focus

1. **Virgola decimale:** la tastiera italiana dell'iPhone scrive `92,5`; deve valere 92.5, mai 925 o vuoto. (Task 2)
2. **App chiusa durante il recupero:** riaprendola a recupero scaduto mostra "Recupero finito", senza tempi negativi né suono in ritardo. (Task 5)
3. **Backup troncato, di un'altra app o di una versione futura:** viene rifiutato con una spiegazione e lo storico resta identico. (Task 9)
4. **Esercizio eliminato ma presente nello storico:** sparisce dalla scelta, non da storico e grafici. (Task 4)
5. **Doppio tocco sulla conferma o conferma annullata:** la serie non si duplica, e annullandola il recupero si ferma. (Task 5)

## Struttura dei file

```
.github/workflows/ci.yml            test su ogni push; pubblicazione su Pages da main
vite.config.ts, playwright.config.ts
src/main.tsx, src/App.tsx           avvio, schede, rotte con hash
src/styles.css                      tema e componenti di base
src/domain/types.ts                 tipi condivisi
src/domain/{numbers,strength,dots,plates,progression,session,rest,history,totals,skills,backup,dates}.ts
src/data/{exercises,skills}.ts      cataloghi iniziali
src/db/{db,repositories}.ts
src/platform/{wakeLock,sound,storage,share}.ts   API del browser, isolate
src/features/{today,workout,progress,settings}/  schermate
src/ui/                             NumberField, Sheet, LineChart, TabBar
tests/e2e/                          percorsi nel browser
```
I test unitari stanno accanto al file: `strength.test.ts`.

---

### Task 1: App vuota installabile e controlli automatici

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/ui/TabBar.tsx`, `src/styles.css`, `public/icons/*`, `.github/workflows/ci.yml`, `.gitignore`, `README.md`; Test `tests/e2e/shell.spec.ts`

**Interfaces:**
- Produces: script `dev`, `build`, `preview`, `test` (Vitest), `e2e` (Playwright contro `preview`), `typecheck`; `useHashRoute(): { path: string; go(path: string): void }` in `src/App.tsx`; rotte `#/oggi`, `#/allenamento`, `#/progressi`, `#/nutrizione`, `#/impostazioni`.

- [ ] **Step 1: Configurare il progetto.** Playwright usa Chromium, viewport 390x844, `baseURL` con `/app-palestra/`. Manifest: `name` e `short_name` "Palestra", `display: standalone`, `lang: it`, icone 192, 512 e `apple-touch-icon` 180. Service worker con `registerType: 'prompt'` e `cacheId: 'app-palestra'`.
- [ ] **Step 2: Scrivere i test**

```ts
test('mostra le quattro schede', async ({ page }) => {
  await page.goto('./');
  for (const n of ['Oggi', 'Allenamento', 'Progressi', 'Nutrizione'])
    await expect(page.getByRole('navigation').getByRole('link', { name: n })).toBeVisible();
});
test('si riapre senza rete', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('navigation')).toBeVisible();
});
```
- [ ] **Step 3: Verificare che falliscano:** `npm run build && npm run e2e -- --trace off`. Atteso: FAIL, navigazione assente.
- [ ] **Step 4: Implementare la struttura.** Nutrizione mostra "Arriva nella fase 2". Barra in basso con `env(safe-area-inset-bottom)`.
- [ ] **Step 5: Scrivere `ci.yml`:** typecheck, test, build, e2e su ogni push; job di pubblicazione su GitHub Pages solo da `main` e solo se i test passano.
- [ ] **Step 6: Verificare:** stesso comando più `npm run typecheck`. Atteso: PASS.
- [ ] **Step 7: Commit** `Crea la struttura dell'app installabile`

### Task 2: Tipi e formule di forza

**Files:** Create `src/domain/types.ts`, `numbers.ts`, `strength.ts`, `dots.ts`, `dates.ts` e relativi test

**Interfaces:**
- Produces, in `types.ts`:

```ts
export type Discipline = 'sbd' | 'streetlifting' | 'calisthenics' | 'accessori';
export type Measure = 'weight_reps' | 'bodyweight_reps' | 'added_weight_reps' | 'hold_seconds';
export type Muscle = 'petto' | 'dorso' | 'spalle' | 'bicipiti' | 'tricipiti' | 'avambracci'
  | 'addome' | 'lombari' | 'glutei' | 'quadricipiti' | 'femorali' | 'polpacci';
export type SetKind = 'warmup' | 'normal' | 'failure' | 'backoff';
export type Sex = 'M' | 'F';
export interface Exercise { id: string; name: string; disciplines: Discipline[]; measure: Measure;
  primary: Muscle[]; secondary: Muscle[]; restSeconds: number | null; incrementKg: number;
  custom: boolean; archived: boolean }
export interface Target { sets: number; min: number; max: number; rpe: number | null;
  restSeconds: number | null; superset: string | null; note: string }   // min/max: reps o secondi
export interface TemplateExercise extends Target { id: string; exerciseId: string }
export interface Template { id: string; name: string; exercises: TemplateExercise[]; updatedAt: number }
export interface WorkoutSet { id: string; kind: SetKind; weightKg: number | null; reps: number | null;
  seconds: number | null; rpe: number | null; completedAt: number | null; restTakenSeconds: number | null }
export interface WorkoutExercise { id: string; exerciseId: string; target: Target | null; note: string; sets: WorkoutSet[] }
export interface Rest { setId: string; startedAt: number; endsAt: number }
export interface Workout { id: string; templateId: string | null; name: string; startedAt: number;
  endedAt: number | null; bodyweightKg: number | null; exercises: WorkoutExercise[]; rest: Rest | null }
export interface BodyweightEntry { date: string; kg: number }           // chiave: date
export interface SkillProgress { skillId: string; level: number; targets: Record<number, { sets: number; amount: number }> }
export interface Settings { id: 'settings'; sex: Sex | null; restMainSeconds: number; restOtherSeconds: number;
  barKg: number; platesKg: number[]; lastBackupAt: number | null; firstUseAt: number }
```
- `parseDecimal(text: string): number | null`, `formatKg(n: number): string`
- `effectiveReps(reps: number, rpe: number | null): number`
- `loadKg(set: WorkoutSet, measure: Measure, bodyweightKg: number | null): number | null`
- `estimateOneRepMax(loadKg: number, reps: number, rpe: number | null): number | null`
- `estimateAddedMax(addedKg: number, bodyweightKg: number, reps: number, rpe: number | null): number | null`
- `dots(sex: Sex, bodyweightKg: number, totalKg: number): number`
- `dayKey(ms: number): string`, `weekStart(ms: number): string`

- [ ] **Step 1: Scrivere i test**

```ts
expect(parseDecimal('92,5')).toBe(92.5);
expect(parseDecimal('92.5')).toBe(92.5);
expect(parseDecimal('-20')).toBe(-20);
for (const t of ['', 'abc', '1,2,3', '1.000,5']) expect(parseDecimal(t)).toBeNull();
expect(formatKg(92.5)).toBe('92,5');

expect(effectiveReps(5, 8)).toBe(7);
expect(effectiveReps(5, null)).toBe(5);
expect(estimateOneRepMax(100, 5, 8)).toBeCloseTo(123.333, 2);
expect(estimateOneRepMax(140, 1, 10)).toBe(140);
expect(estimateOneRepMax(100, 12, 10)).toBeCloseTo(140, 5);
expect(estimateOneRepMax(100, 12, 9)).toBeNull();       // 13 effettive
expect(estimateOneRepMax(100, 0, null)).toBeNull();
expect(estimateAddedMax(20, 80, 5, 10)).toBeCloseTo(36.667, 2);
expect(estimateAddedMax(20, 80, 1, 10)).toBe(20);
// loadKg: added_weight 20 con peso 80 = 100; -20 = 60; peso assente = null; hold = null

expect(dots('M', 80, 500)).toBeCloseTo(344.773, 2);
expect(dots('M', 100, 700)).toBeCloseTo(430.861, 2);
expect(dots('F', 60, 350)).toBeCloseTo(387.991, 2);
expect(dots('M', 250, 900)).toBeCloseTo(dots('M', 210, 900), 5);
expect(weekStart(new Date(2026, 11, 27, 23, 30).getTime())).toBe('2026-12-21');
expect(weekStart(new Date(2026, 11, 28, 0, 5).getTime())).toBe('2026-12-28');
```
- [ ] **Step 2: Verificare che falliscano:** `npm test`. Atteso: moduli mancanti.
- [ ] **Step 3: Implementare.** DOTS = `totale * 500 / (A x⁴ + B x³ + C x² + D x + E)`, con x limitato agli estremi:

| | A | B | C | D | E | limiti |
|---|---|---|---|---|---|---|
| M | -0.0000010930 | 0.0007391293 | -0.1918759221 | 24.0900756 | -307.75076 | 40-210 |
| F | -0.0000010706 | 0.0005158568 | -0.1126655495 | 13.6175032 | -57.96288 | 40-150 |

- [ ] **Step 4: Verificare:** `npm test`. Atteso: PASS.
- [ ] **Step 5: Commit** `Aggiunge tipi e formule di forza`

### Task 3: Cataloghi di esercizi e skill

**Files:** Create `src/data/exercises.ts`, `src/data/skills.ts`, `src/data/catalog.test.ts`

**Interfaces:**
- Produces: `EXERCISES: Exercise[]`; `SKILLS: Skill[]` con `interface Skill { id: string; name: string; levels: { name: string; exerciseId: string; sets: number; amount: number }[] }` (tipo in `types.ts`; `amount` è in secondi o ripetizioni secondo l'esercizio).
- Id fissi usati altrove: `squat`, `panca-piana`, `stacco`, `muscle-up-zavorrato`, `trazioni-zavorrate`, `dip-zavorrati`.

- [ ] **Step 1: Scrivere i test:** almeno 150 esercizi; id e nomi unici; almeno un muscolo principale ciascuno; i sei id fissi esistono (i primi tre `weight_reps` e `sbd`, gli altri `added_weight_reps` e `streetlifting`); `squat` è anche `streetlifting`; ogni livello punta a un esercizio `calisthenics` esistente; le skill sono esattamente queste, con almeno 4 livelli:

```ts
expect(SKILLS.map(s => s.id)).toEqual(['planche', 'front-lever', 'back-lever', 'verticale',
  'piegamenti-in-verticale', 'muscle-up', 'l-sit-v-sit', 'human-flag', 'trazione-un-braccio', 'pistol-squat']);
expect(SKILLS[0].levels.map(l => l.name)).toEqual(
  ['Planche lean', 'Tuck planche', 'Advanced tuck planche', 'Straddle planche', 'Full planche']);
```
- [ ] **Step 2: Verificare che falliscano:** `npm test -- catalog`
- [ ] **Step 3: Compilare i cataloghi.** Traguardo predefinito 3 x 10 s per le tenute e 3 x 5 per le ripetizioni. Recupero 180 s per i sei fondamentali, `null` per gli altri. Incremento 2,5 kg.
- [ ] **Step 4: Verificare:** PASS. **Step 5: Commit** `Aggiunge i cataloghi di esercizi e skill`

### Task 4: Database

**Files:** Create `src/db/db.ts`, `src/db/repositories.ts`, `src/db/repositories.test.ts`

**Interfaces:**
- Produces: classe Dexie `AppDb` con tabelle `exercises`, `templates`, `workouts` (indici `startedAt`, `endedAt`), `bodyweights`, `skills`, `settings`; istanza `db`. Funzioni asincrone:
  `seedCatalog()`, `getSettings(): Settings`, `saveSettings(patch: Partial<Settings>)`, `saveExercise(e)`, `removeExercise(id)`, `selectableExercises(): Exercise[]`, `saveTemplate(t)`, `deleteTemplate(id)`, `getActiveWorkout(): Workout | undefined`, `saveWorkout(w)`, `deleteWorkout(id)`, `finishedWorkouts(): Workout[]` (dal più recente), `saveBodyweight(e)`, `latestBodyweight(upTo?: string): BodyweightEntry | undefined`, `saveSkill(p)`.

- [ ] **Step 1: Scrivere i test** con `fake-indexeddb`:
  - `seedCatalog` eseguito due volte non duplica, non sovrascrive recupero o incremento modificati dall'utente e aggiunge gli esercizi nuovi.
  - `removeExercise` elimina un esercizio proprio mai usato; se compare in una sessione o in una scheda lo archivia: assente da `selectableExercises()`, presente in `db.exercises`.
  - Impostazioni iniziali: `restMainSeconds 180`, `restOtherSeconds 90`, `barKg 20`, `platesKg [25, 20, 15, 10, 5, 2.5, 1.25]`, `sex null`.
  - `latestBodyweight('2026-01-10')` ignora le pesate successive.
  - Due pesate nello stesso giorno: resta la seconda.
- [ ] **Step 2: FAIL. Step 3: Implementare. Step 4: PASS** (`npm test -- repositories`)
- [ ] **Step 5: Commit** `Aggiunge il database locale`

### Task 5: Sessione e recupero

**Files:** Create `src/domain/session.ts`, `src/domain/rest.ts` e test

**Interfaces:**
- Consumes: tipi del Task 2.
- Produces (funzioni pure che restituiscono un nuovo `Workout`):

```ts
startWorkout(a: { template: Template | null; history: Workout[]; bodyweightKg: number | null; now: number }): Workout
previousSets(history: Workout[], exerciseId: string): WorkoutSet[]     // ultima sessione, solo serie confermate
addExercise(w: Workout, exerciseId: string, history: Workout[]): Workout
updateSet(w: Workout, setId: string, patch: Partial<WorkoutSet>): Workout
confirmSet(w: Workout, setId: string, restSeconds: number, now: number): Workout
unconfirmSet(w: Workout, setId: string): Workout
finishWorkout(w: Workout, now: number): Workout | null                 // null se nessuna serie confermata
restDuration(target: Target | null, exercise: Exercise, settings: Settings): number
restState(rest: Rest | null, now: number): { status: 'none' | 'running' | 'done'; remainingSeconds: number }
adjustRest(w: Workout, deltaSeconds: number, now: number): Workout
skipRest(w: Workout, now: number): Workout
```

- [ ] **Step 1: Scrivere i test**
  - Da scheda 3x5 con ultima volta 90/90/92,5: tre serie precompilate con quei pesi, `completedAt null`. Le serie in più copiano l'ultima; senza storico i valori sono `null`. Le serie si abbinano per posizione tra serie dello stesso tipo, riscaldamento escluso.
  - `confirmSet` imposta `completedAt` e `rest.endsAt = now + restSeconds * 1000`; ripetuto sulla stessa serie restituisce lo stesso stato.
  - Confermando la serie successiva, `restTakenSeconds` della serie precedente è il tempo realmente trascorso.
  - `unconfirmSet` azzera `completedAt` e il recupero avviato da quella serie, non quello di un'altra.
  - Superserie: il recupero parte solo dopo l'ultimo esercizio del gruppo con la serie di pari posizione ancora da fare.
  - `restDuration`: scheda, poi esercizio, poi impostazioni (180 s se `sbd` o `streetlifting`, altrimenti 90).
  - `restState`: 1 s dopo la fine è `done` con `remainingSeconds 0`, anche ore dopo.
  - `adjustRest(-15)` con 10 s rimasti porta a `done`, mai sotto zero.
  - `finishWorkout` elimina serie non confermate ed esercizi vuoti, azzera `rest`.
- [ ] **Step 2: FAIL. Step 3: Implementare. Step 4: PASS** (`npm test -- session rest`)
- [ ] **Step 5: Commit** `Aggiunge la logica di sessione e recupero`

### Task 6: Dischi, riscaldamento e progressione

**Files:** Create `src/domain/plates.ts`, `src/domain/progression.ts` e test

**Interfaces:**
- Produces: `platesPerSide(targetKg: number, barKg: number, platesKg: number[]): { plates: number[]; missingKg: number }` (`missingKg` è sul totale); `warmupSets(workKg: number, barKg: number): { weightKg: number; reps: number }[]`; `suggestNextWeight(target: Target, sets: WorkoutSet[], measure: Measure, incrementKg: number): number | null`

- [ ] **Step 1: Scrivere i test**

```ts
expect(platesPerSide(102.5, 20, P)).toEqual({ plates: [25, 15, 1.25], missingKg: 0 });
expect(platesPerSide(101, 20, P)).toEqual({ plates: [25, 15], missingKg: 1 });
expect(platesPerSide(15, 20, P)).toEqual({ plates: [], missingKg: 0 });
expect(warmupSets(100, 20)).toEqual([{ weightKg: 20, reps: 10 }, { weightKg: 40, reps: 5 },
  { weightKg: 60, reps: 3 }, { weightKg: 80, reps: 1 }]);
expect(warmupSets(40, 20)).toEqual([{ weightKg: 20, reps: 10 }, { weightKg: 25, reps: 3 }, { weightKg: 32.5, reps: 1 }]);
expect(warmupSets(20, 20)).toEqual([]);
```
  Progressione con obiettivo 3 x 5-8 @8 e 90 kg: 8/8/8 con RPE 8 propone 92,5; 8/8/7 no; un RPE 8,5 no; un RPE mancante no; con obiettivo senza RPE bastano le ripetizioni; meno serie del previsto no; con pesi diversi si parte dal minore; misure senza peso danno `null`.
- [ ] **Step 2: FAIL. Step 3: Implementare.** Riscaldamento al 40/60/80%, arrotondato ai 2,5 kg più vicini (metà per eccesso), scartando pesi non superiori al precedente o non inferiori al lavoro. **Step 4: PASS**
- [ ] **Step 5: Commit** `Aggiunge dischi, riscaldamento e progressione`

### Task 7: Storico, record e totali

**Files:** Create `src/domain/history.ts`, `src/domain/totals.ts` e test

**Interfaces:**
- Consumes: `estimateOneRepMax`, `estimateAddedMax`, `loadKg`, `dots`, `weekStart`.
- Produces:

```ts
interface ExercisePoint { workoutId: string; at: number; e1rm: number | null; best: WorkoutSet; volume: number }
exerciseHistory(workouts: Workout[], exercise: Exercise): ExercisePoint[]              // dal più vecchio
interface Records { e1rm: number | null; maxWeight: number | null; maxReps: number | null; maxSeconds: number | null }
recordsFor(workouts: Workout[], exercise: Exercise): Records
type RecordKind = keyof Records
newRecords(before: Workout[], current: Workout, exercise: Exercise): { setId: string; kind: RecordKind }[]
weeklyMuscleSets(workouts: Workout[], exercises: Exercise[], week: string): Record<Muscle, number>
interface LiftSummary { exerciseId: string; estimated: number | null; actual: number | null }
sbdSummary(ws, exs, sex: Sex | null, bodyweightKg: number | null, now: number): { lifts: LiftSummary[]; total: number | null; dots: number | null }
streetliftingSummary(ws, exs, bodyweightKg: number | null, now: number): { lifts: LiftSummary[]; total: number | null; ratio: number | null }
```

- [ ] **Step 1: Scrivere i test**
  - Riscaldamento e serie non confermate non influiscono su nulla.
  - Volume: carico x ripetizioni con peso o zavorra; ripetizioni totali a corpo libero; secondi totali nelle tenute.
  - `best`: e1RM più alto; senza e1RM, più ripetizioni o più secondi.
  - `maxWeight` è il peso (o la zavorra) più alto davvero sollevato per almeno una ripetizione.
  - Il primo allenamento di un esercizio non genera record; un pareggio nemmeno.
  - Correggendo un 200 kg errato in 100, record e storico tornano corretti.
  - Settimana: panca 3 serie dà petto 3, tricipiti 1,5.
  - Gli e1RM dei totali usano gli ultimi 90 giorni; i massimi reali tutto lo storico. Manca un'alzata: `total null`. Manca sesso o peso: `dots null`.
  - Streetlifting: totale = zavorre stimate + squat; `ratio` = totale / peso corporeo.
- [ ] **Step 2: FAIL. Step 3: Implementare. Step 4: PASS** (`npm test -- history totals`)
- [ ] **Step 5: Commit** `Aggiunge storico, record e totali`

### Task 8: Livelli delle skill

**Files:** Create `src/domain/skills.ts` e test

**Interfaces:**
- Produces: `skillStatus(skill: Skill, progress: SkillProgress | undefined, workouts: Workout[], exercises: Exercise[]): { level: number; target: { sets: number; amount: number }; bestAmount: number; canAdvance: boolean; completed: boolean }`

- [ ] **Step 1: Scrivere i test:** tuck planche 10/10/10 s nella stessa sessione con traguardo 3 x 10 permette di avanzare; 10/10/9 no; serie sommate da sessioni diverse no; un traguardo personalizzato prevale; all'ultimo livello raggiunto `completed true` e `canAdvance false`; senza progressi il livello è 0. L'avanzamento non è mai automatico.
- [ ] **Step 2: FAIL. Step 3: Implementare. Step 4: PASS. Step 5: Commit** `Aggiunge i livelli delle skill`

### Task 9: Backup

**Files:** Create `src/domain/backup.ts`, test, e `docs/formato-backup.md`

**Interfaces:**
- Produces:

```ts
interface BackupV1 { app: 'app-palestra'; version: 1; exportedAt: number; data: { exercises: Exercise[];
  templates: Template[]; workouts: Workout[]; bodyweights: BodyweightEntry[]; skills: SkillProgress[]; settings: Settings } }
type ParseResult = { ok: true; backup: BackupV1; summary: { workouts: number; templates: number; firstAt: number | null; lastAt: number | null } }
  | { ok: false; reason: string }
parseBackup(text: string): ParseResult
backupDue(settings: Settings, finishedCount: number, now: number): boolean
// in src/db/repositories.ts
exportBackup(now: number): Promise<BackupV1>
restoreBackup(b: BackupV1): Promise<void>
```

- [ ] **Step 1: Scrivere i test**
  - Esporta, svuota, ripristina: contenuto delle tabelle identico.
  - Rifiutati con motivi distinti in italiano: JSON troncato; altra `app`; `version: 2` ("creato da una versione più recente"); campo obbligatorio mancante o di tipo errato; esercizio di una sessione assente dal catalogo.
  - `restoreBackup` che fallisce a metà lascia i dati precedenti intatti (un'unica transazione).
  - `backupDue`: falso senza allenamenti; vero oltre 7 giorni dall'ultimo backup o, se mai fatto, da `firstUseAt`.
- [ ] **Step 2: FAIL. Step 3: Implementare e documentare il formato. Step 4: PASS. Step 5: Commit** `Aggiunge esportazione e ripristino`

### Task 10: Impostazioni, peso, esercizi e schede

**Files:** Create `src/ui/{NumberField,Sheet}.tsx`, `src/features/settings/SettingsScreen.tsx`, `src/features/today/TodayScreen.tsx`, `src/features/workout/{TemplatesScreen,TemplateEditor,ExercisePicker,ExerciseEditor}.tsx`; Modify `src/App.tsx`; Test `src/ui/NumberField.test.tsx`, `tests/e2e/templates.spec.ts`

**Interfaces:**
- Produces: `<NumberField label value onChange unit? allowNegative? />` con `value: number | null`, `inputMode="decimal"`, e un tasto ± quando `allowNegative` (la tastiera decimale di iOS non ha il segno meno); `<ExercisePicker onPick={(id: string) => void} />`; rotte `#/scheda/:id`, `#/sessione`.

- [ ] **Step 1: Scrivere i test.** Componente: digitando `92,5` il valore è 92.5; svuotando è `null`; il testo non valido resta visibile con errore e non viene salvato. Browser: creare "Forza A" con panca 3 x 5 @8 e trazioni zavorrate, ricaricare e ritrovarla; registrare il peso corporeo da Oggi; cercare "pan" mostra "Panca piana"; creare un esercizio proprio e usarlo.
- [ ] **Step 2: FAIL. Step 3: Implementare.** Ricerca senza distinzione di maiuscole e accenti, filtro per disciplina. Riordino con pulsanti su/giù. Eliminazione di una scheda con conferma. **Step 4: PASS** (`npm test`, `npm run build && npm run e2e -- --trace off`)
- [ ] **Step 5: Commit** `Aggiunge schede, esercizi e peso corporeo`

### Task 11: Schermata di sessione

**Files:** Create `src/features/workout/{SessionScreen,SetRow,RestBar,PlateSheet}.tsx`, `src/platform/{wakeLock,sound}.ts`; Modify `TodayScreen.tsx`; Test `src/platform/platform.test.ts`, `tests/e2e/session.spec.ts`

**Interfaces:**
- Consumes: Task 5, 6, 7 (`newRecords`).
- Produces: `keepAwake(): () => void` (riacquisisce il blocco al ritorno in primo piano; nessun errore se non supportato); `primeSound(): void` (da chiamare durante un tocco); `playRestDone(): void`.

- [ ] **Step 1: Scrivere i test nel browser**, con `page.clock`:
  - Avvio da scheda, prima serie 92,5 x 5 @8, conferma con un tocco: serie segnata, timer a 3:00 che scende; `+15s`, `-15s` e Salta funzionano.
  - Ricarica a metà sessione: valori e timer corretti. Ricarica a recupero scaduto: "Recupero finito", nessun suono.
  - Doppio tocco rapido su conferma: una sola serie confermata.
  - Secondo allenamento: colonna "Ultima volta" con `92,5 x 5 @8`; suggerimento visibile e applicato solo se toccato.
  - Record: compare "Nuovo record" sulla serie.
  - Trazioni zavorrate senza peso corporeo registrato: viene chiesto prima di confermare.
  - Fine senza serie confermate: propone di scartare, non salva una sessione vuota.
- [ ] **Step 2: FAIL. Step 3: Implementare** secondo lo schizzo della spec. Suono con Web Audio, solo se la fine del recupero avviene ad app visibile; insieme al suono cambia il colore della barra. Non interrompere la musica di altre app. Oggi mostra "Riprendi allenamento" se c'è una sessione aperta. **Step 4: PASS**
- [ ] **Step 5: Commit** `Aggiunge la sessione di allenamento`

### Task 12: Progressi

**Files:** Create `src/ui/LineChart.tsx`, `src/features/progress/{ProgressScreen,ExerciseProgress,SbdPanel,StreetliftingPanel,SkillsPanel,MuscleVolume,HistoryCalendar,WorkoutDetail}.tsx`; Test `src/ui/LineChart.test.tsx`, `tests/e2e/progress.spec.ts`

**Interfaces:**
- Consumes: Task 7 e 8.
- Produces: `<LineChart points={{ at: number; value: number }[]} unit label />`, con valore del punto toccato e tabella equivalente per i lettori di schermo.

- [ ] **Step 1: Scrivere i test.** Grafico: 0 punti mostra "Ancora nessun dato", 1 punto è visibile, valori tutti uguali non producono `NaN`. Browser, con storico di esempio caricato nel database: SBD mostra stimati, reali, totale e DOTS; i filtri 1/3/6/12 mesi/tutto cambiano i punti; correggere una serie dal calendario aggiorna il record; una skill con traguardo raggiunto propone il livello successivo e avanza solo dopo conferma.
- [ ] **Step 2: Leggere la skill `dataviz`** prima di scrivere il grafico.
- [ ] **Step 3: FAIL. Step 4: Implementare. Step 5: PASS. Step 6: Commit** `Aggiunge la sezione progressi`

### Task 13: Backup nell'interfaccia, conservazione e aggiornamenti

**Files:** Create `src/platform/{storage,share}.ts`, `src/features/settings/BackupPanel.tsx`, `src/ui/UpdateBanner.tsx`; Modify `SettingsScreen.tsx`, `TodayScreen.tsx`, `App.tsx`; Test `tests/e2e/backup.spec.ts`

**Interfaces:**
- Consumes: Task 9.
- Produces: `requestPersistence(): Promise<boolean>`; `shareFile(name: string, text: string): Promise<'shared' | 'downloaded' | 'cancelled'>` (menu Condividi se accetta file, altrimenti download).

- [ ] **Step 1: Scrivere i test nel browser:** esportare `palestra-backup-AAAA-MM-GG.json`, eliminare una sessione, ripristinare e ritrovarla; il riepilogo compare prima della conferma; un file non valido mostra il motivo e non cambia nulla; il promemoria compare dopo 7 giorni; annullare la condivisione non aggiorna `lastBackupAt`; con una sessione aperta l'avviso di aggiornamento non compare.
- [ ] **Step 2: FAIL. Step 3: Implementare. Step 4: PASS. Step 5: Commit** `Aggiunge backup e aggiornamenti`

### Task 14: Verifica completa e guida

**Files:** Create `tests/e2e/full-offline.spec.ts`, `docs/prova-su-iphone.md`; Modify `README.md`

- [ ] **Step 1: Scrivere il test completo, offline dall'inizio:** scheda, sessione con peso, zavorra e tenuta, recupero, fine, progressi, esportazione, svuotamento del database, ripristino, stessi progressi.
- [ ] **Step 2: Eseguire tutto:** `npm run typecheck && npm test && npm run build && npm run e2e -- --trace off`. Atteso: PASS.
- [ ] **Step 3: Controllare le schermate** a 390x844 e 375x667: nessun testo tagliato, bersagli da 44 px.
- [ ] **Step 4: Scrivere le due guide:** installazione da Safari; lista di prova su iPhone con schermo acceso durante la sessione, suono con e senza interruttore silenzioso, musica in sottofondo, modalità aereo, Condividi su File, dati presenti dopo una settimana.
- [ ] **Step 5: Commit** `Aggiunge verifica completa e guida all'installazione`

I test automatici usano Chromium, non Safari: la fase è conclusa solo dopo la prova sull'iPhone. La pubblicazione richiede l'accesso di Claude al repository e, in GitHub, Settings > Pages > Source: GitHub Actions.
