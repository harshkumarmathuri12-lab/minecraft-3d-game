// Lightweight IndexedDB wrapper with graceful error & quota handling

const DB_NAME = 'terraforge_db';
const DB_VERSION = 1;
const STORE_WORLDS = 'worlds';
const STORE_CHUNKS = 'chunks';

export class Database {
  constructor() {
    this.db = null;
    this.available = typeof indexedDB !== 'undefined';
  }

  async open() {
    if (!this.available) return null;
    if (this.db) return this.db;
    return new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_WORLDS)) {
            db.createObjectStore(STORE_WORLDS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_CHUNKS)) {
            const chunkStore = db.createObjectStore(STORE_CHUNKS, { keyPath: 'key' });
            chunkStore.createIndex('worldId', 'worldId', { unique: false });
          }
        };
        req.onsuccess = (e) => {
          this.db = e.target.result;
          resolve(this.db);
        };
        req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  async getAllWorlds() {
    const db = await this.open();
    if (!db) return [];
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_WORLDS, 'readonly');
      const req = tx.objectStore(STORE_WORLDS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async getWorld(id) {
    const db = await this.open();
    if (!db) return null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_WORLDS, 'readonly');
      const req = tx.objectStore(STORE_WORLDS).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async saveWorld(meta, chunkEntries) {
    const db = await this.open();
    if (!db) throw new Error('IndexedDB unavailable in this browser.');
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_WORLDS, STORE_CHUNKS], 'readwrite');
      tx.objectStore(STORE_WORLDS).put(meta);
      const cStore = tx.objectStore(STORE_CHUNKS);
      for (const [ck, rle] of Object.entries(chunkEntries)) {
        cStore.put({ key: `${meta.id}:${ck}`, worldId: meta.id, chunkKey: ck, data: rle });
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('Failed to save world'));
    });
  }

  async loadChunks(worldId) {
    const db = await this.open();
    if (!db) return {};
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CHUNKS, 'readonly');
      const idx = tx.objectStore(STORE_CHUNKS).index('worldId');
      const req = idx.getAll(worldId);
      req.onsuccess = () => {
        const out = {};
        for (const row of req.result || []) {
          out[row.chunkKey] = row.data instanceof Uint8Array ? row.data : new Uint8Array(row.data);
        }
        resolve(out);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async deleteWorld(worldId) {
    const db = await this.open();
    if (!db) return false;
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_WORLDS, STORE_CHUNKS], 'readwrite');
      tx.objectStore(STORE_WORLDS).delete(worldId);
      const cStore = tx.objectStore(STORE_CHUNKS);
      const idx = cStore.index('worldId');
      const keysReq = idx.getAllKeys(worldId);
      keysReq.onsuccess = () => {
        for (const k of keysReq.result || []) cStore.delete(k);
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }
}
