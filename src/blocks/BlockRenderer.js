import * as THREE from 'three';
import { CHUNK_SIZE, CHUNK_HEIGHT, BLOCK } from '../core/Constants.js';
import { BlockRegistry } from './BlockRegistry.js';

const FACES = [
  {
    // +Y top
    dir: [0, 1, 0],
    corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 1.0,
    tileKey: 'top',
  },
  {
    // -Y bottom
    dir: [0, -1, 0],
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 0.58,
    tileKey: 'bottom',
  },
  {
    // +X east
    dir: [1, 0, 0],
    corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 0.84,
    tileKey: 'side',
  },
  {
    // -X west
    dir: [-1, 0, 0],
    corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 0.78,
    tileKey: 'side',
  },
  {
    // +Z south (front)
    dir: [0, 0, 1],
    corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 0.9,
    tileKey: 'front',
  },
  {
    // -Z north
    dir: [0, 0, -1],
    corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
    shade: 0.72,
    tileKey: 'side',
  },
];

// AO brightness curve from occluder count (0..3)
const AO_LEVELS = [1.0, 0.76, 0.56, 0.36];

function calcAO(side1, side2, corner) {
  if (side1 && side2) return 3;
  return side1 + side2 + corner;
}

export class BlockRenderer {
  constructor(textureManager) {
    this.textureManager = textureManager;
    this.useAO = true;
  }

  buildChunkMeshes(chunk, world) {
    const opaque = { pos: [], norm: [], uv: [], col: [], idx: [] };
    const cutout = { pos: [], norm: [], uv: [], col: [], idx: [] };
    const water = { pos: [], norm: [], uv: [], col: [], idx: [] };

    const wx0 = chunk.cx * CHUNK_SIZE;
    const wz0 = chunk.cz * CHUNK_SIZE;
    const blocks = chunk.blocks;
    const useAO = this.useAO;

    const getBlockWorld = (wx, wy, wz) => {
      if (wy < 0 || wy >= CHUNK_HEIGHT) return BLOCK.AIR;
      const lx = wx - wx0;
      const lz = wz - wz0;
      if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) {
        return blocks[(wy * CHUNK_SIZE + lz) * CHUNK_SIZE + lx];
      }
      return world.getBlock(wx, wy, wz);
    };

