import { ItemRegistry } from './ItemRegistry.js';

export const HOTBAR_SIZE = 9;
export const MAIN_SIZE = 27;
export const INVENTORY_SIZE = HOTBAR_SIZE + MAIN_SIZE; // 36

export class Inventory {
  constructor() {
    this.slots = new Array(INVENTORY_SIZE).fill(null); // { id, count } | null
    this.onChange = null;
  }

  _notify() {
    if (this.onChange) this.onChange();
  }

  getSlot(index) {
    if (index < 0 || index >= INVENTORY_SIZE) return null;
    return this.slots[index];
  }

  setSlot(index, stack) {
    if (index < 0 || index >= INVENTORY_SIZE) return;
    if (!stack || stack.count <= 0) {
      this.slots[index] = null;
    } else {
      const next = { id: stack.id, count: stack.count };
      if (typeof stack.durability === 'number') next.durability = stack.durability;
      this.slots[index] = next;
    }
    this._notify();
  }

  canFitItem(itemId, amount = 1) {
    if (!itemId || amount <= 0) return true;
    const maxStack = ItemRegistry.getStackSize(itemId);
    let space = 0;
    for (let i = 0; i < INVENTORY_SIZE; i++) {
      const s = this.slots[i];
      if (!s) {
        space += maxStack;
      } else if (s.id === itemId && s.count < maxStack) {
        space += maxStack - s.count;
      }
      if (space >= amount) return true;
    }
    return false;
  }

  damageTool(index, amount = 1) {
    const s = this.slots[index];
    if (!s) return false;
    const def = ItemRegistry.get(s.id);
    if (!def || !def.maxDurability) return false;
    if (typeof s.durability !== 'number') s.durability = def.maxDurability;
    s.durability -= amount;
    if (s.durability <= 0) {
      this.slots[index] = null;
      this._notify();
      return true; // tool broke!
    }
    this._notify();
    return false;
  }

  addItem(itemId, amount = 1) {
    if (!itemId || amount <= 0) return amount;
    const maxStack = ItemRegistry.getStackSize(itemId);
    let remaining = amount;

    // 1. Fill existing stacks first
    for (let i = 0; i < INVENTORY_SIZE && remaining > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === itemId && s.count < maxStack) {
        const take = Math.min(maxStack - s.count, remaining);
        s.count += take;
        remaining -= take;
      }
    }

    // 2. Place in empty slots
    for (let i = 0; i < INVENTORY_SIZE && remaining > 0; i++) {
      if (!this.slots[i]) {
        const take = Math.min(maxStack, remaining);
        this.slots[i] = { id: itemId, count: take };
        remaining -= take;
      }
    }

    if (remaining !== amount) this._notify();
    return remaining; // leftover that didn't fit
  }

  removeAt(index, amount = 1) {
    const s = this.slots[index];
    if (!s || amount <= 0) return null;
    const removed = Math.min(s.count, amount);
    s.count -= removed;
    const result = { id: s.id, count: removed };
    if (s.count <= 0) this.slots[index] = null;
    this._notify();
    return result;
  }

  countItem(itemId) {
    let total = 0;
    for (const s of this.slots) {
      if (s && s.id === itemId) total += s.count;
    }
    return total;
  }

  consumeItem(itemId, amount = 1) {
    if (this.countItem(itemId) < amount) return false;
    let remaining = amount;
    for (let i = 0; i < INVENTORY_SIZE && remaining > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === itemId) {
        const take = Math.min(s.count, remaining);
        s.count -= take;
        remaining -= take;
        if (s.count <= 0) this.slots[i] = null;
      }
    }
    this._notify();
    return true;
  }

  clear() {
    this.slots.fill(null);
    this._notify();
  }

  serialize() {
    return this.slots.map((s) => {
      if (!s) return null;
      const out = { id: s.id, count: s.count };
      if (typeof s.durability === 'number') out.durability = s.durability;
      return out;
    });
  }

  deserialize(data) {
    this.slots.fill(null);
    if (Array.isArray(data)) {
      for (let i = 0; i < Math.min(INVENTORY_SIZE, data.length); i++) {
        const s = data[i];
        if (s && s.id && s.count > 0) {
          const next = { id: s.id, count: s.count };
          if (typeof s.durability === 'number') next.durability = s.durability;
          this.slots[i] = next;
        }
      }
    }
    this._notify();
  }
}
