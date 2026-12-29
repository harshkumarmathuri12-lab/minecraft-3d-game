import { PLAYER_WIDTH, PLAYER_HEIGHT, PLAYER_EYE_HEIGHT, GRAVITY, WORLD_BORDER_CHUNKS, CHUNK_SIZE, BLOCK } from '../core/Constants.js';
import { BlockRegistry } from '../blocks/BlockRegistry.js';

export class PlayerPhysics {
  constructor(world) {
    this.world = world;
  }

  getAABB(pos) {
    const hw = PLAYER_WIDTH / 2;
    return {
      minX: pos.x - hw,
      maxX: pos.x + hw,
      minY: pos.y,
      maxY: pos.y + PLAYER_HEIGHT,
      minZ: pos.z - hw,
      maxZ: pos.z + hw,
    };
  }

  isInWater(pos) {
    const idFeet = this.world.getBlock(pos.x, pos.y + 0.12, pos.z);
    const idBody = this.world.getBlock(pos.x, pos.y + 0.9, pos.z);
    return idFeet === BLOCK.WATER || idBody === BLOCK.WATER;
  }

  getEyeHeight(crouching = false) {
    return PLAYER_EYE_HEIGHT + (crouching ? -0.28 : 0);
  }

  isHeadUnderwater(pos, crouching = false) {
    const eyeY = pos.y + this.getEyeHeight(crouching);
    const by = Math.floor(eyeY);
    const id = this.world.getBlock(pos.x, by, pos.z);
    if (id !== BLOCK.WATER) return false;
    // Match BlockRenderer's recessed water surface (-0.12) when water is top layer
    const hasWaterAbove = this.world.getBlock(pos.x, by + 1, pos.z) === BLOCK.WATER;
    const waterTop = hasWaterAbove ? by + 1.0 : by + 0.88;
    return eyeY < waterTop;
  }

  isNearShoreLedge(pos, velX, velZ) {
    const checkDist = PLAYER_WIDTH * 0.65;
    const mag = Math.hypot(velX, velZ);
    if (mag < 0.2) return false;
    const nx = pos.x + (velX / mag) * checkDist;
    const nz = pos.z + (velZ / mag) * checkDist;
    return this.world.isBlockSolid(nx, pos.y + 0.25, nz) && !this.world.isBlockSolid(nx, pos.y + 1.2, nz);
  }

  _collides(pos) {
    const box = this.getAABB(pos);
    const minX = Math.floor(box.minX);
    const maxX = Math.floor(box.maxX - 0.0001);
    const minY = Math.floor(box.minY);
    const maxY = Math.floor(box.maxY - 0.0001);
    const minZ = Math.floor(box.minZ);
    const maxZ = Math.floor(box.maxZ - 0.0001);

    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (!this.world.isBlockSolid(x, y, z)) continue;
          const bh = this.world.getBlockBoxHeight(x, y, z);
          if (box.minY < y + bh && box.maxY > y) {
            return true;
          }
        }
      }
    }
    return false;
  }

  _hasGroundBelow(x, y, z) {
    const hw = PLAYER_WIDTH / 2 - 0.05;
    for (const ox of [-hw, hw]) {
      for (const oz of [-hw, hw]) {
        if (this.world.isBlockSolid(x + ox, y - 0.15, z + oz)) return true;
      }
    }
    return false;
  }

  step(player, dt, flying = false) {
    const pos = player.position;
    const vel = player.velocity;
    const inWater = this.isInWater(pos);
    player.inWater = inWater;
    player.headUnderwater = this.isHeadUnderwater(pos, player.crouching);

    // Gravity, swimming buoyancy & water resistance
    if (flying) {
      // No gravity when flying
    } else if (inWater) {
      // Gentle sinking drift + vertical water drag
      vel.y -= GRAVITY * 0.14 * dt;
      vel.y *= Math.max(0, 1 - 3.6 * dt);
      vel.y = Math.max(-2.6, Math.min(5.8, vel.y));
    } else {
      vel.y -= GRAVITY * dt;
      vel.y = Math.max(-42, vel.y);
    }

    const wasGrounded = player.grounded;
    const prevY = pos.y;

    // Move X (with sneak ledge-edge guard)
    const nextX = pos.x + vel.x * dt;
    const border = WORLD_BORDER_CHUNKS * CHUNK_SIZE - 2;
    if (Math.abs(nextX) < border) {
      const oldX = pos.x;
      pos.x = nextX;
      if (this._collides(pos) || (player.crouching && wasGrounded && !flying && !this._hasGroundBelow(pos.x, pos.y, pos.z))) {
        pos.x = oldX;
        vel.x = 0;
      }
    } else {
      vel.x = 0;
    }

    // Move Z (with sneak ledge-edge guard)
    const nextZ = pos.z + vel.z * dt;
    if (Math.abs(nextZ) < border) {
      const oldZ = pos.z;
      pos.z = nextZ;
      if (this._collides(pos) || (player.crouching && wasGrounded && !flying && !this._hasGroundBelow(pos.x, pos.y, pos.z))) {
        pos.z = oldZ;
        vel.z = 0;
      }
    } else {
      vel.z = 0;
    }

    // Move Y (supports half-height beds cleanly)
    const oldY = pos.y;
    pos.y += vel.y * dt;
    player.grounded = false;

    if (this._collides(pos)) {
      if (vel.y < 0) {
        // Compute exact top surface across all solid blocks overlapping player's AABB
        const box = this.getAABB(pos);
        const minX = Math.floor(box.minX);
        const maxX = Math.floor(box.maxX - 0.0001);
        const minY = Math.floor(box.minY);
        const maxY = Math.floor(box.maxY - 0.0001);
        const minZ = Math.floor(box.minZ);
        const maxZ = Math.floor(box.maxZ - 0.0001);
        let supportY = -Infinity;
        for (let y = minY; y <= maxY; y++) {
          for (let z = minZ; z <= maxZ; z++) {
            for (let x = minX; x <= maxX; x++) {
              if (!this.world.isBlockSolid(x, y, z)) continue;
              const bh = this.world.getBlockBoxHeight(x, y, z);
              const top = y + (bh > 0 ? bh : 1);
              if (box.minY < top && box.maxY > y && top <= oldY + 0.08 && top > supportY) {
                supportY = top;
              }
            }
          }
        }
        if (supportY > -Infinity) {
          pos.y = supportY;
        } else {
          const blockY = Math.floor(pos.y);
          pos.y = blockY + 1;
          if (this._collides(pos)) pos.y = oldY;
        }
        player.grounded = true;
      } else if (vel.y > 0) {
        pos.y = oldY;
      }
      vel.y = 0;
    }

    // Track fall distance
    let landedFallDist = 0;
    if (!flying && !inWater) {
      if (!player.grounded && pos.y < prevY) {
        player.fallDistance += prevY - pos.y;
      } else if (player.grounded && !wasGrounded) {
        landedFallDist = player.fallDistance;
        player.fallDistance = 0;
      } else if (player.grounded) {
        player.fallDistance = 0;
      }
    } else {
      player.fallDistance = 0;
    }

    return landedFallDist;
  }
}
