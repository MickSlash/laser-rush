# Laser Rush — regole e meccaniche di gioco

Documentazione di gioco dettagliata. Panoramica del progetto: [README](../README.it.md).


Platform multiplayer browser per otto partecipanti (umani, bot e spettatori), ispirato ai disegni originali: conifere, acido, bolle, fulmini, laser, trampolini, spuntoni, lava e motosega su guida blu. I due mostri forniti sono integrati come nemici animati.

**Gioca online: https://laser-rush.onrender.com** — pubblicato su Render Free, regione Francoforte, con HTTPS e WebSocket sicuri.

## Gioca

Richiede Node.js 22 o superiore. Su Windows puoi aprire **AVVIA_GIOCO.cmd**, che installa la dipendenza WebSocket `ws` dal registro npm se manca e poi avvia il server.

Oppure usa:

```sh
npm ci
npm start
```

Se hai Node ma non npm:

```sh
node scripts/install.mjs
node server.mjs
```

Apri **http://127.0.0.1:3000**, scegli il nome e crea una stanza. Nella lobby scegli **numero e difficoltà dei bot**, premi **Applica**, poi **Avvia la gara**. Il limite di otto posti include gli spettatori. Un umano che entra in una lobby piena sostituisce un bot. Gli ospiti umani devono premere **Sono pronto**; bot e spettatori non bloccano l'avvio.

Per guardare una gara senza correre, seleziona **Entra come spettatore** prima di creare o raggiungere la stanza. Puoi così creare una gara di soli bot da osservare. Puoi anche entrare da spettatore durante una gara, se ci sono posti liberi.

### Comandi

| Azione | Tastiera / mouse | Touch |
|---|---|---|
| Movimento | A / D oppure ← / → | ← / → |
| Salto | Spazio, W oppure ↑ | ↑ |
| Scatto | Shift oppure X | ϟ |
| Spinta | Tieni clic sinistro, rilascia per colpire | Tieni SPINGI e rilascia |
| Chat | Invio per aprire/inviare, Esc per chiudere | Chat della stanza |
| Cambia runner osservato | Q / E | Frecce del selettore spettatore |

- Scatto di 0,16 secondi, con ricarica di 2,2 secondi. Non rende invulnerabili.
- Piccola tolleranza dopo il bordo e per il salto premuto poco prima dell'atterraggio.
- I trampolini danno automaticamente un salto più alto.
- Dopo il traguardo o l'eliminazione appare il selettore **Runner da seguire**, utilizzabile anche con i pulsanti precedente/successivo.
- **Esci** libera il posto. Se esce il creatore, il ruolo passa a un altro umano.

## Regole

- Cinque round procedurali condivisi, con ambientazioni diverse e finale più lunga, con laser più rapidi.
- Tre minuti per round, preceduti da un conto alla rovescia di tre secondi.
- Chi arriva entro il limite si qualifica; gli altri vengono eliminati. Se tutti arrivano, il round termina prima.
- Il round successivo parte automaticamente dopo nove secondi. Il creatore può anticiparlo.
- Nella finale vince il primo al traguardo. Se nessuno arriva, non c'è vincitore.
- Ogni morte causa taglio, fusione o un'altra animazione stilizzata, poi respawn all'inizio del round. Il tempo continua a scorrere.
- I bot hanno gli stessi movimenti e collisioni degli umani. I bot aspettano una finestra di salto davanti alle trappole mobili. Commettono errori di reazione deterministici diversi per percorso e tentativo, più frequenti in modalità facile e normale; anche gli esperti possono fallire. Dopo gli errori diventano più prudenti nello stesso round. Non usano teletrasporti o invulnerabilità.
- Il podio mostra ordine e tempi di arrivo. Laser e fulmini lampeggiano durante il preavviso di attivazione.

## Rete locale e HTTPS

Su altri dispositivi della stessa rete apri `http://IP-DEL-PC:3000` e inserisci il codice stanza. Un invito copiato da `127.0.0.1` vale solo sullo stesso computer: per inviti LAN apri prima il gioco tramite l'IP del computer. Il firewall deve consentire la porta 3000.

