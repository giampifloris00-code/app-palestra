# Formato del backup

File JSON in UTF-8, chiamato `palestra-backup-AAAA-MM-GG.json`.

| Campo | Contenuto |
|---|---|
| `app` | sempre `app-palestra` |
| `version` | versione del formato, ora `3` |
| `exportedAt` | istante dell'esportazione |
| `data` | le tabelle elencate sotto |

`data` contiene `exercises`, `templates`, `workouts`, `bodyweights`, `skills` (liste) e `settings` (oggetto).
I campi di ogni tabella sono i tipi con lo stesso nome in `src/domain/types.ts`.

Dalla versione 2 contiene anche `foods` (alimenti propri e presi da Open Food Facts), `diary`, `diaryDays`, `savedMeals` e `nutrition` (il profilo, al massimo uno).
I file della versione 1 si leggono ancora: la nutrizione risulta vuota.
Dalla versione 3 contiene anche `maxes`, i massimali inseriti a mano. I file della versione 2 si leggono ancora, senza massimali.

- Istanti: millisecondi epoch. Giorni: `AAAA-MM-GG` in ora locale. Pesi in kg, durate in secondi.
- `null` significa "non registrato".
- `weightKg` di una serie è il carico esterno: bilanciere, zavorra, oppure assistenza se negativo.
- Una sessione con `endedAt: null` era ancora in corso.
- Ogni `exerciseId` deve esistere in `exercises`.

- Valori alimentari in grammi, tranne `kcal`; carboidrati al netto delle fibre; `fiber: null` significa non dichiarata.
- Le voci del diario contengono i propri valori: gli `id` degli alimenti `base:…` possono non esistere nel file.

Record, massimali stimati e totali non sono nel file: si ricalcolano dalle serie e da `maxes`.
Chi cambia il formato deve aumentare `version` e continuare a leggere le versioni precedenti.
