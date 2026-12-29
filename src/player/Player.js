import { Inventory } from '../inventory/Inventory.js';
import { Hotbar } from '../inventory/Hotbar.js';
import { HealthSystem } from '../survival/HealthSystem.js';
import { HungerSystem } from '../survival/HungerSystem.js';
import { OxygenSystem } from '../survival/OxygenSystem.js';
import { DamageSystem } from '../survival/DamageSystem.js';
import { BLOCK, ITEM } from '../core/Constants.js';

export class Player {
  constructor(difficultyFn) {
    this.position = { x: 0.5, y: 45, z: 0.5 };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.spawnPoint = { x: 0.5, y: 45, z: 0.5 };
    this.worldSpawnPoint = { x: 0.5, y: 45, z: 0.5 };
    this.bedSpawn = null; // { x, y, z }
    this.grounded = false;
    this.inWater = false;
    this.headUnderwater = false;
    this.flying = false;
    this.crouching = false;
    this.fallDistance = 0;
    this.sprinting = false;
    this.xp = 0;
    this.level = 0;

    this.inventory = new Inventory();
    this.hotbar = new Hotbar(this.inventory);
    this.health = new HealthSystem(20);
    this.hunger = new HungerSystem(20);
    this.oxygen = new OxygenSystem(15);
    this.damage = new DamageSystem(this.health, difficultyFn);
  }

  resetForRespawn() {
    this.health.reset();
    this.hunger.reset();
    this.oxygen.reset();
    this.velocity = { x: 0, y: 0, z: 0 };
    this.fallDistance = 0;
    this.grounded = false;
    this.inWater = false;
    this.headUnderwater = false;
    this.sprinting = false;
    this.crouching = false;
  }

  giveStarterKit(gameMode) {
    this.inventory.clear();
    if (gameMode === 'creative') {
      this.inventory.setSlot(0, { id: BLOCK.GRASS, count: 64 });
      this.inventory.setSlot(1, { id: BLOCK.STONE, count: 64 });
      this.inventory.setSlot(2, { id: BLOCK.OAK_PLANKS, count: 64 });
      this.inventory.setSlot(3, { id: BLOCK.OAK_LOG, count: 64 });
      this.inventory.setSlot(4, { id: BLOCK.GLASS, count: 64 });
      this.inventory.setSlot(5, { id: BLOCK.BRICK, count: 64 });
      this.inventory.setSlot(6, { id: BLOCK.TORCH, count: 64 });
      this.inventory.setSlot(7, { id: BLOCK.CRAFTING_TABLE, count: 1 });
      this.inventory.setSlot(8, { id: BLOCK.FURNACE, count: 1 });
    } else {
      // Helpful starter gear for immediate fun survival gameplay
      this.inventory.setSlot(0, { id: ITEM.WOOD_PICKAXE, count: 1 });
      this.inventory.setSlot(1, { id: ITEM.WOOD_AXE, count: 1 });
      this.inventory.setSlot(2, { id: ITEM.WOOD_SWORD, count: 1 });
      this.inventory.setSlot(3, { id: BLOCK.TORCH, count: 8 });
      this.inventory.setSlot(4, { id: ITEM.APPLE, count: 4 });
      this.inventory.setSlot(5, { id: BLOCK.CRAFTING_TABLE, count: 1 });
    }
  }

  addXp(amount) {
    this.xp += amount;
    const needed = 12 + this.level * 6;
    while (this.xp >= needed) {
      this.xp -= needed;
      this.level += 1;
    }
  }

  getXpProgress() {
    const needed = 12 + this.level * 6;
    return Math.min(1, this.xp / needed);
  }

  serialize() {
    return {
      position: { ...this.position },
      spawnPoint: { ...this.spawnPoint },
      worldSpawnPoint: { ...this.worldSpawnPoint },
      bedSpawn: this.bedSpawn ? { ...this.bedSpawn } : null,
      health: this.health.health,
      hunger: this.hunger.hunger,
      saturation: this.hunger.saturation,
      oxygen: this.oxygen.oxygen,
      xp: this.xp,
      level: this.level,
      flying: this.flying,
      selectedSlot: this.hotbar.selectedIndex,
      inventory: this.inventory.serialize(),
    };
  }

  deserialize(data) {
    if (!data) return;
    if (data.position) this.position = { ...data.position };
    if (data.spawnPoint) this.spawnPoint = { ...data.spawnPoint };
    if (data.worldSpawnPoint) this.worldSpawnPoint = { ...data.worldSpawnPoint };
    else if (data.spawnPoint && !data.bedSpawn) this.worldSpawnPoint = { ...data.spawnPoint };
    if (data.bedSpawn) this.bedSpawn = { ...data.bedSpawn };
    if (typeof data.health === 'number') this.health.health = data.health;
    if (typeof data.hunger === 'number') this.hunger.hunger = data.hunger;
    if (typeof data.saturation === 'number') this.hunger.saturation = data.saturation;
    if (typeof data.oxygen === 'number') this.oxygen.oxygen = Math.max(0, Math.min(this.oxygen.maxOxygen, data.oxygen));
    if (typeof data.xp === 'number') this.xp = data.xp;
    if (typeof data.level === 'number') this.level = data.level;
    if (typeof data.flying === 'boolean') this.flying = data.flying;
    if (typeof data.selectedSlot === 'number') this.hotbar.select(data.selectedSlot);
    if (data.inventory) this.inventory.deserialize(data.inventory);
  }
}
