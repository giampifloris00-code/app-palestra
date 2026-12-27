# Fase 2 Nutrizione: piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** diario alimentare con ricerca, scanner, alimenti propri, ricette e pasti salvati, più un consumo calorico stimato che si corregge con i dati reali.

**Architecture:** come nella fase 1: calcoli puri in `src/domain`, database solo tramite `src/db`, schermate in `src/features/nutrition`. Gli alimenti di base sono un modulo statico; sul database finiscono solo quelli propri o presi da Open Food Facts. Il diario conserva nome e valori di ogni voce, quindi non dipende dagli alimenti. Totali, frequenti e consumo stimato sono sempre ricalcolati, mai salvati.

**Tech Stack:** quello della fase 1 più `zxing-wasm` (MIT), incluso nell'app e caricato solo aprendo lo scanner.

**Spec:** `docs/superpowers/specs/2026-12-27-app-palestra-design.md` (solo "Fase 2" e sezioni generali)

## Verifiche già fatte (2026-12-27, dall'app pubblicata)

- `GET https://world.openfoodfacts.org/api/v2/product/{codice}?fields=…` risponde al browser (CORS aperto); codice assente: 404 con `status: 0`.
- `GET https://search.openfoodfacts.org/search?q=…&langs=it&page_size=…&fields=…` risponde al browser. `brands` è una lista con prefisso `xx:`. Non si può filtrare per Paese, ma i nomi italiani portano prodotti italiani. Molti risultati sono senza calorie.
- La vecchia ricerca `cgi/search.pl` rifiuta richieste ravvicinate: non si usa.
- Dati USDA scaricabili da `https://fdc.nal.usda.gov/fdc-datasets/`: `FoodData_Central_sr_legacy_food_json_2018-04.zip` (7793 alimenti) e `FoodData_Central_foundation_food_json_2025-12-18.zip` (365).

## Differenze dalla spec

1. **Consumo dalla pendenza delle pesate, non dal peso di tendenza.** In simulazione (400 persone, consumo vero 2700, dieta a 2200) la tendenza esponenziale sottostima di circa 150 kcal dopo 3 settimane, perché parte in ritardo; la retta dei minimi quadrati sbaglia in media di 1-5 kcal, con oscillazione simile (±110-140). La tendenza resta per il grafico.
2. **Due grafici allineati invece di uno sovrapposto** per peso ed e1RM: due scale nello stesso grafico fanno vedere legami che non ci sono.
3. **Carboidrati all'italiana.** USDA include le fibre nei carboidrati, le etichette italiane no: nella base si salvano al netto delle fibre.

## Global Constraints

- Valgono tutti i vincoli della fase 1: italiano, tema scuro, bersagli di almeno 44 px, `92,5` accettato, base `/app-palestra/`, origine condivisa, nessun dato personale nel repository.
- Uniche richieste esterne ammesse: i due indirizzi di Open Food Facts, e solo dopo un gesto dell'utente (cerca, scansiona). Si inviano solo le parole cercate o il codice. Tutto il resto funziona senza rete.
- La ricerca online parte dal pulsante, mai a ogni lettera. Attesa massima 10 s.
- Vicino ai prodotti di Open Food Facts compare la fonte, con licenza ODbL; in Impostazioni le fonti USDA e Open Food Facts.
- Il diario salva i valori al momento dell'inserimento: correggere un alimento non cambia i giorni passati.
- Consumo e calorie bruciate sono sempre etichettati "stimato" e arrotondati a 10 kcal.
- Perdita massima 1% del peso a settimana; obiettivo mai sotto il metabolismo basale stimato; proteine predefinite 2 g/kg.
- Le calorie dell'allenamento sono informative e non si sommano mai all'obiettivo.

## Review Focus

1. **Valore mancante contro zero:** un prodotto senza calorie o fibre non deve contare come 0 in silenzio. (Task 1, 5)
2. **Diario a metà:** un giorno non segnato completo non abbassa mai la media assunta. (Task 2)
3. **Backup della fase 1:** si ripristina ancora, e un aggiornamento dell'app conserva tutto lo storico. (Task 4)
4. **Mezzanotte e giorni passati:** una voce finisce nel giorno che si sta guardando, non in quello dell'orologio. (Task 6)
5. **Scanner chiuso o negato:** la fotocamera si spegne sempre, e resta l'inserimento manuale. (Task 9)

## Struttura dei file

