/* ============================================================
   ReteSicura — crdt.js (Log-CRDT)
   Zero dependencies. Conflict-free Replicated Data Type.
   Implements a simplified LWW-Register + Append-Only Log CRDT.
   ============================================================ */

export class CRDTNode {
  constructor() {
    // Vector clock: { [peerId]: counter }
    this.vectorClock = {};
    // Append-only log of all entries
    this.log = [];
    // Deduplication set
    this.seenIds = new Set();
  }

  // Increment clock for this node and return updated counter
  tick(peerId) {
    if (!peerId) return 0;
    if (!this.vectorClock[peerId]) {
      this.vectorClock[peerId] = 0;
    }
    this.vectorClock[peerId]++;
    return this.vectorClock[peerId];
  }

  // Merge another node's vector clock (max per component)
  mergeClock(otherClock) {
    if (!otherClock || typeof otherClock !== 'object') return;
    for (const [id, counter] of Object.entries(otherClock)) {
      const numericCounter = Number(counter) || 0;
      if (!this.vectorClock[id] || this.vectorClock[id] < numericCounter) {
        this.vectorClock[id] = numericCounter;
      }
    }
  }

  // Append entry if not already seen
  append(entry) {
    if (!entry || !entry.id) {
      return false;
    }
    if (this.seenIds.has(entry.id)) {
      return false; // Duplicate
    }

    this.seenIds.add(entry.id);
    this.log.push(entry);

    if (entry.version && typeof entry.version === 'object') {
      this.mergeClock(entry.version);
    }

    const authorId = entry.authorId || entry.data?.from;
    if (authorId && entry.version && typeof entry.version[authorId] === 'number') {
      this.mergeClock({ [authorId]: entry.version[authorId] });
    }

    return true;
  }

  // Get all entries since a given vector clock
  getUpdatesSince(targetClock = {}) {
    return this.log.filter(entry => {
      if (!entry.version) return true;
      for (const [id, counter] of Object.entries(entry.version)) {
        const targetCounter = targetClock[id] || 0;
        if (counter > targetCounter) return true;
      }
      return false;
    });
  }

  // Serialize for sync
  serialize() {
    return {
      vectorClock: { ...this.vectorClock },
      log: [...this.log],
      seenIds: Array.from(this.seenIds)
    };
  }

  // Deserialize from another node
  deserialize(data) {
    if (!data || typeof data !== 'object') return;
    this.mergeClock(data.vectorClock);

    if (Array.isArray(data.log)) {
      for (const entry of data.log) {
        this.append(entry);
      }
    }

    if (Array.isArray(data.seenIds)) {
      for (const id of data.seenIds) {
        if (id) this.seenIds.add(id);
      }
    }
  }

  // Merge remote serialized state into current node
  merge(remoteState) {
    this.deserialize(remoteState);
    return this.serialize();
  }

  // Count entries
  size() {
    return this.log.length;
  }
}