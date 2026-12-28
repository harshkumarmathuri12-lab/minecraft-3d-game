import { BLOCK, ITEM } from '../core/Constants.js';

// Centralized recipe definitions: shaped (trimmed 2D pattern), shapeless, and furnace smelting
const L = BLOCK.OAK_LOG;
const P = BLOCK.OAK_PLANKS;
const C = BLOCK.COBBLESTONE;
const S = ITEM.STICK;
const I = ITEM.IRON_INGOT;
const D = ITEM.DIAMOND;
const CL = ITEM.COAL;

export const RECIPES = [
  // Basics (2x2 friendly)
  { id: 'planks_oak', name: 'Oak Planks', ingredients: [{ id: L, count: 1 }], output: { id: P, count: 4 }, shapeless: true },
  { id: 'planks_pine', name: 'Oak Planks (Pine)', ingredients: [{ id: BLOCK.PINE_LOG, count: 1 }], output: { id: P, count: 4 }, shapeless: true },
  {
    id: 'sticks', name: 'Sticks',
    pattern: [[P], [P]],
    output: { id: S, count: 4 },
  },
  {
    id: 'crafting_table', name: 'Crafting Table',
    pattern: [[P, P], [P, P]],
    output: { id: BLOCK.CRAFTING_TABLE, count: 1 },
  },
  {
    id: 'torches', name: 'Torches',
    pattern: [[CL], [S]],
    output: { id: BLOCK.TORCH, count: 4 },
  },

  // Utility / Furniture
  {
    id: 'bed', name: 'Bed',
    pattern: [
      [ITEM.WOOL, ITEM.WOOL, ITEM.WOOL],
      [P, P, P],
    ],
    output: { id: ITEM.BED, count: 1 },
  },
  {
    id: 'chest', name: 'Chest',
    pattern: [
      [P, P, P],
      [P, 0, P],
      [P, P, P],
    ],
    output: { id: BLOCK.CHEST, count: 1 },
  },
  {
    id: 'oak_door', name: 'Oak Door',
    pattern: [
      [P, P],
      [P, P],
      [P, P],
    ],
    output: { id: ITEM.OAK_DOOR, count: 3 },
  },

  // 3x3 Utility
  {
    id: 'furnace', name: 'Furnace',
    pattern: [
      [C, C, C],
      [C, 0, C],
      [C, C, C],
    ],
    output: { id: BLOCK.FURNACE, count: 1 },
  },
  {
    id: 'brick_block', name: 'Brick Block',
    pattern: [[C, C], [C, C]],
    output: { id: BLOCK.BRICK, count: 2 },
    requires3x3: false,
  },
  {
    id: 'sandstone', name: 'Sandstone',
    pattern: [[BLOCK.SAND, BLOCK.SAND], [BLOCK.SAND, BLOCK.SAND]],
    output: { id: BLOCK.SANDSTONE, count: 2 },
  },

  // Pickaxes
  {
    id: 'wood_pickaxe', name: 'Wood Pickaxe',
    pattern: [[P, P, P], [0, S, 0], [0, S, 0]],
    output: { id: ITEM.WOOD_PICKAXE, count: 1 },
  },
  {
    id: 'stone_pickaxe', name: 'Stone Pickaxe',
    pattern: [[C, C, C], [0, S, 0], [0, S, 0]],
    output: { id: ITEM.STONE_PICKAXE, count: 1 },
  },
  {
    id: 'iron_pickaxe', name: 'Iron Pickaxe',
    pattern: [[I, I, I], [0, S, 0], [0, S, 0]],
    output: { id: ITEM.IRON_PICKAXE, count: 1 },
  },
  {
    id: 'diamond_pickaxe', name: 'Diamond Pickaxe',
    pattern: [[D, D, D], [0, S, 0], [0, S, 0]],
    output: { id: ITEM.DIAMOND_PICKAXE, count: 1 },
  },

  // Axes
  {
    id: 'wood_axe', name: 'Wood Axe',
    pattern: [[P, P], [P, S], [0, S]],
    output: { id: ITEM.WOOD_AXE, count: 1 },
  },
  {
    id: 'stone_axe', name: 'Stone Axe',
    pattern: [[C, C], [C, S], [0, S]],
    output: { id: ITEM.STONE_AXE, count: 1 },
  },
  {
    id: 'iron_axe', name: 'Iron Axe',
    pattern: [[I, I], [I, S], [0, S]],
    output: { id: ITEM.IRON_AXE, count: 1 },
  },

  // Shovels
  {
    id: 'wood_shovel', name: 'Wood Shovel',
    pattern: [[P], [S], [S]],
    output: { id: ITEM.WOOD_SHOVEL, count: 1 },
  },
  {
    id: 'stone_shovel', name: 'Stone Shovel',
    pattern: [[C], [S], [S]],
    output: { id: ITEM.STONE_SHOVEL, count: 1 },
  },
  {
    id: 'iron_shovel', name: 'Iron Shovel',
    pattern: [[I], [S], [S]],
    output: { id: ITEM.IRON_SHOVEL, count: 1 },
  },

  // Swords
  {
    id: 'wood_sword', name: 'Wood Sword',
    pattern: [[P], [P], [S]],
    output: { id: ITEM.WOOD_SWORD, count: 1 },
  },
  {
    id: 'stone_sword', name: 'Stone Sword',
    pattern: [[C], [C], [S]],
    output: { id: ITEM.STONE_SWORD, count: 1 },
  },
  {
    id: 'iron_sword', name: 'Iron Sword',
    pattern: [[I], [I], [S]],
    output: { id: ITEM.IRON_SWORD, count: 1 },
  },
  {
    id: 'diamond_sword', name: 'Diamond Sword',
    pattern: [[D], [D], [S]],
    output: { id: ITEM.DIAMOND_SWORD, count: 1 },
  },

  // Quick camp bread from apples + wool string? Let's make crisp Apple Tart / Bread recipe!
  {
    id: 'bread', name: 'Bread',
    ingredients: [{ id: ITEM.APPLE, count: 2 }],
    output: { id: ITEM.BREAD, count: 1 },
    shapeless: true,
  },
];

export const SMELTING_RECIPES = new Map([
  [BLOCK.IRON_ORE, ITEM.IRON_INGOT],
  [BLOCK.GOLD_ORE, ITEM.GOLD_INGOT],
  [BLOCK.SAND, BLOCK.GLASS],
  [BLOCK.COBBLESTONE, BLOCK.STONE],
  [BLOCK.OAK_LOG, ITEM.COAL],
  [BLOCK.PINE_LOG, ITEM.COAL],
  [ITEM.RAW_BEEF, ITEM.COOKED_BEEF],
  [ITEM.RAW_PORK, ITEM.COOKED_PORK],
  [ITEM.RAW_CHICKEN, ITEM.COOKED_CHICKEN],
]);