```
scripts/foods.mjs, scripts/foods-map.json   genera la base da USDA (dati grezzi esclusi dal repository)
src/data/foods.ts                           base generata: nome italiano, sinonimi, valori, porzioni
src/domain/{nutrition,energy,diary,barcode}.ts
src/platform/{openFoodFacts,scanner}.ts
src/features/nutrition/{DiaryScreen,AddFood,FoodSheet,FoodEditor,RecipeEditor,SavedMeals,Scanner,GoalScreen}.tsx
src/features/today/CaloriesCard.tsx, src/features/progress/WeightPanel.tsx
```

---

### Task 1: Valori nutrizionali

**Files:** Create `src/domain/nutrition.ts` (+test), `src/domain/barcode.ts` (+test); Modify `src/domain/types.ts`

**Interfaces:**
- Produces, in `types.ts`:
  - `Meal = 'colazione' | 'pranzo' | 'cena' | 'spuntini'`
  - `Nutrients { kcal: number; protein: number; carbs: number; fat: number; fiber: number | null }`
  - `Food { id; name; brand: string | null; source: 'base' | 'off' | 'proprio'; barcode: string | null; per100: Nutrients; portions: { name: string; grams: number }[]; recipe: { items: { foodId: string; name: string; grams: number; per100: Nutrients }[]; cookedGrams: number | null } | null; archived: boolean; updatedAt: number }`
  - `DiaryEntry { id; date: string; meal: Meal; foodId: string | null; name: string; grams: number | null; nutrients: Nutrients; createdAt: number }`
  - `DiaryDay { date: string; complete: boolean }`; `SavedMeal { id; name; items: Pick<DiaryEntry, 'foodId' | 'name' | 'grams' | 'nutrients'>[] }`
- Produces: `forGrams(per100, grams): Nutrients`; `sum(list): Nutrients & { fiberPartial: boolean }`; `kcalFromMacros(n): number` (4/4/9, fibre 2); `isInconsistent(n): boolean`; `recipePer100(recipe): Nutrients`; `normalizeBarcode(text): string | null`.

- [ ] **Step 1: Test.** `forGrams({kcal:359, protein:13, carbs:71, fat:2, fiber:3}, 80)` dà 287,2 kcal e 56,8 g di carboidrati. `isInconsistent` è vero oltre il 20% di scarto e solo se lo scarto supera 20 kcal (le verdure hanno numeri piccoli). `sum` con una fibra `null` somma le altre e dà `fiberPartial: true`. `recipePer100`: 100 g di pasta (359) e 100 g di passata (30) pesati 250 g da cotti danno 155,6 kcal per 100 g; senza peso cotto si usa la somma, 194,5. `normalizeBarcode`: EAN-13 `8076800195057` valido, `8076800195058` rifiutato (cifra di controllo), EAN-8 `96385074` valido, UPC-A di 12 cifre portato a 13 con uno zero, spazi ignorati.
- [ ] **Step 2: Vederli fallire** (`npm test`), implementare, vederli passare, commit.

### Task 2: Consumo, obiettivo e tendenza

**Files:** Create `src/domain/energy.ts` (+test); Modify `types.ts`

**Interfaces:**
- Consumes: `BodyweightEntry`, `Sex`, `dates.ts`.
- Produces: `NutritionProfile { id: 'profilo'; birthYear: number; heightCm: number; activity: 1.2 | 1.375 | 1.55 | 1.725; goal: 'perdere' | 'mantenere' | 'aumentare'; weeklyRate: number; proteinPerKg: number; fatPerKg: number }` (`weeklyRate` è la quota del peso a settimana, es. `0.005`)
  - `bmr(sex, kg, heightCm, age): number`
  - `trend(weights): { date: string; kg: number }[]` (media esponenziale; dopo `g` giorni il peso della nuova misura è `1 - 0.9^g`)
  - `expenditure({ profile, sex, weights, days: { date: string; kcal: number }[], today }): { kcal: number; basis: 'formula' | 'dati'; from: string; to: string; completeDays: number; weighIns: number; missing: string[] }` (`days`: solo i giorni completi)
  - `dailyTarget(profile, sex, kg, expenditureKcal, age): { kcal: number; protein: number; carbs: number; fat: number; fiber: number; limited: boolean }`
  - `workoutKcal(kg, minutes): number` = `5 x kg x ore`