Per Internet è incluso **render.yaml** per un Web Service Render gratuito a Francoforte. Carica il progetto su GitHub, collega il repository a Render con il Blueprint, oppure configura:

- Runtime: Node; piano: Free; regione: Frankfurt.
- Build: `npm ci --omit=dev`.
- Start: `node server.mjs`.
- Health check: `/health`.
- Il server usa `PORT` assegnata dall'host. Il browser usa automaticamente WSS quando la pagina è HTTPS.

La prima pubblicazione è stata completata il 16 settembre 2026. HTTPS viene gestito dall'host. Usa una sola istanza: le stanze sono in memoria e un riavvio le cancella. Un hosting gratuito può sospendersi o riavviarsi; non garantisce partite ininterrotte. Dopo un periodo di inattività la prima apertura può richiedere circa un minuto.

## Fluidità e sessioni

- Simulazione sul server a 60 Hz con passo fisso e recupero limitato dei ritardi.
- Comandi WebSocket a 60 Hz e stati a 20 Hz. Il percorso viene trasmesso all'inizio, al cambio round e alla riconnessione.
- Predizione immediata del personaggio locale, replay dei comandi non confermati e correzioni visive graduali.
- Interpolazione degli altri runner con un buffer di 100 ms. Le teletraslazioni di respawn restano istantanee.
- ID pubblici separati dai token segreti. Il token è conservato solo nella sessione della scheda; non viene inviato nella classifica o nell'URL WebSocket.
- Recupero automatico dopo un ricaricamento della pagina o una breve disconnessione. Hai 60 secondi per riconnetterti prima che il posto venga liberato. Chiudere definitivamente la scheda può perdere il token.
- Limiti su messaggi, creazione delle stanze, payload e code di input. Le posizioni inviate da un client non vengono accettate.

Le prestazioni su Internet dipendono da ping, dispositivo e host. La verifica locale non è un benchmark di capacità del piano gratuito. Per più istanze occorrono assegnazione delle stanze e coordinamento fra server.

## Verifica

```sh
node --test
```

I test coprono 500 percorsi, 1.500 gare con bot e nemici attivi, collisioni, respawn, scatto, tolleranza dei salti, deadline, cinque round, spettatori, interpolazione e replay di comandi non confermati. L'integrazione usa client WebSocket reali per verificare autenticazione, autorizzazioni del creatore, bot, pronti, ingresso da spettatore, invio del percorso, input, riconnessione e passaggio del ruolo di creatore.

I font Google sono facoltativi: il gioco usa i font di sistema se non sono raggiungibili. La grafica usa Canvas e 19 sprite PNG con trasparenza. Le fotografie originali non vengono pubblicate. Vedi [assets/README.md](../assets/README.md) per provenienza e prompt degli sprite.

## Mostri e trappole mobili

- Laser rotanti in ogni round; velocità e raggio aumentano. La finale introduce due fasci incrociati per rotore. Il cerchio tratteggiato indica la zona di rotazione.
- Dal secondo round i laser fissi sono accoppiati; nella finale diventano gruppi di tre a diverse altezze.
- La motosega riprende la guida blu, i denti irregolari e la spirale del disegno: la lama gira e scorre avanti e indietro. Toccarla causa il taglio e il respawn iniziale.
- Teschioragno: pattugliamento oscillante, zampe alternate, mandibola mobile e fluttuazione. Belva: pattugliamento con cambio direzione, passi, braccia, coda e respiro animati. Il contatto con il corpo è letale; i nemici vanno evitati con salto o trampolino.
- Il movimento dei nemici e le collisioni usano lo stesso tempo e la stessa geometria su server e browser. Gli sprite sono animati per parti via Canvas, senza video o download di fotogrammi durante la partita.
- Verifica aggiornamento: 33 test, inclusi 500 percorsi e 1.500 gare con bot, nemici attivi e scadenza a 180 secondi; almeno il 90% dei percorsi campionati viene completato per ciascun livello dei bot. Le simulazioni non garantiscono che ogni possibile seed sia semplice: il quinto round resta il più impegnativo.

## Nemici che attaccano

