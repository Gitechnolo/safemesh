/* ============================================================
   ReteSicura — mesh.js (Mesh Network)
   Zero dependencies. Web Bluetooth + WebRTC Data Channels.
   Falls back gracefully if APIs unavailable.
   ============================================================ */

export class MeshNode {
  constructor(peerId, name) {
    this.peerId = peerId;
    this.name = name;
    this.peers = [];
    this.onPeer = null;
    this.onMessage = null;
    this.onLog = null;

    // WebRTC signaling (manual for hackathon — no STUN/TURN server needed for local)
    this.connections = new Map();
    this.pendingOffers = new Map();

    // Valid 128-bit hex UUID for Web Bluetooth
    this.bluetoothServiceUUID = '0000ffe0-0000-1000-8000-00805f9b34fb';
    this.isScanning = false;

    // Check API availability
    this.hasBluetooth = typeof navigator !== 'undefined' && !!navigator.bluetooth;
    this.hasWebRTC = typeof window !== 'undefined' && !!window.RTCPeerConnection;

    console.log(`MeshNode: peerId=${peerId}, BLE=${this.hasBluetooth}, WebRTC=${this.hasWebRTC}`);
  }

  _log(text) {
    if (typeof this.onLog === 'function') {
      this.onLog(text);
    } else {
      console.log(`[Mesh ${this.peerId}] ${text}`);
    }
  }

  updateName(name) {
    this.name = name;
    this._broadcastBeacon();
  }

  // ============================================================
  // Web Bluetooth scanning
  // ============================================================
  async startScan() {
    if (!this.hasBluetooth) {
      this._log('Web Bluetooth non disponibile');
      return;
    }

    const scanBtn = document.getElementById('mesh-scan');

    try {
      this.isScanning = true;
      if (scanBtn) scanBtn.textContent = '⏹ Stop';

      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [this.bluetoothServiceUUID]
      });

      console.log('BLE device found:', device.name, device.id);
      this._addPeer(device.id, device.name || 'Nodo sconosciuto', false);

