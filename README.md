🌐 [Leggi questo README in Italiano](./README.it.md)

## Context / Objective
Document the progress achieved on the **SafeMesh / ReteSicura** prototype (offline-first PWA in Vanilla JS) and define the roadmap for upcoming improvements on P2P transport (WebRTC / Web Bluetooth), RTL support (`ar`), JSON import/export validation, CRDT/keys synchronization, and medication data management.

## Already Operational Base and Verified Flows
The prototype already demonstrates a solid, working architecture in the main flows:
- **Offline continuity and local persistence:** `sw.js` pre-caches static assets in `netsicura-v3` (`skipWaiting()` + `clients.claim()`) with a cache-first strategy and fallback to `./index.html`, while IndexedDB (`netsicura_db`) keeps data locally. With a populated cache and an open channel, exchange continues in `Offline` mode on DevTools (after an initial setup on a non-blocked path, e.g. `No throttling`), and offline serving of assets in `netsicura-v3` (including PNG icons) is verified via reload with `F5` / `Ctrl + R`.
- **Multilingual experience and main sections:** `index.html`, `js/app.js`, `js/i18n.js`, and `js/ai.js` cover Triage (`#view-triover` with local `TriageEngine` and `WebLLMAPI` placeholder), Medication Check (`#view-medcheck`), Mesh Network (`#view-mesh`), and Settings (`#view-settings`), with translations for `it`, `en`, `ar`, and `uk` (including `i18n/ar.json` and `dir="rtl"` in `i18n.js`).
- **Serverless P2P communication:** `js/mesh.js` integrates Web Bluetooth (`0000ffe0-0000-1000-8000-00805f9b34fb`) and `RTCPeerConnection` + `RTCDataChannel` (`netsicura`, `iceServers: []`), enabling peer-to-peer connection and message sending via the UI (`Send group message`). Data channel opening with manual SDP exchange (`BLE=false`, `WebRTC=true` in DevTools tests) is also documented in the `docs/assets/demo-peer-a-offer.webp` and `docs/assets/demo-peer-b-answer.webp` screenshots.
- **JSON data portability:** JSON export and import (`medications`, `messages`, `peers`) are already operational for backup and local exchange, and `loadMedications()` merges data with IndexedDB, handling the case where `data/medications.json` is unavailable via fallback.

## Transparency and Data Responsibility
- **Technical security vs. data integrity:** JSON import/export does not compromise browser or OS security, but makes local data dependent on the reliability of the file source (in common-good contexts it is essential to verify data origin and protect its confidentiality).
- **Prototype scope:** the tool does not replace clinical assessment or certified institutional sources, and P2P channel initialization still requires an initial phase with network/loopback available and manual SDP exchange.   
- **Use cases and potential:** designed to support initial orientation in emergency or near-emergency/triage scenarios and preliminary medication data checks (as a step toward counterfeit prevention), while official verification still requires certified institutional sources.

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

### How the Infrastructure Works 

Instead of relying on a central server or the cloud, **SafeMesh / ReteSicura** runs directly on the user's device as an installable web app (*PWA*), designed to stay operational even without an internet connection:

- **User Interface (`UI`):** the screens the user interacts with (Triage, Medication Check, Mesh Network, and Settings), with automatic language switching and right-to-left layout support for Arabic.
- **Application Logic (`APP`):** the "brain" of the app inside the browser: it runs the rule-based triage, handles JSON data backup/import, and houses the modules prepared for synchronization and encryption.
- **Offline App Cache (`Service Worker`):** stores the core application files (`netsicura-v3`) on the device so the app can be reopened and navigated even when offline.
- **Local Data Storage (`IndexedDB`):** the browser's built-in database (`netsicura_db`) that keeps medications, messages, and known peers locally, without sending data to external servers.
- **Static Assets:** the base files bundled with the project (icons, sample medication catalog, and multilingual dictionaries), cached for offline availability.
- **Direct Device-to-Device Link (`MeshNode` ↔ `Remote Peer Node`):** allows two clients to exchange data directly (*peer-to-peer* via WebRTC and Web Bluetooth) without intermediaries; in the current prototype, initial pairing still requires a manual exchange of connection parameters (*SDP*).

## Next Development Steps

- [ ] RTL layout polish (ar) (optional): verify whether small `[dir="rtl"]` rules or logical properties in `css/style.css` are needed to fine-tune individual elements in Arabic (ar), given that the current RTL layout is already well set up.

- [x] Basic JSON import validation: added `try/catch`, structure/section checks, and filtering of records without `id` (`validateImportPayload` / `sanitizeStoreItems`) on `#db-import` in `js/app.js`; per-store schema, atomic import, and size limits still to be added.

- [ ] P2P automation, ECDH, and CRDT: wire the automatic fallback from `BLE=false` to WebRTC in `MeshNode.startScan()`, expose dedicated SDP controls in the UI, complete ECDH key exchange / CRDT sync (`serialize`/`merge`/`getUpdatesSince`), and persist peers to IndexedDB.

- [x] Medication catalog and certified sources: added minimal 6-medication internal fallback
  dataset in `data/medications.json` (antipyretic, anti-inflammatory, insulin, antibiotic,
  rehydration, antiplatelet); per-store schema, batch/channel verification, and integration
  with verified institutional sources to be designed in future iterations.

- [x] Branding and manifest alignment: unified naming (SafeMesh / ReteSicura — Offline Care and `short_name: SafeMesh`), set `"id": "./"` and `"start_url": "./"` in `manifest.json`, replaced the inline SVG icon in `index.html` with PNGs in `docs/assets/` (`icon-192.png` and `icon-512.png`), updated the Service Worker to `netsicura-v3` with offline caching of icons, and verified offline loading via F5 / Ctrl + R.   

- **Future-ready AI architecture:** The system supports future on-device AI inference via WebLLM with capacity-aware deployment: the app detects device RAM and connection speed to decide whether to download a model (~300MB-2GB) or fall back to the lightweight decision tree engine, ensuring usability on all devices.

## 📄 License

This project implements a **Dual-Licensing Strategy** to ensure the integrity of both architectural logic and scientific educational content:

* **Source Code**: [MIT License](https://github.com/Gitechnolo/safemesh/blob/main/LICENSE-MIT.md) - © 2025-2026 Fabrizio ([@Gitechnolo](https://github.com/Gitechnolo))
* **Scientific Content (Text, Graphics, Educational Material)**: [Creative Commons Attribution 4.0 International](https://github.com/Gitechnolo/safemesh/blob/main/LICENSE-CC-BY-4.0.md)

> “Anyone can contribute. Just respect the origin, and keep building with care.”   

---

## 🙌 Author

Author: **Fabrizio** ([@Gitechnolo](https://github.com/Gitechnolo))  
Project available at: [https://github.com/Gitechnolo/safemesh](https://github.com/Gitechnolo/safemesh)