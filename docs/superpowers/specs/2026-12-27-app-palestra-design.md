# App palestra + nutrizione: design

Stato: approvato il 2026-12-27. Le voci marcate **[proposta]** sono scelte di chi
scrive, non richieste esplicite: si possono cambiare.

## Intento

Un'unica app per iPhone, per una sola persona, che sostituisca più app a pagamento:
registra allenamenti e recuperi, mostra i miglioramenti in ogni disciplina (SBD,
calisthenics, streetlifting) e confronta le calorie assunte con quelle consumate.

## Obiettivi

1. Registrare una serie in palestra con pochi tocchi, anche senza rete.
2. Vedere se si migliora, con la metrica giusta per ogni disciplina.
3. Tenere il diario alimentare con ricerca, codice a barre e alimenti propri.
4. Conoscere il proprio fabbisogno reale, corretto dai dati.

## Fuori ambito

- App Store, account, server, funzioni social, abbonamenti, pubblicità.
- Apple Salute e Apple Watch: una web app non può accedervi.
- Coach AI, video degli esercizi, importazione da altre app.

## Da evitare a ogni costo

- Perdere lo storico.
- Un'app più lenta di un blocco note tra una serie e l'altra.
- Numeri che sembrano precisi ma non lo sono: le stime vanno chiamate stime.

## Vincoli

- L'utente non ha un Mac. L'app si installa da Safari con "Aggiungi a Home".
- **Schermo bloccato:** iOS sospende il codice della web app, quindi il timer non può
  suonare. Con l'app aperta lo schermo resta acceso (Wake Lock, richiede iOS 18.4+).
- **Conservazione dati:** le fonti non concordano del tutto su quanto iOS conservi i
  dati delle web app in Home. Il backup è quindi una funzione essenziale.
- **Vibrazione:** non disponibile per le web app su iPhone; si usano suono e colore.
- **Hosting [proposta]:** GitHub Pages, gratis con repository pubblico. È pubblico solo
  il codice: allenamenti, peso e diario restano sul telefono.
- L'origine web è condivisa con la dashboard aeroponica: usare nomi propri per
  database, cache e chiavi, e non cancellare mai dati altrui (`localStorage.clear()`).

## Approcci considerati