      if (device.gatt) {
        try {
          const server = await device.gatt.connect();
          console.log('GATT connected to:', server);
          this._addPeer(device.id, device.name || 'Nodo sconosciuto', true);
        } catch (e) {
          console.warn('GATT connect failed:', e);
          this._log(`GATT non connesso per ${device.name || device.id}`);
        }
      }
    } catch (e) {
      console.error('BLE scan error:', e);
      this._log(`Scansione BLE interrotta o non riuscita: ${e.message}`);
    } finally {
      this.isScanning = false;
      if (scanBtn) scanBtn.textContent = '📡 Scansiona';
    }
  }

  // ============================================================
  // WebRTC Data Channel (local hotspot / WiFi Direct)
  // ============================================================
  _bindDataChannel(remoteId, pc, dc) {
    dc.onopen = () => {
      console.log(`WebRTC data channel open with ${remoteId}`);
      this.connections.set(remoteId, { pc, dc });
      this._addPeer(remoteId, `Nodo ${remoteId}`, true);
      this._log(`Canale WebRTC attivo con ${remoteId}`);
    };

    dc.onclose = () => {
      this._addPeer(remoteId, `Nodo ${remoteId}`, false);
      this._log(`Canale WebRTC chiuso con ${remoteId}`);
    };

    dc.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (this.onMessage) this.onMessage(msg);
      } catch (e) {
        console.warn('WebRTC message parse error:', e);
      }
    };
  }

  async _waitForIceGathering(pc) {
    if (pc.iceGatheringState === 'complete') return;
    await new Promise((resolve) => {
      const checkState = () => {
        if (pc.iceGatheringState === 'complete') {
          pc.removeEventListener('icegatheringstatechange', checkState);
          resolve();
        }
      };
      pc.addEventListener('icegatheringstatechange', checkState);
      setTimeout(resolve, 1500);
    });
  }

  // Step 1 on initiator: create SDP offer (base64)
  async createOfferSDP(remoteId = 'peer-remoto') {
    if (!this.hasWebRTC) return null;

    const pc = new RTCPeerConnection({ iceServers: [] });
    const dc = pc.createDataChannel('netsicura', { ordered: true });
    this._bindDataChannel(remoteId, pc, dc);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await this._waitForIceGathering(pc);

    this.pendingOffers.set(remoteId, { pc, dc });
    return btoa(JSON.stringify(pc.localDescription));
  }

  // Step 2 on initiator: apply answer SDP (base64) from remote peer
  async acceptAnswerSDP(remoteId, sdpAnswerB64) {
    const pending = this.pendingOffers.get(remoteId);
    if (!pending) {
      throw new Error(`Nessuna offerta in sospeso per ${remoteId}`);
    }

    const answerDesc = JSON.parse(atob(sdpAnswerB64.trim()));
    await pending.pc.setRemoteDescription(new RTCSessionDescription(answerDesc));
    this.connections.set(remoteId, pending);
    this.pendingOffers.delete(remoteId);
    return true;
  }

  // Step 2 on responder: take remote offer SDP (base64) and generate answer SDP (base64)
  async createAnswerSDP(sdpOfferB64, remoteId = 'peer-remoto') {
    if (!this.hasWebRTC) return null;

    const offerDesc = JSON.parse(atob(sdpOfferB64.trim()));
    const pc = new RTCPeerConnection({ iceServers: [] });

    pc.ondatachannel = (event) => {
      this._bindDataChannel(remoteId, pc, event.channel);
    };

    await pc.setRemoteDescription(new RTCSessionDescription(offerDesc));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await this._waitForIceGathering(pc);

    this.connections.set(remoteId, { pc, dc: null });
    return btoa(JSON.stringify(pc.localDescription));
  }

  // ============================================================
  // Broadcast
  // ============================================================
  broadcast(entry) {
    const payload = JSON.stringify(entry);
    let sentCount = 0;

    for (const [, conn] of this.connections) {
      if (conn.dc && conn.dc.readyState === 'open') {
        conn.dc.send(payload);
        sentCount++;
      }
    }

    if (sentCount === 0) {
      this._log('Nessun canale WebRTC aperto: voce salvata in locale/CRDT');
    }
  }

  _addPeer(id, name, connected = false) {
    const existing = this.peers.find(p => p.id === id);
    if (existing) {
      existing.name = name;
      existing.connected = connected;
      existing.lastSeen = Date.now();
    } else {
      this.peers.push({ id, name, connected, lastSeen: Date.now() });
    }
    if (this.onPeer) this.onPeer({ id, name, connected });
    this._updatePeerUI();
  }

  _updatePeerUI() {
    const container = document.getElementById('mesh-peers');
    if (!container) return;
    container.innerHTML = '';

    for (const peer of this.peers) {
      const card = document.createElement('div');
      card.className = 'peer-card';
      card.innerHTML = `
        <div>
          <span class="peer-name">${peer.name}</span>
          <span class="peer-signal">ID: ${peer.id}</span>
        </div>
        <span class="${peer.connected ? 'peer-connected' : ''}">
          ${peer.connected ? '● Connesso' : '○ Rilevato'}
        </span>
      `;
      container.appendChild(card);
    }

    const status = document.getElementById('mesh-status');
    if (status) {
      const stateLabel = this.isScanning ? 'Scansione attiva' : 'In attesa';
      status.textContent = `📡 ${this.peers.length} nodo/i rilevato/i — ${stateLabel}`;
    }

    const broadcastBtn = document.getElementById('mesh-broadcast');
    if (broadcastBtn && this.peers.length > 0) {
      broadcastBtn.hidden = false;
    }
  }

  _broadcastBeacon() {
    const beacon = {
      type: 'beacon',
      peerId: this.peerId,
      name: this.name,
      version: '1.0.0',
      timestamp: Date.now()
    };
    this.broadcast(beacon);
    console.log('Beacon:', beacon);
  }
}