import { BLOCK, ITEM } from '../core/Constants.js';

export const TILE = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  COBBLESTONE: 4,
  BEDROCK: 5,
  SAND: 6,
  WATER: 7,
  OAK_LOG_SIDE: 8,
  OAK_LOG_TOP: 9,
  OAK_PLANKS: 10,
  OAK_LEAVES: 11,
  GLASS: 12,
  COAL_ORE: 13,
  IRON_ORE: 14,
  GOLD_ORE: 15,
  DIAMOND_ORE: 16,
  CRAFTING_TOP: 17,
  CRAFTING_SIDE: 18,
  FURNACE_FRONT: 19,
  FURNACE_SIDE: 20,
  FURNACE_TOP: 21,
  SNOW: 22,
  SNOW_GRASS_SIDE: 23,
  PINE_LOG_SIDE: 24,
  PINE_LOG_TOP: 25,
  PINE_LEAVES: 26,
  CACTUS_SIDE: 27,
  CACTUS_TOP: 28,
  GRAVEL: 29,
  SANDSTONE_SIDE: 30,
  SANDSTONE_TOP: 31,
  TORCH: 32,
  BRICK: 33,
  BED_FOOT_TOP: 34,
  BED_HEAD_TOP: 35,
  BED_SIDE: 36,
  BED_END: 37,
  DOOR_BOTTOM: 38,
  DOOR_TOP: 39,
  CHEST_FRONT: 40,
  CHEST_SIDE: 41,
  CHEST_TOP: 42,
};

function def(id, name, opts = {}) {
  const tile = opts.tile ?? 0;
  return {
    id,
    name,
    solid: opts.solid ?? true,
    opaque: opts.opaque ?? true,
    liquid: opts.liquid ?? false,
    cutout: opts.cutout ?? false,
    breakable: opts.breakable ?? true,
    hardness: opts.hardness ?? 1.0,
    preferredTool: opts.preferredTool ?? null, // 'pickaxe' | 'axe' | 'shovel'
    minTier: opts.minTier ?? 0, // 0 hand, 1 wood, 2 stone, 3 iron, 4 diamond
    drop: opts.drop === undefined ? { id, count: 1 } : opts.drop,
    sound: opts.sound ?? 'stone',
    light: opts.light ?? 0,
    interactable: opts.interactable ?? null, // 'crafting' | 'furnace' | 'bed' | 'door' | 'chest'
    multiBlock: opts.multiBlock ?? null,
    boxHeight: opts.boxHeight ?? 1.0,
    color: opts.color ?? '#888888',
    tiles: {
      top: opts.top ?? tile,
      bottom: opts.bottom ?? tile,
      side: opts.side ?? tile,
      front: opts.front ?? opts.side ?? tile,
    },
  };
}

