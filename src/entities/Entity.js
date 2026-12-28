import { GRAVITY, BLOCK } from '../core/Constants.js';
import { BlockRegistry } from '../blocks/BlockRegistry.js';

export class Entity {
  constructor(x, y, z, width = 0.6, height = 1.0) {
    this.position = { x, y, z };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.width = width;
    this.height = height;
    this.yaw = Math.random() * Math.PI * 2;
    this.grounded = false;
    this.dead = false;
    this.hitFlash = 0;
    this.mesh = null;
    this.walkPhase = Math.random() * 10;
  }

  _collides(world, x, y, z) {
    const hw = this.width / 2;
    const minX = Math.floor(x - hw);
    const maxX = Math.floor(x + hw - 0.001);
    const minY = Math.floor(y);
    const maxY = Math.floor(y + this.height - 0.001);
    const minZ = Math.floor(z - hw);
    const maxZ = Math.floor(z + hw - 0.001);
    for (let by = minY; by <= maxY; by++) {
      for (let bz = minZ; bz <= maxZ; bz++) {
        for (let bx = minX; bx <= maxX; bx++) {
          if (world.isBlockSolid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  stepPhysics(world, dt) {
    const p = this.position;
    const v = this.velocity;

    const inWater = world.getBlock(p.x, p.y + 0.3, p.z) === BLOCK.WATER;
    if (inWater) {
      v.y -= GRAVITY * 0.25 * dt;
      v.y = Math.min(2.8, Math.max(-2.5, v.y + 3.2 * dt));
    } else {
      v.y -= GRAVITY * dt;
      v.y = Math.max(-30, v.y);
    }

    // X
    const ox = p.x;
    p.x += v.x * dt;
    if (this._collides(world, p.x, p.y, p.z)) {
      p.x = ox;
      if (this.grounded && Math.abs(v.x) > 0.12 && !this._collides(world, p.x + Math.sign(v.x) * 0.45, p.y + 1.05, p.z)) {
        v.y = 6.2; // auto-jump up 1-block ledges
      } else {
        v.x = 0;
      }
    }

    // Z
    const oz = p.z;
    p.z += v.z * dt;
    if (this._collides(world, p.x, p.y, p.z)) {
      p.z = oz;
      if (this.grounded && Math.abs(v.z) > 0.12 && !this._collides(world, p.x, p.y + 1.05, p.z + Math.sign(v.z) * 0.45)) {
        v.y = 6.2;
      } else {
        v.z = 0;
      }
    }

    // Y
    const oy = p.y;
    p.y += v.y * dt;
    this.grounded = false;
    if (this._collides(world, p.x, p.y, p.z)) {
      if (v.y < 0) {
        p.y = Math.floor(p.y) + 1;
        if (this._collides(world, p.x, p.y, p.z)) p.y = oy;
        this.grounded = true;
      } else {
        p.y = oy;
      }
      v.y = 0;
    }

    // Apply friction
    const drag = this.grounded ? 8 : 2;
    v.x *= Math.max(0, 1 - drag * dt);
    v.z *= Math.max(0, 1 - drag * dt);

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
  }

  dispose() {
    if (this.mesh) {
      this.mesh.removeFromParent();
      this.mesh.traverse((obj) => {
        if (obj.isMesh && obj.material && obj.material.dispose) {
          obj.material.dispose();
        }
      });
      this.mesh = null;
    }
  }
}
