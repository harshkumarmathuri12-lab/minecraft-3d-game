import { HOTBAR_SIZE } from './Inventory.js';

export class Hotbar {
  constructor(inventory) {
    this.inventory = inventory;
    this.selectedIndex = 0;
    this.onSelect = null;
  }

  select(index) {
    const wrapped = ((index % HOTBAR_SIZE) + HOTBAR_SIZE) % HOTBAR_SIZE;
    if (wrapped !== this.selectedIndex) {
      this.selectedIndex = wrapped;
      if (this.onSelect) this.onSelect(wrapped);
    }
  }

  scroll(delta) {
    if (delta === 0) return;
    this.select(this.selectedIndex + Math.sign(delta));
  }

  getSelectedStack() {
    return this.inventory.getSlot(this.selectedIndex);
  }

  getSelectedItemId() {
    const s = this.getSelectedStack();
    return s ? s.id : null;
  }
}
