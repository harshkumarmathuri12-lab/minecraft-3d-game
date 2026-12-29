import * as THREE from 'three';
import { TILE, BlockRegistry } from '../blocks/BlockRegistry.js';
import { ItemRegistry } from '../inventory/ItemRegistry.js';
import { ITEM } from '../core/Constants.js';

export const ATLAS_TILES_PER_ROW = 16;
export const TILE_SIZE = 16;
const ATLAS_SIZE = ATLAS_TILES_PER_ROW * TILE_SIZE; // 256x256

function seededRand(seed) {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clamp(v) {
  return Math.max(0, Math.min(255, v | 0));
}

function px(ctx, ox, oy, x, y, r, g, b, a = 1) {
  ctx.fillStyle = a < 1 ? `rgba(${clamp(r)},${clamp(g)},${clamp(b)},${a})` : `rgb(${clamp(r)},${clamp(g)},${clamp(b)})`;
  ctx.fillRect(ox + x, oy + y, 1, 1);
}

function fillNoise(ctx, ox, oy, baseHex, variance, seed, alpha = 1) {
  const [br, bg, bb] = hexToRgb(baseHex);
  const rand = seededRand(seed);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = (rand() - 0.5) * 2 * variance;
      px(ctx, ox, oy, x, y, br + n, bg + n, bb + n, alpha);
    }
  }
}

function drawTile(ctx, idx, fn) {
  const col = idx % ATLAS_TILES_PER_ROW;
  const row = Math.floor(idx / ATLAS_TILES_PER_ROW);
  const ox = col * TILE_SIZE;
  const oy = row * TILE_SIZE;
  ctx.clearRect(ox, oy, TILE_SIZE, TILE_SIZE);
  fn(ox, oy);
}

export class TextureManager {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = ATLAS_SIZE;
    this.canvas.height = ATLAS_SIZE;
    this.ctx = this.canvas.getContext('2d');
    this._generateAtlas();

    this.atlasTexture = new THREE.CanvasTexture(this.canvas);
    this.atlasTexture.magFilter = THREE.NearestFilter;
    this.atlasTexture.minFilter = THREE.NearestMipmapLinearFilter;
    this.atlasTexture.colorSpace = THREE.SRGBColorSpace;
    this.atlasTexture.needsUpdate = true;

    this.opaqueMaterial = new THREE.MeshLambertMaterial({
      map: this.atlasTexture,
      vertexColors: true,
      side: THREE.FrontSide,
    });

    this.cutoutMaterial = new THREE.MeshLambertMaterial({
      map: this.atlasTexture,
      vertexColors: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    });

    this.waterMaterial = new THREE.MeshLambertMaterial({
      map: this.atlasTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.iconCache = new Map();
    this._generateIcons();
  }

  getTileUVs(tileIndex) {
    const col = tileIndex % ATLAS_TILES_PER_ROW;
    const row = Math.floor(tileIndex / ATLAS_TILES_PER_ROW);
    const step = 1 / ATLAS_TILES_PER_ROW;
    const inset = 0.002;
    const u0 = col * step + inset;
    const u1 = (col + 1) * step - inset;
    // Canvas Y=0 is top, UV V=1 is top
    const v1 = 1 - row * step - inset;
    const v0 = 1 - (row + 1) * step + inset;
    return { u0, v0, u1, v1 };
  }

  getIcon(itemId) {
    return this.iconCache.get(itemId) || '';
  }

  _generateAtlas() {
    const ctx = this.ctx;

    // Grass top
    drawTile(ctx, TILE.GRASS_TOP, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#61a843', 18, 101);
      const rand = seededRand(102);
      for (let i = 0; i < 24; i++) {
        const x = (rand() * 16) | 0;
        const y = (rand() * 16) | 0;
        px(ctx, ox, oy, x, y, 76, 148, 52);
      }
      for (let i = 0; i < 16; i++) {
        const x = (rand() * 16) | 0;
        const y = (rand() * 16) | 0;
        px(ctx, ox, oy, x, y, 126, 191, 80);
      }
    });

    // Dirt
    drawTile(ctx, TILE.DIRT, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#7e5838', 18, 201);
      const rand = seededRand(202);
      for (let i = 0; i < 18; i++) {
        const x = (rand() * 16) | 0;
        const y = (rand() * 16) | 0;
        px(ctx, ox, oy, x, y, 102, 70, 44);
      }
      for (let i = 0; i < 10; i++) {
        const x = (rand() * 16) | 0;
        const y = (rand() * 16) | 0;
        px(ctx, ox, oy, x, y, 140, 105, 72);
      }
    });

