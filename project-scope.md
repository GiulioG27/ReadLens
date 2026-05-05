Project Scope — AI-assisted Reading Support Tool

## Problema

Lettori italiani che leggono testi in inglese incontrano difficoltà lessicali, idiomatiche, culturali e di comprensione globale che interrompono il flusso di lettura. Gli strumenti attuali falliscono per lo stesso motivo: o sono integrati nel testo ma danno risposte decontestualizzate, o sono contestualmente accurati ma richiedono di uscire dal testo. In entrambi i casi l'incontro con una difficoltà resta un'interruzione e un'occasione mancata — la ricerca mostra che la qualità dell'elaborazione cognitiva dedicata a un termine durante la lettura è uno dei principali predittori della sua acquisizione incidentale.

## Soluzione

Un assistente alla lettura inline che permette di selezionare parole, espressioni o passaggi e ricevere spiegazioni contestualmente accurate generate da un LLM, senza mai abbandonare il testo. Il sistema classifica automaticamente la selezione in una di cinque categorie e adatta la risposta di conseguenza. L'interazione è strutturata in livelli progressivi — dalla traduzione immediata all'approfondimento contestualizzato — che rispettano l'obiettivo primario del lettore, la comprensione del testo, lasciando aperta la possibilità di un apprendimento linguistico proporzionato all'investimento che il lettore è disposto a fare in quel momento.

**Functional Requirements**

---

**1. Rendering del testo**

- Il sistema deve rendere un testo in colonna centrale con margini laterali liberi
- Il sistema deve supportare il caricamento di testi personalizzati da parte dell'utente in formato `.txt`
- Il sistema deve visualizzare una barra in alto con il titolo del testo e il toggle IT/EN

---

**2. Selezione del testo**

- Il sistema deve rilevare la selezione di espressioni o passaggi multi-parola tramite click-and-drag
- Il sistema deve distinguere tra una parola mai esplorata e una parola con nota esistente — nel secondo caso un click singolo apre la nota invece di avviare una nuova interazione
- Il sistema deve evidenziare la parola o espressione selezionata con un colore di sfondo leggero
- Se un pannello espanso è già aperto al momento di una nuova selezione, il sistema deve chiuderlo e procedere con la nuova interazione: risposta immediata se la selezione è inesplorata, apertura della nota se la selezione è già annotata

---

**3. Risposta immediata — Livello 1**

- Il sistema deve mostrare inline sotto la parola selezionata un elemento minimale con la traduzione se la lingua è IT o il sinonimo contestuale se la lingua è EN
- L'elemento minimale deve comparire sopra la parola se non c'è spazio sufficiente sotto
- L'elemento minimale deve contenere un elemento di espansione cliccabile

---

**4. Pannello inline espanso — Livello 2**

- Il sistema deve espandere il pannello sempre verso il basso al click sull'elemento di espansione
- Il sistema deve scrollare automaticamente il testo per fare spazio al pannello
- Il pannello deve avere la stessa larghezza della colonna di testo
- Il testo dalla riga successiva alla selezione deve essere spinto sotto al pannello
- Il pannello deve essere chiudibile cliccando fuori o tramite icona di chiusura

---

**5. Classificazione**

- La classificazione avviene solo quando l'utente clicca per aprire il pannello espanso (Livello 2), non al momento della selezione
- Il sistema deve classificare automaticamente la selezione in una delle cinque categorie tramite LLM
- Il sistema deve stimare la confidenza per ciascuna categoria e ordinarle nel menu di correzione
- Il sistema deve mostrare l'etichetta della categoria corrente nel pannello
- Il sistema deve permettere all'utente di aprire un menu a tendina per correggere la classificazione
- Il sistema deve aggiornare i prompt suggeriti in tempo reale al cambio di categoria
- Il sistema deve mostrare un simbolo di avviso rosso con tooltip se la categoria selezionata dall'utente è valutata non pertinente
- Il sistema deve accettare la correzione dell'utente anche in caso di categoria non pertinente e istruire l'LLM a rispondere segnalando educatamente l'incongruenza

