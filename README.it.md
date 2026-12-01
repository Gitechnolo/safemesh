🌐 [Read this README in English](./README.md)

## Contesto / Obiettivo
Documentare i progressi raggiunti sul prototipo **SafeMesh / ReteSicura** (PWA offline-first in Vanilla JS) e definire la roadmap dei prossimi miglioramenti su trasporto P2P (WebRTC / Web Bluetooth), supporto RTL (`ar`), validazione import/export JSON, sincronizzazione CRDT/chiavi e gestione dati farmaci.

## Base già operativa e flussi verificati
Il prototipo dimostra già un'architettura solida e funzionante nei flussi principali:
- **Continuità offline e persistenza locale:** `sw.js` pre-cachea le risorse statiche in `netsicura-v3` (`skipWaiting()` + `clients.claim()`) con strategia cache-first e fallback su `./index.html`, mentre IndexedDB (`netsicura_db`) mantiene i dati in locale. Con cache popolata e canale aperto, lo scambio continua anche in modalità `Offline` su DevTools (dopo un'inizializzazione iniziale su percorso non bloccato, come `No throttling`) e il servizio offline delle risorse in `netsicura-v3` (incluse le icone PNG) è verificato con ricarica tramite `F5` / `Ctrl + R`.
- **Esperienza multilingue e sezioni principali:** `index.html`, `js/app.js`, `js/i18n.js` e `js/ai.js` coprono Triage (`#view-triover` con `TriageEngine` locale e placeholder `WebLLMAPI`), Verifica Farmaco (`#view-medcheck`), Rete Mesh (`#view-mesh`) e Impostazioni (`#view-settings`), con traduzioni per `it`, `en`, `ar` e `uk` (incluso `i18n/ar.json` e `dir="rtl"` in `i18n.js`).
- **Comunicazione P2P senza server centrale:** `js/mesh.js` integra Web Bluetooth (`0000ffe0-0000-1000-8000-00805f9b34fb`) e `RTCPeerConnection` + `RTCDataChannel` (`netsicura`, `iceServers: []`), consentendo il collegamento tra peer e l'invio di messaggi tramite interfaccia (`Invia messaggio di gruppo`). L'apertura del canale dati con scambio SDP manuale (`BLE=false`, `WebRTC=true` in test F12) è documentata anche negli screenshot `docs/assets/demo-peer-a-offer.webp` e `docs/assets/demo-peer-b-answer.webp`.
- **Portabilità dati JSON:** esportazione e importazione JSON (`medications`, `messages`, `peers`) sono già operative per backup e scambio locale, e `loadMedications()` fonde i dati con IndexedDB gestendo tramite fallback il caso in cui `data/medications.json` non sia disponibile.

## Trasparenza e responsabilità sui dati
- **Sicurezza tecnica vs integrità dei dati:** l'import/export JSON non compromette la sicurezza del browser o del sistema operativo, ma rende i dati locali dipendenti dall'affidabilità della fonte del file (in contesti orientati al bene comune è fondamentale verificare l'origine dei dati e proteggerne la riservatezza).
- **Perimetro del prototipo:** lo strumento non sostituisce la valutazione clinica né le fonti istituzionali certificate, e l'inizializzazione del canale P2P richiede ancora una fase iniziale con rete/loopback disponibile e scambio SDP manuale.
- **Scenari d'uso e potenziale:** pensato per supportare il primo orientamento in contesti di emergenza o prossimità al pronto soccorso e un controllo preliminare dei dati del farmaco (come supporto verso la prevenzione delle contraffazioni), fermo restando che la verifica ufficiale richiede fonti istituzionali certificate.

## Architettura

```mermaid
%%{init: {
  'theme': 'base',
  'themeVariables': {
    'background': 'transparent',
    'primaryColor': 'transparent',
    'primaryBorderColor': '#888888',
    'lineColor': '#888888',
    'edgeLabelBackground': 'transparent',
    'clusterBkg': 'transparent',
    'clusterBorder': '#888888'
  }
}}%%
flowchart TB
    subgraph Browser["Browser / Client PWA (SafeMesh / ReteSicura)"]
        UI["UI (index.html + style.css + i18n.js)\nTriage · Medication Check · Mesh · Settings"]
        APP["js/app.js + js/ai.js\nTriageEngine · CRDTNode · CryptoEngine · JSON I/O"]
        SW["Service Worker (sw.js)\nCache: netsicura-v3 (cache-first)"]
        IDB["IndexedDB (netsicura_db)\nStores: medications, messages, peers"]
        MESH["MeshNode (js/mesh.js)\nWeb Bluetooth + WebRTC (iceServers: [])"]
    end

    Assets["Static resources\ndocs/assets/icon-*.png · data/medications.json · i18n/*.json"]
    Peer["Remote Peer Node\nRTCPeerConnection / RTCDataChannel"]

    UI <--> APP
    APP <-->|"Fetch / Cache-first"| SW
    SW <-->|"Pre-cache / Fetch"| Assets
    APP <-->|"readwrite / readonly"| IDB
    APP <--> MESH
    MESH <-->|"DataChannel netsicura\n(Manual SDP / loopback during init)"| Peer

    style Browser fill:transparent,stroke:#888888,stroke-width:1.5px
```
### Come funziona l'infrastruttura

Invece di appoggiarsi a un server centrale o al cloud, **SafeMesh / ReteSicura** lavora direttamente sul dispositivo dell'utente come una web app installabile (*PWA*), progettata per restare operativa anche senza connessione internet:

- **Interfaccia utente (`UI`):** sono le schermate con cui interagisce l'utente (Triage, Verifica Farmaco, Rete Mesh e Impostazioni), con adattamento automatico della lingua e dell'impaginazione da destra a sinistra per l'arabo.
- **Logica applicativa (`APP`):** è il "cervello" dell'applicazione nel browser: esegue il triage guidato, gestisce il salvataggio e l'esportazione dei dati (JSON) e ospita i moduli predisposti per la sincronizzazione e la cifratura.
- **Memoria offline delle schermate (`Service Worker`):** conserva sul dispositivo i file essenziali dell'app (`netsicura-v3`), permettendo di riaprirla e navigarla anche quando la rete è assente.
- **Archivio dati locale (`IndexedDB`):** è il database interno del browser (`netsicura_db`) che custodisce in locale l'elenco dei farmaci, i messaggi e i nodi della rete, senza inviare dati a server esterni.
- **Risorse statiche:** sono i file di base inclusi nel progetto (icone, catalogo dimostrativo dei farmaci e dizionari multilingua), scaricati e salvati per l'uso offline.
- **Collegamento diretto tra dispositivi (`MeshNode` ↔ `Nodo Peer Remoto`):** consente a due client di comunicare direttamente tra loro (*peer-to-peer* tramite WebRTC e Web Bluetooth) senza intermediari; nella versione prototipale attuale l'avvio della connessione richiede ancora uno scambio manuale dei parametri di collegamento (*SDP*).


## Prossimi step di sviluppo

- [ ] Rifinitura layout RTL (ar) (opzionale): verificare solo se servono piccole regole `[dir="rtl"]` o proprietà logiche in `css/style.css` per rifinire singoli elementi in arabo (ar), dato che il layout RTL attuale risulta già ben impostato.

- [x] Validazione base importazione JSON: aggiunto `try/catch`, controllo struttura/sezioni e filtro record privi di `id` (`validateImportPayload` / `sanitizeStoreItems`) su `#db-import` in `js/app.js`; restano da aggiungere schema per singolo store, import atomico e limiti di dimensione.

- [ ] Automazione P2P, ECDH e CRDT: collegare il fallback automatico da `BLE=false` a WebRTC in `MeshNode.startScan()`, esporre controlli SDP dedicati nella UI, completare lo scambio chiavi ECDH / sync CRDT (`serialize`/`merge`/`getUpdatesSince`) e salvare i peer su IndexedDB.

- [x] Catalogo farmaci e fonti certificate: aggiunto dataset minimo di fallback interno
  in `data/medications.json` (6 farmaci: antifebbrile, antinfiammatorio, insulina,
  antibiotico, reidratante, antiaggregante); schema per singolo store, import atomico e
  integrazione con fonti istituzionali verificate da progettare in futuro.

- [x] Allineamento branding e manifest: uniformata denominazione (SafeMesh / ReteSicura — Cure Offline e `short_name: SafeMesh`), impostati `"id": "./"` e `"start_url": "./"` in `manifest.json`, sostituita l'icona SVG inline in `index.html` con i PNG in `docs/assets/` (`icon-192.png` e `icon-512.png`), aggiornato il Service Worker a `netsicura-v3` con caching offline delle icone e verificato il caricamento offline tramite F5 / Ctrl + R. 

- **Architettura AI pronta per l'evoluzione:** Il sistema supporta una futura inferenza AI on-device tramite WebLLM con distribuzione capacity-aware: l'app rileva la RAM del dispositivo e la velocità di connessione per decidere se scaricare un modello (~300MB-2GB) o fare fallback sul motore decisionale leggero, garantendo usabilità su tutti i dispositivi.

## 📄 Licenza

Questo progetto adotta una **strategia a doppia licenza** per tutelare sia la logica architetturale sia i contenuti scientifici ed educativi:

- **Codice sorgente**: [Licenza MIT](https://github.com/Gitechnolo/safemesh/blob/main/LICENSE-MIT.md) - © 2025-2026 Fabrizio ([@Gitechnolo](https://github.com/Gitechnolo))
- **Contenuti scientifici (testi, grafica, materiali educativi)**: [Creative Commons Attribution 4.0 International](https://github.com/Gitechnolo/safemesh/blob/main/LICENSE-CC-BY-4.0.md)

> “Chiunque può contribuire. Basta rispettare l'origine e continuare a costruire con cura.”

---

## 🙌 Autore

Autore: **Fabrizio** ([@Gitechnolo](https://github.com/Gitechnolo))  
Progetto disponibile su: [https://github.com/Gitechnolo/safemesh](https://github.com/Gitechnolo/safemesh)