    // Grass side
    drawTile(ctx, TILE.GRASS_SIDE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#7e5838', 18, 201);
      const rand = seededRand(303);
      for (let x = 0; x < 16; x++) {
        const depth = 2 + ((rand() * 3) | 0);
        for (let y = 0; y < depth; y++) {
          const d = (rand() - 0.5) * 20;
          px(ctx, ox, oy, x, y, 96 + d, 168 + d, 67 + d);
        }
        px(ctx, ox, oy, x, depth, 68, 122, 46);
      }
    });

    // Snow grass side
    drawTile(ctx, TILE.SNOW_GRASS_SIDE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#7e5838', 16, 201);
      const rand = seededRand(304);
      for (let x = 0; x < 16; x++) {
        const depth = 3 + ((rand() * 3) | 0);
        for (let y = 0; y < depth; y++) {
          const d = (rand() - 0.5) * 14;
          px(ctx, ox, oy, x, y, 232 + d, 240 + d, 248 + d);
        }
        px(ctx, ox, oy, x, depth, 185, 204, 222);
      }
    });

    // Stone
    drawTile(ctx, TILE.STONE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#83878c', 16, 401);
      const rand = seededRand(402);
      for (let i = 0; i < 14; i++) {
        const x = (rand() * 14) | 0;
        const y = (rand() * 16) | 0;
        const w = 2 + ((rand() * 3) | 0);
        for (let k = 0; k < w && x + k < 16; k++) {
          px(ctx, ox, oy, x + k, y, 108, 112, 118);
        }
      }
    });

    // Cobblestone
    drawTile(ctx, TILE.COBBLESTONE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#4b4e52', 12, 501);
      const stones = [
        [1, 1, 6, 4, '#8b8f94'], [8, 1, 7, 5, '#7c8085'],
        [1, 6, 5, 4, '#797d82'], [7, 7, 4, 4, '#92969b'], [12, 7, 3, 4, '#80848a'],
        [1, 11, 7, 4, '#85898f'], [9, 12, 6, 3, '#7b7f84'],
      ];
      const rand = seededRand(502);
      for (const [sx, sy, sw, sh, col] of stones) {
        const [r, g, b] = hexToRgb(col);
        for (let y = sy; y < sy + sh; y++) {
          for (let x = sx; x < sx + sw; x++) {
            const hl = (y === sy || x === sx) ? 14 : (y === sy + sh - 1 ? -14 : 0);
            const n = (rand() - 0.5) * 14;
            px(ctx, ox, oy, x, y, r + hl + n, g + hl + n, b + hl + n);
          }
        }
      }
    });

    // Bedrock
    drawTile(ctx, TILE.BEDROCK, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#303238', 32, 601);
    });

    // Sand
    drawTile(ctx, TILE.SAND, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#dbc88c', 15, 701);
      const rand = seededRand(702);
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, (rand() * 16) | 0, (rand() * 16) | 0, 200, 178, 116);
      }
    });

    // Gravel
    drawTile(ctx, TILE.GRAVEL, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#8d8986', 26, 703);
    });

    // Water
    drawTile(ctx, TILE.WATER, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#2d7fe0', 14, 801);
      for (let y = 2; y < 16; y += 5) {
        for (let x = (y % 4); x < 16; x += 6) {
          px(ctx, ox, oy, x, y, 108, 178, 250);
          px(ctx, ox, oy, (x + 1) & 15, y, 130, 195, 255);
        }
      }
    });

    // Oak log side
    drawTile(ctx, TILE.OAK_LOG_SIDE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#6e4e2e', 14, 901);
      for (let x = 0; x < 16; x++) {
        const dark = (x % 4 === 0);
        for (let y = 0; y < 16; y++) {
          if (dark && (y + x) % 5 !== 0) px(ctx, ox, oy, x, y, 80, 54, 30);
          else if (x % 4 === 2 && y % 3 === 0) px(ctx, ox, oy, x, y, 128, 94, 58);
        }
      }
    });

    // Oak log top
    drawTile(ctx, TILE.OAK_LOG_TOP, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#a98153', 10, 902);
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, i, 0, 88, 60, 34);
        px(ctx, ox, oy, i, 15, 88, 60, 34);
        px(ctx, ox, oy, 0, i, 88, 60, 34);
        px(ctx, ox, oy, 15, i, 88, 60, 34);
      }
      for (let i = 3; i <= 12; i++) {
        px(ctx, ox, oy, i, 3, 130, 96, 60);
        px(ctx, ox, oy, i, 12, 130, 96, 60);
        px(ctx, ox, oy, 3, i, 130, 96, 60);
        px(ctx, ox, oy, 12, i, 130, 96, 60);
      }
      for (let i = 6; i <= 9; i++) {
        px(ctx, ox, oy, i, 6, 118, 86, 52);
        px(ctx, ox, oy, i, 9, 118, 86, 52);
        px(ctx, ox, oy, 6, i, 118, 86, 52);
        px(ctx, ox, oy, 9, i, 118, 86, 52);
      }
    });

    // Pine log side / top
    drawTile(ctx, TILE.PINE_LOG_SIDE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#4b3321', 12, 905);
      for (let x = 0; x < 16; x += 3) {
        for (let y = 0; y < 16; y++) {
          if ((y + x) % 4 !== 0) px(ctx, ox, oy, x, y, 52, 34, 21);
        }
      }
    });
    drawTile(ctx, TILE.PINE_LOG_TOP, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#8d6640', 10, 906);
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, i, 0, 58, 39, 24);
        px(ctx, ox, oy, i, 15, 58, 39, 24);
        px(ctx, ox, oy, 0, i, 58, 39, 24);
        px(ctx, ox, oy, 15, i, 58, 39, 24);
      }
    });

    // Oak planks
    drawTile(ctx, TILE.OAK_PLANKS, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#bc8e56', 12, 1001);
      for (let y = 0; y < 16; y += 4) {
        for (let x = 0; x < 16; x++) {
          px(ctx, ox, oy, x, y, 130, 92, 52);
          if (y + 1 < 16) px(ctx, ox, oy, x, y + 1, 206, 160, 100);
        }
        const joint = (y === 0 || y === 8) ? 7 : 13;
        for (let k = 0; k < 4; k++) px(ctx, ox, oy, joint, y + k, 130, 92, 52);
      }
    });

    // Oak leaves (alpha cutout)
    drawTile(ctx, TILE.OAK_LEAVES, (ox, oy) => {
      const rand = seededRand(1101);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (rand() < 0.22) continue; // cutout gap
          const tone = rand();
          if (tone < 0.35) px(ctx, ox, oy, x, y, 42, 102, 34);
          else if (tone < 0.78) px(ctx, ox, oy, x, y, 64, 138, 48);
          else px(ctx, ox, oy, x, y, 92, 168, 66);
        }
      }
    });

    // Pine leaves (alpha cutout)
    drawTile(ctx, TILE.PINE_LEAVES, (ox, oy) => {
      const rand = seededRand(1102);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (rand() < 0.2) continue;
          const tone = rand();
          if (tone < 0.4) px(ctx, ox, oy, x, y, 28, 68, 44);
          else if (tone < 0.85) px(ctx, ox, oy, x, y, 42, 92, 58);
          else px(ctx, ox, oy, x, y, 66, 118, 78);
        }
      }
    });

    // Glass
    drawTile(ctx, TILE.GLASS, (ox, oy) => {
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, i, 0, 180, 224, 238);
        px(ctx, ox, oy, i, 15, 180, 224, 238);
        px(ctx, ox, oy, 0, i, 180, 224, 238);
        px(ctx, ox, oy, 15, i, 180, 224, 238);
      }
      for (let y = 1; y < 15; y++) {
        for (let x = 1; x < 15; x++) {
          px(ctx, ox, oy, x, y, 186, 230, 246, 0.22);
        }
      }
      px(ctx, ox, oy, 3, 4, 235, 250, 255, 0.9);
      px(ctx, ox, oy, 4, 3, 235, 250, 255, 0.9);
      px(ctx, ox, oy, 11, 11, 235, 250, 255, 0.8);
      px(ctx, ox, oy, 12, 10, 235, 250, 255, 0.8);
    });

    // Ores
    const drawOre = (idx, colorHex, seed) => {
      drawTile(ctx, idx, (ox, oy) => {
        fillNoise(ctx, ox, oy, '#83878c', 16, 401);
        const [r, g, b] = hexToRgb(colorHex);
        const rand = seededRand(seed);
        const spots = [
          [3, 3], [4, 3], [3, 4],
          [10, 4], [11, 4], [11, 5],
          [6, 9], [7, 9], [6, 10],
          [11, 11], [12, 11], [12, 12],
          [3, 12], [4, 12],
        ];
        for (const [x, y] of spots) {
          const d = (rand() - 0.35) * 35;
          px(ctx, ox, oy, x, y, r + d, g + d, b + d);
        }
      });
    };
    drawOre(TILE.COAL_ORE, '#25272b', 1301);
    drawOre(TILE.IRON_ORE, '#cfa080', 1401);
    drawOre(TILE.GOLD_ORE, '#f2cc41', 1501);
    drawOre(TILE.DIAMOND_ORE, '#4ae8f0', 1601);

    // Crafting table top & side
    drawTile(ctx, TILE.CRAFTING_TOP, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#aa7644', 12, 1701);
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, i, 0, 78, 52, 26);
        px(ctx, ox, oy, i, 15, 78, 52, 26);
        px(ctx, ox, oy, 0, i, 78, 52, 26);
        px(ctx, ox, oy, 15, i, 78, 52, 26);
      }
      // 3x3 grid lines
      for (let i = 2; i < 14; i++) {
        px(ctx, ox, oy, i, 5, 72, 44, 22);
        px(ctx, ox, oy, i, 10, 72, 44, 22);
        px(ctx, ox, oy, 5, i, 72, 44, 22);
        px(ctx, ox, oy, 10, i, 72, 44, 22);
      }
    });
    drawTile(ctx, TILE.CRAFTING_SIDE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#b4824c', 12, 1702);
      for (let x = 0; x < 16; x++) {
        for (let y = 0; y < 3; y++) px(ctx, ox, oy, x, y, 128, 86, 46);
        px(ctx, ox, oy, x, 3, 76, 48, 24);
      }
      // Little tool silhouettes on the side
      for (let y = 6; y < 13; y++) px(ctx, ox, oy, 4, y, 82, 52, 26);
      for (let x = 3; x < 6; x++) px(ctx, ox, oy, x, 6, 150, 156, 166);
      for (let y = 6; y < 13; y++) px(ctx, ox, oy, 11, y, 145, 150, 160);
      px(ctx, ox, oy, 10, 11, 145, 150, 160);
      px(ctx, ox, oy, 12, 11, 145, 150, 160);
    });

    // Furnace front, side, top
    drawTile(ctx, TILE.FURNACE_TOP, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#75797f', 14, 1801);
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, i, 0, 52, 55, 60);
        px(ctx, ox, oy, i, 15, 52, 55, 60);
        px(ctx, ox, oy, 0, i, 52, 55, 60);
        px(ctx, ox, oy, 15, i, 52, 55, 60);
      }
    });
    drawTile(ctx, TILE.FURNACE_SIDE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#6e7278', 16, 1802);
      for (let x = 0; x < 16; x++) {
        px(ctx, ox, oy, x, 0, 50, 53, 58);
        px(ctx, ox, oy, x, 15, 50, 53, 58);
      }
    });
    drawTile(ctx, TILE.FURNACE_FRONT, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#6e7278', 16, 1803);
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, i, 0, 48, 50, 55);
        px(ctx, ox, oy, i, 15, 48, 50, 55);
        px(ctx, ox, oy, 0, i, 48, 50, 55);
        px(ctx, ox, oy, 15, i, 48, 50, 55);
      }
      // Top opening
      for (let y = 3; y < 6; y++) {
        for (let x = 3; x < 13; x++) px(ctx, ox, oy, x, y, 28, 29, 32);
      }
      // Bottom firebox
      for (let y = 9; y < 14; y++) {
        for (let x = 4; x < 12; x++) px(ctx, ox, oy, x, y, 24, 24, 26);
      }
      for (let x = 5; x < 11; x++) px(ctx, ox, oy, x, 12, 185, 86, 26);
      px(ctx, ox, oy, 7, 11, 242, 174, 52);
      px(ctx, ox, oy, 8, 11, 242, 174, 52);
    });

    // Snow
    drawTile(ctx, TILE.SNOW, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#eff5fc', 8, 2201);
    });

    // Cactus side / top
    drawTile(ctx, TILE.CACTUS_SIDE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#3e8438', 12, 2301);
      for (let y = 0; y < 16; y++) {
        px(ctx, ox, oy, 0, y, 42, 92, 38);
        px(ctx, ox, oy, 15, y, 42, 92, 38);
        px(ctx, ox, oy, 4, y, 48, 108, 42);
        px(ctx, ox, oy, 11, y, 48, 108, 42);
        if (y % 4 === 1) {
          px(ctx, ox, oy, 2, y, 210, 220, 170);
          px(ctx, ox, oy, 9, (y + 2) & 15, 210, 220, 170);
        }
      }
    });
    drawTile(ctx, TILE.CACTUS_TOP, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#4b9842', 12, 2302);
      for (let i = 4; i < 12; i++) {
        px(ctx, ox, oy, i, 4, 34, 78, 30);
        px(ctx, ox, oy, i, 11, 34, 78, 30);
      }
    });

    // Sandstone
    drawTile(ctx, TILE.SANDSTONE_SIDE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#ccb67d', 12, 2401);
      for (let x = 0; x < 16; x++) {
        px(ctx, ox, oy, x, 3, 180, 156, 102);
        px(ctx, ox, oy, x, 9, 180, 156, 102);
        px(ctx, ox, oy, x, 13, 168, 142, 90);
      }
    });
    drawTile(ctx, TILE.SANDSTONE_TOP, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#d6c18b', 10, 2402);
    });

    // Torch (cutout centered stick + flame)
    drawTile(ctx, TILE.TORCH, (ox, oy) => {
      for (let y = 5; y < 16; y++) {
        px(ctx, ox, oy, 7, y, 132, 88, 44);
        px(ctx, ox, oy, 8, y, 108, 70, 34);
      }
      for (let y = 2; y < 6; y++) {
        for (let x = 6; x < 10; x++) {
          px(ctx, ox, oy, x, y, 255, 168, 42);
        }
      }
      px(ctx, ox, oy, 7, 3, 255, 244, 158);
      px(ctx, ox, oy, 8, 3, 255, 244, 158);
      px(ctx, ox, oy, 7, 1, 255, 112, 32);
    });

    // Brick
    drawTile(ctx, TILE.BRICK, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#b8b0a6', 8, 2501);
      for (let row = 0; row < 4; row++) {
        const y0 = row * 4;
        const offset = (row % 2) * 4;
        for (let y = y0; y < y0 + 3; y++) {
          for (let x = 0; x < 16; x++) {
            const bx = (x + offset) % 8;
            if (bx === 0) continue;
            px(ctx, ox, oy, x, y, 158 + (row * 5) % 12, 74, 58);
          }
        }
      }
    });

    // Bed foot top (quilted crimson blanket with woven seam & cream trim)
    drawTile(ctx, TILE.BED_FOOT_TOP, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#c9403e', 10, 2601);
      // Subtle quilted grid stitching
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (x % 4 === 0 || y % 4 === 0) {
            px(ctx, ox, oy, x, y, 178, 48, 46);
          } else if (x % 4 === 2 && y % 4 === 2) {
            px(ctx, ox, oy, x, y, 224, 88, 82);
          }
        }
      }
      // Subtle warm trim edge along outer edges
      for (let x = 0; x < 16; x++) {
        px(ctx, ox, oy, x, 0, 158, 38, 36);
        px(ctx, ox, oy, x, 15, 158, 38, 36);
      }
    });

    // Bed head top (crisp cream cotton sheet & soft pillow weave)
    drawTile(ctx, TILE.BED_HEAD_TOP, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#ebe8df', 6, 2602);
      // Soft woven pillow/sheet highlight stripes
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const weave = ((x + y) % 2 === 0) ? 4 : -4;
          px(ctx, ox, oy, x, y, 240 + weave, 237 + weave, 228 + weave);
        }
      }
      // Subtle seam border
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, i, 0, 212, 206, 194);
        px(ctx, ox, oy, i, 15, 212, 206, 194);
        px(ctx, ox, oy, 0, i, 212, 206, 194);
        px(ctx, ox, oy, 15, i, 212, 206, 194);
      }
    });

    // Bed side (clean mattress fabric stripe — 3D wooden frame & legs rendered separately)
    drawTile(ctx, TILE.BED_SIDE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#c9403e', 10, 2603);
      for (let x = 0; x < 16; x++) {
        for (let y = 0; y < 8; y++) px(ctx, ox, oy, x, y, 198, 62, 58);
        for (let y = 8; y < 10; y++) px(ctx, ox, oy, x, y, 234, 122, 114);
        for (let y = 10; y < 16; y++) {
          const n = ((x + y) % 3) * 4;
          px(ctx, ox, oy, x, y, 236 - n, 232 - n, 222 - n);
        }
      }
    });

    // Bed end (clean oak wood grain for frame, legs, headboard & footboard)
    drawTile(ctx, TILE.BED_END, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#8f5e32', 12, 2604);
      for (let y = 0; y < 16; y++) {
        const plank = (y === 0 || y === 8 || y === 15);
        for (let x = 0; x < 16; x++) {
          if (plank) {
            px(ctx, ox, oy, x, y, 96, 62, 30);
          } else {
            const grain = ((x * 3 + y * 5) % 7 === 0) ? -12 : 0;
            px(ctx, ox, oy, x, y, 146 + grain, 98 + grain, 54 + grain);
          }
        }
      }
    });

    // Oak Door bottom (paneled wood + brass handle)
    drawTile(ctx, TILE.DOOR_BOTTOM, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#b07e46', 10, 2701);
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, i, 0, 86, 56, 28);
        px(ctx, ox, oy, i, 15, 86, 56, 28);
        px(ctx, ox, oy, 0, i, 86, 56, 28);
        px(ctx, ox, oy, 15, i, 86, 56, 28);
      }
      // Recessed wood panel
      for (let y = 3; y < 13; y++) {
        for (let x = 3; x < 13; x++) {
          const bdr = y === 3 || y === 12 || x === 3 || x === 12;
          px(ctx, ox, oy, x, y, bdr ? 112 : 158, bdr ? 76 : 112, bdr ? 40 : 62);
        }
      }
      // Brass doorknob
      px(ctx, ox, oy, 12, 1, 224, 186, 78);
      px(ctx, ox, oy, 13, 1, 245, 214, 110);
    });

    // Oak Door top (window cutout with wooden mullions)
    drawTile(ctx, TILE.DOOR_TOP, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#b07e46', 10, 2702);
      for (let y = 3; y < 12; y++) {
        for (let x = 3; x < 13; x++) {
          if (x === 7 || x === 8 || y === 7) continue;
          ctx.clearRect(ox + x, oy + y, 1, 1); // transparent window cutout
        }
      }
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, i, 0, 86, 56, 28);
        px(ctx, ox, oy, 0, i, 86, 56, 28);
        px(ctx, ox, oy, 15, i, 86, 56, 28);
      }
    });

    // Chest front, side, top
    drawTile(ctx, TILE.CHEST_TOP, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#b57b3c', 12, 2801);
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, i, 0, 68, 44, 22);
        px(ctx, ox, oy, i, 15, 68, 44, 22);
        px(ctx, ox, oy, 0, i, 68, 44, 22);
        px(ctx, ox, oy, 15, i, 68, 44, 22);
      }
    });
    drawTile(ctx, TILE.CHEST_SIDE, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#a66f34', 12, 2802);
      for (let x = 0; x < 16; x++) {
        px(ctx, ox, oy, x, 0, 64, 42, 20);
        px(ctx, ox, oy, x, 5, 58, 38, 18);
        px(ctx, ox, oy, x, 15, 64, 42, 20);
      }
    });
    drawTile(ctx, TILE.CHEST_FRONT, (ox, oy) => {
      fillNoise(ctx, ox, oy, '#b07638', 12, 2803);
      for (let i = 0; i < 16; i++) {
        px(ctx, ox, oy, i, 0, 64, 42, 20);
        px(ctx, ox, oy, i, 5, 54, 34, 16);
        px(ctx, ox, oy, i, 15, 64, 42, 20);
        px(ctx, ox, oy, 0, i, 64, 42, 20);
        px(ctx, ox, oy, 15, i, 64, 42, 20);
      }
      // Iron/brass center latch
      for (let y = 4; y < 9; y++) {
        for (let x = 6; x < 10; x++) {
          px(ctx, ox, oy, x, y, y === 5 || y === 6 ? 242 : 186, y === 5 || y === 6 ? 204 : 150, 74);
        }
      }
      px(ctx, ox, oy, 7, 6, 94, 72, 28);
      px(ctx, ox, oy, 8, 6, 94, 72, 28);
    });
  }

  _generateIcons() {
    const size = 32;
    for (const item of ItemRegistry.getAll()) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;

      if (item.isBlock) {
        const b = BlockRegistry.get(item.id);
        this._drawIsometricBlockIcon(g, b, size);
      } else {
        this._drawItemIcon(g, item, size);
      }
      this.iconCache.set(item.id, c.toDataURL());
    }
  }

  _drawTileSlice(g, tileIdx, dx, dy, dw, dh, shade = 1) {
    const col = tileIdx % ATLAS_TILES_PER_ROW;
    const row = Math.floor(tileIdx / ATLAS_TILES_PER_ROW);
    g.drawImage(this.canvas, col * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE, dx, dy, dw, dh);
    if (shade < 1) {
      g.fillStyle = `rgba(0,0,0,${1 - shade})`;
      g.fillRect(dx, dy, dw, dh);
    }
  }

  _drawIsometricBlockIcon(g, block, size) {
    if (block.id === 25) {
      // Torch icon
      this._drawTileSlice(g, block.tiles.side, 2, 2, size - 4, size - 4, 1);
      return;
    }
    // Crisp isometric cube drawn with affine transforms
    const s = 12;
    const cx = size / 2;
    const cy = size / 2 + 1;

    // Top face
    g.save();
    g.setTransform(0.866, 0.45, -0.866, 0.45, cx, cy - s * 0.9);
    this._drawTileSlice(g, block.tiles.top, 0, 0, s, s, 1.0);
    g.restore();

    // Left face
    g.save();
    g.setTransform(0.866, 0.45, 0, 0.95, cx - s * 0.866, cy - s * 0.45);
    this._drawTileSlice(g, block.tiles.side, 0, 0, s, s, 0.82);
    g.restore();

    // Right face
    g.save();
    g.setTransform(0.866, -0.45, 0, 0.95, cx, cy + s * 0.0);
    this._drawTileSlice(g, block.tiles.front, 0, 0, s, s, 0.65);
    g.restore();
  }

  _drawItemIcon(g, item, size) {
    const col = item.color;
    const acc = item.accent;

    if (item.toolType === 'pickaxe') {
      // Handle
      g.fillStyle = '#8a5d32';
      for (let i = 0; i < 8; i++) g.fillRect(7 + i * 2, 23 - i * 2, 3, 3);
      // Curved head
      g.fillStyle = col;
      g.fillRect(8, 5, 13, 4);
      g.fillRect(19, 6, 6, 4);
      g.fillRect(22, 9, 4, 10);
      g.fillStyle = acc;
      g.fillRect(10, 6, 9, 2);
      g.fillRect(23, 10, 2, 7);
    } else if (item.toolType === 'axe') {
      g.fillStyle = '#8a5d32';
      for (let i = 0; i < 8; i++) g.fillRect(7 + i * 2, 23 - i * 2, 3, 3);
      g.fillStyle = col;
      g.fillRect(12, 4, 12, 9);
      g.fillRect(16, 12, 7, 5);
      g.fillStyle = acc;
      g.fillRect(14, 5, 8, 3);
    } else if (item.toolType === 'shovel') {
      g.fillStyle = '#8a5d32';
      for (let i = 0; i < 7; i++) g.fillRect(7 + i * 2, 23 - i * 2, 3, 3);
      g.fillStyle = col;
      g.fillRect(17, 4, 9, 9);
      g.fillStyle = acc;
      g.fillRect(19, 6, 5, 5);
    } else if (item.toolType === 'sword') {
      g.fillStyle = '#8a5d32';
      g.fillRect(5, 22, 5, 5);
      g.fillStyle = '#4a321a';
      g.fillRect(7, 17, 8, 3);
      g.fillRect(9, 15, 3, 8);
      g.fillStyle = col;
      for (let i = 0; i < 8; i++) g.fillRect(11 + i * 2, 16 - i * 2, 4, 4);
      g.fillStyle = acc;
      for (let i = 0; i < 6; i++) g.fillRect(13 + i * 2, 15 - i * 2, 2, 2);
    } else if (item.id === ITEM.STICK) {
      g.fillStyle = '#734b24';
      for (let i = 0; i < 9; i++) g.fillRect(6 + i * 2, 24 - i * 2, 4, 4);
      g.fillStyle = acc;
      for (let i = 0; i < 9; i++) g.fillRect(7 + i * 2, 23 - i * 2, 2, 2);
    } else if (item.id === ITEM.DIAMOND) {
      g.fillStyle = '#1ca0ad';
      g.fillRect(11, 5, 10, 22);
      g.fillRect(6, 10, 20, 12);
      g.fillStyle = col;
      g.fillRect(11, 7, 10, 18);
      g.fillRect(8, 11, 16, 10);
      g.fillStyle = acc;
      g.fillRect(11, 9, 5, 6);
    } else if (item.id === ITEM.COAL) {
      g.fillStyle = '#1b1d20';
      g.fillRect(8, 9, 16, 15);
      g.fillRect(11, 6, 10, 20);
      g.fillStyle = '#494e56';
      g.fillRect(10, 9, 5, 5);
      g.fillRect(16, 14, 4, 4);
    } else if (item.id === ITEM.IRON_INGOT || item.id === ITEM.GOLD_INGOT) {
      g.fillStyle = '#222';
      g.fillRect(4, 11, 24, 12);
      g.fillStyle = col;
      g.fillRect(5, 12, 22, 10);
      g.fillStyle = acc;
      g.fillRect(7, 13, 18, 4);
    } else if (item.id === ITEM.APPLE) {
      g.fillStyle = '#6b4226';
      g.fillRect(15, 4, 3, 6);
      g.fillStyle = '#4ca63c';
      g.fillRect(18, 5, 5, 3);
      g.fillStyle = col;
      g.fillRect(7, 9, 18, 15);
      g.fillRect(9, 23, 14, 3);
      g.fillStyle = acc;
      g.fillRect(10, 12, 4, 5);
    } else if (item.id === ITEM.BREAD) {
      g.fillStyle = '#75491c';
      g.fillRect(4, 11, 24, 12);
      g.fillStyle = col;
      g.fillRect(5, 12, 22, 10);
      g.fillStyle = acc;
      g.fillRect(7, 13, 16, 4);
      g.fillStyle = '#8c5a24';
      g.fillRect(10, 12, 2, 5);
      g.fillRect(17, 12, 2, 5);
    } else if (item.id === ITEM.BED) {
      // Crisp mini isometric bed icon
      g.fillStyle = '#5c3c1e';
      g.fillRect(4, 21, 3, 6);
      g.fillRect(25, 21, 3, 6);
      g.fillStyle = '#8f6032';
      g.fillRect(3, 18, 26, 4);
      g.fillStyle = '#edeae2';
      g.fillRect(4, 13, 10, 5);
      g.fillStyle = '#c9403e';
      g.fillRect(12, 12, 16, 6);
      g.fillStyle = '#e86862';
      g.fillRect(13, 13, 14, 2);
      g.fillStyle = '#754b24';
      g.fillRect(3, 9, 4, 10);
    } else if (item.id === ITEM.OAK_DOOR) {
      g.fillStyle = '#5c3c1e';
      g.fillRect(8, 3, 16, 26);
      g.fillStyle = '#b07e46';
      g.fillRect(10, 5, 12, 22);
      g.fillStyle = '#a8e0f5';
      g.fillRect(12, 7, 8, 7);
      g.fillStyle = '#8f6232';
      g.fillRect(12, 17, 8, 8);
      g.fillStyle = '#f2cc52';
      g.fillRect(19, 15, 2, 2);
    } else if (item.id === ITEM.BONE) {
      g.fillStyle = col;
      g.fillRect(8, 13, 16, 5);
      g.fillRect(5, 10, 5, 11);
      g.fillRect(22, 10, 5, 11);
      g.fillStyle = acc;
      g.fillRect(9, 14, 14, 2);
    } else {
      // Generic crisp gem/food/drop sprite
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(6, 8, 20, 18);
      g.fillStyle = col;
      g.fillRect(7, 7, 18, 18);
      g.fillStyle = acc;
      g.fillRect(9, 9, 7, 6);
    }
  }

  dispose() {
    this.atlasTexture.dispose();
    this.opaqueMaterial.dispose();
    this.cutoutMaterial.dispose();
    this.waterMaterial.dispose();
  }
}
