import * as THREE from 'three';
import { BLOCK, ITEM } from '../core/Constants.js';
import { BlockRegistry } from '../blocks/BlockRegistry.js';
import { ItemRegistry } from '../inventory/ItemRegistry.js';

// Centralized, reusable first-person 3D held-item model factory.
// Reuses TextureManager's atlas & materials, caches block BufferGeometries and
// solid-color materials, and disposes cleanly on shutdown.
export class HeldItemModelFactory {
  constructor(textureManager) {
    this.textures = textureManager;
    this.unitBox = new THREE.BoxGeometry(1, 1, 1);
    this.diamondGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.matCache = new Map();
    this.blockGeoCache = new Map();
    this.modelCache = new Map(); // itemId | 'hand' -> THREE.Group
  }

  _mat(colorHex, opts = {}) {
    const key = `${colorHex}|${opts.emissive || ''}|${opts.alpha || 1}`;
    if (this.matCache.has(key)) return this.matCache.get(key);
    const params = { color: colorHex };
    if (opts.emissive) {
      params.emissive = opts.emissive;
      params.emissiveIntensity = opts.emissiveIntensity ?? 0.6;
    }
    if (opts.alpha !== undefined && opts.alpha < 1) {
      params.transparent = true;
      params.opacity = opts.alpha;
    }
    const m = new THREE.MeshLambertMaterial(params);
    this.matCache.set(key, m);
    return m;
  }

  _box(parent, sx, sy, sz, x, y, z, colorHex, rx = 0, ry = 0, rz = 0, matOpts = {}) {
    const mesh = new THREE.Mesh(this.unitBox, this._mat(colorHex, matOpts));
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  }

