# Installare e provare l'app su iPhone

## Installazione

1. Apri `https://giampifloris00-code.github.io/app-palestra/` con **Safari**.
2. Tocca **Condividi**, poi **Aggiungi alla schermata Home**.
3. Da quel momento apri l'app **solo dall'icona**: i dati inseriti in Safari restano separati da quelli dell'app in Home.

Serve iOS 18.4 o successivo perché lo schermo resti acceso durante l'allenamento.

## Cosa controllare

I test automatici usano Chromium, non Safari. Questi punti si possono verificare solo sul telefono.

- [ ] In modalità aereo l'app si apre e registra una serie.
- [ ] Durante una sessione lo schermo non si spegne da solo.
- [ ] A fine recupero si sente il suono, con l'app aperta.
- [ ] Con l'interruttore silenzioso attivo: si sente o no? Se non si sente, resta il cambio di colore.
- [ ] Con la musica di un'altra app: il suono si sente e la musica non si ferma.
- [ ] Bloccando e riaprendo il telefono durante il recupero, il tempo è giusto.
- [ ] La tastiera dei pesi ha la virgola e `92,5` resta `92,5`.
- [ ] "Fai il backup" apre Condividi e il file si salva in File.
- [ ] "Ripristina da un file" legge quel file.
- [ ] Dopo una settimana senza aprire l'app i dati ci sono ancora.

A schermo bloccato il timer **non suona**: iOS sospende le app web. Il tempo resta comunque corretto.
