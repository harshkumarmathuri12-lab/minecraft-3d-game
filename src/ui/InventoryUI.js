import { ItemRegistry } from '../inventory/ItemRegistry.js';
import { RECIPES } from '../crafting/RecipeRegistry.js';
import { HOTBAR_SIZE, INVENTORY_SIZE } from '../inventory/Inventory.js';

export class InventoryUI {
  constructor(root, game) {
    this.root = root;
    this.game = game;

    this.el = document.createElement('div');
    this.el.className = 'screen overlay-backdrop hidden';
    this.root.appendChild(this.el);

    this.cursorEl = document.createElement('div');
    this.cursorEl.className = 'cursor-stack hidden';
    this.root.appendChild(this.cursorEl);

    this.tooltipEl = document.createElement('div');
    this.tooltipEl.className = 'tooltip hidden';
    this.root.appendChild(this.tooltipEl);

    this.isOpen = false;
    this.mode = 'inventory'; // 'inventory' | 'crafting3x3' | 'furnace' | 'chest' | 'creative'
    this.activeFurnacePos = null;
    this.cursorStack = null;
    this.craftGrid = new Array(9).fill(null);
    this.creativeFilter = '';
    this.creativeCategory = 'all';

    window.addEventListener('mousemove', (e) => {
      if (!this.isOpen) return;
      this.cursorEl.style.left = `${e.clientX}px`;
      this.cursorEl.style.top = `${e.clientY}px`;
      this.tooltipEl.style.left = `${e.clientX + 14}px`;
      this.tooltipEl.style.top = `${e.clientY + 14}px`;
    });
  }

  open(mode = null, furnacePos = null) {
    this.isOpen = true;
    const isCreative = this.game.gameMode === 'creative';
    if (mode) this.mode = mode;
    else this.mode = isCreative ? 'creative' : 'inventory';
    this.activeFurnacePos = furnacePos;
    this.el.classList.remove('hidden');
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    // Return crafting grid items and held cursor item safely back into inventory
    if (this.cursorStack) {
      this.game.player.inventory.addItem(this.cursorStack.id, this.cursorStack.count);
      this.cursorStack = null;
    }
    for (let i = 0; i < this.craftGrid.length; i++) {
      if (this.craftGrid[i]) {
        this.game.player.inventory.addItem(this.craftGrid[i].id, this.craftGrid[i].count);
        this.craftGrid[i] = null;
      }
    }
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.cursorEl.classList.add('hidden');
    this.tooltipEl.classList.add('hidden');
    this.activeFurnacePos = null;
  }

  _updateCursor() {
    if (this.cursorStack && this.cursorStack.count > 0) {
      const icon = this.game.textures.getIcon(this.cursorStack.id);
      this.cursorEl.innerHTML = `<img src="${icon}" alt="" /><span class="slot-count">${this.cursorStack.count > 1 ? this.cursorStack.count : ''}</span>`;
      this.cursorEl.classList.remove('hidden');
    } else {
      this.cursorEl.classList.add('hidden');
    }
  }