---

**6. Prompt suggeriti**

- Il sistema deve mostrare prompt suggeriti specifici per categoria e per modalità attiva
- I prompt suggeriti devono scomparire quando l'utente ne seleziona uno
- I prompt suggeriti devono ricomparire in fondo alla risposta, aggiornati in base al contenuto della risposta ricevuta

---

**7. Modalità Comprensione**

- Il sistema deve mostrare i prompt suggeriti formulati come inviti all'esplorazione
- Il sistema deve mostrare il bottone "Ho un'altra domanda" sotto i prompt suggeriti
- Al click su "Ho un'altra domanda" il sistema deve aprire un campo di input per una domanda libera
- Il sistema deve rispondere alla domanda libera rispettando i criteri di lunghezza e tono definiti

---

**8. Modalità Esercitati**

- Il sistema deve mostrare i prompt suggeriti formulati all'imperativo
- Al click su un prompt il sistema deve generare un incipit in inglese che avvia l'attività
- Il sistema deve abilitare un campo di input sotto l'incipit per la risposta dell'utente
- Il campo di input deve disabilitarsi dopo l'invio della risposta
- Il sistema deve mostrare la risposta dell'utente sotto l'incipit come in uno scambio di chat
- Il sistema deve generare un feedback contenutistico e linguistico nella lingua impostata nel toggle
- Il bottone "Ho un'altra domanda" non deve essere presente in questa modalità

---

**9. Toggle Comprensione/Esercitati**

- Il sistema deve mostrare un bottone "Esercitati" in alto a destra del pannello
- Il bottone deve essere in modalità Comprensione per default durante la lettura
- Il bottone deve essere in modalità Esercitati per default quando il pannello viene aperto dalla nota
- Il click sul bottone deve aggiornare i prompt suggeriti in tempo reale

---

**10. Toggle lingua**

- Il sistema deve mostrare un toggle IT/EN nella barra in alto a destra, sempre visibile
- Il toggle deve cambiare la lingua delle risposte dell'LLM nelle interazioni successive
- Il toggle non deve applicarsi retroattivamente alle risposte già ricevute né alle annotazioni già salvate
- La preferenza deve essere salvata tra sessioni
- Il default deve essere EN
- In modalità Esercitati l'incipit e la risposta dell'utente devono essere sempre in inglese indipendentemente dal toggle — solo il feedback segue la lingua impostata

---

**11. Annotazioni persistenti**

- Il sistema deve salvare automaticamente ogni interazione nella nota non appena viene completata
- Il sistema deve mostrare una sottolineatura sottile uniforme sulle parole con annotazione esistente
- Le interazioni di comprensione e quelle di Esercitati devono essere visivamente distinte nella nota
- Il sistema deve permettere la rimozione di singole interazioni dalla nota
- Il sistema deve permettere la rimozione dell'intera nota con richiesta di conferma
- La nota deve chiudersi cliccando fuori o tramite icona di chiusura

---

**12. Apertura e esplorazione dalla nota**

- Il sistema deve aprire la nota al click su una parola sottolineata
- La nota deve contenere tutte le interazioni salvate automaticamente per quella selezione
- La nota deve mostrare un bottone "Esplora di più" per aprire il pannello in modalità Esercitati
- Il pannello aperto dalla nota deve mostrare un'icona per tornare alla nota senza chiuderla

---

**13. Gestione sessione e persistenza**

- Il sistema deve creare una sessione per ciascun utente o partecipante al test
- Il sistema deve persistere le annotazioni tra sessioni diverse
- Il sistema deve associare le annotazioni alla posizione della parola nel testo

---

**14. Comunicazione con il backend**