| Approccio | Pro | Contro |
|---|---|---|
| A. Nativa con Mac | Apple Salute, timer a schermo bloccato | Serve un Mac |
| **B. Web app in Home (scelta dall'utente)** | Gratis, subito provabile, si aggiorna da sola | Niente Salute, niente timer a schermo bloccato |
| C. Nativa compilata online | Come A | 99 $ l'anno, prove lente |

L'utente ha scelto B perché non ha un Mac. Il backup usa un formato documentato e
versionato, così un eventuale passaggio a C può importare lo storico.

## Struttura

Quattro schede in basso: **Oggi**, **Allenamento**, **Progressi**, **Nutrizione**.
Impostazioni e backup dall'icona in alto. Interfaccia in italiano, kg, tema scuro
[proposta], comandi grandi e utilizzabili con una mano.

```
 Panca piana                 RPE obiettivo 8
 Serie  Ultima volta    kg     reps  RPE
  1     90 x 5 @7.5    [92.5]  [5]   [8]   ✓
  2     90 x 5 @8      [92.5]  [5]   [ ]   ○
  3     90 x 5 @8.5    [92.5]  [5]   [ ]   ○
 ------------------------------------------
  RECUPERO  2:14     -15s   +15s   Salta
```

## Fase 1: allenamento

### Esercizi
- Catalogo iniziale di circa 150 esercizi con nome italiano, disciplina, muscoli
  principali e secondari, tipo di misura. Si possono aggiungere esercizi propri.
- Tipi di misura: `peso x ripetizioni`, `corpo libero x ripetizioni`,
  `corpo libero + zavorra x ripetizioni` (zavorra negativa = assistenza),
  `tenuta in secondi` (con zavorra facoltativa).

### Schede e sessione
- Schede con esercizi, serie, intervallo di ripetizioni o secondi, RPE obiettivo,
  recupero, superserie e note. Una sessione può partire da una scheda o vuota.
- Ogni serie mostra i valori della volta precedente e li propone già compilati.
- Tipi di serie: riscaldamento, normale, cedimento, back-off. Il riscaldamento non
  conta in volume e record.
- Ogni modifica è salvata subito: chiudendo l'app, la sessione riprende dov'era.
- Calcolatore dei dischi e serie di riscaldamento suggerite.
- **Progressione [proposta]:** se tutte le serie di lavoro raggiungono il massimo
  dell'intervallo con RPE non superiore all'obiettivo, l'app suggerisce l'incremento
  (predefinito 2,5 kg, modificabile per esercizio). È un suggerimento, mai automatico.

### Recupero
- Parte quando si conferma una serie. Durata: scheda, poi esercizio, poi predefinito
  (3 min fondamentali, 90 s gli altri).
- Si salva l'orario di fine, non un conteggio: tornando nell'app il tempo è corretto.
- Avviso sonoro e cambio colore ad app aperta. Si registra anche il recupero effettivo.

### Metriche per disciplina
- **Massimale stimato (e1RM):** Epley con ripetizioni effettive
  `n = ripetizioni + (10 - RPE)`; senza RPE, `n = ripetizioni`.
  `e1RM = carico x (1 + n/30)`; se `n = 1`, è il carico stesso. Calcolato solo per
  `n <= 12`, sempre indicato come stima e distinto dai massimali reali.
- **SBD:** e1RM e massimale reale di squat, panca, stacco; totale; punteggio DOTS.
- **Streetlifting:** muscle-up, trazioni, dip, squat. Per i primi tre il carico è peso
  corporeo del giorno + zavorra; l'e1RM si mostra come zavorra equivalente
  (`e1RM totale - peso corporeo`). Totale e rapporto con il peso corporeo.
- **Calisthenics:** record di ripetizioni e secondi, più percorsi a livelli per planche,
  front lever, back lever, verticale, piegamenti in verticale, muscle-up, L-sit/V-sit,
  human flag, trazione a un braccio, pistol squat. Ogni livello ha un traguardo
  modificabile (es. 3 x 10 s), raggiunto il quale l'app propone il successivo.

### Progressi
- Grafici per esercizio (1, 3, 6, 12 mesi, tutto): e1RM, miglior serie, volume.
- Record evidenziati quando avvengono e nello storico.
- Serie settimanali per gruppo muscolare: 1 per i principali, 0,5 per i secondari.
- Calendario e storico modificabile. Correggendo una serie, record e grafici si
  ricalcolano: sono derivati, non salvati.

### Backup
- Esportazione di tutti i dati in un file JSON con numero di versione, tramite il menu
  Condividi di iOS (File, iCloud Drive).
- Promemoria se l'ultimo backup ha più di 7 giorni.
- Il ripristino valida il file, mostra cosa contiene e chiede conferma prima di
  sostituire i dati. Un file non valido non modifica nulla.
- Al primo avvio si richiede l'archiviazione persistente del browser.

## Fase 2: nutrizione

### Alimenti
Nessun database è completo: si combinano tre fonti.
1. **Base offline:** qualche centinaio di alimenti comuni con nomi italiani e valori
   per 100 g da USDA FoodData Central (pubblico dominio, CC0).
2. **Confezionati:** Open Food Facts, per codice a barre e per nome. Quelli usati
   restano sul telefono. Va mostrata la fonte (licenza ODbL).
3. **Propri:** alimenti e ricette creati dall'utente.

I dati CREA non si usano: la licenza di riutilizzo non è stata verificata.
I dati di Open Food Facts sono inseriti da utenti: prodotti senza calorie o con macro
incoerenti (scarto oltre il 20% rispetto a 4/4/9) sono segnalati e correggibili.

### Diario
- Pasti: colazione, pranzo, cena, spuntini. Quantità in grammi o porzioni.
- Recenti e frequenti in cima, pasti salvati, copia da un altro giorno, aggiunta rapida
  di sole calorie.
- Calorie, proteine, carboidrati, grassi e fibre, con obiettivo giornaliero.
- Il diario salva i valori al momento dell'inserimento: correggere un alimento non
  cambia i giorni passati.
- Un giorno si può segnare come **completo**; solo quelli completi entrano nei calcoli.

### Calorie consumate
- **Partenza:** Mifflin-St Jeor x fattore di attività.
- **Correzione settimanale:** sugli ultimi 21 giorni,
  `consumo = media assunta - (variazione del peso di tendenza x 7700 / giorni)`.
  Il peso di tendenza è una media mobile esponenziale (alfa 0,1).
- Servono almeno 14 giorni di dati, 10 giorni completi e 6 pesate; altrimenti resta la
  stima precedente e l'app dice cosa manca. Variazione massima: 150 kcal a settimana.
- **Calorie dell'allenamento:** `MET x peso x ore`, solo informative. Sono già dentro il
  consumo totale: sommarle all'obiettivo le conterebbe due volte.
- **Obiettivo:** perdere, mantenere o aumentare, con ritmo scelto e limitato (perdita
  massima 1% del peso a settimana; mai sotto il metabolismo basale stimato).
  Proteine predefinite 2 g/kg, modificabili.

La scheda **Oggi** unisce allenamento previsto, calorie e macro rimanenti e peso.
**Progressi** permette di sovrapporre peso di tendenza ed e1RM.

## Errori e casi limite

- Senza rete: tutto funziona tranne la ricerca online; lo scanner lo dice e offre
  l'inserimento manuale.
- Codice non trovato: si crea l'alimento con il codice già compilato.
- Fotocamera negata: inserimento manuale del codice.
- Peso corporeo assente per un esercizio zavorrato: si usa l'ultimo noto; se non
  esiste, viene chiesto.
- Aggiornamenti dell'app: mai durante una sessione in corso; migrazioni dati testate.

## Tecnica [proposta]

- TypeScript, React, Vite; IndexedDB tramite Dexie; service worker per l'uso offline;
  lettura dei codici a barre con zxing-wasm incluso nell'app.
- Calcoli (e1RM, DOTS, record, recupero, tendenza, consumo) in moduli puri, separati da
  interfaccia e dati.
- Test unitari sui calcoli e sul backup; test nel browser sul percorso scheda, sessione,
  recupero, storico, backup e ripristino, anche offline.
- Repository dedicato (`app-palestra`), separato dalla dashboard aeroponica.

## Da verificare durante i lavori

- ~~Coefficienti DOTS~~: verificati nel codice di OpenPowerlifting
  (`crates/coefficients/src/dots.rs`); i valori di riferimento sono nel piano.
- Accesso diretto dal browser a Open Food Facts (CORS), limiti di richieste e requisiti
  di identificazione: prima attività della fase 2. Se non è possibile, si include un
  estratto dei prodotti italiani.
- Sul telefono dell'utente: schermo acceso, suono, fotocamera, Condividi e
  conservazione dei dati.

## Quando è finita

- **Fase 1:** installata sull'iPhone, un allenamento completo si registra in modalità
  aereo, si ritrova nei progressi e sopravvive a esportazione e ripristino.
- **Fase 2:** una giornata si registra con ricerca, scanner e pasto salvato, e il consumo
  stimato si aggiorna mostrando i dati su cui si basa.

Ogni fase ha un proprio piano. La seconda parte dopo che la prima è stata usata in
palestra. A chi costruisce restano aspetto grafico, organizzazione del codice e
composizione dei cataloghi.