- [ ] **Step 1: Test delle formule.** Mifflin-St Jeor: uomo 80 kg, 180 cm, 30 anni = 1780; donna 60 kg, 165 cm, 30 anni = 1320,25. Obiettivo: consumo 2700, 80 kg, perdita 0,5% = 2700 - 0,4 x 7700 / 7 = 2260; proteine 160 g. Un ritmo oltre l'1% viene riportato all'1%. Sotto il basale vale il basale, con `limited: true`. Grassi predefiniti 0,9 g/kg, carboidrati quello che resta (mai negativi), fibre 14 g ogni 1000 kcal.
- [ ] **Step 2: Test della correzione.** Algoritmo: si parte da `bmr x activity` con il primo peso noto; si ripercorrono i lunedì dal primo giorno completo a oggi. A ogni lunedì, sui 21 giorni precedenti: se ci sono almeno 14 giorni tra primo e ultimo dato, 10 giorni completi e 6 pesate, `nuovo = media kcal - pendenza x 7700` (retta dei minimi quadrati sulle pesate), e la stima si sposta verso `nuovo` di al massimo 150. Altrimenti resta uguale e `missing` elenca cosa manca ("mancano 3 pesate").
  - Peso costante e 2500 kcal al giorno: converge a 2500 senza mai spostarsi di oltre 150 a settimana.
  - Persona simulata con seme fisso (consumo vero 2700, assume 2200, oscillazione del peso 0,6 kg): dopo 8 settimane l'errore medio su 50 semi è sotto 40 kcal.
  - Con 9 giorni completi, o con 5 pesate, resta la formula e dice cosa manca.
  - Un giorno non completo da 300 kcal non cambia il risultato.
- [ ] **Step 3: Vederli fallire, implementare, vederli passare, commit.**

### Task 3: Alimenti di base

**Files:** Create `scripts/foods.mjs`, `scripts/foods-map.json`, `src/data/foods.ts`, `src/data/foods.test.ts`; Modify `.gitignore` (`/usda/`), `README.md`

**Interfaces:**
- Produces: `BASE_FOODS: BaseFood[]`, `BaseFood = Food & { synonyms: string[] }`, id `base:<slug>`, circa 400 voci; `npm run foods` rigenera il file dai due archivi USDA.

- [ ] **Step 1:** `foods-map.json` associa ogni alimento italiano a un `fdcId`, con sinonimi e porzioni ("1 uovo" 50 g, "1 cucchiaio" di olio 10 g). Preferire Foundation Foods, poi SR Legacy. Crudo e cotto sono voci distinte e lo dicono nel nome ("Riso basmati, crudo"). Gli alimenti senza un equivalente vero (bresaola, stracchino) non si approssimano: si cercano online.
- [ ] **Step 2: Test.** Id, nomi unici; tutti i valori per 100 g tra 0 e 100 (kcal tra 0 e 902); macro più fibre non oltre 101 g; nessuna voce `isInconsistent`, salvo un elenco esplicito e commentato (alcolici, cacao, aceto); presenza di 60 alimenti comuni elencati nel test; valori noti: olio d'oliva 884 ± 20 kcal, petto di pollo crudo 120 ± 15, riso bianco crudo 360 ± 15.
- [ ] **Step 3:** Generare, controllare a mano l'elenco nome italiano / descrizione USDA, passare i test, commit.

### Task 4: Database e backup versione 2

**Files:** Modify `src/db/db.ts`, `src/db/repositories.ts`, `src/domain/backup.ts`, `docs/formato-backup.md`, `BackupPanel.tsx`; Test: file esistenti più `src/db/migration.test.ts`

**Interfaces:**
- Produces: `version(2)` aggiunge `foods: 'id, barcode'`, `diary: 'id, date'`, `diaryDays: 'date'`, `savedMeals: 'id'`, `nutrition: 'id'`. Repository: `saveFood`, `removeFood` (archivia), `ownFoods`, `foodByBarcode`, `entriesOf(date)`, `saveEntries(list)`, `removeEntry`, `copyDay(from, to, meal?)`, `setComplete(date, on)`, `savedMeals`, `saveMeal`, `removeMeal`, `getProfile`, `saveProfile`.
- Produces: `BackupV2` con le nuove tabelle; `parseBackup` accetta 1 e 2 e restituisce sempre la 2; il riepilogo aggiunge `diaryDays`.

