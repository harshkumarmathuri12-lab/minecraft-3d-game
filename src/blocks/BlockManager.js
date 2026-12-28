import { BLOCK, CHUNK_HEIGHT } from '../core/Constants.js';
import { BlockRegistry } from './BlockRegistry.js';
import { ItemRegistry } from '../inventory/ItemRegistry.js';

export class BlockManager {
  constructor(world) {
    this.world = world;
  }

  getMiningTime(blockId, heldItemId, isCreative = false) {
    if (isCreative) return 0;
    const def = BlockRegistry.get(blockId);
    if (!def.breakable) return Infinity;
    let time = def.hardness;
    const item = heldItemId ? ItemRegistry.get(heldItemId) : null;

    if (item && item.toolType && def.preferredTool === item.toolType) {
      time /= item.speed;
    } else if (def.minTier > 0 && (!item || item.toolType !== def.preferredTool || item.tier < def.minTier)) {
      // Wrong or insufficient tool mines much slower
      time *= 2.6;
    }
    return Math.max(0.08, time);
  }

  getDropForBlock(blockId, heldItemId) {
    const def = BlockRegistry.get(blockId);
    if (!def.drop) return null;

    const item = heldItemId ? ItemRegistry.get(heldItemId) : null;
    if (def.minTier > 0) {
      if (!item || item.toolType !== def.preferredTool || item.tier < def.minTier) {
        return null; // requires proper pickaxe tier
      }
    }

    if (def.drop.chance !== undefined && Math.random() > def.drop.chance) {
      return null;
    }
    return { id: def.drop.id, count: def.drop.count || 1 };
  }

  _overlapsPlayer(x, y, z, height, playerAABB) {
    if (!playerAABB) return false;
    return (
      playerAABB.maxX > x && playerAABB.minX < x + 1 &&
      playerAABB.maxY > y && playerAABB.minY < y + height &&
      playerAABB.maxZ > z && playerAABB.minZ < z + 1
    );
  }

  _isReplaceable(x, y, z) {
    const existing = this.world.getBlock(x, y, z);
    return existing === BLOCK.AIR || existing === BLOCK.WATER;
  }

  canPlaceAt(x, y, z, blockId, playerAABB) {
    if (y < 1 || y >= CHUNK_HEIGHT - 1) return false;
    if (!this._isReplaceable(x, y, z)) return false;

    // Require solid support below torches
    if (blockId === BLOCK.TORCH && !BlockRegistry.isSolid(this.world.getBlock(x, y - 1, z))) {
      return false;
    }

    const def = BlockRegistry.get(blockId);
    if (def.solid && this._overlapsPlayer(x, y, z, def.boxHeight ?? 1.0, playerAABB)) {
      return false;
    }
    return true;
  }

  canPlaceBed(fx, fy, fz, dx, dz, playerAABB) {
    const hx = fx + dx;
    const hz = fz + dz;
    if (fy < 1 || fy >= CHUNK_HEIGHT - 1) return { ok: false, reason: 'Out of world height' };
    if (!this._isReplaceable(fx, fy, fz) || !this._isReplaceable(hx, fy, hz)) {
      return { ok: false, reason: 'Need 2 empty adjacent spaces for bed' };
    }
    if (
      !BlockRegistry.isSolid(this.world.getBlock(fx, fy - 1, fz)) ||
      !BlockRegistry.isSolid(this.world.getBlock(hx, fy - 1, hz))
    ) {
      return { ok: false, reason: 'Both bed halves need solid support beneath' };
    }
    if (
      this._overlapsPlayer(fx, fy, fz, 0.56, playerAABB) ||
      this._overlapsPlayer(hx, fy, hz, 0.56, playerAABB)
    ) {
      return { ok: false, reason: 'Cannot place bed inside player' };
    }
    return { ok: true };
  }

  canPlaceDoor(bx, by, bz, playerAABB) {
    if (by < 1 || by + 1 >= CHUNK_HEIGHT - 1) return { ok: false, reason: 'Out of world height' };
    if (!this._isReplaceable(bx, by, bz) || !this._isReplaceable(bx, by + 1, bz)) {
      return { ok: false, reason: 'Need 2 blocks vertical clearance for door' };
    }
    if (!BlockRegistry.isSolid(this.world.getBlock(bx, by - 1, bz))) {
      return { ok: false, reason: 'Door needs a solid block beneath' };
    }
    if (
      this._overlapsPlayer(bx, by, bz, 1.0, playerAABB) ||
      this._overlapsPlayer(bx, by + 1, bz, 1.0, playerAABB)
    ) {
      return { ok: false, reason: 'Cannot place door inside player' };
    }
    return { ok: true };
  }
}
