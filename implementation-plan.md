# Implementation Plan — AI-assisted Reading Tool

Sviluppo sequenziale in due macro-blocchi: backend prima, frontend dopo. Il frontend inizia solo quando tutti gli endpoint sono pronti e testati — nessun dato mock, nessun lavoro doppio.

---

## Fase 1 — Setup & Infrastruttura

Obiettivo: ambiente funzionante, build che gira, DB raggiungibile.

- [ ] Inizializzare struttura monorepo (`/frontend`, `/backend`)
- [ ] Configurare React + TypeScript + Vite + Tailwind sul frontend
- [ ] Configurare Express + TypeScript sul backend
- [ ] Scrivere schema Prisma iniziale (testi, sessioni, annotazioni, interazioni, eventi analytics)
- [ ] Configurare connessione MySQL e generare client Prisma
- [ ] Configurare variabili d'ambiente `.env` (API key, DB URL)
- [ ] Verificare che frontend e backend si avviino e comunichino

---

## Blocco Backend

### Fase B1 — Endpoint LLM

Obiettivo: tutti gli endpoint LLM funzionanti e testabili via Postman/curl.

- [ ] `POST /api/minimal` — selezione + contesto → traduzione o sinonimo contestuale (Haiku)
- [ ] `POST /api/classify` — selezione + contesto → categoria con score di confidenza per ciascuna (Sonnet)
- [ ] `POST /api/respond` — prompt + storia conversazione + lingua → risposta (Sonnet)
- [ ] `POST /api/exercise` — prompt Esercitati → incipit in inglese (Sonnet)
- [ ] `POST /api/feedback` — risposta utente + incipit + lingua → feedback (Sonnet)
- [ ] Logica di retry automatico lato backend (N tentativi configurabile via env)

---

### Fase B2 — Persistenza

Obiettivo: annotazioni e sessioni salvate e recuperabili dal DB.

- [ ] Schema Prisma completo: modelli `Session`, `Annotation`, `Interaction`
- [ ] `POST /api/annotations` — salva interazione completata
- [ ] `GET /api/annotations/:selectionId` — recupera annotazioni per una selezione
- [ ] `DELETE /api/annotations/:interactionId` — rimuove singola interazione
- [ ] `DELETE /api/annotations/:selectionId` — rimuove intera nota
- [ ] Creazione e gestione sessione partecipante (ID univoco, persistito nel DB)

---

### Fase B3 — Analytics

Obiettivo: tutti gli eventi tracciati ed esportabili.

- [ ] Modello Prisma `AnalyticsEvent`: `sessionId`, `type`, `payload` (JSON), `timestamp`
- [ ] Tracciamento evento: selezione (testo, posizione, nuova o annotata)
- [ ] Tracciamento evento: apertura pannello (categoria classificata, eventuale correzione)
- [ ] Tracciamento evento: prompt cliccato (tipo, modalità attiva, timestamp)
- [ ] Tracciamento evento: salvataggio e rimozione interazione o nota
- [ ] Tracciamento evento: toggle lingua e toggle Comprensione/Esercitati
- [ ] `GET /api/analytics/export` — esporta tutti gli eventi in CSV

---

## Blocco Frontend

### Fase F1 — Layout e testo

Obiettivo: testo leggibile a schermo con layout corretto e caricamento file.

- [ ] Layout colonna centrale con margini laterali liberi
- [ ] Barra in alto con titolo del testo
- [ ] Toggle IT/EN nella barra con salvataggio preferenza in `localStorage`
- [ ] Caricamento testo statico di default (hardcoded)
- [ ] Upload di testo personalizzato da file `.txt`

---

### Fase F2 — Selezione del testo

Obiettivo: il sistema rileva e visualizza correttamente le selezioni.

- [ ] Tokenizzare il testo in `<span>` per parola (prerequisito per highlight e annotazioni)
- [ ] Rilevamento selezione click-and-drag su span multipli
- [ ] Evidenziazione della selezione con sfondo leggero
- [ ] Distinzione visiva tra selezione nuova e parola già annotata
- [ ] Chiusura selezione al click fuori

---

### Fase F3 — Livello 1

Obiettivo: la selezione produce una risposta inline reale dal backend.

- [ ] Chiamata a `POST /api/minimal` al momento della selezione
- [ ] Elemento inline Livello 1 posizionato sotto la selezione
- [ ] Logica di posizionamento sopra se non c'è spazio sotto
- [ ] Skeleton di caricamento durante attesa
- [ ] Pulsante di espansione sull'elemento Livello 1
- [ ] Chiusura elemento al click fuori