  _getBlockGeometry(blockId) {
    if (this.blockGeoCache.has(blockId)) return this.blockGeoCache.get(blockId);
    const def = BlockRegistry.get(blockId);
    const s = 0.25;
    const h = s / 2;

    const faces = [
      { dir: [0, 1, 0], c: [[-h, h, h], [h, h, h], [h, h, -h], [-h, h, -h]], t: def.tiles.top },
      { dir: [0, -1, 0], c: [[-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h]], t: def.tiles.bottom },
      { dir: [1, 0, 0], c: [[h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h]], t: def.tiles.side },
      { dir: [-1, 0, 0], c: [[-h, -h, -h], [-h, -h, h], [-h, h, h], [-h, h, -h]], t: def.tiles.side },
      { dir: [0, 0, 1], c: [[-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]], t: def.tiles.front },
      { dir: [0, 0, -1], c: [[h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h]], t: def.tiles.side },
    ];

    const pos = [];
    const norm = [];
    const uv = [];
    const col = [];
    const idx = [];
    const shades = [1.0, 0.72, 0.88, 0.82, 0.94, 0.78];

    faces.forEach((f, fi) => {
      const { u0, v0, u1, v1 } = this.textures.getTileUVs(f.t);
      const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      const base = pos.length / 3;
      const sh = shades[fi];
      for (let i = 0; i < 4; i++) {
        pos.push(f.c[i][0], f.c[i][1], f.c[i][2]);
        norm.push(f.dir[0], f.dir[1], f.dir[2]);
        uv.push(uvs[i][0], uvs[i][1]);
        col.push(sh, sh, sh);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();

    this.blockGeoCache.set(blockId, geo);
    return geo;
  }

  // Returns a cached THREE.Group ready to mount inside CameraController.handGroup
  getModel(itemId) {
    const key = itemId ?? 'hand';
    if (this.modelCache.has(key)) return this.modelCache.get(key);

    const group = this._buildModel(itemId);
    group.userData.itemId = key;
    this.modelCache.set(key, group);
    return group;
  }

  _buildModel(itemId) {
    const g = new THREE.Group();
    if (!itemId) {
      // Bare first-person hand / forearm
      this._box(g, 0.14, 0.14, 0.34, 0.02, -0.02, 0.04, '#d9b38c', 0.18, -0.22, 0.08);
      // Sleeve cuff
      this._box(g, 0.155, 0.155, 0.12, 0.05, -0.06, 0.22, '#3b82f6', 0.18, -0.22, 0.08);
      return g;
    }

    const item = ItemRegistry.get(itemId);
    if (!item) return this._buildModel(null);

    // Special block: Torch
    if (itemId === BLOCK.TORCH) {
      return this._buildTorch(g);
    }

    // Standard & special textured blocks (Dirt, Grass, Stone, Sand, Logs, Glass, Leaves, Ores, Chest, Furnace, Table, etc.)
    if (item.isBlock) {
      const def = BlockRegistry.get(itemId);
      const mat = def.cutout ? this.textures.cutoutMaterial : (def.liquid ? this.textures.waterMaterial : this.textures.opaqueMaterial);
      const mesh = new THREE.Mesh(this._getBlockGeometry(itemId), mat);
      mesh.rotation.set(0.18, 0.72, 0.04);
      mesh.position.set(-0.02, 0.02, 0.0);
      g.add(mesh);
      return g;
    }

    // Multi-block placeables
    if (itemId === ITEM.BED) return this._buildBed(g);
    if (itemId === ITEM.OAK_DOOR) return this._buildDoor(g);

    // Tools & weapons
    if (item.toolType === 'pickaxe') return this._buildPickaxe(g, item.color, item.accent);
    if (item.toolType === 'axe') return this._buildAxe(g, item.color, item.accent);
    if (item.toolType === 'shovel') return this._buildShovel(g, item.color, item.accent);
    if (item.toolType === 'sword') return this._buildSword(g, item.color, item.accent);

    // Materials
    if (itemId === ITEM.STICK) {
      this._box(g, 0.036, 0.36, 0.036, -0.01, 0.05, 0.02, '#8a5d32', -0.28, 0.18, -0.22);
      return g;
    }
    if (itemId === ITEM.COAL) {
      this._box(g, 0.16, 0.13, 0.12, 0, 0.02, 0, '#23262b', 0.2, 0.6, 0.1);
      this._box(g, 0.1, 0.11, 0.09, -0.05, 0.06, 0.03, '#3c4048', 0.1, 0.3, -0.2);
      this._box(g, 0.09, 0.08, 0.08, 0.06, -0.03, -0.02, '#1a1c20', 0.3, 0.2, 0.2);
      return g;
    }
    if (itemId === ITEM.IRON_INGOT || itemId === ITEM.GOLD_INGOT) {
      this._box(g, 0.24, 0.075, 0.12, 0, 0.01, 0, item.color, 0.12, 0.55, 0.08);
      this._box(g, 0.2, 0.032, 0.09, 0, 0.058, 0, item.accent, 0.12, 0.55, 0.08);
      return g;
    }
    if (itemId === ITEM.DIAMOND) {
      const m = new THREE.Mesh(
        this.diamondGeo,
        this._mat('#4de2ea', { emissive: '#148ea1', emissiveIntensity: 0.45 })
      );
      m.scale.set(0.95, 1.25, 0.72);
      m.position.set(0, 0.03, 0);
      m.rotation.set(0.15, 0.5, 0.12);
      g.add(m);
      return g;
    }
    if (itemId === ITEM.WOOL) {
      this._box(g, 0.22, 0.2, 0.22, 0, 0.02, 0, '#ecebe6', 0.18, 0.65, 0.04);
      this._box(g, 0.16, 0.06, 0.16, 0.02, 0.11, -0.02, '#ffffff', 0.18, 0.65, 0.04);
      return g;
    }
    if (itemId === ITEM.BONE) {
      const bone = new THREE.Group();
      this._box(bone, 0.045, 0.26, 0.045, 0, 0, 0, '#e6e2d5');
      this._box(bone, 0.085, 0.045, 0.055, 0, 0.13, 0, '#f2efe6');
      this._box(bone, 0.085, 0.045, 0.055, 0, -0.13, 0, '#f2efe6');
      bone.rotation.set(-0.25, 0.3, -0.4);
      bone.position.set(0, 0.04, 0);
      g.add(bone);
      return g;
    }
    if (itemId === ITEM.STRING) {
      this._box(g, 0.16, 0.032, 0.032, 0, 0.04, 0, '#e5e7eb', 0.2, 0.5, 0.3);
      this._box(g, 0.14, 0.03, 0.03, 0.01, -0.01, 0.02, '#d1d5db', -0.2, 0.4, -0.35);
      this._box(g, 0.13, 0.03, 0.03, -0.01, 0.01, -0.02, '#f3f4f6', 0.1, 0.2, 0.85);
      return g;
    }
    if (itemId === ITEM.FLINT) {
      this._box(g, 0.13, 0.16, 0.06, 0, 0.02, 0, '#3e4047', 0.15, 0.45, 0.35);
      this._box(g, 0.08, 0.1, 0.05, 0.03, 0.07, 0.01, '#686b75', 0.15, 0.45, 0.15);
      return g;
    }

    // Food items
    if (itemId === ITEM.APPLE) {
      this._box(g, 0.16, 0.15, 0.16, 0, 0.01, 0, '#de3b35', 0.15, 0.55, 0);
      this._box(g, 0.03, 0.07, 0.03, 0, 0.11, 0, '#6b4423');
      this._box(g, 0.07, 0.028, 0.04, 0.04, 0.12, 0, '#4ba83c', 0, 0, 0.3);
      return g;
    }
    if (itemId === ITEM.BREAD) {
      this._box(g, 0.26, 0.11, 0.13, 0, 0.01, 0, '#c98d42', 0.12, 0.55, 0.06);
      this._box(g, 0.22, 0.04, 0.1, 0, 0.07, 0, '#e8b96f', 0.12, 0.55, 0.06);
      return g;
    }
    if (itemId === ITEM.RAW_BEEF || itemId === ITEM.COOKED_BEEF || itemId === ITEM.RAW_PORK || itemId === ITEM.COOKED_PORK) {
      this._box(g, 0.22, 0.065, 0.16, 0, 0.01, 0, item.color, 0.2, 0.55, 0.1);
      this._box(g, 0.06, 0.07, 0.14, -0.08, 0.012, 0, item.accent, 0.2, 0.55, 0.1);
      return g;
    }
    if (itemId === ITEM.RAW_CHICKEN || itemId === ITEM.COOKED_CHICKEN) {
      const dr = new THREE.Group();
      this._box(dr, 0.12, 0.12, 0.16, 0, 0.03, -0.02, item.color);
      this._box(dr, 0.04, 0.04, 0.13, 0, 0.01, 0.11, '#efeae0');
      this._box(dr, 0.065, 0.055, 0.04, 0, 0.01, 0.17, '#f8f5ee');
      dr.rotation.set(-0.2, 0.6, 0.1);
      g.add(dr);
      return g;
    }
    if (itemId === ITEM.ROTTEN_FLESH) {
      this._box(g, 0.18, 0.06, 0.13, 0, 0.01, 0, '#6b7843', 0.2, 0.5, 0.15);
      this._box(g, 0.09, 0.065, 0.08, 0.05, 0.02, 0.02, '#943c3c', 0.2, 0.5, 0.15);
      return g;
    }

    // Fallback (for any future item registered without a custom shape)
    this._box(g, 0.16, 0.16, 0.06, 0, 0.02, 0, item.color, 0.15, 0.55, 0);
    return g;
  }

  _buildTorch(g) {
    const t = new THREE.Group();
    this._box(t, 0.055, 0.28, 0.055, 0, 0.0, 0, '#8a5d32');
    this._box(t, 0.072, 0.072, 0.072, 0, 0.15, 0, '#ffae2b', 0, 0, 0, { emissive: '#ff7b00', emissiveIntensity: 0.95 });
    this._box(t, 0.048, 0.055, 0.048, 0, 0.2, 0, '#fff299', 0, 0, 0, { emissive: '#ffd54f', emissiveIntensity: 1.0 });
    t.rotation.set(-0.28, 0.2, -0.1);
    t.position.set(0, 0.04, 0);
    g.add(t);
    return g;
  }

  _buildBed(g) {
    const b = new THREE.Group();
    // Wooden frame + 4 legs
    this._box(b, 0.22, 0.04, 0.4, 0, -0.02, 0, '#8f6032');
    for (const lx of [-0.085, 0.085]) {
      for (const lz of [-0.17, 0.17]) {
        this._box(b, 0.04, 0.05, 0.04, lx, -0.06, lz, '#5c3c1e');
      }
    }
    // Crimson quilt
    this._box(b, 0.225, 0.065, 0.27, 0, 0.03, 0.065, '#c9403e');
    // Cream pillow & sheet
    this._box(b, 0.225, 0.06, 0.13, 0, 0.028, -0.135, '#ebe8df');
    this._box(b, 0.17, 0.03, 0.09, 0, 0.068, -0.135, '#faf8f2');
    // Headboard
    this._box(b, 0.23, 0.075, 0.03, 0, 0.06, -0.19, '#704722');

    b.rotation.set(0.22, 0.72, 0.02);
    b.position.set(-0.02, 0.02, 0);
    g.add(b);
    return g;
  }

  _buildDoor(g) {
    const d = new THREE.Group();
    // Frame + lower solid panel
    this._box(d, 0.18, 0.19, 0.036, 0, -0.07, 0, '#a87842');
    this._box(d, 0.13, 0.13, 0.042, 0, -0.07, 0, '#8f6232');
    // Upper side rails & top bar framing window opening
    this._box(d, 0.038, 0.17, 0.036, -0.071, 0.11, 0, '#a87842');
    this._box(d, 0.038, 0.17, 0.036, 0.071, 0.11, 0, '#a87842');
    this._box(d, 0.18, 0.038, 0.036, 0, 0.176, 0, '#a87842');
    // Mullions
    this._box(d, 0.11, 0.02, 0.026, 0, 0.1, 0, '#8f6232');
    this._box(d, 0.02, 0.14, 0.026, 0, 0.1, 0, '#8f6232');
    // Brass handle
    this._box(d, 0.028, 0.028, 0.058, 0.058, 0.01, 0, '#f2cc52');
    d.rotation.set(0.08, 0.55, 0.02);
    d.position.set(0, 0.04, 0);
    g.add(d);
    return g;
  }

  _buildPickaxe(g, headCol, accentCol) {
    const p = new THREE.Group();
    // Handle shaft
    this._box(p, 0.038, 0.34, 0.038, 0, 0.02, 0, '#8a5d32');
    // Center collar
    this._box(p, 0.14, 0.06, 0.052, 0, 0.18, 0, headCol);
    // Curved tapered left & right prongs
    this._box(p, 0.095, 0.05, 0.046, -0.1, 0.155, 0, accentCol, 0, 0, 0.42);
    this._box(p, 0.095, 0.05, 0.046, 0.1, 0.155, 0, accentCol, 0, 0, -0.42);
    this._box(p, 0.05, 0.038, 0.04, -0.155, 0.115, 0, headCol, 0, 0, 0.78);
    this._box(p, 0.05, 0.038, 0.04, 0.155, 0.115, 0, headCol, 0, 0, -0.78);

    p.rotation.set(-0.22, 0.48, 0.16);
    p.position.set(0.02, 0.04, 0);
    g.add(p);
    return g;
  }

  _buildAxe(g, headCol, accentCol) {
    const a = new THREE.Group();
    // Handle shaft
    this._box(a, 0.038, 0.36, 0.038, 0, 0.02, 0, '#8a5d32');
    // Socket collar
    this._box(a, 0.065, 0.075, 0.054, 0, 0.16, 0, accentCol);
    // Wide asymmetric axe blade on front side
    this._box(a, 0.12, 0.11, 0.048, -0.075, 0.165, 0, headCol);
    this._box(a, 0.042, 0.145, 0.034, -0.13, 0.155, 0, accentCol);
    // Small counterweight poll on back
    this._box(a, 0.045, 0.055, 0.046, 0.045, 0.165, 0, headCol);

    a.rotation.set(-0.2, 0.38, 0.14);
    a.position.set(0.02, 0.04, 0);
    g.add(a);
    return g;
  }

  _buildShovel(g, headCol, accentCol) {
    const s = new THREE.Group();
    // Long handle shaft
    this._box(s, 0.034, 0.32, 0.034, 0, -0.02, 0, '#8a5d32');
    // Ferrule collar
    this._box(s, 0.05, 0.045, 0.042, 0, 0.14, 0, accentCol);
    // Flat spade blade
    this._box(s, 0.115, 0.125, 0.028, 0, 0.215, 0, headCol);
    this._box(s, 0.075, 0.035, 0.026, 0, 0.285, 0, accentCol);

    s.rotation.set(-0.28, 0.68, 0.12);
    s.position.set(0.01, 0.02, 0);
    g.add(s);
    return g;
  }

  _buildSword(g, bladeCol, accentCol) {
    const sw = new THREE.Group();
    // Pommel
    this._box(sw, 0.06, 0.045, 0.05, 0, -0.135, 0, accentCol);
    // Grip
    this._box(sw, 0.036, 0.11, 0.038, 0, -0.06, 0, '#6e4724');
    // Crossguard
    this._box(sw, 0.17, 0.038, 0.055, 0, 0.005, 0, accentCol);
    // Blade + tapered tip
    this._box(sw, 0.068, 0.28, 0.026, 0, 0.16, 0, bladeCol);
    this._box(sw, 0.028, 0.25, 0.03, 0, 0.155, 0, accentCol); // fuller highlight
    this._box(sw, 0.042, 0.055, 0.024, 0, 0.315, 0, bladeCol);

    sw.rotation.set(-0.24, 0.44, 0.14);
    sw.position.set(0.02, 0.05, 0.02);
    g.add(sw);
    return g;
  }

  dispose() {
    this.unitBox.dispose();
    this.diamondGeo.dispose();
    for (const geo of this.blockGeoCache.values()) geo.dispose();
    for (const mat of this.matCache.values()) mat.dispose();
    this.blockGeoCache.clear();
    this.matCache.clear();
    this.modelCache.clear();
  }
}