- Il sistema deve inviare al backend la selezione e il contesto circostante per la classificazione
- Il sistema deve inviare al backend il prompt selezionato, la storia della conversazione e la lingua per generare la risposta
- Il sistema deve inviare al backend il prompt di Esercitati selezionato per generare l'incipit
- Il sistema deve salvare le annotazioni e le interazioni nel database tramite il backend
- Le risposte LLM non usano streaming: il frontend mostra uno skeleton di caricamento fino al completamento della risposta
- In caso di errore della chiamata LLM il sistema deve ritentare automaticamente; dopo un numero definito di tentativi falliti deve mostrare un messaggio di errore all'utente

---

**15. Analytics e tracciamento per deployment study**

- Il sistema deve creare un profilo distinto per ogni partecipante allo studio
- Il sistema deve registrare ogni selezione con: identificativo del partecipante, testo, parola/espressione selezionata, timestamp, se la selezione è nuova o già annotata
- Il sistema deve registrare ogni apertura del pannello espanso con: categoria classificata, eventuale correzione dell'utente
- Il sistema deve registrare ogni prompt cliccato (suggerito o libero) con: tipo di prompt, modalità attiva (Comprensione/Esercitati), timestamp
- Il sistema deve registrare ogni interazione salvata automaticamente e ogni rimozione di interazione dalla nota
- Il sistema deve registrare l'uso del toggle lingua e del toggle Comprensione/Esercitati
- I dati di analytics devono essere esportabili per l'analisi offline

---

## Categorie di selezione e prompt suggeriti

| Categoria                           | Prompt suggeriti                                                                                                                                                                                                                                                              |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vocabolario                         | **Comprensione:** Significato nel contesto, Esempi in altri contesti, Termini alternativi <br> **Produzione:** Scrivi una frase con [termine], Descrivi una situazione in cui useresti [termine], Racconta di una volta in cui ti sei sentito [termine]                       |
| Espressione idiomatica              | **Comprensione:** Significato nel contesto, Origine, Esempi in altri contesti, Espressioni simili <br> **Produzione:** Usa questa espressione in una frase, Descrivi una situazione in cui useresti questa espressione, Sostituisci questa espressione con qualcosa di simile |
| Forma verbale o fraseale            | **Comprensione:** Significato nel contesto, Spiegazione grammaticale, Esempi in altri contesti, Alternative <br> **Produzione:** Usa questa forma in una frase diversa, Esprimi lo stesso concetto con un'alternativa                                                         |
| Riferimento culturale o concettuale | **Comprensione:** Rilevanza nel testo, Contesto, Approfondisci <br> **Produzione:** Dimmi, avevi mai sentito parlare di [riferimento]?, Cosa pensi di [riferimento]?, Collega [riferimento] a qualcosa che conosci                                                            |
| Frase o passaggio confuso           | **Comprensione:** Spiegazione dettagliata, Domande di comprensione <br> **Produzione:** Riformula il passaggio con parole tue, Spiega cosa sta succedendo in questo passaggio                                                                                                 |

---

## Criteri di risposta

**Livello 1 — Risposta immediata**
Una riga massimo. Traduzione o sinonimo contestuale, senza spiegazione aggiuntiva. Tono neutro e asciutto.

**Livello 2 — Risposta a prompt suggerito**
Due o tre frasi. Specifica al prompt selezionato, con riferimento implicito al contesto del testo. Non ripete il livello 1. Tono conversazionale ma preciso.

**Risposta a domanda libera**
Proporzionale alla complessità della domanda. Risponde alla domanda specifica senza spiegare termini singoli esplorabili separatamente. Segnala esplicitamente se il contesto è insufficiente.

## Future features

- Il sistema deve rilevare la selezione di una singola parola tramite doppio click
- Per il prompt "Termini alternativi" il sistema deve generare bottoni di confronto per ciascuna alternativa menzionata nella risposta
- **Navigazione tra interazioni — Tab**: il sistema deve mostrare una barra delle tab in cima al pannello a partire dalla prima interazione; ciascuna tab corrisponde a un prompt cliccato o a una domanda libera; la tab attiva mostra il nome completo, le inattive il nome abbreviato con `…`; le tab sono navigabili con scroll orizzontale quando eccedono lo spazio; il click su una tab inattiva mostra la risposta corrispondente