- [ ] **Step 1: Test.** Un database creato con lo schema 1 e riaperto conserva ogni tabella. Un backup v1 reale (fixture generata con il codice attuale) si ripristina con la nutrizione vuota. Un v2 fa andata e ritorno identico. Una versione 3 è rifiutata. Valori non numerici nel diario sono rifiutati e non cambiano nulla.
- [ ] **Step 2:** `backupDue` conta anche i giorni di diario: chi usa solo la nutrizione riceve il promemoria.
- [ ] **Step 3:** Vederli fallire, implementare, aggiornare il documento del formato, commit.

### Task 5: Open Food Facts

**Files:** Create `src/platform/openFoodFacts.ts` (+test con risposte vere salvate in `src/platform/fixtures/`)

**Interfaces:**
- Produces: `productByBarcode(code): Promise<OffResult>` e `searchProducts(text): Promise<OffResult[]>`, dove il prodotto è `{ food: Food; missing: ('kcal' | 'protein' | 'carbs' | 'fat')[]; inconsistent: boolean }`. Errori come `OffError` con `kind: 'offline' | 'lento' | 'occupato' | 'assente' | 'guasto'`.

- [ ] **Step 1: Test.** Nome italiano se c'è; `xx:` tolto dalle marche. Senza kcal ma con kJ: `kJ / 4,184`. Valore mancante: finisce in `missing`, mai trasformato in 0. Numeri scritti come testo accettati, negativi scartati. Porzione da `serving_quantity`. 404 è `assente`, 429 e 503 sono `occupato`, oltre 10 s è `lento`. Risultati senza calorie in fondo.
- [ ] **Step 2:** Vederli fallire, implementare, vederli passare, commit.

### Task 6: Diario

**Files:** Create `src/domain/diary.ts` (+test), `DiaryScreen.tsx`; Modify `App.tsx`, `styles.css`; Test `tests/e2e/diary.spec.ts`