- La Belva avvista il runner più vicino nella propria zona, corre verso di lui, prepara l’artigliata per 0,45 secondi, attacca e recupera. Sei nuove pose raster animano corsa, preparazione, colpo e recupero. Resta sulla propria piattaforma e lascia libera la zona di atterraggio.
- Il Teschioragno prepara la palla di fuoco per 0,8 secondi: compare un punto esclamativo e la mandibola si apre. Il colpo è diretto verso la posizione avvistata, non segue il bersaglio in volo. I proiettili durano 2,5 secondi e sono limitati a 24 per stanza.
- Spettatori, eliminati, personaggi in respawn e runner già arrivati non vengono inseguiti. I bot sono bersagli come gli umani.
- Laser verticali alti 150 unità con preavviso di 0,35 secondi e intervallo di spegnimento; occorre aspettare e attraversarli quando sono spenti.
- Posizioni e stati dei nemici e proiettili sono inclusi negli aggiornamenti WebSocket a 20 Hz. Gli spettatori vedono i nemici interpolati; il personaggio locale usa gli ultimi stati autoritativi con breve estrapolazione.

## Bestiario dei 16 disegni

Il pulsante **Bestiario · 16 nemici** apre le anteprime animate con bersaglio e attacchi reali. Il timer della gara continua: il bestiario non mette in pausa una partita multiplayer. Le illustrazioni sono animate per parti via Canvas, con pose di pattuglia, inseguimento, preparazione, attacco e recupero.

I round introducono rispettivamente 3, 3, 4, 4 e 2 nemici nuovi. Tutti i 16 tipi appaiono in ciascun torneo completo; nella finale tornano anche Squalomorfo e Titanomech. L’ordine cambia con il seed. Belva, Teschioragno e le trappole precedenti restano presenti.

`bestiary.mjs` contiene movimenti e attacchi distinti: cariche, balzi, pugno telescopico, onde d’urto, gocce, acido in parabola, colpi ondulanti, raffiche e schegge. I colpi a distanza mirano alla posizione avvistata, hanno durata limitata e un massimo complessivo di 64 proiettili per stanza (il Teschioragno conserva la soglia di 24). La linea tratteggiata indica la direzione di mira, non l’intera traiettoria dei colpi ad arco o a ventaglio. Il torso è la zona di contatto; appendici decorative e aloni possono sporgere.

Le immagini dei nuovi nemici vengono precaricate per round; il bestiario carica la collezione quando lo apri. Non occorrono librerie di animazione o video. `bestiary.test.mjs` verifica copertura dei 16 tipi, stati, preavvisi, attacchi, esclusione degli spettatori, scadenza e gravità dei proiettili.

## Spinta fra avversari

- Premi il **tasto sinistro del mouse nell’area di gioco** oppure **SPINGI** su touch. Le due mani allungabili a tre dita riprendono un disegno originale e usano esattamente il colore del runner. Animazione Canvas con preparazione, estensione e rientro (0,42 secondi totali). Nessun asset raster aggiuntivo.
- Cooldown **7 secondi**, mostrato accanto allo scatto. Anche un colpo a vuoto consuma il cooldown; tenere premuto non ripete la spinta. Morire non azzera la ricarica; un nuovo round sì.
- Colpisce un solo avversario: il più vicino davanti, alla stessa altezza, entro 76–100 unità oltre il corpo in base alla carica. Impatto al termine dell’estensione, dopo 0,21 secondi. Direzione bloccata all’avvio.
- Rinculo orizzontale con breve sollevamento; controllo limitato per 0,18 secondi e recupero graduale. Può far cadere nelle trappole. Protezione dalle altre spinte di 0,9 secondi dopo l’impatto e 1,2 secondi al respawn. Non rende immuni alle trappole.
- Bot e umani seguono le stesse regole; i bot scelgono occasioni brevi in base alla difficoltà. Spettatori, eliminati e qualificati sono esclusi. Il server sceglie bersaglio e forza; il browser predice soltanto il proprio gesto.
- Test aggiunti su raggio, direzione, cooldown, pressione mantenuta, respawn, colpi simultanei, esclusioni, bot e riconciliazione. L’integrazione WebSocket verifica una spinta reale tra due client e rifiuta valori di forza/cooldown inviati dal client.

## Chat e ritmo degli attacchi

