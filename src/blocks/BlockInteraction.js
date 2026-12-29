import * as THREE from 'three';
import { BLOCK, PLAYER_REACH } from '../core/Constants.js';
import { BlockRegistry } from './BlockRegistry.js';

// Fast Amanatides & Woo 3D DDA voxel raycast — zero mesh triangle overhead
export class BlockInteraction {
  constructor(world, scene, blockManager) {
    this.world = world;
    this.scene = scene;
    this.blockManager = blockManager;

    this.target = null; // { x, y, z, nx, ny, nz, blockId, dist }
    this.miningKey = '';
    this.miningProgress = 0;
    this.digSoundTimer = 0;
    this.placeCooldown = 0;

    // Subtle crisp target highlight wireframe
    const boxGeo = new THREE.BoxGeometry(1.006, 1.006, 1.006);
    const edges = new THREE.EdgesGeometry(boxGeo);
    boxGeo.dispose();
    this.highlight = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.72 })
    );
    this.highlight.visible = false;
    this.scene.add(this.highlight);

    // Mining break overlay cube (subtle dark pulsing progress shell)
    const crackGeo = new THREE.BoxGeometry(1.012, 1.012, 1.012);
    this.crackMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.crackMesh = new THREE.Mesh(crackGeo, this.crackMat);
    this.crackMesh.visible = false;
    this.scene.add(this.crackMesh);
  }

  raycast(origin, dir, maxDist = PLAYER_REACH) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = dir.x >= 0 ? 1 : -1;
    const stepY = dir.y >= 0 ? 1 : -1;
    const stepZ = dir.z >= 0 ? 1 : -1;

    const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : Infinity;

    let tMaxX = dir.x !== 0 ? ((dir.x >= 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX) : Infinity;
    let tMaxY = dir.y !== 0 ? ((dir.y >= 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY) : Infinity;
    let tMaxZ = dir.z !== 0 ? ((dir.z >= 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ) : Infinity;

    let nx = 0, ny = 0, nz = 0;
    let dist = 0;

    while (dist <= maxDist) {
      const id = this.world.getBlock(x, y, z);
      if (id !== BLOCK.AIR && !BlockRegistry.isLiquid(id)) {
        const def = BlockRegistry.get(id);
        const boxH = def.boxHeight ?? 1.0;
        if (boxH < 1.0) {
          // Sub-voxel height intersection (e.g. beds): skip if ray passes only through air above mattress
          const tExit = Math.min(tMaxX, tMaxY, tMaxZ);
          const yEntry = origin.y + dir.y * dist;
          const yExit = origin.y + dir.y * Math.min(tExit, maxDist);
          const maxHitY = y + boxH + (id === BLOCK.BED_HEAD ? 0.16 : 0.0);
          if (yEntry <= maxHitY || yExit <= maxHitY) {
            // If entering through the top of the sub-box, compute exact top hit normal
            if (yEntry > maxHitY && dir.y < 0) {
              const tTop = (maxHitY - origin.y) / dir.y;
              if (tTop <= maxDist && tTop <= tExit) {
                return { x, y, z, nx: 0, ny: 1, nz: 0, blockId: id, dist: tTop };
              }
            } else {
              return { x, y, z, nx, ny, nz, blockId: id, dist };
            }
          }
        } else {
          return { x, y, z, nx, ny, nz, blockId: id, dist };
        }
      }
      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          x += stepX;
          tMaxX += tDeltaX;
          nx = -stepX; ny = 0; nz = 0;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          y += stepY;
          tMaxY += tDeltaY;
          nx = 0; ny = -stepY; nz = 0;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      }
    }
    return null;
  }

  updateTarget(origin, dir, reach = PLAYER_REACH) {
    this.target = this.raycast(origin, dir, reach);
    if (this.target) {
      const def = BlockRegistry.get(this.target.blockId);
      const bh = def.boxHeight ?? 1.0;
      this.highlight.visible = true;
      this.highlight.scale.set(1, bh, 1);
      this.highlight.position.set(this.target.x + 0.5, this.target.y + bh * 0.5, this.target.z + 0.5);
    } else {
      this.highlight.visible = false;
      this.resetMining();
    }
    return this.target;
  }

  resetMining() {
    this.miningKey = '';
    this.miningProgress = 0;
    this.digSoundTimer = 0;
    this.crackMesh.visible = false;
    this.crackMat.opacity = 0;
  }

  stepMining(dt, heldItemId, isCreative, onDigTick, onBreak) {
    if (!this.target) {
      this.resetMining();
      return;
    }
    const { x, y, z, blockId } = this.target;
    const key = `${x},${y},${z}`;
    if (key !== this.miningKey) {
      this.miningKey = key;
      this.miningProgress = 0;
      this.digSoundTimer = 0;
    }

    const totalTime = this.blockManager.getMiningTime(blockId, heldItemId, isCreative);
    if (!Number.isFinite(totalTime)) {
      this.crackMesh.visible = false;
      return;
    }

    if (totalTime === 0) {
      // Creative instant break
      onBreak(x, y, z, blockId);
      this.resetMining();
      return;
    }

    this.miningProgress += dt / totalTime;
    this.digSoundTimer -= dt;
    if (this.digSoundTimer <= 0) {
      this.digSoundTimer = 0.24;
      onDigTick(x, y, z, blockId);
    }

    // Show progressive crack shell sized to target block height
    const def = BlockRegistry.get(blockId);
    const bh = def.boxHeight ?? 1.0;
    this.crackMesh.visible = true;
    this.crackMesh.scale.set(1, bh, 1);
    this.crackMesh.position.set(x + 0.5, y + bh * 0.5, z + 0.5);
    this.crackMat.opacity = Math.min(0.58, this.miningProgress * 0.55);

    if (this.miningProgress >= 1) {
      onBreak(x, y, z, blockId);
      this.resetMining();
    }
  }

  dispose() {
    this.highlight.geometry.dispose();
    this.highlight.material.dispose();
    this.highlight.removeFromParent();
    this.crackMesh.geometry.dispose();
    this.crackMat.dispose();
    this.crackMesh.removeFromParent();
  }
}
