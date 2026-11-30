# Laser Rush

Gioco di corsa a piattaforme nel browser per un massimo di otto partecipanti — persone, bot e spettatori — con un
server autoritativo in tempo reale, predizione lato client e cinque round generati proceduralmente.

**Gioca: <https://laser-rush.onrender.com>** (hosting gratuito: dopo un periodo di inattività il primo caricamento
può richiedere 20–60 secondi, il tempo di risvegliare il server). [English](README.md)

![Un round con sette bot](docs/media/gameplay.gif)

## Cosa fa

- **Stanze multiplayer.** Crei una stanza, condividi il codice invito, riempi i posti liberi con bot di tre livelli
  oppure entri come spettatore e segui qualsiasi corridore.
- **Cinque round, un torneo.** Ogni round è generato da un seed condiviso: tre minuti per arrivare alla bandiera,
  qualificarsi o essere eliminati, poi una finale più lunga con eventi a tempo (gravità ridotta, vento laterale,
  laser più veloci).
- **Pericoli ovunque.** Laser rotanti e fissi, una motosega su guida, pedane che crollano, laser di sabotaggio
  attivati dai giocatori e 16 nemici animati che inseguono, caricano o sparano.
- **Giocatori contro giocatori.** Una spinta caricata può far cadere gli avversari nelle trappole; il riepilogo di
  fine round conta spinte e KO e assegna una medaglia.
- **Chat della stanza** per giocatori e spettatori, e comandi touch sul telefono.

| Lobby | Gara |
|---|---|
| ![Stanza con bot](docs/media/room.jpg) | ![Gara nella foresta elettrica](docs/media/race.jpg) |

## Come funziona la rete

```mermaid
sequenceDiagram
  participant C as Browser (ogni giocatore)
  participant S as Server Node (autoritativo)
  C->>S: comandi via WebSocket, 60 Hz
  Note over S: simulazione a passo fisso, 60 Hz<br/>(giocatori, bot, nemici, trappole)
  S-->>C: stato della stanza, 20 Hz
  Note over C: corridore locale predetto subito,<br/>comandi non confermati rieseguiti a ogni aggiornamento
  Note over C: altri corridori interpolati<br/>con un buffer di 100 ms
```

- **Decide il server.** Esegue la simulazione a passo fisso di 60 Hz e non accetta mai posizioni dai client: i
  client inviano solo comandi. Anche forza e ricarica della spinta sono calcolate sul server.
- **Il client risponde subito.** Il corridore locale si muove appena premi un tasto; quando arriva lo stato
  autoritativo il client riesegue i comandi non ancora confermati e ammorbidisce la correzione. Gli altri corridori
  sono mostrati 100 ms nel passato e interpolati, così si muovono in modo fluido nonostante gli aggiornamenti a 20 Hz.
- **Stesse regole per tutti.** Livelli, fisica e trappole sono deterministici a partire dal seed del round e
  condivisi da server e browser; i nemici inseguono il corridore più vicino, quindi li simula solo il server. I bot
  usano gli stessi movimenti e le stesse collisioni delle persone, con errori di reazione deterministici che
  dipendono dal livello.
- **Le sessioni reggono le interruzioni.** Ogni giocatore ha un token di sessione segreto, separato dall'id
  pubblico; dopo un ricaricamento della pagina o una breve disconnessione ha 60 secondi per tornare allo stesso posto.
- **Limiti contro gli abusi.** Controllo dell'origine sulle richieste HTTP e WebSocket, limiti su frequenza dei
  messaggi, creazione delle stanze, dimensione dei dati e code di input, chat mostrata come testo letterale
  (4 messaggi ogni 5 secondi, 240 caratteri ciascuno).

## Tecnologie

Node.js 22 (moduli ES) e la libreria [`ws`](https://github.com/websockets/ws) sul server, unica dipendenza di
esecuzione. Nel browser HTML, CSS e Canvas 2D, senza framework e senza build. Test con il runner integrato
`node:test`. Pubblicato su Render (blueprint `render.yaml`, controllo di salute su `/health`).

## Avvio in locale

```bash
npm ci
npm start        # http://127.0.0.1:3000
```

Crea una stanza, scegli numero e livello dei bot, premi **Applica** e poi **Avvia la gara**.
Comandi: A/D o frecce per muoversi, Spazio/W/↑ per saltare, Shift/X per lo scatto, tieni premuto il tasto sinistro
del mouse per caricare la spinta, Invio per la chat. Altri dispositivi della stessa rete possono entrare da
`http://<ip-del-pc>:3000`.

Regole e meccaniche complete: [docs/REGOLE.md](docs/REGOLE.md).

## Test

```bash
npm test
```

38 test, tutti superati il 30/11/2026 (1–2 minuti circa). Comprendono:

- 500 percorsi generati e 1.500 gare con bot e nemici attivi, con la verifica che almeno il 90% dei percorsi
  campionati venga completato a ogni livello dei bot;
- fisica e regole: collisioni, respawn, scatto, tolleranza dei salti, scadenze, i cinque round, gli spettatori;
- rete: interpolazione e riesecuzione dei comandi non confermati;
- uno scenario completo con client WebSocket reali, che controlla autenticazione, permessi del creatore, bot, stato "pronto", spettatori,
  riconnessione, passaggio del ruolo di creatore, una spinta reale tra due client e il rifiuto dei valori di spinta
  inviati dal client.

`npm run format:check` verifica lo stile del codice (Prettier).

## Stato e limiti

Giocabile online da settembre 2026. Le stanze vivono in memoria su un'unica istanza: un riavvio dell'hosting
gratuito le cancella, e per usare più server servirebbe assegnare le stanze tra le istanze. La fluidità online
dipende dal ping e dal piano gratuito; i test non sono un benchmark di capacità.

## Come è stato sviluppato

Progettato e diretto da me — regole di gioco, mostri, trappole e direzione artistica — e sviluppato con agenti di
programmazione IA, che hanno scritto gran parte del codice seguendo le mie specifiche e le mie revisioni; i risultati
li ho verificati nel browser. Gli sprite di nemici e ostacoli vengono dai miei disegni, ritagliati o adattati
con uno strumento di generazione di immagini; fonti e prompt sono in [assets/README.md](assets/README.md) e
[assets/obstacles-prompts.md](assets/obstacles-prompts.md).

## Licenza

Codice: [MIT](LICENSE). Grafica in `assets/`: vedi [NOTICE.md](NOTICE.md).
