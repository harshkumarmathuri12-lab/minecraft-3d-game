import * as THREE from 'three';
import { GRAVITY } from '../core/Constants.js';
import { ItemRegistry } from '../inventory/ItemRegistry.js';
import { BlockRegistry } from '../blocks/BlockRegistry.js';

const DROP_GEO = new THREE.BoxGeometry(0.28, 0.28, 0.28);

export class DroppedItem {
  constructor(itemId, count, x, y, z, vx = 0, vy = 2.8, vz = 0) {
    this.itemId = itemId;
    this.count = count;
    this.position = { x, y, z };
    this.velocity = {
      x: vx || (Math.random() - 0.5) * 2.2,
      y: vy,
      z: vz || (Math.random() - 0.5) * 2.2,
    };
    this.age = 0;
    this.pickupDelay = 0.45;
    this.dead = false;

    const item = ItemRegistry.get(itemId);
    const mat = new THREE.MeshLambertMaterial({ color: item ? item.color : 0xffffff });
    this.mesh = new THREE.Mesh(DROP_GEO, mat);
    this.mesh.position.set(x, y, z);
  }

  update(dt, world, playerPos) {
    this.age += dt;
    if (this.age > 120) {
      this.dead = true;
      return false;
    }

    // Gravity & floor collision
    this.velocity.y -= GRAVITY * 0.65 * dt;
    const ny = this.position.y + this.velocity.y * dt;
    if (BlockRegistry.isSolid(world.getBlock(this.position.x, ny - 0.14, this.position.z))) {
      this.position.y = Math.floor(ny - 0.14) + 1.14;
      this.velocity.y = 0;
      this.velocity.x *= 0.8;
      this.velocity.z *= 0.8;
    } else {
      this.position.y = ny;
    }
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    // Gentle magnetic pull toward player
    const px = playerPos.x;
    const py = playerPos.y + 0.9;
    const pz = playerPos.z;
    const dx = px - this.position.x;
    const dy = py - this.position.y;
    const dz = pz - this.position.z;
    const dist = Math.hypot(dx, dy, dz);

    if (this.age >= this.pickupDelay && dist < 2.6) {
      const pull = (1 - dist / 2.6) * 8 + 2.5;
      this.position.x += (dx / (dist || 1)) * pull * dt;
      this.position.y += (dy / (dist || 1)) * pull * dt;
      this.position.z += (dz / (dist || 1)) * pull * dt;
      if (dist < 1.0) {
        return true; // pick up!
      }
    }

    const bob = Math.sin(this.age * 3.5) * 0.08;
    this.mesh.position.set(this.position.x, this.position.y + bob + 0.08, this.position.z);
    this.mesh.rotation.y = this.age * 2.1;
    return false;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
  }
}
