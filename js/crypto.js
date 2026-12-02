/* ============================================================
   ReteSicura — crypto.js (End-to-End Encryption)
   Zero dependencies. Pure Web Crypto API.
   ECDH key exchange + AES-GCM encryption.
   ============================================================ */

function bytesToBase64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function base64ToBytes(b64) {
  const binary = atob(b64.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export class CryptoEngine {
  constructor() {
    this.keyPair = null;
    this.peerKeys = new Map(); // peerId -> CryptoKey (ECDH public)
    this.sessionKeys = new Map(); // peerId -> CryptoKey (AES-GCM)
    this.localGroupKey = null; // CryptoKey (AES-GCM fallback for local/group messages)
  }

  async init() {
    this.keyPair = await crypto.subtle.generateKey(
      {
        name: 'ECDH',
        namedCurve: 'P-256'
      },
      true,
      ['deriveBits', 'deriveKey']
    );

    if (!this.localGroupKey) {
      this.localGroupKey = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );
    }

    console.log('ECDH key pair generated');
    return this;
  }

  async exportPublicKey() {
    if (!this.keyPair) await this.init();
    const exported = await crypto.subtle.exportKey('spki', this.keyPair.publicKey);
    return bytesToBase64(exported);
  }

  async importPeerKey(peerId, publicKeyB64) {
    const spki = base64ToBytes(publicKeyB64);
    const publicKey = await crypto.subtle.importKey(
      'spki',
      spki,
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      []
    );
    this.peerKeys.set(peerId, publicKey);
    await this.deriveSessionKey(peerId);
    console.log(`Peer key imported: ${peerId}`);
  }

  async deriveSessionKey(peerId) {
    if (!this.keyPair) await this.init();
    const peerPublicKey = this.peerKeys.get(peerId);
    if (!peerPublicKey) {
      throw new Error(`Peer public key not available for ${peerId}`);
    }

    const sessionKey = await crypto.subtle.deriveKey(
      {
        name: 'ECDH',
        public: peerPublicKey
      },
      this.keyPair.privateKey,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );

    this.sessionKeys.set(peerId, sessionKey);
    console.log(`Session key derived for: ${peerId}`);
    return sessionKey;
  }

  async encryptMessage(text, peerId = null) {
    if (!this.keyPair) await this.init();

    let key;
    if (peerId) {
      if (!this.sessionKeys.has(peerId)) {
        key = await this.deriveSessionKey(peerId);
      } else {
        key = this.sessionKeys.get(peerId);
      }
    } else {
      key = this.localGroupKey;
    }

    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new TextEncoder().encode(text)
    );

    return {
      iv: bytesToBase64(iv),
      data: bytesToBase64(encrypted),
      peerId: peerId || null
    };
  }

  async decryptMessage(encryptedObj, peerId = null) {
    if (!this.keyPair) await this.init();

    const targetPeer = peerId ?? encryptedObj.peerId ?? null;
    let key;

    if (targetPeer) {
      if (this.sessionKeys.has(targetPeer)) {
        key = this.sessionKeys.get(targetPeer);
      } else if (this.peerKeys.has(targetPeer)) {
        key = await this.deriveSessionKey(targetPeer);
      } else {
        throw new Error(`No session or peer key available for ${targetPeer}`);
      }
    } else if (this.localGroupKey) {
      key = this.localGroupKey;
    } else {
      throw new Error('No decryption key available');
    }

    const iv = base64ToBytes(encryptedObj.iv);
    const data = base64ToBytes(encryptedObj.data);

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      data
    );

    return new TextDecoder().decode(decrypted);
  }

  async exportKeyPair() {
    if (!this.keyPair) await this.init();
    const exported = await crypto.subtle.exportKey('pkcs8', this.keyPair.privateKey);
    return bytesToBase64(exported);
  }

  async importKeyPair(pkcs8B64) {
    const pkcs8 = base64ToBytes(pkcs8B64);
    const privateKey = await crypto.subtle.importKey(
      'pkcs8',
      pkcs8,
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits', 'deriveKey']
    );

    // Reconstruct keyPair with derived public key via JWK
    const jwk = await crypto.subtle.exportKey('jwk', privateKey);
    const publicJwk = {
      kty: jwk.kty,
      crv: jwk.crv,
      x: jwk.x,
      y: jwk.y,
      ext: true
    };
    const publicKey = await crypto.subtle.importKey(
      'jwk',
      publicJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      []
    );

    this.keyPair = { privateKey, publicKey };
    return this.keyPair;
  }
}