  render() {
    if (!this.isOpen) return;
    const is3x3 = this.mode === 'crafting3x3';
    const isFurnace = this.mode === 'furnace';
    const isChest = this.mode === 'chest';
    const isCreative = this.game.gameMode === 'creative';
    const showCreative = this.mode === 'creative';
    const title = isChest ? 'Chest Storage' : (isFurnace ? 'Furnace' : (is3x3 ? 'Crafting Table (3×3)' : (showCreative ? 'Creative Catalog' : 'Inventory & Crafting')));

    const tabsHtml = isCreative ? `
      <div style="display:flex; gap:6px;">
        <button class="btn btn-sm ${this.mode === 'creative' ? 'btn-primary' : ''}" data-tab="creative">Blocks &amp; Items</button>
        <button class="btn btn-sm ${this.mode === 'crafting3x3' ? 'btn-primary' : ''}" data-tab="crafting3x3">Crafting</button>
      </div>
    ` : '';

    let topStationHtml = '';
    if (showCreative) {
      topStationHtml = this._buildCreativeHtml();
    } else if (isFurnace) {
      topStationHtml = this._buildFurnaceHtml();
    } else if (isChest) {
      topStationHtml = `<div><div class="inv-section-label">Chest Contents (27 slots)</div><div class="inv-grid-9" id="chest-grid"></div></div>`;
    } else {
      topStationHtml = this._buildCraftingHtml(is3x3 ? 3 : 2);
    }

    const recipeBookHtml = (!showCreative && !isFurnace && !isChest) ? this._buildRecipeBookHtml(is3x3) : '';
    const ownedCount = this.game.player.inventory.slots.filter((s) => s && s.count > 0).length;

    this.el.innerHTML = `
      <div class="panel inv-panel" id="inv-card">
        <div class="panel-header" style="margin-bottom:4px;">
          <div style="display:flex; align-items:center; gap:14px;">
            <h2 class="panel-title">${title}</h2>
            ${tabsHtml}
          </div>
          <button class="btn btn-ghost btn-sm" data-close="1">Close (Tab / Esc)</button>
        </div>

        <div class="inv-layout ${recipeBookHtml ? '' : 'single'}">
          <div class="inv-main-col">
            ${topStationHtml}
            <div>
              <div class="inv-section-label">Backpack (${ownedCount} / ${INVENTORY_SIZE} slots used)</div>
              <div class="inv-grid-9" id="inv-main-grid"></div>
            </div>
            <div>
              <div class="inv-section-label">Hotbar (1–9)</div>
              <div class="inv-grid-9" id="inv-hotbar-grid"></div>
            </div>
          </div>
          ${recipeBookHtml}
        </div>
        <div style="font-size:0.75rem; color:var(--text-dim);">
          Left-click: Pick / Place / Swap · Right-click: Split / Place 1 · Shift-click: Quick-move · Drop outside to toss
        </div>
      </div>
    `;

    this.el.querySelector('[data-close]').onclick = () => this.game.resume();
    this.el.querySelectorAll('[data-tab]').forEach((b) => {
      b.onclick = () => {
        this.mode = b.dataset.tab;
        this.render();
      };
    });

    // Drop held stack if user clicks backdrop outside card
    this.el.onclick = (e) => {
      if (e.target === this.el && this.cursorStack) {
        const p = this.game.player.position;
        const dir = this.game.cameraController.getForwardDirection();
        this.game.spawnDroppedItem(this.cursorStack.id, this.cursorStack.count, p.x + dir.x, p.y + 1.3, p.z + dir.z, dir.x * 3, 2, dir.z * 3);
        this.cursorStack = null;
        this._updateCursor();
      }
    };

    // Populate main backpack (9..35)
    const mainGrid = this.el.querySelector('#inv-main-grid');
    for (let i = HOTBAR_SIZE; i < INVENTORY_SIZE; i++) {
      mainGrid.appendChild(this._makeInvSlot(i));
    }

    // Populate hotbar (0..8)
    const hotbarGrid = this.el.querySelector('#inv-hotbar-grid');
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      hotbarGrid.appendChild(this._makeInvSlot(i));
    }

    // Wire station handlers
    if (showCreative) this._wireCreative();
    else if (isFurnace) this._wireFurnace();
    else if (isChest) this._wireChest();
    else this._wireCrafting(is3x3 ? 3 : 2);

