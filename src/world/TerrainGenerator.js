import { CHUNK_SIZE, CHUNK_HEIGHT, SEA_LEVEL, BLOCK, BIOME } from '../core/Constants.js';

export class TerrainGenerator {
  constructor(noise, biomeGen, options = {}) {
    this.noise = noise;
    this.biomeGen = biomeGen;
    this.cavesEnabled = options.caves !== false;
    this.treesEnabled = options.trees !== false;
    this.oresEnabled = options.ores !== false;
    this.flatWorld = options.worldType === 'flat';
    this.mountainAmp = options.worldType === 'amplified' ? 1.55 : (options.mountains ?? 1.0);
  }

  getHeightAt(wx, wz) {
    if (this.flatWorld) return SEA_LEVEL + 2;

    const { biome, cont } = this.biomeGen.sample(wx, wz);
    const base = this.noise.fbm2D(wx * 0.0085, wz * 0.0085, 4, 0.5, 2.0, 5);
    const detail = this.noise.fbm2D(wx * 0.032, wz * 0.032, 2, 0.5, 2.0, 19);
    const ridge = this.noise.ridged2D(wx * 0.011, wz * 0.011, 3, 73);

    let h = SEA_LEVEL + 2 + base * 11 + detail * 2.5;

    // Gentle ocean basins
    if (cont < -0.25) {
      h -= (-cont - 0.25) * 28;
    }

    // Biome height shaping
    if (biome === BIOME.MOUNTAINS) {
      const mFactor = Math.min(1, Math.max(0, (cont - 0.2) * 2.2));
      h += (ridge * 28 + 8) * mFactor * this.mountainAmp;
    } else if (biome === BIOME.DESERT) {
      h = SEA_LEVEL + 1.5 + base * 5.5 + detail * 1.5;
    } else if (biome === BIOME.PLAINS) {
      h = SEA_LEVEL + 2.5 + base * 5 + detail * 1.2;
    } else if (biome === BIOME.SNOW) {
      h = SEA_LEVEL + 4 + base * 9 + ridge * 7 * this.mountainAmp;
    } else if (biome === BIOME.FOREST) {
      h = SEA_LEVEL + 3 + base * 8.5 + detail * 2.0;
    }

    return Math.max(6, Math.min(CHUNK_HEIGHT - 16, Math.round(h)));
  }

  generateChunk(cx, cz) {
    const data = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    const wx0 = cx * CHUNK_SIZE;
    const wz0 = cz * CHUNK_SIZE;

    const heights = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);
    const biomes = new Array(CHUNK_SIZE * CHUNK_SIZE);