- **Invio** apre la chat della stanza e invia il messaggio; **Esc** chiude il campo. Disponibile anche agli spettatori e fra i round. I comandi di gioco vengono disattivati mentre scrivi.
- Massimo 240 caratteri per messaggio e quattro messaggi ogni cinque secondi. Gli ultimi 50 messaggi restano in memoria nella stanza, anche alla riconnessione; scompaiono quando la stanza viene rimossa o il server si riavvia.
- Il server assegna nome e identità del mittente e invia i messaggi soltanto alla sua stanza. Il testo viene mostrato letteralmente, senza interpretare HTML.
- Velocità iniziale dei proiettili nemici aumentata del 20%. Il recupero dei nemici a distanza del bestiario scende da 1,5 a 0,85 secondi; le raffiche della torretta hanno intervalli di 0,12 secondi. Il Teschioragno recupera in `1,55 − round × 0,12` secondi. I preavvisi visivi restano invariati.
- Test aggiunti per chat, identità, isolamento delle stanze, spettatori, cronologia, limiti e ritmo di fuoco. Verificati nel browser invio, testo letterale, separazione dai comandi e spinta con clic sinistro.

## Sabotaggi, pedane fragili e spinta caricata

- Tieni il clic sinistro nell’area di gioco (oppure SPINGI su touch): carica fino a un secondo, poi rilascia. A carica piena il colpo parte automaticamente; mantenere premuto non ripete. Un clic breve dà una spinta leggera. La forza orizzontale passa da 620 a 920 unità/s e la portata da 76 a 100. Cooldown sempre 7 secondi dal colpo.
- Mentre carichi corri al 55% della velocità, puoi saltare e lo scatto viene disattivato. Chat, perdita del focus, disconnessione, morte e colpi subiti annullano la preparazione. Le mani e la barra di carica hanno il colore del runner; la potenza viene calcolata sul server.
- Le piccole pedane di legno si crepano al primo passaggio: dopo 0,9 secondi cadono e lasciano un buco per 3 secondi. Poi ricompaiono. Il primo runner prepara la trappola per chi segue; anche lui può cadere se resta fermo.
- Calpesta i pulsanti arancioni SABOTA: il cavo indica il laser collegato più avanti. Preavviso di 0,6 secondi, fascio attivo per 1,4 secondi, ricarica di 10 secondi. Bisogna uscire e rientrare sul pulsante per riattivarlo; il laser può colpire anche chi lo ha acceso.
- La partenza e il traguardo restano solidi. Pedane e pulsanti aumentano nei round più lunghi. Spettatori ed eliminati non possono attivarli. Stato e tempi delle trappole sono condivisi via WebSocket, anche alla riconnessione.
- Le simulazioni dei bot includono cadute e sabotaggi attivi. I test coprono preavviso, ricomparsa, collisioni, cooldown, annullamento della carica, potenza server e predizione senza modificare le trappole condivise.

## Prisma, eventi e cattiverie
La finale usa un bioma di vetro ambrato e picchi argentati ispirato alla foto dell'autore. I quattro ostacoli del nuovo disegno compaiono progressivamente nei round e tutti insieme nella finale: fiamme intermittenti, cristalli oscillanti, zanne a caduta e rampe dentate. Asset e prompt in [assets/obstacles-prompts.md](../assets/obstacles-prompts.md).

Ogni 30 secondi della finale un evento dura 8 secondi, annunciato 3 secondi prima: gravità all'80% (30s e 120s), vento laterale (60s destra, 150s sinistra), laser accelerati del 70% (90s). Il tempo dei laser è integrato per evitare salti di posizione; server e client condividono fisica e geometria. Le molle compensano la gravità ridotta per mantenere attraversabili le zone di atterraggio.

Il riepilogo di fine round mostra spinte riuscite e KO provocati. Un KO viene attribuito all'ultima spinta entro 1,75s, oppure al proprietario del laser sabotato o della pedana ceduta (caduta entro 2s). I KO sono morti con respawn, non eliminazioni per tempo scaduto. La medaglia «Infame del round» usa 3 punti per KO + 1 per spinta; in parità prevalgono KO, spinte, poi ID stabile. Nessuna medaglia senza azioni riuscite. I contatori sopravvivono ai respawn e si azzerano al round successivo.
