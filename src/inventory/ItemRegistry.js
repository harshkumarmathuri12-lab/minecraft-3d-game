import { BLOCK, ITEM } from '../core/Constants.js';
import { BlockRegistry } from '../blocks/BlockRegistry.js';

const ITEMS = new Map();

function regItem(id, name, opts = {}) {
  ITEMS.set(id, {
    id,
    name,
    isBlock: opts.isBlock ?? false,
    stackSize: opts.stackSize ?? 64,
    toolType: opts.toolType ?? null, // 'pickaxe' | 'axe' | 'shovel' | 'sword'
    tier: opts.tier ?? 0, // 1 wood, 2 stone, 3 iron, 4 diamond
    speed: opts.speed ?? 1.0,
    damage: opts.damage ?? 1.5,
    maxDurability: opts.maxDurability ?? 0,
    placesBlock: opts.placesBlock ?? null,
    food: opts.food ?? 0,
    saturation: opts.saturation ?? 0,
    fuelTime: opts.fuelTime ?? 0, // seconds of furnace fuel
    category: opts.category ?? 'misc',
    color: opts.color ?? '#cccccc',
    accent: opts.accent ?? '#ffffff',
  });
}

// Auto-register placeable blocks from BlockRegistry (skip internal multi-block halves)
const SKIP_AUTO_BLOCKS = new Set([
  BLOCK.AIR,
  BLOCK.WATER,
  BLOCK.BEDROCK,
  BLOCK.BED_FOOT,
  BLOCK.BED_HEAD,
  BLOCK.DOOR_BOTTOM,
  BLOCK.DOOR_TOP,
]);
for (const b of BlockRegistry.getAll()) {
  if (SKIP_AUTO_BLOCKS.has(b.id)) continue;
  let fuelTime = 0;
  if (b.id === BLOCK.OAK_LOG || b.id === BLOCK.PINE_LOG) fuelTime = 15;
  else if (b.id === BLOCK.OAK_PLANKS || b.id === BLOCK.CRAFTING_TABLE || b.id === BLOCK.CHEST) fuelTime = 12;
  regItem(b.id, b.name, {
    isBlock: true,
    stackSize: 64,
    fuelTime,
    category: 'blocks',
    color: b.color,
  });
}

// Multi-block utility items
regItem(ITEM.BED, 'Bed', {
  stackSize: 1,
  placesBlock: 'bed',
  category: 'blocks',
  color: '#c9403e',
  accent: '#ecebe6',
});
regItem(ITEM.OAK_DOOR, 'Oak Door', {
  stackSize: 64,
  placesBlock: 'door',
  fuelTime: 10,
  category: 'blocks',
  color: '#a87842',
  accent: '#6e4c28',
});

// Materials
regItem(ITEM.COAL, 'Coal', { fuelTime: 40, category: 'materials', color: '#2b2d30', accent: '#555b66' });
regItem(ITEM.IRON_INGOT, 'Iron Ingot', { category: 'materials', color: '#d0d5dd', accent: '#f4f6fa' });
regItem(ITEM.GOLD_INGOT, 'Gold Ingot', { category: 'materials', color: '#f0c441', accent: '#fff0a3' });
regItem(ITEM.DIAMOND, 'Diamond', { category: 'materials', color: '#4de2ea', accent: '#c9fcff' });
regItem(ITEM.STICK, 'Stick', { fuelTime: 5, category: 'materials', color: '#8f6236', accent: '#b8844c' });
regItem(ITEM.WOOL, 'Wool', { category: 'materials', color: '#ecebe6', accent: '#ffffff' });
regItem(ITEM.BONE, 'Bone', { category: 'materials', color: '#e6e2d5', accent: '#ffffff' });
regItem(ITEM.STRING, 'String', { category: 'materials', color: '#dcdde0', accent: '#ffffff' });
regItem(ITEM.FLINT, 'Flint', { category: 'materials', color: '#404044', accent: '#757780' });

// Pickaxes
regItem(ITEM.WOOD_PICKAXE, 'Wood Pickaxe', {
  stackSize: 1, toolType: 'pickaxe', tier: 1, speed: 2.2, damage: 2.5, maxDurability: 60, category: 'tools', color: '#b8844c', accent: '#8c6135',
});
regItem(ITEM.STONE_PICKAXE, 'Stone Pickaxe', {
  stackSize: 1, toolType: 'pickaxe', tier: 2, speed: 4.0, damage: 3.5, maxDurability: 132, category: 'tools', color: '#9ea3ab', accent: '#6d727a',
});
regItem(ITEM.IRON_PICKAXE, 'Iron Pickaxe', {
  stackSize: 1, toolType: 'pickaxe', tier: 3, speed: 6.2, damage: 4.5, maxDurability: 251, category: 'tools', color: '#d9dfe8', accent: '#99a3b3',
});
regItem(ITEM.DIAMOND_PICKAXE, 'Diamond Pickaxe', {
  stackSize: 1, toolType: 'pickaxe', tier: 4, speed: 8.8, damage: 5.5, maxDurability: 512, category: 'tools', color: '#53e8f0', accent: '#1e9aa8',
});

