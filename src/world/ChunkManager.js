import { CHUNK_SIZE, WORLD_BORDER_CHUNKS } from '../core/Constants.js';
import { Chunk } from './Chunk.js';

export class ChunkManager {
  constructor(world, scene, blockRenderer, generator, renderDistance = 5) {
    this.world = world;
    this.scene = scene;
    this.blockRenderer = blockRenderer;
    this.generator = generator;
    this.renderDistance = renderDistance;

    this.chunks = new Map();
    this.savedChunkCache = new Map(); // persisted RLE chunks loaded from IndexedDB
    this.pendingGen = new Set();
    this.rebuildQueue = [];
    this.rebuildSet = new Set();

    this.worker = null;
    this._initWorker();
  }

  _initWorker() {
    try {
      this.worker = new Worker(new URL('./worldGenWorker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e) => this._onWorkerMessage(e.data);
      this.worker.onerror = () => {
        // Fallback gracefully to main-thread generation if worker fails
        this.worker?.terminate();
        this.worker = null;
      };
      this.worker.postMessage({
        type: 'init',
        seed: this.generator.seedString,
        options: this.generator.options,
      });
    } catch {
      this.worker = null;
    }
  }

  setSavedChunks(chunkMap) {
    this.savedChunkCache.clear();
    if (chunkMap) {
      for (const [k, rle] of Object.entries(chunkMap)) {
        this.savedChunkCache.set(k, rle);
      }
    }
  }

  setRenderDistance(dist) {
    this.renderDistance = Math.max(2, Math.min(10, dist | 0));
  }

  getChunk(cx, cz) {
    return this.chunks.get(Chunk.key(cx, cz)) || null;
  }

  _onWorkerMessage(msg) {
    if (msg.type !== 'chunk') return;
    const key = Chunk.key(msg.cx, msg.cz);
    this.pendingGen.delete(key);
    if (this.chunks.has(key)) return;

    const blocks = new Uint8Array(msg.buffer);
    const chunk = new Chunk(msg.cx, msg.cz, blocks);
    this.chunks.set(key, chunk);
    this.markDirty(msg.cx, msg.cz);
    this.markDirty(msg.cx - 1, msg.cz);
    this.markDirty(msg.cx + 1, msg.cz);
    this.markDirty(msg.cx, msg.cz - 1);
    this.markDirty(msg.cx, msg.cz + 1);
  }

  markDirty(cx, cz, urgent = false) {
    const chunk = this.chunks.get(Chunk.key(cx, cz));
    if (!chunk) return;
    chunk.dirty = true;
    const key = Chunk.key(cx, cz);
    if (!this.rebuildSet.has(key)) {
      this.rebuildSet.add(key);
      if (urgent) {
        this.rebuildQueue.unshift(chunk);
      } else {
        this.rebuildQueue.push(chunk);
      }
    } else if (urgent) {
      const idx = this.rebuildQueue.indexOf(chunk);
      if (idx > 0) {
        this.rebuildQueue.splice(idx, 1);
        this.rebuildQueue.unshift(chunk);
      }
    }
  }

  // Synchronously ensure spawn chunk exists so player never spawns in void
  ensureChunkSync(cx, cz) {
    const key = Chunk.key(cx, cz);
    if (this.chunks.has(key)) return this.chunks.get(key);
    let chunk;
    if (this.savedChunkCache.has(key)) {
      const decoded = Chunk.decodeRLE(this.savedChunkCache.get(key));
      chunk = new Chunk(cx, cz, decoded);
      chunk.modified = true;
    } else {
      const data = this.generator.generateChunkData(cx, cz);
      chunk = new Chunk(cx, cz, data);
    }
    this.chunks.set(key, chunk);
    this.pendingGen.delete(key);
    return chunk;
  }

  ensureSpawnArea(wx, wz, radius = 1) {
    const pcx = Math.floor(wx / CHUNK_SIZE);
    const pcz = Math.floor(wz / CHUNK_SIZE);
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        this.ensureChunkSync(pcx + dx, pcz + dz);
      }
    }
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const c = this.chunks.get(Chunk.key(pcx + dx, pcz + dz));
        if (c && c.dirty) {
          this._rebuildChunk(c);
        }
      }
    }
  }

  update(playerX, playerZ) {
    const pcx = Math.floor(playerX / CHUNK_SIZE);
    const pcz = Math.floor(playerZ / CHUNK_SIZE);
    const r = this.renderDistance;

    // 1. Queue missing chunks closest-first (capped per frame to keep load smooth)
    let dispatched = 0;
    const maxDispatch = this.worker ? 4 : 1;
    const candidates = [];

    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const distSq = dx * dx + dz * dz;
        if (distSq > r * r + 1) continue;
        const cx = pcx + dx;
        const cz = pcz + dz;
        if (Math.abs(cx) > WORLD_BORDER_CHUNKS || Math.abs(cz) > WORLD_BORDER_CHUNKS) continue;
        const key = Chunk.key(cx, cz);
        if (!this.chunks.has(key) && !this.pendingGen.has(key)) {
          candidates.push({ cx, cz, distSq, key });
        }
      }
    }
    candidates.sort((a, b) => a.distSq - b.distSq);

    for (const c of candidates) {
      if (dispatched >= maxDispatch) break;
      if (this.savedChunkCache.has(c.key)) {
        const decoded = Chunk.decodeRLE(this.savedChunkCache.get(c.key));
        const chunk = new Chunk(c.cx, c.cz, decoded);
        chunk.modified = true;
        this.chunks.set(c.key, chunk);
        this.markDirty(c.cx, c.cz);
        this.markDirty(c.cx - 1, c.cz);
        this.markDirty(c.cx + 1, c.cz);
        this.markDirty(c.cx, c.cz - 1);
        this.markDirty(c.cx, c.cz + 1);
        dispatched++;
      } else if (this.worker) {
        if (this.pendingGen.size < 10) {
          this.pendingGen.add(c.key);
          this.worker.postMessage({ type: 'generate', cx: c.cx, cz: c.cz });
          dispatched++;
        }
      } else {
        this.ensureChunkSync(c.cx, c.cz);
        this.markDirty(c.cx, c.cz);
        dispatched++;
      }
    }

    // 2. Rebuild dirty meshes (max 2 per frame for rock-steady FPS)
    let built = 0;
    while (this.rebuildQueue.length > 0 && built < 2) {
      const chunk = this.rebuildQueue.shift();
      const key = Chunk.key(chunk.cx, chunk.cz);
      this.rebuildSet.delete(key);
      if (!this.chunks.has(key) || !chunk.dirty) continue;
      this._rebuildChunk(chunk);
      built++;
    }

    // 3. Unload distant chunks beyond renderDistance + 2 (caching modified ones first!)
    const unloadSq = (r + 2.5) * (r + 2.5);
    for (const [key, chunk] of this.chunks.entries()) {
      const dx = chunk.cx - pcx;
      const dz = chunk.cz - pcz;
      if (dx * dx + dz * dz > unloadSq) {
        if (chunk.modified) {
          this.savedChunkCache.set(key, chunk.encodeRLE());
        }
        chunk.disposeMeshes();
        this.chunks.delete(key);
      }
    }
  }

  _rebuildChunk(chunk) {
    this.blockRenderer.buildChunkMeshes(chunk, this.world);
    if (chunk.opaqueMesh) this.scene.add(chunk.opaqueMesh);
    if (chunk.cutoutMesh) this.scene.add(chunk.cutoutMesh);
    if (chunk.waterMesh) this.scene.add(chunk.waterMesh);
  }

  rebuildAllMeshes() {
    for (const chunk of this.chunks.values()) {
      this.markDirty(chunk.cx, chunk.cz);
    }
  }

  exportModifiedChunks() {
    const out = {};
    for (const [k, rle] of this.savedChunkCache.entries()) {
      out[k] = rle;
    }
    for (const [k, chunk] of this.chunks.entries()) {
      if (chunk.modified) {
        out[k] = chunk.encodeRLE();
      }
    }
    return out;
  }

  getStats() {
    return {
      loaded: this.chunks.size,
      pending: this.pendingGen.size,
      queued: this.rebuildQueue.length,
    };
  }

  dispose() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    for (const chunk of this.chunks.values()) {
      chunk.disposeMeshes();
    }
    this.chunks.clear();
    this.rebuildQueue.length = 0;
    this.rebuildSet.clear();
    this.pendingGen.clear();
  }
}