    this._updateCursor();
  }

  _bindTooltip(el, itemId) {
    el.onmouseenter = () => {
      if (!itemId) return;
      const it = ItemRegistry.get(itemId);
      if (!it) return;
      let extra = '';
      if (it.food) extra = ` · +${it.food} Food`;
      else if (it.toolType) extra = ` · ${it.damage} DMG`;
      else if (it.fuelTime) extra = ` · Fuel ${it.fuelTime}s`;
      this.tooltipEl.textContent = `${it.name}${extra}`;
      this.tooltipEl.classList.remove('hidden');
    };
    el.onmouseleave = () => this.tooltipEl.classList.add('hidden');
  }

  _slotHtml(stack) {
    if (!stack) return '';
    const icon = this.game.textures.getIcon(stack.id);
    const def = ItemRegistry.get(stack.id);
    let durBar = '';
    if (def?.maxDurability && typeof stack.durability === 'number' && stack.durability < def.maxDurability) {
      const pct = Math.max(0, Math.min(100, (stack.durability / def.maxDurability) * 100));
      const col = pct > 50 ? '#34d399' : (pct > 25 ? '#f59e0b' : '#f05a5a');
      durBar = `<div style="position:absolute;left:4px;right:4px;bottom:3px;height:3px;background:rgba(0,0,0,0.65);border-radius:2px;"><div style="width:${pct}%;height:100%;background:${col};border-radius:2px;"></div></div>`;
    }
    return `<img src="${icon}" alt="" /><span class="slot-count">${stack.count > 1 ? stack.count : ''}</span>${durBar}`;
  }

  _interactWithRef(getStack, setStack, button) {
    const cur = getStack();
    const held = this.cursorStack;

    if (button === 0) {
      if (!held && cur) {
        this.cursorStack = { ...cur };
        setStack(null);
      } else if (held && !cur) {
        setStack({ ...held });
        this.cursorStack = null;
      } else if (held && cur) {
        if (held.id === cur.id) {
          const max = ItemRegistry.getStackSize(cur.id);
          const take = Math.min(max - cur.count, held.count);
          if (take > 0) {
            setStack({ id: cur.id, count: cur.count + take });
            held.count -= take;
            if (held.count <= 0) this.cursorStack = null;
          }
        } else {
          setStack({ ...held });
          this.cursorStack = { ...cur };
        }
      }
    } else if (button === 2) {
      if (!held && cur) {
        const half = Math.ceil(cur.count / 2);
        this.cursorStack = { id: cur.id, count: half };
        const left = cur.count - half;
        setStack(left > 0 ? { id: cur.id, count: left } : null);
      } else if (held) {
        if (!cur) {
          setStack({ id: held.id, count: 1 });
          held.count -= 1;
          if (held.count <= 0) this.cursorStack = null;
        } else if (cur.id === held.id && cur.count < ItemRegistry.getStackSize(cur.id)) {
          setStack({ id: cur.id, count: cur.count + 1 });
          held.count -= 1;
          if (held.count <= 0) this.cursorStack = null;
        }
      }
    }
    this.game.audio.playUI();
    this.render();
  }

  _makeInvSlot(index) {
    const inv = this.game.player.inventory;
    const stack = inv.getSlot(index);
    const el = document.createElement('div');
    el.className = 'slot';
    if (index === this.game.player.hotbar.selectedIndex) el.classList.add('selected');
    el.innerHTML = this._slotHtml(stack);
    this._bindTooltip(el, stack?.id);

    el.oncontextmenu = (e) => e.preventDefault();
    el.onmousedown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.shiftKey && stack) {
        // Quick-move between hotbar and backpack
        const targetStart = index < HOTBAR_SIZE ? HOTBAR_SIZE : 0;
        const targetEnd = index < HOTBAR_SIZE ? INVENTORY_SIZE : HOTBAR_SIZE;
        let left = stack.count;
        const max = ItemRegistry.getStackSize(stack.id);
        for (let i = targetStart; i < targetEnd && left > 0; i++) {
          const t = inv.getSlot(i);
          if (t && t.id === stack.id && t.count < max) {
            const take = Math.min(max - t.count, left);
            inv.setSlot(i, { id: t.id, count: t.count + take });
            left -= take;
          }
        }
        for (let i = targetStart; i < targetEnd && left > 0; i++) {
          if (!inv.getSlot(i)) {
            const take = Math.min(max, left);
            inv.setSlot(i, { id: stack.id, count: take });
            left -= take;
          }
        }
        inv.setSlot(index, left > 0 ? { id: stack.id, count: left } : null);
        this.game.audio.playUI();
        this.render();
        return;
      }
      this._interactWithRef(
        () => inv.getSlot(index),
        (v) => inv.setSlot(index, v),
        e.button
      );
    };
    return el;
  }

  _buildCraftingHtml(size) {
    return `
      <div>
        <div class="inv-section-label">${size === 3 ? 'Crafting Table Grid (3×3)' : 'Player Crafting (2×2)'}</div>
        <div class="craft-station">
          <div class="craft-grid-${size}" id="craft-grid"></div>
          <div class="craft-arrow">→</div>
          <div class="slot slot-output" id="craft-output"></div>
        </div>
      </div>
    `;
  }

  _wireCrafting(size) {
    const gridEl = this.el.querySelector('#craft-grid');
    for (let i = 0; i < size * size; i++) {
      const slot = this.craftGrid[i];
      const el = document.createElement('div');
      el.className = 'slot';
      el.innerHTML = this._slotHtml(slot);
      this._bindTooltip(el, slot?.id);
      el.oncontextmenu = (e) => e.preventDefault();
      el.onmousedown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._interactWithRef(
          () => this.craftGrid[i],
          (v) => { this.craftGrid[i] = v; },
          e.button
        );
      };
      gridEl.appendChild(el);
    }

    const activeSlice = this.craftGrid.slice(0, size * size);
    const match = this.game.crafting.matchGrid(activeSlice, size);
    const outEl = this.el.querySelector('#craft-output');
    if (match) {
      outEl.innerHTML = this._slotHtml(match.output);
      this._bindTooltip(outEl, match.output.id);
      outEl.onmousedown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!this.cursorStack) {
          this.cursorStack = { ...match.output };
        } else if (this.cursorStack.id === match.output.id && this.cursorStack.count + match.output.count <= ItemRegistry.getStackSize(match.output.id)) {
          this.cursorStack.count += match.output.count;
        } else {
          return;
        }
        this.game.crafting.consumeIngredients(this.craftGrid);
        this.game.audio.playCraft();
        this.game.player.addXp(1);
        this.render();
      };
    }

    // Wire quick-craft recipe book
    this.el.querySelectorAll('[data-recipe-id]').forEach((btn) => {
      btn.onclick = () => {
        const rec = RECIPES.find((r) => r.id === btn.dataset.recipeId);
        if (!rec) return;
        const canMat = this.game.crafting.canCraftFromInventory(rec, this.game.player.inventory, size === 3);
        if (!canMat) {
          this.game.ui.toast('Missing ingredients', 1100);
          return;
        }
        if (this.game.crafting.craftFromInventory(rec, this.game.player.inventory, size === 3)) {
          this.game.audio.playCraft();
          this.game.player.addXp(1);
          this.render();
        } else {
          this.game.ui.toast('Inventory full!', 1300);
        }
      };
    });
  }

  _buildRecipeBookHtml(is3x3) {
    const needsTable = (rec) => rec.pattern && (rec.pattern.length > 2 || rec.pattern[0].length > 2);
    const sorted = [...RECIPES].sort((a, b) => {
      const aNeed = !is3x3 && needsTable(a) ? 1 : 0;
      const bNeed = !is3x3 && needsTable(b) ? 1 : 0;
      if (aNeed !== bNeed) return aNeed - bNeed;
      const aCan = this.game.crafting.canCraftFromInventory(a, this.game.player.inventory, is3x3) ? 0 : 1;
      const bCan = this.game.crafting.canCraftFromInventory(b, this.game.player.inventory, is3x3) ? 0 : 1;
      return aCan - bCan;
    });

    const items = sorted.map((rec) => {
      const locked = !is3x3 && needsTable(rec);
      const can = !locked && this.game.crafting.canCraftFromInventory(rec, this.game.player.inventory, is3x3);
      const ings = this.game.crafting.getRecipeIngredients(rec)
        .map((i) => `${i.count}× ${ItemRegistry.getName(i.id)}`)
        .join(', ');
      const icon = this.game.textures.getIcon(rec.output.id);
      return `
        <div class="recipe-item ${can ? 'craftable' : ''} ${locked ? 'locked' : ''}" data-recipe-id="${rec.id}" title="${locked ? 'Use a Crafting Table for this 3×3 recipe' : 'Click to craft'}">
          <div class="recipe-left">
            <img src="${icon}" alt="" />
            <div style="min-width:0;">
              <div class="recipe-name">${rec.output.count > 1 ? rec.output.count + '× ' : ''}${rec.name}</div>
              <div class="recipe-sub">${ings}</div>
            </div>
          </div>
          ${locked ? '<span class="badge-3x3">3×3</span>' : ''}
        </div>
      `;
    }).join('');
    return `
      <div>
        <div class="inv-section-label">Quick Craft (${is3x3 ? '3×3' : '2×2'})</div>
        <div class="recipe-book">${items}</div>
      </div>
    `;
  }

  _buildFurnaceHtml() {
    const f = this.activeFurnacePos
      ? this.game.world.getOrCreateFurnace(this.activeFurnacePos.x, this.activeFurnacePos.y, this.activeFurnacePos.z)
      : { input: null, fuel: null, output: null, progress: 0, burnLeft: 0, burnMax: 1 };
    const progPct = Math.round(Math.min(1, f.progress || 0) * 100);
    const burnPct = f.burnMax > 0 ? Math.round(Math.min(1, f.burnLeft / f.burnMax) * 100) : 0;

    return `
      <div>
        <div class="inv-section-label">Smelting (Coal / Wood as fuel)</div>
        <div class="craft-station" style="justify-content:center; gap:24px;">
          <div style="display:flex; flex-direction:column; gap:8px; align-items:center;">
            <span class="recipe-sub">Ore / Raw</span>
            <div class="slot" id="furn-input"></div>
            <span class="recipe-sub">Fuel (${burnPct}%)</span>
            <div class="slot" id="furn-fuel"></div>
          </div>
          <div class="furnace-meter">
            <div style="font-size:1.3rem;">🔥</div>
            <div class="furnace-bar"><div class="furnace-bar-fill" style="width:${progPct}%"></div></div>
            <span>${progPct}%</span>
          </div>
          <div style="display:flex; flex-direction:column; gap:6px; align-items:center;">
            <span class="recipe-sub">Output</span>
            <div class="slot slot-output" id="furn-output"></div>
          </div>
        </div>
      </div>
    `;
  }

  _wireFurnace() {
    if (!this.activeFurnacePos) return;
    const f = this.game.world.getOrCreateFurnace(this.activeFurnacePos.x, this.activeFurnacePos.y, this.activeFurnacePos.z);

    const bind = (id, key, takeOnly = false) => {
      const el = this.el.querySelector(id);
      const stack = f[key];
      el.innerHTML = this._slotHtml(stack);
      this._bindTooltip(el, stack?.id);
      el.oncontextmenu = (e) => e.preventDefault();
      el.onmousedown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (takeOnly && this.cursorStack && (!stack || this.cursorStack.id !== stack.id)) return;
        this._interactWithRef(
          () => f[key],
          (v) => { f[key] = v; },
          e.button
        );
      };
    };

    bind('#furn-input', 'input');
    bind('#furn-fuel', 'fuel');
    bind('#furn-output', 'output', true);
  }

  updateFurnaceProgress() {
    if (!this.isOpen || this.mode !== 'furnace' || !this.activeFurnacePos) return;
    const f = this.game.world.getOrCreateFurnace(this.activeFurnacePos.x, this.activeFurnacePos.y, this.activeFurnacePos.z);
    const progPct = Math.round(Math.min(1, f.progress || 0) * 100);
    const burnPct = f.burnMax > 0 ? Math.round(Math.min(1, f.burnLeft / f.burnMax) * 100) : 0;
    const bar = this.el.querySelector('.furnace-bar-fill');
    if (bar) bar.style.width = `${progPct}%`;
    const pctSpan = this.el.querySelector('.furnace-meter span');
    if (pctSpan) pctSpan.textContent = `${progPct}%`;
    const fuelLabel = this.el.querySelectorAll('.craft-station .recipe-sub')[1];
    if (fuelLabel) fuelLabel.textContent = `Fuel (${burnPct}%)`;
    const inEl = this.el.querySelector('#furn-input');
    const flEl = this.el.querySelector('#furn-fuel');
    const outEl = this.el.querySelector('#furn-output');
    if (inEl) inEl.innerHTML = this._slotHtml(f.input);
    if (flEl) flEl.innerHTML = this._slotHtml(f.fuel);
    if (outEl) outEl.innerHTML = this._slotHtml(f.output);
  }

  _wireChest() {
    const grid = this.el.querySelector('#chest-grid');
    if (!grid || !this.activeFurnacePos) return;
    const slots = this.game.world.getOrCreateChest(this.activeFurnacePos.x, this.activeFurnacePos.y, this.activeFurnacePos.z);
    for (let i = 0; i < 27; i++) {
      const stack = slots[i];
      const el = document.createElement('div');
      el.className = 'slot';
      el.innerHTML = this._slotHtml(stack);
      this._bindTooltip(el, stack?.id);
      el.oncontextmenu = (e) => e.preventDefault();
      el.onmousedown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._interactWithRef(
          () => slots[i],
          (v) => { slots[i] = v; },
          e.button
        );
      };
      grid.appendChild(el);
    }
  }

  _buildCreativeHtml() {
    return `
      <div>
        <div style="display:flex; gap:8px; margin-bottom:8px; flex-wrap:wrap; align-items:center;">
          <input class="input" id="creative-search" placeholder="Search items..." value="${this.creativeFilter}" style="max-width:200px; padding:6px 10px;" />
          ${['all', 'blocks', 'tools', 'weapons', 'materials', 'food'].map((cat) =>
            `<button class="btn btn-sm ${this.creativeCategory === cat ? 'btn-primary' : ''}" data-cat="${cat}">${cat[0].toUpperCase() + cat.slice(1)}</button>`
          ).join('')}
        </div>
        <div class="creative-grid" id="creative-grid"></div>
      </div>
    `;
  }

  _wireCreative() {
    const search = this.el.querySelector('#creative-search');
    search.oninput = () => {
      this.creativeFilter = search.value;
      this._fillCreativeGrid();
    };
    this.el.querySelectorAll('[data-cat]').forEach((b) => {
      b.onclick = () => {
        this.creativeCategory = b.dataset.cat;
        this.render();
      };
    });
    this._fillCreativeGrid();
  }

  _fillCreativeGrid() {
    const grid = this.el.querySelector('#creative-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const q = this.creativeFilter.trim().toLowerCase();
    for (const item of ItemRegistry.getAll()) {
      if (this.creativeCategory !== 'all' && item.category !== this.creativeCategory) continue;
      if (q && !item.name.toLowerCase().includes(q)) continue;
      const el = document.createElement('div');
      el.className = 'slot';
      el.innerHTML = `<img src="${this.game.textures.getIcon(item.id)}" alt="" />`;
      this._bindTooltip(el, item.id);
      el.onmousedown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const cnt = ItemRegistry.getStackSize(item.id);
        this.cursorStack = { id: item.id, count: e.button === 2 ? 1 : cnt };
        this.game.audio.playUI();
        this._updateCursor();
      };
      grid.appendChild(el);
    }
  }
}