    const isOcc = (wx, wy, wz) => {
      return BlockRegistry.isOpaque(getBlockWorld(wx, wy, wz));
    };

    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      const yOff = y * CHUNK_SIZE;
      for (let z = 0; z < CHUNK_SIZE; z++) {
        const zOff = (yOff + z) * CHUNK_SIZE;
        const wz = wz0 + z;
        for (let x = 0; x < CHUNK_SIZE; x++) {
          const id = blocks[zOff + x];
          if (id === BLOCK.AIR) continue;
          const def = BlockRegistry.get(id);
          const wx = wx0 + x;

          // Torch: crisp cross-quad geometry inside cutout pass
          if (id === BLOCK.TORCH) {
            this._pushTorch(cutout, x, y, z, def.tiles.side);
            continue;
          }

          // Bed: custom oriented half-height 2-block continuous geometry
          if (id === BLOCK.BED_FOOT || id === BLOCK.BED_HEAD) {
            const meta = world.getBlockMeta(wx, y, wz);
            this._pushBedHalf(opaque, x, y, z, id === BLOCK.BED_HEAD, def.tiles, meta);
            continue;
          }

          // Oak Door: thin hinged vertical panel (open/closed state)
          if (id === BLOCK.DOOR_BOTTOM || id === BLOCK.DOOR_TOP) {
            const meta = world.getBlockMeta(wx, y, wz);
            this._pushDoorHalf(cutout, x, y, z, def.tiles.side, meta);
            continue;
          }

          const target = def.liquid ? water : (def.cutout ? cutout : opaque);
          const isWater = def.liquid;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = wx + face.dir[0];
            const ny = y + face.dir[1];
            const nz = wz + face.dir[2];

            const nbId = getBlockWorld(nx, ny, nz);
            if (isWater) {
              if (nbId === BLOCK.WATER || BlockRegistry.isOpaque(nbId)) continue;
            } else if (def.cutout) {
              if (BlockRegistry.isOpaque(nbId)) continue;
              // Cull matching glass-to-glass faces for clean look
              if (id === BLOCK.GLASS && nbId === BLOCK.GLASS) continue;
            } else {
              if (BlockRegistry.isOpaque(nbId)) continue;
            }

            const tileIdx = def.tiles[face.tileKey];
            const { u0, v0, u1, v1 } = this.textureManager.getTileUVs(tileIdx);

            // Check slight warm torch glow from neighboring torch
            let lightBoost = 1.0;
            if (!isWater && y < CHUNK_HEIGHT - 1) {
              if (nbId === BLOCK.TORCH) lightBoost = 1.25;
            }

            const baseVert = target.pos.length / 3;
            const aos = [0, 0, 0, 0];

            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              let vy = y + corner[1];
              // Recess top surface of water slightly for shoreline depth look
              if (isWater && corner[1] === 1 && getBlockWorld(wx, y + 1, wz) !== BLOCK.WATER) {
                vy -= 0.12;
              }
              target.pos.push(x + corner[0], vy, z + corner[2]);
              target.norm.push(face.dir[0], face.dir[1], face.dir[2]);

              const uvc = face.uv[c];
              target.uv.push(uvc[0] === 0 ? u0 : u1, uvc[1] === 0 ? v0 : v1);

              let aoVal = 1.0;
              if (useAO && !isWater && !def.cutout) {
                const dx = corner[0] === 0 ? -1 : 1;
                const dy = corner[1] === 0 ? -1 : 1;
                const dz = corner[2] === 0 ? -1 : 1;
                let s1 = 0, s2 = 0, cr = 0;
                if (face.dir[1] !== 0) {
                  s1 = isOcc(wx + dx, ny, wz) ? 1 : 0;
                  s2 = isOcc(wx, ny, wz + dz) ? 1 : 0;
                  cr = isOcc(wx + dx, ny, wz + dz) ? 1 : 0;
                } else if (face.dir[0] !== 0) {
                  s1 = isOcc(nx, y + dy, wz) ? 1 : 0;
                  s2 = isOcc(nx, y, wz + dz) ? 1 : 0;
                  cr = isOcc(nx, y + dy, wz + dz) ? 1 : 0;
                } else {
                  s1 = isOcc(wx + dx, y, nz) ? 1 : 0;
                  s2 = isOcc(wx, y + dy, nz) ? 1 : 0;
                  cr = isOcc(wx + dx, y + dy, nz) ? 1 : 0;
                }
                const occ = calcAO(s1, s2, cr);
                aos[c] = occ;
                aoVal = AO_LEVELS[occ];
              }

              const shade = Math.min(1.0, face.shade * aoVal * lightBoost);
              // Slight cool tint on water
              if (isWater) {
                target.col.push(shade * 0.85, shade * 0.94, shade * 1.0);
              } else {
                target.col.push(shade, shade, shade);
              }
            }

            // Flip quad diagonal to smooth AO interpolation
            if (useAO && aos[0] + aos[2] > aos[1] + aos[3]) {
              target.idx.push(baseVert + 1, baseVert + 2, baseVert + 3, baseVert + 1, baseVert + 3, baseVert);
            } else {
              target.idx.push(baseVert, baseVert + 1, baseVert + 2, baseVert, baseVert + 2, baseVert + 3);
            }
          }
        }
      }
    }

    chunk.disposeMeshes();

    if (opaque.pos.length > 0) {
      const geo = this._toGeometry(opaque);
      const mesh = new THREE.Mesh(geo, this.textureManager.opaqueMaterial);
      mesh.position.set(wx0, 0, wz0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      chunk.opaqueMesh = mesh;
    }

    if (cutout.pos.length > 0) {
      const geo = this._toGeometry(cutout);
      const mesh = new THREE.Mesh(geo, this.textureManager.cutoutMaterial);
      mesh.position.set(wx0, 0, wz0);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      chunk.cutoutMesh = mesh;
    }

    if (water.pos.length > 0) {
      const geo = this._toGeometry(water);
      const mesh = new THREE.Mesh(geo, this.textureManager.waterMaterial);
      mesh.position.set(wx0, 0, wz0);
      mesh.renderOrder = 2;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      chunk.waterMesh = mesh;
    }

    chunk.dirty = false;
  }

  _pushTorch(target, x, y, z, tileIdx) {
    const { u0, v0, u1, v1 } = this.textureManager.getTileUVs(tileIdx);
    const quads = [
      [[0.15, 0, 0.15], [0.85, 0, 0.85], [0.85, 0.85, 0.85], [0.15, 0.85, 0.15]],
      [[0.15, 0, 0.85], [0.85, 0, 0.15], [0.85, 0.85, 0.15], [0.15, 0.85, 0.85]],
    ];
    for (const q of quads) {
      const base = target.pos.length / 3;
      const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      for (let i = 0; i < 4; i++) {
        target.pos.push(x + q[i][0], y + q[i][1], z + q[i][2]);
        target.norm.push(0, 1, 0);
        target.uv.push(uvs[i][0], uvs[i][1]);
        target.col.push(1.0, 0.96, 0.85);
      }
      target.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  _pushBox(target, x0, y0, z0, x1, y1, z1, tileMap, shadeMult = 1.0) {
    const faces = [
      { dir: [0, 1, 0], c: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], shade: 1.0, t: tileMap.top },
      { dir: [0, -1, 0], c: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], shade: 0.6, t: tileMap.bottom },
      { dir: [1, 0, 0], c: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], shade: 0.84, t: tileMap.side },
      { dir: [-1, 0, 0], c: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], shade: 0.78, t: tileMap.side },
      { dir: [0, 0, 1], c: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], shade: 0.9, t: tileMap.front ?? tileMap.side },
      { dir: [0, 0, -1], c: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], shade: 0.72, t: tileMap.back ?? tileMap.side },
    ];
    for (const f of faces) {
      const { u0, v0, u1, v1 } = this.textureManager.getTileUVs(f.t);
      const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      const base = target.pos.length / 3;
      const s = f.shade * shadeMult;
      for (let i = 0; i < 4; i++) {
        target.pos.push(f.c[i][0], f.c[i][1], f.c[i][2]);
        target.norm.push(f.dir[0], f.dir[1], f.dir[2]);
        target.uv.push(uvs[i][0], uvs[i][1]);
        target.col.push(s, s, s);
      }
      target.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  _pushBedHalf(target, x, y, z, isHead, tiles, meta) {
    // Half-height mattress elevated on wooden legs (top = 0.56)
    const dx = meta?.dx ?? 0;
    const dz = meta?.dz ?? -1;

    // Slight seam join: head/foot extend slightly cleanly to boundary
    const bedTiles = {
      top: tiles.top,
      bottom: tiles.bottom,
      side: tiles.side,
      front: tiles.front,
      back: tiles.front,
    };
    this._pushBox(target, x, y + 0.16, z, x + 1, y + 0.56, z + 1, bedTiles, 1.0);

    // 2 outer corner wooden legs per half
    const wood = { top: tiles.bottom, bottom: tiles.bottom, side: tiles.bottom, front: tiles.bottom };
    const legW = 0.18;
    if (dx === 1 || dx === -1) {
      const endX = (isHead ? dx > 0 : dx < 0) ? x + 1 - legW : x;
      this._pushBox(target, endX, y, z, endX + legW, y + 0.16, z + legW, wood, 0.9);
      this._pushBox(target, endX, y, z + 1 - legW, endX + legW, y + 0.16, z + 1, wood, 0.9);
    } else {
      const endZ = (isHead ? dz > 0 : dz < 0) ? z + 1 - legW : z;
      this._pushBox(target, x, y, endZ, x + legW, y + 0.16, endZ + legW, wood, 0.9);
      this._pushBox(target, x + 1 - legW, y, endZ, x + 1, y + 0.16, endZ + legW, wood, 0.9);
    }

    // Subtle raised headboard on the head half
    if (isHead) {
      const hb = { top: tiles.bottom, bottom: tiles.bottom, side: tiles.bottom, front: tiles.bottom };
      if (dx === 1) this._pushBox(target, x + 0.88, y + 0.56, z, x + 1, y + 0.72, z + 1, hb, 0.95);
      else if (dx === -1) this._pushBox(target, x, y + 0.56, z, x + 0.12, y + 0.72, z + 1, hb, 0.95);
      else if (dz === 1) this._pushBox(target, x, y + 0.56, z + 0.88, x + 1, y + 0.72, z + 1, hb, 0.95);
      else this._pushBox(target, x, y + 0.56, z, x + 1, y + 0.72, z + 0.12, hb, 0.95);
    }
  }

  _pushDoorHalf(target, x, y, z, tileIdx, meta) {
    const dx = meta?.dx ?? 0;
    const dz = meta?.dz ?? -1;
    const open = !!meta?.open;
    const t = 0.18;
    const tiles = { top: tileIdx, bottom: tileIdx, side: tileIdx, front: tileIdx, back: tileIdx };

    // Determine thin axis based on placement facing and open/closed toggle
    const faceZ = Math.abs(dz) >= Math.abs(dx);
    const alongZ = open ? faceZ : !faceZ;
    if (alongZ) {
      const offX = dx < 0 ? 1 - t : 0;
      this._pushBox(target, x + offX, y, z, x + offX + t, y + 1, z + 1, tiles, 1.0);
    } else {
      const offZ = dz < 0 ? 1 - t : 0;
      this._pushBox(target, x, y, z + offZ, x + 1, y + 1, z + offZ + t, tiles, 1.0);
    }
  }

  _toGeometry(buf) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
    geo.setIndex(buf.idx);
    geo.computeBoundingSphere();
    return geo;
  }
}