const BLOCK_LIST = [
  def(BLOCK.AIR, 'Air', { solid: false, opaque: false, breakable: false, drop: null }),
  def(BLOCK.GRASS, 'Grass Block', {
    top: TILE.GRASS_TOP,
    side: TILE.GRASS_SIDE,
    bottom: TILE.DIRT,
    hardness: 0.65,
    preferredTool: 'shovel',
    drop: { id: BLOCK.DIRT, count: 1 },
    sound: 'grass',
    color: '#5fa444',
  }),
  def(BLOCK.DIRT, 'Dirt', {
    tile: TILE.DIRT,
    hardness: 0.55,
    preferredTool: 'shovel',
    sound: 'grass',
    color: '#7a5436',
  }),
  def(BLOCK.STONE, 'Stone', {
    tile: TILE.STONE,
    hardness: 1.8,
    preferredTool: 'pickaxe',
    minTier: 1,
    drop: { id: BLOCK.COBBLESTONE, count: 1 },
    sound: 'stone',
    color: '#7f8387',
  }),
  def(BLOCK.COBBLESTONE, 'Cobblestone', {
    tile: TILE.COBBLESTONE,
    hardness: 2.0,
    preferredTool: 'pickaxe',
    minTier: 1,
    sound: 'stone',
    color: '#6e7175',
  }),
  def(BLOCK.BEDROCK, 'Bedrock', {
    tile: TILE.BEDROCK,
    breakable: false,
    hardness: 9999,
    drop: null,
    sound: 'stone',
    color: '#2e2f33',
  }),
  def(BLOCK.SAND, 'Sand', {
    tile: TILE.SAND,
    hardness: 0.55,
    preferredTool: 'shovel',
    sound: 'sand',
    color: '#dbc88a',
  }),
  def(BLOCK.WATER, 'Water', {
    tile: TILE.WATER,
    solid: false,
    opaque: false,
    liquid: true,
    breakable: false,
    drop: null,
    sound: 'water',
    color: '#2d7ad6',
  }),
  def(BLOCK.OAK_LOG, 'Oak Log', {
    top: TILE.OAK_LOG_TOP,
    bottom: TILE.OAK_LOG_TOP,
    side: TILE.OAK_LOG_SIDE,
    hardness: 1.6,
    preferredTool: 'axe',
    sound: 'wood',
    color: '#6b4c2f',
  }),
  def(BLOCK.OAK_PLANKS, 'Oak Planks', {
    tile: TILE.OAK_PLANKS,
    hardness: 1.4,
    preferredTool: 'axe',
    sound: 'wood',
    color: '#b78952',
  }),
  def(BLOCK.OAK_LEAVES, 'Oak Leaves', {
    tile: TILE.OAK_LEAVES,
    opaque: false,
    cutout: true,
    hardness: 0.25,
    drop: { id: ITEM.APPLE, count: 1, chance: 0.14 },
    sound: 'grass',
    color: '#3f8a36',
  }),
  def(BLOCK.GLASS, 'Glass', {
    tile: TILE.GLASS,
    opaque: false,
    cutout: true,
    hardness: 0.4,
    drop: null,
    sound: 'glass',
    color: '#b6e6f2',
  }),
  def(BLOCK.COAL_ORE, 'Coal Ore', {
    tile: TILE.COAL_ORE,
    hardness: 2.5,
    preferredTool: 'pickaxe',
    minTier: 1,
    drop: { id: ITEM.COAL, count: 1 },
    sound: 'stone',
    color: '#3f4247',
  }),
  def(BLOCK.IRON_ORE, 'Iron Ore', {
    tile: TILE.IRON_ORE,
    hardness: 3.0,
    preferredTool: 'pickaxe',
    minTier: 2,
    drop: { id: BLOCK.IRON_ORE, count: 1 },
    sound: 'stone',
    color: '#a88770',
  }),
  def(BLOCK.GOLD_ORE, 'Gold Ore', {
    tile: TILE.GOLD_ORE,
    hardness: 3.2,
    preferredTool: 'pickaxe',
    minTier: 3,
    drop: { id: BLOCK.GOLD_ORE, count: 1 },
    sound: 'stone',
    color: '#e6c24a',
  }),
  def(BLOCK.DIAMOND_ORE, 'Diamond Ore', {
    tile: TILE.DIAMOND_ORE,
    hardness: 4.0,
    preferredTool: 'pickaxe',
    minTier: 3,
    drop: { id: ITEM.DIAMOND, count: 1 },
    sound: 'stone',
    color: '#5de5eb',
  }),
  def(BLOCK.CRAFTING_TABLE, 'Crafting Table', {
    top: TILE.CRAFTING_TOP,
    side: TILE.CRAFTING_SIDE,
    bottom: TILE.OAK_PLANKS,
    hardness: 1.5,
    preferredTool: 'axe',
    interactable: 'crafting',
    sound: 'wood',
    color: '#9e6f3d',
  }),
  def(BLOCK.FURNACE, 'Furnace', {
    top: TILE.FURNACE_TOP,
    bottom: TILE.FURNACE_TOP,
    side: TILE.FURNACE_SIDE,
    front: TILE.FURNACE_FRONT,
    hardness: 2.6,
    preferredTool: 'pickaxe',
    minTier: 1,
    interactable: 'furnace',
    sound: 'stone',
    color: '#63666a',
  }),
  def(BLOCK.SNOW, 'Snow Block', {
    tile: TILE.SNOW,
    hardness: 0.4,
    preferredTool: 'shovel',
    sound: 'sand',
    color: '#eef4fa',
  }),
  def(BLOCK.SNOW_GRASS, 'Frost Grass', {
    top: TILE.SNOW,
    side: TILE.SNOW_GRASS_SIDE,
    bottom: TILE.DIRT,
    hardness: 0.65,
    preferredTool: 'shovel',
    drop: { id: BLOCK.DIRT, count: 1 },
    sound: 'sand',
    color: '#dde9f4',
  }),
  def(BLOCK.PINE_LOG, 'Pine Log', {
    top: TILE.PINE_LOG_TOP,
    bottom: TILE.PINE_LOG_TOP,
    side: TILE.PINE_LOG_SIDE,
    hardness: 1.6,
    preferredTool: 'axe',
    drop: { id: BLOCK.OAK_LOG, count: 1 },
    sound: 'wood',
    color: '#4c3422',
  }),
  def(BLOCK.PINE_LEAVES, 'Pine Leaves', {
    tile: TILE.PINE_LEAVES,
    opaque: false,
    cutout: true,
    hardness: 0.25,
    drop: { id: ITEM.STICK, count: 1, chance: 0.18 },
    sound: 'grass',
    color: '#2c5c38',
  }),
  def(BLOCK.CACTUS, 'Cactus', {
    top: TILE.CACTUS_TOP,
    bottom: TILE.CACTUS_TOP,
    side: TILE.CACTUS_SIDE,
    hardness: 0.5,
    sound: 'grass',
    color: '#3e8438',
  }),
  def(BLOCK.GRAVEL, 'Gravel', {
    tile: TILE.GRAVEL,
    hardness: 0.65,
    preferredTool: 'shovel',
    drop: { id: BLOCK.GRAVEL, count: 1 },
    sound: 'sand',
    color: '#8e8a87',
  }),
  def(BLOCK.SANDSTONE, 'Sandstone', {
    top: TILE.SANDSTONE_TOP,
    bottom: TILE.SANDSTONE_TOP,
    side: TILE.SANDSTONE_SIDE,
    hardness: 1.3,
    preferredTool: 'pickaxe',
    minTier: 1,
    sound: 'stone',
    color: '#ccb67d',
  }),
  def(BLOCK.TORCH, 'Torch', {
    tile: TILE.TORCH,
    solid: false,
    opaque: false,
    cutout: true,
    hardness: 0.1,
    light: 12,
    sound: 'wood',
    color: '#ffbe4a',
  }),
  def(BLOCK.BRICK, 'Brick Block', {
    tile: TILE.BRICK,
    hardness: 2.2,
    preferredTool: 'pickaxe',
    minTier: 1,
    sound: 'stone',
    color: '#9c4c3b',
  }),
  def(BLOCK.BED_FOOT, 'Bed (Foot)', {
    top: TILE.BED_FOOT_TOP,
    bottom: TILE.OAK_PLANKS,
    side: TILE.BED_SIDE,
    front: TILE.BED_END,
    solid: true,
    opaque: false,
    cutout: true,
    hardness: 0.45,
    preferredTool: 'axe',
    drop: { id: ITEM.BED, count: 1 },
    interactable: 'bed',
    multiBlock: 'bed',
    boxHeight: 0.56,
    sound: 'wood',
    color: '#c9403e',
  }),
  def(BLOCK.BED_HEAD, 'Bed (Head)', {
    top: TILE.BED_HEAD_TOP,
    bottom: TILE.OAK_PLANKS,
    side: TILE.BED_SIDE,
    front: TILE.BED_END,
    solid: true,
    opaque: false,
    cutout: true,
    hardness: 0.45,
    preferredTool: 'axe',
    drop: { id: ITEM.BED, count: 1 },
    interactable: 'bed',
    multiBlock: 'bed',
    boxHeight: 0.56,
    sound: 'wood',
    color: '#ecebe6',
  }),
  def(BLOCK.DOOR_BOTTOM, 'Oak Door', {
    tile: TILE.DOOR_BOTTOM,
    solid: true,
    opaque: false,
    cutout: true,
    hardness: 1.5,
    preferredTool: 'axe',
    drop: { id: ITEM.OAK_DOOR, count: 1 },
    interactable: 'door',
    multiBlock: 'door',
    sound: 'wood',
    color: '#a87842',
  }),
  def(BLOCK.DOOR_TOP, 'Oak Door', {
    tile: TILE.DOOR_TOP,
    solid: true,
    opaque: false,
    cutout: true,
    hardness: 1.5,
    preferredTool: 'axe',
    drop: { id: ITEM.OAK_DOOR, count: 1 },
    interactable: 'door',
    multiBlock: 'door',
    sound: 'wood',
    color: '#a87842',
  }),
  def(BLOCK.CHEST, 'Chest', {
    top: TILE.CHEST_TOP,
    bottom: TILE.CHEST_TOP,
    side: TILE.CHEST_SIDE,
    front: TILE.CHEST_FRONT,
    hardness: 1.8,
    preferredTool: 'axe',
    interactable: 'chest',
    sound: 'wood',
    color: '#a87236',
  }),
];

export const BLOCK_BY_ID = new Array(64).fill(null);
for (const b of BLOCK_LIST) {
  BLOCK_BY_ID[b.id] = b;
}

export class BlockRegistry {
  static get(id) {
    return BLOCK_BY_ID[id] || BLOCK_BY_ID[BLOCK.AIR];
  }

  static getAll() {
    return BLOCK_LIST;
  }

  static isSolid(id) {
    const b = BLOCK_BY_ID[id];
    return b ? b.solid : false;
  }

  static isOpaque(id) {
    const b = BLOCK_BY_ID[id];
    return b ? b.opaque : false;
  }

  static isLiquid(id) {
    const b = BLOCK_BY_ID[id];
    return b ? b.liquid : false;
  }

  static isBreakable(id) {
    const b = BLOCK_BY_ID[id];
    return b ? b.breakable : false;
  }

  static getLight(id) {
    const b = BLOCK_BY_ID[id];
    return b ? b.light : 0;
  }
}
