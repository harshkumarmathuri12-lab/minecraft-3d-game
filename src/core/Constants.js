export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 96;
export const SEA_LEVEL = 34;
export const WORLD_BORDER_CHUNKS = 32; // +/- 512 blocks soft boundary

export const PLAYER_WIDTH = 0.6;
export const PLAYER_HEIGHT = 1.8;
export const PLAYER_EYE_HEIGHT = 1.62;
export const PLAYER_REACH = 5.5;

export const GRAVITY = 26.0;
export const JUMP_SPEED = 8.4;
export const WALK_SPEED = 4.6;
export const SPRINT_SPEED = 7.2;
export const SWIM_SPEED = 3.2;
export const FLY_SPEED = 11.5;

export const DEFAULT_DAY_DURATION = 480; // seconds per full day/night cycle (8 min)

export const DIFFICULTIES = {
  peaceful: { label: 'Peaceful', enemyDamage: 0, hungerDrain: 0, spawnHostiles: false, regenBoost: 2.0 },
  easy: { label: 'Easy', enemyDamage: 0.6, hungerDrain: 0.7, spawnHostiles: true, regenBoost: 1.0 },
  normal: { label: 'Normal', enemyDamage: 1.0, hungerDrain: 1.0, spawnHostiles: true, regenBoost: 1.0 },
  hard: { label: 'Hard', enemyDamage: 1.5, hungerDrain: 1.35, spawnHostiles: true, regenBoost: 0.85 },
};

export const GRAPHICS_PRESETS = {
  low: {
    label: 'Low',
    renderDistance: 4,
    pixelRatioCap: 1.0,
    shadows: false,
    particles: 48,
    clouds: true,
    maxMobs: 12,
    ao: false,
  },
  medium: {
    label: 'Medium',
    renderDistance: 6,
    pixelRatioCap: 1.5,
    shadows: false,
    particles: 110,
    clouds: true,
    maxMobs: 20,
    ao: true,
  },
  high: {
    label: 'High',
    renderDistance: 8,
    pixelRatioCap: 2.0,
    shadows: true,
    particles: 180,
    clouds: true,
    maxMobs: 28,
    ao: true,
  },
};

export const DEFAULT_KEYBINDS = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  sprint: 'ShiftLeft',
  crouch: 'ControlLeft',
  inventory: 'KeyE',
  backpack: 'Tab',
  drop: 'KeyQ',
  flyToggle: 'KeyF',
  cameraToggle: 'KeyP',
  debug: 'F3',
  pause: 'Escape',
};

export const DEFAULT_SETTINGS = {
  mouseSensitivity: 1.0,
  masterVolume: 0.7,
  sfxVolume: 0.85,
  renderDistance: 5,
  graphicsQuality: 'medium',
  fov: 75,
  dayDuration: DEFAULT_DAY_DURATION,
  viewBobbing: true,
  invertY: false,
  showFps: true,
  keybinds: { ...DEFAULT_KEYBINDS },
};

export const BLOCK = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  COBBLESTONE: 4,
  BEDROCK: 5,
  SAND: 6,
  WATER: 7,
  OAK_LOG: 8,
  OAK_PLANKS: 9,
  OAK_LEAVES: 10,
  GLASS: 11,
  COAL_ORE: 12,
  IRON_ORE: 13,
  GOLD_ORE: 14,
  DIAMOND_ORE: 15,
  CRAFTING_TABLE: 16,
  FURNACE: 17,
  SNOW: 18,
  SNOW_GRASS: 19,
  PINE_LOG: 20,
  PINE_LEAVES: 21,
  CACTUS: 22,
  GRAVEL: 23,
  SANDSTONE: 24,
  TORCH: 25,
  BRICK: 26,
  BED_FOOT: 27,
  BED_HEAD: 28,
  DOOR_BOTTOM: 29,
  DOOR_TOP: 30,
  CHEST: 31,
};

export const ITEM = {
  // Non-block items start at 100
  COAL: 100,
  IRON_INGOT: 101,
  GOLD_INGOT: 102,
  DIAMOND: 103,
  STICK: 104,
  WOOD_PICKAXE: 105,
  STONE_PICKAXE: 106,
  IRON_PICKAXE: 107,
  DIAMOND_PICKAXE: 108,
  WOOD_AXE: 109,
  STONE_AXE: 110,
  IRON_AXE: 111,
  WOOD_SHOVEL: 112,
  STONE_SHOVEL: 113,
  IRON_SHOVEL: 114,
  WOOD_SWORD: 115,
  STONE_SWORD: 116,
  IRON_SWORD: 117,
  DIAMOND_SWORD: 118,
  APPLE: 119,
  RAW_BEEF: 120,
  COOKED_BEEF: 121,
  RAW_PORK: 122,
  COOKED_PORK: 123,
  RAW_CHICKEN: 124,
  COOKED_CHICKEN: 125,
  WOOL: 126,
  BONE: 127,
  STRING: 128,
  ROTTEN_FLESH: 129,
  BREAD: 130,
  FLINT: 131,
  BED: 132,
  OAK_DOOR: 133,
};

export const BIOME = {
  PLAINS: 'plains',
  FOREST: 'forest',
  DESERT: 'desert',
  SNOW: 'snow',
  MOUNTAINS: 'mountains',
};