---

### Fase F4 — Pannello Livello 2

Obiettivo: il pannello si apre inline con categoria reale e prompt suggeriti.

- [ ] Chiamata a `POST /api/classify` al click sul pulsante di espansione
- [ ] Pannello inline con stessa larghezza della colonna di testo
- [ ] Testo successivo alla selezione spinto sotto al pannello
- [ ] Auto-scroll per fare spazio al pannello
- [ ] Categoria label con risultato classificazione reale
- [ ] Menu a tendina per correggere la categoria, opzioni ordinate per confidenza
- [ ] Simbolo di avviso rosso con tooltip se categoria non pertinente
- [ ] Prompt suggeriti per categoria (tabella categorie → prompt da spec)
- [ ] Aggiornamento prompt in tempo reale al cambio categoria
- [ ] Chiamata a `POST /api/respond` al click su un prompt
- [ ] Prompt scompaiono al click e ricompaiono aggiornati dopo la risposta
- [ ] Skeleton di caricamento durante attesa risposta
- [ ] Messaggio di errore dopo N tentativi falliti
- [ ] Chiusura pannello al click fuori o tramite icona
- [ ] Comportamento alla nuova selezione con pannello già aperto

---

### Fase F5 — Modalità Comprensione e Esercitati

Obiettivo: entrambe le modalità complete con chiamate API reali.

- [ ] Bottone toggle Comprensione/Esercitati in alto a destra del pannello
- [ ] Default Comprensione durante lettura
- [ ] Aggiornamento prompt in tempo reale al cambio modalità

**Comprensione**

- [ ] Prompt suggeriti formulati come inviti all'esplorazione
- [ ] Bottone "Ho un'altra domanda" sotto i prompt
- [ ] Campo input domanda libera al click sul bottone
- [ ] Invio domanda libera a `POST /api/respond` con storia conversazione

**Esercitati**

- [ ] Prompt suggeriti formulati all'imperativo
- [ ] Chiamata a `POST /api/exercise` al click su un prompt → incipit in inglese
- [ ] Campo input risposta utente sotto l'incipit
- [ ] Disabilitazione campo input dopo invio
- [ ] Visualizzazione scambio incipit / risposta utente come chat
- [ ] Chiamata a `POST /api/feedback` → feedback nella lingua del toggle
- [ ] Incipit e risposta utente sempre in inglese; solo il feedback segue il toggle

---

### Fase F6 — Annotazioni UI

Obiettivo: annotazioni visualizzate, gestite e persistite tramite API reale.

- [ ] Chiamata a `POST /api/annotations` al completamento di ogni interazione
- [ ] Sottolineatura uniforme sulle parole con annotazione esistente
- [ ] Apertura nota al click su parola sottolineata (`GET /api/annotations/:selectionId`)
- [ ] Distinzione visiva nella nota tra interazioni Comprensione e Esercitati
- [ ] Rimozione singola interazione (`DELETE /api/annotations/:interactionId`)
- [ ] Rimozione intera nota con conferma (`DELETE /api/annotations/:selectionId`)
- [ ] Chiusura nota al click fuori o tramite icona
- [ ] Bottone "Esplora di più" — apre pannello in modalità Esercitati
- [ ] Default Esercitati quando il pannello è aperto dalla nota
- [ ] Icona nel pannello per tornare alla nota senza chiuderla

---

### Fase F7 — Sessioni e Analytics

Obiettivo: ogni partecipante ha un profilo e tutti gli eventi sono tracciati.

- [ ] Inizializzazione sessione al primo avvio (ID univoco, `localStorage` + DB)
- [ ] ID sessione incluso in tutte le richieste API
- [ ] Fire-and-forget degli eventi analytics su ogni interazione rilevante
- [ ] Toggle lingua: preferenza salvata tra sessioni, non applicata retroattivamente

---

## Fase QA e Rifinitura

Obiettivo: il flusso principale è solido, gli edge case sono gestiti.

- [ ] Test flusso principale end-to-end (selezione → Livello 1 → Livello 2 → salvataggio)
- [ ] Test apertura e navigazione dalla nota
- [ ] Verifica comportamento alla nuova selezione con pannello già aperto
- [ ] Verifica posizionamento elemento Livello 1 in condizioni limite
- [ ] Verifica persistenza annotazioni tra sessioni
- [ ] Revisione tipografia e leggibilità del testo