    const set = (x, y, z, id) => {
      if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT || z < 0 || z >= CHUNK_SIZE) return;
      data[(y * CHUNK_SIZE + z) * CHUNK_SIZE + x] = id;
    };

    const get = (x, y, z) => {
      if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT || z < 0 || z >= CHUNK_SIZE) return 0;
      return data[(y * CHUNK_SIZE + z) * CHUNK_SIZE + x];
    };

    // 1. Base terrain strata + water
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = wx0 + lx;
        const wz = wz0 + lz;
        const { biome } = this.biomeGen.sample(wx, wz);
        const h = this.getHeightAt(wx, wz);
        const colIdx = lz * CHUNK_SIZE + lx;
        heights[colIdx] = h;
        biomes[colIdx] = biome;

        for (let y = 0; y < CHUNK_HEIGHT; y++) {
          if (y === 0) {
            set(lx, y, lz, BLOCK.BEDROCK);
          } else if (y === 1 && this.noise.hash2(wx, wz, 200) > 0.5) {
            set(lx, y, lz, BLOCK.BEDROCK);
          } else if (y <= h) {
            if (y === h) {
              if (biome === BIOME.DESERT) {
                set(lx, y, lz, BLOCK.SAND);
              } else if (h <= SEA_LEVEL + 1 && !this.flatWorld) {
                set(lx, y, lz, biome === BIOME.SNOW ? BLOCK.SNOW_GRASS : BLOCK.SAND);
              } else if (biome === BIOME.SNOW || (biome === BIOME.MOUNTAINS && h >= 58)) {
                set(lx, y, lz, h >= 62 ? BLOCK.SNOW : BLOCK.SNOW_GRASS);
              } else if (biome === BIOME.MOUNTAINS && h >= 52) {
                set(lx, y, lz, BLOCK.STONE);
              } else {
                set(lx, y, lz, BLOCK.GRASS);
              }
            } else if (y >= h - 3) {
              if (biome === BIOME.DESERT) {
                set(lx, y, lz, y === h - 3 ? BLOCK.SANDSTONE : BLOCK.SAND);
              } else if (biome === BIOME.MOUNTAINS && h >= 52) {
                set(lx, y, lz, BLOCK.STONE);
              } else if (h <= SEA_LEVEL + 1 && !this.flatWorld) {
                set(lx, y, lz, BLOCK.SAND);
              } else {
                set(lx, y, lz, BLOCK.DIRT);
              }
            } else {
              // Deep stone + ore veins
              let blockId = BLOCK.STONE;
              if (this.oresEnabled) {
                const nOre = this.noise.hash3(wx, y, wz, 13);
                const vein = this.noise.noise3D(wx * 0.17, y * 0.17, wz * 0.17, 57);
                if (y <= 16 && vein > 0.68 && nOre > 0.52) {
                  blockId = BLOCK.DIAMOND_ORE;
                } else if (y <= 28 && vein > 0.62 && nOre > 0.45) {
                  blockId = BLOCK.GOLD_ORE;
                } else if (y <= 48 && vein > 0.5 && nOre > 0.35) {
                  blockId = BLOCK.IRON_ORE;
                } else if (y <= 68 && vein > 0.42 && nOre > 0.25) {
                  blockId = BLOCK.COAL_ORE;
                } else if (vein < -0.56 && y > 4 && y < h - 4) {
                  blockId = BLOCK.GRAVEL;
                }
              }
              set(lx, y, lz, blockId);
            }
          } else if (y <= SEA_LEVEL && !this.flatWorld) {
            set(lx, y, lz, BLOCK.WATER);
          }
        }
      }
    }

    // 2. Underground caves via 3D worm/cheese noise
    if (this.cavesEnabled && !this.flatWorld) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const wx = wx0 + lx;
          const wz = wz0 + lz;
          const maxH = Math.min(CHUNK_HEIGHT - 12, heights[lz * CHUNK_SIZE + lx] - 2);
          for (let y = 3; y <= maxH; y++) {
            const c1 = this.noise.noise3D(wx * 0.055, y * 0.075, wz * 0.055, 113);
            const c2 = this.noise.noise3D(wx * 0.095, y * 0.11, wz * 0.095, 197);
            const density = Math.abs(c1) * 0.65 + Math.abs(c2) * 0.35;
            if (density < 0.145) {
              // Avoid draining surface ocean directly above
              if (y >= SEA_LEVEL - 2 && get(lx, SEA_LEVEL, lz) === BLOCK.WATER) continue;
              set(lx, y, lz, BLOCK.AIR);
            }
          }
        }
      }
    }

    // 3. Trees & cacti (stay safely inside chunk bounds so no cut-off canopies)
    if (this.treesEnabled && !this.flatWorld) {
      for (let lz = 2; lz < CHUNK_SIZE - 2; lz++) {
        for (let lx = 2; lx < CHUNK_SIZE - 2; lx++) {
          const wx = wx0 + lx;
          const wz = wz0 + lz;
          const idx = lz * CHUNK_SIZE + lx;
          const h = heights[idx];
          const biome = biomes[idx];
          const surface = get(lx, h, lz);
          if (h <= SEA_LEVEL + 1 || h >= CHUNK_HEIGHT - 12) continue;

          const r = this.noise.hash2(wx, wz, 241);
          if (biome === BIOME.FOREST && surface === BLOCK.GRASS) {
            if (r > 0.945) this._placeOakTree(set, get, lx, h + 1, lz, wx, wz);
          } else if (biome === BIOME.PLAINS && surface === BLOCK.GRASS) {
            if (r > 0.986) this._placeOakTree(set, get, lx, h + 1, lz, wx, wz);
          } else if (biome === BIOME.SNOW && (surface === BLOCK.SNOW_GRASS || surface === BLOCK.SNOW)) {
            if (r > 0.968) this._placePineTree(set, get, lx, h + 1, lz, wx, wz);
          } else if (biome === BIOME.DESERT && surface === BLOCK.SAND) {
            if (r > 0.982) {
              const ch = 2 + ((this.noise.hash2(wx, wz, 250) * 2.5) | 0);
              for (let i = 0; i < ch; i++) {
                set(lx, h + 1 + i, lz, BLOCK.CACTUS);
              }
            }
          }
        }
      }
    }

    return data;
  }

  _placeOakTree(set, get, x, y, z, wx, wz) {
    const trunkH = 4 + ((this.noise.hash2(wx, wz, 260) * 2.5) | 0);
    // Avoid colliding directly with another trunk
    if (get(x + 1, y, z) === BLOCK.OAK_LOG || get(x - 1, y, z) === BLOCK.OAK_LOG) return;
    if (get(x, y, z + 1) === BLOCK.OAK_LOG || get(x, y, z - 1) === BLOCK.OAK_LOG) return;

    for (let i = 0; i < trunkH; i++) {
      set(x, y + i, z, BLOCK.OAK_LOG);
    }
    const top = y + trunkH;
    for (let dy = -2; dy <= 1; dy++) {
      const radius = dy >= 0 ? 1 : 2;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (Math.abs(dx) === radius && Math.abs(dz) === radius && (dy === 1 || this.noise.hash3(wx + dx, top + dy, wz + dz, 9) > 0.65)) {
            continue;
          }
          if (get(x + dx, top + dy, z + dz) === BLOCK.AIR) {
            set(x + dx, top + dy, z + dz, BLOCK.OAK_LEAVES);
          }
        }
      }
    }
  }

  _placePineTree(set, get, x, y, z, wx, wz) {
    const trunkH = 5 + ((this.noise.hash2(wx, wz, 270) * 2.5) | 0);
    for (let i = 0; i < trunkH; i++) {
      set(x, y + i, z, BLOCK.PINE_LOG);
    }
    const top = y + trunkH;
    for (let dy = -3; dy <= 1; dy++) {
      const radius = dy === 1 ? 0 : (dy === 0 || dy === -2 ? 1 : 2);
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (radius === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
          if (get(x + dx, top + dy, z + dz) === BLOCK.AIR) {
            set(x + dx, top + dy, z + dz, BLOCK.PINE_LEAVES);
          }
        }
      }
    }
    set(x, top + 2, z, BLOCK.PINE_LEAVES);
  }
}