**Interfaces:**
- Produces: rotte `#/nutrizione` (oggi) e `#/nutrizione/AAAA-MM-GG`; `frequentFoods(entries, today): { foodId; name; grams }[]` (ultimi 60 giorni, più usati e poi più recenti, con l'ultima quantità).

```
 ‹  Oggi, domenica 27  ›
 1.240 rimaste di 2.260          (stimato)
 Proteine 92/160  Carb. 110/254  Grassi 31/72  Fibre 14/32

 Colazione                420 kcal   +
   Yogurt greco 170 g          99
   Avena 80 g                 311
 Pranzo                   600 kcal   +
 ...
 [ Copia da ieri ]   [ Giornata completa ]
```

- [ ] **Step 1: Test nel browser.** I totali tornano; si cambia giorno e una voce aggiunta a ieri resta in ieri anche dopo mezzanotte; toccando una voce si cambia la quantità o la si elimina; copia di un pasto o di tutto il giorno precedente; "Giornata completa" resta segnata e avvisa se il giorno è sotto 800 kcal, senza impedirlo; con le fibre mancanti si legge "almeno 14 g". Oltre l'obiettivo mostra "120 oltre", senza colore di allarme.
- [ ] **Step 2:** Implementare, commit.

### Task 7: Aggiungere un alimento

**Files:** Create `AddFood.tsx`, `FoodSheet.tsx`; Test `tests/e2e/add-food.spec.ts`

**Interfaces:**
- Consumes: `BASE_FOODS`, `ownFoods`, `frequentFoods`, `searchProducts`. Produces: rotta `#/nutrizione/:data/aggiungi/:pasto`; `FoodSheet({ food, grams?, onSave })`, usato anche da scanner e ricette.

- [ ] **Step 1: Test nel browser.** Prima di scrivere si vedono i frequenti. La ricerca locale è immediata, ignora accenti e ordine delle parole, usa i sinonimi e mette prima chi inizia con il testo. "Cerca tra i confezionati" interroga Open Food Facts una volta sola per tocco. Senza rete lo dice, e i risultati locali restano. Quantità in grammi o porzioni con calorie aggiornate mentre si scrive; quantità 0 o non valida non si salva. Dopo il salvataggio si resta sul pasto, pronti per l'alimento successivo. Aggiunta rapida: nome facoltativo e kcal, con macro facoltativi.
- [ ] **Step 2:** Un prodotto con dati mancanti o incoerenti apre la correzione prima di poterlo usare, spiegando il motivo. Quello scelto viene salvato e si ritrova senza rete.
- [ ] **Step 3:** Implementare, commit.

### Task 8: Alimenti propri, ricette, pasti salvati

**Files:** Create `FoodEditor.tsx`, `RecipeEditor.tsx`, `SavedMeals.tsx`; Test `tests/e2e/own-foods.spec.ts`

**Interfaces:**
- Produces: rotta `#/alimenti`; modificare un alimento di base crea una copia propria.

- [ ] **Step 1: Test nel browser.** Creare un alimento e usarlo; correggerlo non cambia ieri; un nome già usato viene segnalato; eliminandolo sparisce dalla ricerca e non dal diario, e si può ripristinare. Ricetta con due ingredienti e peso da cotta, poi 200 g nel diario con i valori giusti. Salvare un pranzo come pasto e reinserirlo con un tocco un altro giorno.
- [ ] **Step 2:** Implementare, commit.

### Task 9: Scanner

**Files:** Create `src/platform/scanner.ts`, `Scanner.tsx`; Modify `vite.config.ts`; Test `tests/e2e/scanner.spec.ts`

**Interfaces:**
- Produces: `openCamera(video): Promise<{ stop(): void }>`; `readBarcode(image): Promise<string | null>` per EAN-13, EAN-8 e UPC-A.

- [ ] **Step 1:** Il file wasm di zxing è servito dall'app (di norma la libreria lo scarica da un altro sito) ed è tra quelli disponibili offline, perché un prodotto già usato si riconosce anche senza rete.
- [ ] **Step 2: Test nel browser** con il video finto di Chromium, da un'immagine EAN-13 generata: il codice viene letto e apre il prodotto. Cerca prima sul telefono, poi online. Codice assente online: si crea l'alimento con il codice già compilato. Permesso negato: spiega e offre l'inserimento a mano. Chiudendo, cambiando schermata o mettendo l'app in secondo piano le tracce video risultano ferme. Un codice letto non fa partire due richieste.
- [ ] **Step 3:** Implementare, commit.

### Task 10: Profilo e obiettivo

**Files:** Create `GoalScreen.tsx`; Test `tests/e2e/goal.spec.ts`

**Interfaces:**
- Produces: rotta `#/nutrizione/obiettivo`; `useEnergy(date)`, che unisce profilo, peso, consumo e obiettivo per diario e Oggi.

- [ ] **Step 1: Test nel browser.** Senza profilo il diario funziona e invita a compilarlo. Sesso e peso già presenti non si richiedono. La schermata mostra consumo stimato e su cosa si basa ("Dal 6 al 26 dicembre: 18 giorni completi, 15 pesate") oppure cosa manca. Ritmo tra 0,25% e 1% in perdita e tra 0,1% e 0,5% in aumento, tradotto in kg a settimana. Se scatta il limite del basale lo spiega.
- [ ] **Step 2:** Implementare, commit.

### Task 11: Oggi e Progressi

**Files:** Create `CaloriesCard.tsx`, `WeightPanel.tsx`; Modify `TodayScreen.tsx`, `ProgressScreen.tsx`, `WorkoutDetail.tsx`, `SettingsScreen.tsx` (fonti dei dati)

- [ ] **Step 1: Test nel browser.** In Oggi: calorie e proteine rimanenti, con un tocco si va al diario. In Progressi, nuova sezione "Peso": pesate e tendenza, e sotto, sullo stesso periodo, il massimale stimato di un esercizio a scelta. Nel dettaglio di un allenamento: "Circa 380 kcal, già comprese nel consumo".
- [ ] **Step 2:** Implementare, commit.

### Task 12: Prova completa

**Files:** Create `tests/e2e/full-day.spec.ts`; Modify `docs/prova-su-iphone.md`, `README.md`

- [ ] **Step 1:** Una giornata intera: ricerca locale, prodotto scansionato (rete simulata), pasto salvato, giornata completa, peso, obiettivo; backup, dati cancellati, ripristino, stessi totali. Poi 5 settimane di dati e il consumo passa da formula a dati.
- [ ] **Step 2:** Aggiornamento reale dalla versione pubblicata a questa con dati dentro: nulla si perde.
- [ ] **Step 3:** Schermate a 375x667: nessuno sforamento, bersagli da 44 px. Peso dell'app scaricata annotato nel README.
- [ ] **Step 4:** Guida: scanner con prodotti veri in luce scarsa, permesso della fotocamera chiesto di nuovo o ricordato, tastiera.
- [ ] **Step 5:** `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e`: tutto verde. Commit.