// Axes
regItem(ITEM.WOOD_AXE, 'Wood Axe', {
  stackSize: 1, toolType: 'axe', tier: 1, speed: 2.4, damage: 3.5, maxDurability: 60, category: 'tools', color: '#b8844c', accent: '#8c6135',
});
regItem(ITEM.STONE_AXE, 'Stone Axe', {
  stackSize: 1, toolType: 'axe', tier: 2, speed: 4.0, damage: 4.5, maxDurability: 132, category: 'tools', color: '#9ea3ab', accent: '#6d727a',
});
regItem(ITEM.IRON_AXE, 'Iron Axe', {
  stackSize: 1, toolType: 'axe', tier: 3, speed: 6.0, damage: 6.0, maxDurability: 251, category: 'tools', color: '#d9dfe8', accent: '#99a3b3',
});

// Shovels
regItem(ITEM.WOOD_SHOVEL, 'Wood Shovel', {
  stackSize: 1, toolType: 'shovel', tier: 1, speed: 2.4, damage: 2.0, maxDurability: 60, category: 'tools', color: '#b8844c', accent: '#8c6135',
});
regItem(ITEM.STONE_SHOVEL, 'Stone Shovel', {
  stackSize: 1, toolType: 'shovel', tier: 2, speed: 4.2, damage: 2.5, maxDurability: 132, category: 'tools', color: '#9ea3ab', accent: '#6d727a',
});
regItem(ITEM.IRON_SHOVEL, 'Iron Shovel', {
  stackSize: 1, toolType: 'shovel', tier: 3, speed: 6.4, damage: 3.5, maxDurability: 251, category: 'tools', color: '#d9dfe8', accent: '#99a3b3',
});

// Swords
regItem(ITEM.WOOD_SWORD, 'Wood Sword', {
  stackSize: 1, toolType: 'sword', tier: 1, speed: 1.5, damage: 4.5, maxDurability: 60, category: 'weapons', color: '#b8844c', accent: '#8c6135',
});
regItem(ITEM.STONE_SWORD, 'Stone Sword', {
  stackSize: 1, toolType: 'sword', tier: 2, speed: 1.6, damage: 6.0, maxDurability: 132, category: 'weapons', color: '#9ea3ab', accent: '#6d727a',
});
regItem(ITEM.IRON_SWORD, 'Iron Sword', {
  stackSize: 1, toolType: 'sword', tier: 3, speed: 1.8, damage: 7.5, maxDurability: 251, category: 'weapons', color: '#d9dfe8', accent: '#99a3b3',
});
regItem(ITEM.DIAMOND_SWORD, 'Diamond Sword', {
  stackSize: 1, toolType: 'sword', tier: 4, speed: 2.0, damage: 9.5, maxDurability: 512, category: 'weapons', color: '#53e8f0', accent: '#1e9aa8',
});

// Food
regItem(ITEM.APPLE, 'Apple', { food: 4, saturation: 2.5, category: 'food', color: '#e03e36', accent: '#ff8a80' });
regItem(ITEM.BREAD, 'Bread', { food: 6, saturation: 5.0, category: 'food', color: '#c98d42', accent: '#e8b96f' });
regItem(ITEM.RAW_BEEF, 'Raw Beef', { food: 3, saturation: 1.5, category: 'food', color: '#b83c3c', accent: '#f0d4d4' });
regItem(ITEM.COOKED_BEEF, 'Cooked Steak', { food: 8, saturation: 7.0, category: 'food', color: '#6b3822', accent: '#b06545' });
regItem(ITEM.RAW_PORK, 'Raw Pork', { food: 3, saturation: 1.5, category: 'food', color: '#e08989', accent: '#f8d0d0' });
regItem(ITEM.COOKED_PORK, 'Cooked Pork', { food: 8, saturation: 6.5, category: 'food', color: '#a8603a', accent: '#d9986c' });
regItem(ITEM.RAW_CHICKEN, 'Raw Chicken', { food: 2, saturation: 1.0, category: 'food', color: '#e8c4be', accent: '#fff0ed' });
regItem(ITEM.COOKED_CHICKEN, 'Cooked Chicken', { food: 6, saturation: 5.0, category: 'food', color: '#b87640', accent: '#e0a46a' });
regItem(ITEM.ROTTEN_FLESH, 'Stale Scrap', { food: 2, saturation: 0.4, category: 'food', color: '#6b7843', accent: '#993e3e' });

export class ItemRegistry {
  static get(id) {
    return ITEMS.get(id) || null;
  }

  static getAll() {
    return Array.from(ITEMS.values());
  }

  static isBlock(id) {
    const it = ITEMS.get(id);
    return it ? it.isBlock : false;
  }

  static getStackSize(id) {
    const it = ITEMS.get(id);
    return it ? it.stackSize : 64;
  }

  static getName(id) {
    const it = ITEMS.get(id);
    return it ? it.name : 'Unknown';
  }
}
