import { CHUNK_SIZE, CHUNK_HEIGHT, BLOCK } from '../core/Constants.js';
import { BlockRegistry } from '../blocks/BlockRegistry.js';

export class World {
  constructor(generator, chunkManager = null) {
    this.generator = generator;
    this.chunkManager = chunkManager;
    this.timeOfDay = 0.25; // 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset
    this.dayCount = 1;
    this.furnaces = new Map(); // "x,y,z" -> { input, fuel, output, progress, burnLeft, burnMax }
    this.chests = new Map();   // "x,y,z" -> Array(27)
    this.blockMeta = new Map(); // "x,y,z" -> metadata for beds, doors, etc.
    this.weather = 'clear'; // 'clear' | 'rain'
    this.weatherTimer = 140;
    this.onDropStoredItems = null; // callback (x, y, z, stacks[])
    this.onMultiBlockRemoved = null; // callback (type, x, y, z, meta)
  }

  setChunkManager(cm) {
    this.chunkManager = cm;
  }

  worldToChunk(wx, wz) {
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const lx = ((Math.floor(wx) % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((Math.floor(wz) % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return { cx, cz, lx, lz };
  }

  getBlock(wx, wy, wz) {
    const y = Math.floor(wy);
    if (y < 0 || y >= CHUNK_HEIGHT) return BLOCK.AIR;
    if (!this.chunkManager) return BLOCK.AIR;
    const { cx, cz, lx, lz } = this.worldToChunk(wx, wz);
    const chunk = this.chunkManager.getChunk(cx, cz);
    if (!chunk) return BLOCK.AIR;
    return chunk.getBlock(lx, y, lz);
  }

  setBlock(wx, wy, wz, id, markModified = true) {
    const x = Math.floor(wx);
    const y = Math.floor(wy);
    const z = Math.floor(wz);
    if (y < 0 || y >= CHUNK_HEIGHT || !this.chunkManager) return false;
    const { cx, cz, lx, lz } = this.worldToChunk(x, z);
    const chunk = this.chunkManager.getChunk(cx, cz);
    if (!chunk) return false;

    const changed = chunk.setBlock(lx, y, lz, id, markModified);
    if (!changed) return false;

    // Immediately queue affected chunk (urgent!) and any touched neighbor border
    this.chunkManager.markDirty(cx, cz, true);
    if (lx === 0) this.chunkManager.markDirty(cx - 1, cz, true);
    if (lx === CHUNK_SIZE - 1) this.chunkManager.markDirty(cx + 1, cz, true);
    if (lz === 0) this.chunkManager.markDirty(cx, cz - 1, true);
    if (lz === CHUNK_SIZE - 1) this.chunkManager.markDirty(cx, cz + 1, true);

    if (id !== BLOCK.FURNACE) {
      const fk = `${x},${y},${z}`;
      if (this.furnaces.has(fk)) {
        const f = this.furnaces.get(fk);
        this.furnaces.delete(fk);
        if (this.onDropStoredItems && f) {
          const drops = [f.input, f.fuel, f.output].filter((s) => s && s.count > 0);
          if (drops.length > 0) this.onDropStoredItems(x, y, z, drops);
        }
      }
    }
    if (id !== BLOCK.CHEST) {
      const ck = `${x},${y},${z}`;
      if (this.chests.has(ck)) {
        const slots = this.chests.get(ck);
        this.chests.delete(ck);
        if (this.onDropStoredItems && Array.isArray(slots)) {
          const drops = slots.filter((s) => s && s.count > 0);
          if (drops.length > 0) this.onDropStoredItems(x, y, z, drops);
        }
      }
    }
    if (id !== BLOCK.BED_FOOT && id !== BLOCK.BED_HEAD && id !== BLOCK.DOOR_BOTTOM && id !== BLOCK.DOOR_TOP) {
      this.blockMeta.delete(`${x},${y},${z}`);
    }
    return true;
  }

  getBlockMeta(wx, wy, wz) {
    return this.blockMeta.get(`${Math.floor(wx)},${Math.floor(wy)},${Math.floor(wz)}`) || null;
  }

  setBlockMeta(wx, wy, wz, meta) {
    const key = `${Math.floor(wx)},${Math.floor(wy)},${Math.floor(wz)}`;
    if (!meta) this.blockMeta.delete(key);
    else this.blockMeta.set(key, meta);
  }

  isBlockSolid(wx, wy, wz) {
    const id = this.getBlock(wx, wy, wz);
    if (id === BLOCK.DOOR_BOTTOM || id === BLOCK.DOOR_TOP) {
      const meta = this.getBlockMeta(wx, wy, wz);
      if (meta && meta.open) return false;
      return true;
    }
    return BlockRegistry.isSolid(id);
  }

  getBlockBoxHeight(wx, wy, wz) {
    const id = this.getBlock(wx, wy, wz);
    if (id === BLOCK.AIR) return 0;
    return BlockRegistry.get(id).boxHeight ?? 1.0;
  }

  placeBed(fx, fy, fz, dx, dz) {
    const hx = fx + dx;
    const hz = fz + dz;
    const okF = this.setBlock(fx, fy, fz, BLOCK.BED_FOOT, true);
    const okH = this.setBlock(hx, fy, hz, BLOCK.BED_HEAD, true);
    if (!okF || !okH) {
      if (okF) this.setBlock(fx, fy, fz, BLOCK.AIR, true);
      if (okH) this.setBlock(hx, fy, hz, BLOCK.AIR, true);
      return false;
    }
    this.setBlockMeta(fx, fy, fz, {
      type: 'bed', part: 'foot', dx, dz, partnerX: hx, partnerY: fy, partnerZ: hz,
    });
    this.setBlockMeta(hx, fy, hz, {
      type: 'bed', part: 'head', dx, dz, partnerX: fx, partnerY: fy, partnerZ: fz,
    });
    this._markBlockChunkDirty(fx, fz);
    this._markBlockChunkDirty(hx, hz);
    return true;
  }

  placeDoor(bx, by, bz, dx, dz) {
    const okB = this.setBlock(bx, by, bz, BLOCK.DOOR_BOTTOM, true);
    const okT = this.setBlock(bx, by + 1, bz, BLOCK.DOOR_TOP, true);
    if (!okB || !okT) {
      if (okB) this.setBlock(bx, by, bz, BLOCK.AIR, true);
      if (okT) this.setBlock(bx, by + 1, bz, BLOCK.AIR, true);
      return false;
    }
    this.setBlockMeta(bx, by, bz, {
      type: 'door', part: 'bottom', dx, dz, open: false, partnerX: bx, partnerY: by + 1, partnerZ: bz,
    });
    this.setBlockMeta(bx, by + 1, bz, {
      type: 'door', part: 'top', dx, dz, open: false, partnerX: bx, partnerY: by, partnerZ: bz,
    });
    this._markBlockChunkDirty(bx, bz);
    return true;
  }

  toggleDoor(x, y, z) {
    const meta = this.getBlockMeta(x, y, z);
    if (!meta || meta.type !== 'door') return null;
    const nextOpen = !meta.open;
    meta.open = nextOpen;
    const partner = this.getBlockMeta(meta.partnerX, meta.partnerY, meta.partnerZ);
    if (partner && partner.type === 'door') partner.open = nextOpen;
    this._markBlockChunkDirty(x, z);
    this._markBlockChunkDirty(meta.partnerX, meta.partnerZ);
    return nextOpen;
  }

  getBedInfo(wx, wy, wz) {
    const x = Math.floor(wx);
    const y = Math.floor(wy);
    const z = Math.floor(wz);
    const id = this.getBlock(x, y, z);
    if (id !== BLOCK.BED_FOOT && id !== BLOCK.BED_HEAD) return null;

    const meta = this.getBlockMeta(x, y, z);
    if (meta && meta.type === 'bed' && typeof meta.dx === 'number' && typeof meta.dz === 'number') {
      const footX = meta.part === 'foot' ? x : x - meta.dx;
      const footZ = meta.part === 'foot' ? z : z - meta.dz;
      const headX = footX + meta.dx;
      const headZ = footZ + meta.dz;
      return {
        footX, footY: y, footZ,
        headX, headY: y, headZ,
        dx: meta.dx, dz: meta.dz,
        centerX: footX + 0.5 + meta.dx * 0.5,
        centerZ: footZ + 0.5 + meta.dz * 0.5,
      };
    }

    // Fallback: reconstruct orientation from adjacent partner half
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const targetId = id === BLOCK.BED_FOOT ? BLOCK.BED_HEAD : BLOCK.BED_FOOT;
    for (const [ox, oz] of dirs) {
      if (this.getBlock(x + ox, y, z + oz) === targetId) {
        const dx = id === BLOCK.BED_FOOT ? ox : -ox;
        const dz = id === BLOCK.BED_FOOT ? oz : -oz;
        const footX = id === BLOCK.BED_FOOT ? x : x + ox;
        const footZ = id === BLOCK.BED_FOOT ? z : z + oz;
        const headX = footX + dx;
        const headZ = footZ + dz;
        return {
          footX, footY: y, footZ,
          headX, headY: y, headZ,
          dx, dz,
          centerX: footX + 0.5 + dx * 0.5,
          centerZ: footZ + 0.5 + dz * 0.5,
        };
      }
    }
    return null;
  }

  removeMultiBlock(x, y, z) {
    const bx = Math.floor(x);
    const by = Math.floor(y);
    const bz = Math.floor(z);
    const origId = this.getBlock(bx, by, bz);
    const meta = this.getBlockMeta(bx, by, bz);
    const isBed = origId === BLOCK.BED_FOOT || origId === BLOCK.BED_HEAD || meta?.type === 'bed';
    const isDoor = origId === BLOCK.DOOR_BOTTOM || origId === BLOCK.DOOR_TOP || meta?.type === 'door';
    this.blockMeta.delete(`${bx},${by},${bz}`);
    this.setBlock(bx, by, bz, BLOCK.AIR, true);

    if (meta && typeof meta.partnerX === 'number') {
      const pid = this.getBlock(meta.partnerX, meta.partnerY, meta.partnerZ);
      if (
        (meta.type === 'bed' && (pid === BLOCK.BED_FOOT || pid === BLOCK.BED_HEAD)) ||
        (meta.type === 'door' && (pid === BLOCK.DOOR_BOTTOM || pid === BLOCK.DOOR_TOP))
      ) {
        this.blockMeta.delete(`${meta.partnerX},${meta.partnerY},${meta.partnerZ}`);
        this.setBlock(meta.partnerX, meta.partnerY, meta.partnerZ, BLOCK.AIR, true);
      }
    } else if (isBed) {
      // Fallback: if metadata somehow missing, remove matching adjacent bed half
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [ox, oz] of dirs) {
        const nid = this.getBlock(bx + ox, by, bz + oz);
        if (nid === BLOCK.BED_FOOT || nid === BLOCK.BED_HEAD) {
          this.blockMeta.delete(`${bx + ox},${by},${bz + oz}`);
          this.setBlock(bx + ox, by, bz + oz, BLOCK.AIR, true);
          break;
        }
      }
    }

    if (this.onMultiBlockRemoved && (isBed || isDoor)) {
      this.onMultiBlockRemoved(isBed ? 'bed' : 'door', bx, by, bz, meta);
    }
    return meta;
  }

  isBedValidAt(bedFootPos) {
    if (!bedFootPos) return false;
    const info = this.getBedInfo(bedFootPos.x, bedFootPos.y, bedFootPos.z);
    if (!info) return false;
    const fid = this.getBlock(info.footX, info.footY, info.footZ);
    const hid = this.getBlock(info.headX, info.headY, info.headZ);
    return fid === BLOCK.BED_FOOT && hid === BLOCK.BED_HEAD;
  }

  getOrCreateChest(x, y, z) {
    const key = `${x},${y},${z}`;
    if (!this.chests.has(key)) {
      this.chests.set(key, new Array(27).fill(null));
    }
    return this.chests.get(key);
  }

  _markBlockChunkDirty(wx, wz) {
    if (!this.chunkManager) return;
    const { cx, cz, lx, lz } = this.worldToChunk(wx, wz);
    this.chunkManager.markDirty(cx, cz, true);
    if (lx === 0) this.chunkManager.markDirty(cx - 1, cz, true);
    if (lx === CHUNK_SIZE - 1) this.chunkManager.markDirty(cx + 1, cz, true);
    if (lz === 0) this.chunkManager.markDirty(cx, cz - 1, true);
    if (lz === CHUNK_SIZE - 1) this.chunkManager.markDirty(cx, cz + 1, true);
  }

  updateWeather(dt) {
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      if (this.weather === 'clear') {
        this.weather = 'rain';
        this.weatherTimer = 45 + Math.random() * 55;
      } else {
        this.weather = 'clear';
        this.weatherTimer = 110 + Math.random() * 140;
      }
    }
  }

  getSurfaceY(wx, wz) {
    const x = Math.floor(wx);
    const z = Math.floor(wz);
    const { cx, cz } = this.worldToChunk(x, z);
    if (this.chunkManager && this.chunkManager.getChunk(cx, cz)) {
      for (let y = CHUNK_HEIGHT - 1; y >= 1; y--) {
        const id = this.getBlock(x, y, z);
        if (BlockRegistry.isSolid(id)) return y + 1;
      }
    }
    return this.generator.getSurfaceHeight(x, z) + 1;
  }

  getBiome(wx, wz) {
    return this.generator.getBiome(Math.floor(wx), Math.floor(wz));
  }

  getOrCreateFurnace(x, y, z) {
    const key = `${x},${y},${z}`;
    if (!this.furnaces.has(key)) {
      this.furnaces.set(key, {
        input: null,
        fuel: null,
        output: null,
        progress: 0,
        burnLeft: 0,
        burnMax: 0,
      });
    }
    return this.furnaces.get(key);
  }

  isNight() {
    return this.timeOfDay < 0.21 || this.timeOfDay > 0.79;
  }

  getSunBrightness() {
    // Smooth cosine curve peaking at noon (0.5)
    const angle = (this.timeOfDay - 0.5) * Math.PI * 2;
    const raw = Math.cos(angle);
    return Math.max(0, Math.min(1, raw * 0.85 + 0.35));
  }
}
