# Palestra

Web app per iPhone che registra allenamenti e recuperi, anche senza rete, e mostra i progressi in SBD, streetlifting e calisthenics.
I dati restano sul telefono: in questo repository c'è solo il codice.

```
npm install
npm run dev         # sviluppo
npm test            # test dei calcoli e dei dati
npm run build && npm run e2e   # test nel browser
```

Per installarla e provarla sul telefono: `docs/prova-su-iphone.md`.
Il formato del backup è descritto in `docs/formato-backup.md`.

Per pubblicarla, in GitHub: Settings > Pages > Source: **GitHub Actions**. Ogni modifica su `main` viene pubblicata se tutti i test passano.

Design e piano sono in `docs/superpowers/`.

## Dati degli alimenti

- Alimenti di base: USDA FoodData Central, SR Legacy (pubblico dominio, CC0). `scripts/foods-map.json` abbina i nomi italiani alle voci USDA; `npm run foods` rigenera `src/data/foods.ts`.
- Prodotti confezionati: [Open Food Facts](https://world.openfoodfacts.org), licenza ODbL, letti solo quando l'utente cerca o scansiona.

Peso dell'app la prima volta: circa 0,6 MB compressi (1,5 MB sul telefono), di cui 0,4 per il lettore di codici a barre ([zxing-wasm](https://github.com/Sec-ant/zxing-wasm), MIT). Poi funziona senza rete.
