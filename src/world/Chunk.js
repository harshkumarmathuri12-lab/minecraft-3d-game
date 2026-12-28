import { CHUNK_SIZE, CHUNK_HEIGHT } from '../core/Constants.js';

export const CHUNK_VOLUME = CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE;

export class Chunk {
  constructor(cx, cz, blocks = null) {
    this.cx = cx;
    this.cz = cz;
    this.blocks = blocks || new Uint8Array(CHUNK_VOLUME);
    this.dirty = true;
    this.modified = false;
    this.opaqueMesh = null;
    this.cutoutMesh = null;
    this.waterMesh = null;
  }

  static key(cx, cz) {
    return `${cx},${cz}`;
  }

  static index(x, y, z) {
    return (y * CHUNK_SIZE + z) * CHUNK_SIZE + x;
  }

  getBlock(x, y, z) {
    if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT || z < 0 || z >= CHUNK_SIZE) {
      return 0;
    }
    return this.blocks[(y * CHUNK_SIZE + z) * CHUNK_SIZE + x];
  }

  setBlock(x, y, z, id, markModified = true) {
    if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT || z < 0 || z >= CHUNK_SIZE) {
      return false;
    }
    const idx = (y * CHUNK_SIZE + z) * CHUNK_SIZE + x;
    if (this.blocks[idx] === id) return false;
    this.blocks[idx] = id;
    this.dirty = true;
    if (markModified) this.modified = true;
    return true;
  }

  // Compact Run-Length Encoding for tiny IndexedDB saves
  encodeRLE() {
    const src = this.blocks;
    const out = [];
    let i = 0;
    const len = src.length;
    while (i < len) {
      const val = src[i];
      let count = 1;
      while (i + count < len && src[i + count] === val && count < 65535) {
        count++;
      }
      out.push(val, count & 255, (count >> 8) & 255);
      i += count;
    }
    return new Uint8Array(out);
  }

  static decodeRLE(rle) {
    const out = new Uint8Array(CHUNK_VOLUME);
    let p = 0;
    for (let i = 0; i < rle.length; i += 3) {
      const val = rle[i];
      const count = rle[i + 1] | (rle[i + 2] << 8);
      out.fill(val, p, Math.min(CHUNK_VOLUME, p + count));
      p += count;
    }
    return out;
  }

  disposeMeshes() {
    if (this.opaqueMesh) {
      this.opaqueMesh.geometry.dispose();
      this.opaqueMesh.removeFromParent();
      this.opaqueMesh = null;
    }
    if (this.cutoutMesh) {
      this.cutoutMesh.geometry.dispose();
      this.cutoutMesh.removeFromParent();
      this.cutoutMesh = null;
    }
    if (this.waterMesh) {
      this.waterMesh.geometry.dispose();
      this.waterMesh.removeFromParent();
      this.waterMesh = null;
    }
  }
}
