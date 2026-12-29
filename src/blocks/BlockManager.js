import { BLOCK, CHUNK_HEIGHT, CHUNK_SIZE, WORLD_BORDER_CHUNKS } from '../core/Constants.js';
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

  _isWithinWorldBorder(x, z) {
    const border = WORLD_BORDER_CHUNKS * CHUNK_SIZE - 1;
    return Math.abs(x) < border && Math.abs(z) < border;
  }

  _isChunkLoaded(x, z) {
    if (!this.world.chunkManager) return false;
    const { cx, cz } = this.world.worldToChunk(x, z);
    return !!this.world.chunkManager.getChunk(cx, cz);
  }

  _isFullSolidSupport(x, y, z) {
    if (!this._isChunkLoaded(x, z)) return false;
    const id = this.world.getBlock(x, y, z);
    if (id === BLOCK.AIR || id === BLOCK.BED_FOOT || id === BLOCK.BED_HEAD || id === BLOCK.DOOR_BOTTOM || id === BLOCK.DOOR_TOP) {
      return false;
    }
    const def = BlockRegistry.get(id);
    return !!(def.solid && !def.liquid && (def.boxHeight ?? 1.0) >= 1.0);
  }

  _isReplaceable(x, y, z) {
    const existing = this.world.getBlock(x, y, z);
    return existing === BLOCK.AIR || existing === BLOCK.WATER;
  }

  canPlaceAt(x, y, z, blockId, playerAABB) {
    if (y < 1 || y >= CHUNK_HEIGHT - 1) return false;
    if (!this._isWithinWorldBorder(x, z) || !this._isChunkLoaded(x, z)) return false;
    if (!this._isReplaceable(x, y, z)) return false;

    // Require solid support below torches
    if (blockId === BLOCK.TORCH && !this._isFullSolidSupport(x, y - 1, z)) {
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
    if (fy < 1 || fy >= CHUNK_HEIGHT - 1) {
      return { ok: false, reason: 'Out of world height' };
    }
    if (!this._isWithinWorldBorder(fx, fz) || !this._isWithinWorldBorder(hx, hz)) {
      return { ok: false, reason: 'Cannot place bed beyond world border' };
    }
    if (!this._isChunkLoaded(fx, fz) || !this._isChunkLoaded(hx, hz)) {
      return { ok: false, reason: 'Area not loaded yet' };
    }
    if (!this._isReplaceable(fx, fy, fz) || !this._isReplaceable(hx, fy, hz)) {
      return { ok: false, reason: 'Need 2 empty adjacent spaces for bed' };
    }
    if (!this._isFullSolidSupport(fx, fy - 1, fz) || !this._isFullSolidSupport(hx, fy - 1, hz)) {
      return { ok: false, reason: 'Both bed halves need solid ground beneath' };
    }
    if (
      this._overlapsPlayer(fx, fy, fz, 0.56, playerAABB) ||
      this._overlapsPlayer(hx, fy, hz, 0.56, playerAABB)
    ) {
      return { ok: false, reason: 'Step back slightly to place bed' };
    }
    return { ok: true };
  }

  canPlaceDoor(bx, by, bz, playerAABB) {
    if (by < 1 || by + 1 >= CHUNK_HEIGHT - 1) return { ok: false, reason: 'Out of world height' };
    if (!this._isWithinWorldBorder(bx, bz) || !this._isChunkLoaded(bx, bz)) {
      return { ok: false, reason: 'Cannot place door here' };
    }
    if (!this._isReplaceable(bx, by, bz) || !this._isReplaceable(bx, by + 1, bz)) {
      return { ok: false, reason: 'Need 2 blocks vertical clearance for door' };
    }
    if (!this._isFullSolidSupport(bx, by - 1, bz)) {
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
