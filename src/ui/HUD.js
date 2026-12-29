import { ItemRegistry } from '../inventory/ItemRegistry.js';
import { HOTBAR_SIZE } from '../inventory/Inventory.js';

export class HUD {
  constructor(root, game) {
    this.root = root;
    this.game = game;

    this.el = document.createElement('div');
    this.el.id = 'hud';
    this.el.className = 'hidden';
    this.el.innerHTML = `
      <div class="water-tint hidden" id="hud-water"></div>
      <div class="sleep-overlay hidden" id="hud-sleep-overlay" style="opacity:0"></div>
      <div class="damage-flash" id="hud-damage"></div>
      <div class="crosshair" id="hud-crosshair"></div>
      <div class="interact-prompt hidden" id="hud-interact-prompt"></div>
      <div class="sleep-indicator hidden" id="hud-sleep-indicator">
        <div class="sleep-zzz" aria-hidden="true"><span>Z</span><span>z</span><span>z</span></div>
        <div class="sleep-title" id="hud-sleep-title">Sleeping...</div>
        <div class="sleep-hint" id="hud-sleep-hint">Press <span class="kbd">E</span> or <span class="kbd">Esc</span> to Wake Up</div>
      </div>
      <div class="mining-bar-wrap hidden" id="hud-mining">
        <div class="mining-bar-fill" id="hud-mining-fill" style="width:0%"></div>
      </div>
      <div class="lock-banner hidden" id="hud-lock-banner">Click to resume mouse look</div>
      <div class="hud-top-left">
        <div class="hud-chip" id="hud-coords">XYZ: 0 / 0 / 0</div>
        <div class="hud-chip" id="hud-biome">Biome: Plains</div>
        <div class="hud-chip" id="hud-fps">FPS: 60</div>
      </div>
      <div class="hud-top-right">
        <div class="hud-chip" id="hud-time">Day 1 · 06:00</div>
        <div class="hud-chip" id="hud-mode">Survival</div>
        <div class="hud-quick-actions">
          <button type="button" class="hud-action-btn" id="hud-btn-backpack" title="Inventory / Backpack (Tab)" aria-label="Inventory / Backpack (Tab)">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>
              <rect x="4" y="6" width="16" height="14" rx="3"/>
              <path d="M4 12h16"/>
              <path d="M10 12v2h4v-2"/>
            </svg>
            <span class="hud-action-key">Tab</span>
          </button>
          <button type="button" class="hud-action-btn" id="hud-btn-camera" title="Change Camera Perspective (P)" aria-label="Change Camera Perspective (P)">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/>
              <circle cx="12" cy="13" r="3.5"/>
            </svg>
            <span class="hud-action-key">P</span>
          </button>
        </div>
      </div>
      <div class="hud-bottom">
        <div class="item-label" id="hud-item-name"></div>
        <div class="oxygen-bar hidden" id="hud-oxygen" aria-label="Oxygen"></div>
        <div class="status-bars" id="hud-survival-bars">
          <div class="bar-group">
            <div class="bar-label"><span style="color:#fca5a5">HEALTH</span><span id="hud-hp-text">20/20</span></div>
            <div class="bar-track"><div class="bar-fill bar-health" id="hud-hp-fill" style="width:100%"></div></div>
          </div>
          <div class="bar-group">
            <div class="bar-label"><span style="color:#fcd34d">HUNGER</span><span id="hud-food-text">20/20</span></div>
            <div class="bar-track"><div class="bar-fill bar-hunger" id="hud-food-fill" style="width:100%"></div></div>
          </div>
        </div>
        <div class="xp-wrap" id="hud-xp-wrap">
          <div class="xp-fill" id="hud-xp-fill" style="width:0%"></div>
          <div class="xp-level" id="hud-xp-lvl">0</div>
        </div>
        <div class="hotbar" id="hud-hotbar"></div>
      </div>
    `;
    this.root.appendChild(this.el);

    this.waterEl = this.el.querySelector('#hud-water');
    this.sleepOverlayEl = this.el.querySelector('#hud-sleep-overlay');
    this.crosshairEl = this.el.querySelector('#hud-crosshair');
    this.interactPromptEl = this.el.querySelector('#hud-interact-prompt');
    this.sleepIndicatorEl = this.el.querySelector('#hud-sleep-indicator');
    this.sleepTitleEl = this.el.querySelector('#hud-sleep-title');
    this.sleepHintEl = this.el.querySelector('#hud-sleep-hint');
    this.damageEl = this.el.querySelector('#hud-damage');
    this.miningEl = this.el.querySelector('#hud-mining');
    this.miningFill = this.el.querySelector('#hud-mining-fill');
    this.lockBanner = this.el.querySelector('#hud-lock-banner');
    this.coordsEl = this.el.querySelector('#hud-coords');
    this.biomeEl = this.el.querySelector('#hud-biome');
    this.fpsEl = this.el.querySelector('#hud-fps');
    this.timeEl = this.el.querySelector('#hud-time');
    this.modeEl = this.el.querySelector('#hud-mode');
    this.backpackBtn = this.el.querySelector('#hud-btn-backpack');
    this.cameraBtn = this.el.querySelector('#hud-btn-camera');
    this.itemNameEl = this.el.querySelector('#hud-item-name');

    const isolate = (e) => {
      e.stopPropagation();
    };
    for (const btn of [this.backpackBtn, this.cameraBtn]) {
      btn.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); });
      btn.addEventListener('mouseup', isolate);
      btn.addEventListener('pointerdown', isolate);
      btn.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
    }
    this.backpackBtn.onclick = (e) => {
      e.stopPropagation();
      e.currentTarget.blur();
      this.game.audio.unlock();
      this.game.audio.playUI();
      this.game.toggleBackpack();
    };
    this.cameraBtn.onclick = (e) => {
      e.stopPropagation();
      e.currentTarget.blur();
      this.game.audio.unlock();
      this.game.audio.playUI();
      this.game.cycleCameraPerspective();
    };
    this.oxygenEl = this.el.querySelector('#hud-oxygen');
    this.survivalBarsEl = this.el.querySelector('#hud-survival-bars');
    this.hpText = this.el.querySelector('#hud-hp-text');
    this.hpFill = this.el.querySelector('#hud-hp-fill');
    this.foodText = this.el.querySelector('#hud-food-text');
    this.foodFill = this.el.querySelector('#hud-food-fill');
    this.xpWrap = this.el.querySelector('#hud-xp-wrap');
    this.xpFill = this.el.querySelector('#hud-xp-fill');
    this.xpLvl = this.el.querySelector('#hud-xp-lvl');
    this.hotbarEl = this.el.querySelector('#hud-hotbar');

    this.lockBanner.onclick = () => {
      this.game.audio.unlock();
      this.game.input.requestPointerLock();
    };

    this.slotEls = [];
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const s = document.createElement('div');
      s.className = 'slot';
      s.style.pointerEvents = 'auto';
      s.innerHTML = `<span class="slot-key">${i + 1}</span>`;
      s.onclick = () => {
        if (this.game.state === 'playing' && this.game.player) {
          this.game.player.hotbar.select(i);
        }
      };
      this.hotbarEl.appendChild(s);
      this.slotEls.push(s);
    }

    this._damageTimer = 0;
  }

  show() {
    this.el.classList.remove('hidden');
  }

  hide() {
    this.el.classList.add('hidden');
  }

  flashDamage() {
    this._damageTimer = 0.3;
    this.damageEl.classList.add('active');
  }

  clearStatusOverlays() {
    this._damageTimer = 0;
    this.damageEl.classList.remove('active');
    this.waterEl.classList.add('hidden');
    this.sleepOverlayEl.classList.add('hidden');
    this.sleepOverlayEl.style.opacity = '0';
    this.interactPromptEl.classList.add('hidden');
    this.sleepIndicatorEl.classList.add('hidden');
    this.crosshairEl.classList.remove('hidden');
    this.oxygenEl.classList.add('hidden');
    this.miningEl.classList.add('hidden');
  }

  setLockBanner(visible) {
    this.lockBanner.classList.toggle('hidden', !visible);
  }

  refreshHotbar() {
    const inv = this.game.player.inventory;
    const sel = this.game.player.hotbar.selectedIndex;
    const isCreative = this.game.gameMode === 'creative';
    const tex = this.game.textures;

    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const el = this.slotEls[i];
      el.classList.toggle('selected', i === sel);
      const stack = inv.getSlot(i);
      const keySpan = `<span class="slot-key">${i + 1}</span>`;
      if (stack) {
        const icon = tex.getIcon(stack.id);
        const cnt = isCreative ? '∞' : (stack.count > 1 ? stack.count : '');
        let durBar = '';
        const def = ItemRegistry.get(stack.id);
        if (!isCreative && def?.maxDurability && typeof stack.durability === 'number' && stack.durability < def.maxDurability) {
          const pct = Math.max(0, Math.min(100, (stack.durability / def.maxDurability) * 100));
          const col = pct > 50 ? '#34d399' : (pct > 25 ? '#f59e0b' : '#f05a5a');
          durBar = `<div style="position:absolute;left:4px;right:4px;bottom:3px;height:3px;background:rgba(0,0,0,0.65);border-radius:2px;"><div style="width:${pct}%;height:100%;background:${col};border-radius:2px;"></div></div>`;
        }
        el.innerHTML = `${keySpan}<img src="${icon}" alt="" /><span class="slot-count">${cnt}</span>${durBar}`;
      } else {
        el.innerHTML = keySpan;
      }
    }

    const active = inv.getSlot(sel);
    this.itemNameEl.textContent = active ? ItemRegistry.getName(active.id) : '';
  }

  update(dt) {
    const { player, world, blockInteraction, settings, loop, chunkManager } = this.game;
    const isCreative = this.game.gameMode === 'creative';

    if (this._damageTimer > 0) {
      this._damageTimer -= dt;
      if (this._damageTimer <= 0) this.damageEl.classList.remove('active');
    }

    this.waterEl.classList.toggle('hidden', !player.headUnderwater);

    const x = Math.floor(player.position.x);
    const y = Math.floor(player.position.y);
    const z = Math.floor(player.position.z);
    this.coordsEl.textContent = `XYZ: ${x} / ${y} / ${z}`;

    const biome = world.getBiome(x, z);
    this.biomeEl.textContent = `Biome: ${biome[0].toUpperCase() + biome.slice(1)}`;

    this.fpsEl.classList.toggle('hidden', !settings.showFps);
    if (settings.showFps) {
      const st = chunkManager ? chunkManager.getStats() : { loaded: 0 };
      this.fpsEl.textContent = `FPS: ${loop.fps} · Chunks: ${st.loaded}`;
    }

    // Format time of day (0.25 = 06:00 sunrise, 0.5 = 12:00 noon)
    const hoursFloat = (world.timeOfDay * 24) % 24;
    const hh = String(Math.floor(hoursFloat)).padStart(2, '0');
    const mm = String(Math.floor((hoursFloat % 1) * 60)).padStart(2, '0');
    const icon = world.isNight() ? '🌙' : '☀';
    const wTag = world.weather === 'rain' ? (biome === 'snow' ? ' · ❄ Snow' : ' · 🌧 Rain') : '';
    this.timeEl.textContent = `${icon} Day ${world.dayCount} · ${hh}:${mm}${wTag}`;
    this.modeEl.textContent = isCreative
      ? `Creative${player.flying ? ' · Flying' : ''}`
      : `Survival · ${this.game.difficulty[0].toUpperCase() + this.game.difficulty.slice(1)}`;

    // Sync active visual states on Backpack (Tab) & Camera (P) HUD buttons
    this.backpackBtn.classList.toggle('active', this.game.state === 'inventory');
    this.cameraBtn.classList.toggle('active', this.game.cameraController.perspectiveMode !== 0);

    // Health / Hunger / XP bars
    this.survivalBarsEl.classList.toggle('hidden', isCreative);
    this.xpWrap.classList.toggle('hidden', isCreative);
    if (!isCreative) {
      const hp = Math.ceil(player.health.health);
      this.hpText.textContent = `${hp}/${player.health.maxHealth}`;
      this.hpFill.style.width = `${(player.health.health / player.health.maxHealth) * 100}%`;

      const fd = Math.ceil(player.hunger.hunger);
      this.foodText.textContent = `${fd}/${player.hunger.maxHunger}`;
      this.foodFill.style.width = `${(player.hunger.hunger / player.hunger.maxHunger) * 100}%`;

      this.xpFill.style.width = `${player.getXpProgress() * 100}%`;
      this.xpLvl.textContent = String(player.level);

      // Oxygen bubbles (visible when head is underwater or recovering breath)
      const ox = player.oxygen;
      const showOx = player.headUnderwater || ox.oxygen < ox.maxOxygen - 0.05;
      this.oxygenEl.classList.toggle('hidden', !showOx);
      if (showOx) {
        const total = 10;
        const full = ox.getBubbleCount(total);
        const low = full <= 3;
        const oxKey = `${full}:${low}`;
        if (this._lastOxygenKey !== oxKey) {
          this._lastOxygenKey = oxKey;
          let html = `<span class="oxygen-label ${low ? 'danger' : ''}">${full === 0 ? 'DROWNING' : 'OXYGEN'}</span>`;
          for (let i = 0; i < total; i++) {
            html += `<span class="bubble ${i < full ? 'full' : 'empty'} ${low && i < full ? 'low' : ''}"></span>`;
          }
          this.oxygenEl.innerHTML = html;
        }
      } else {
        this._lastOxygenKey = '';
      }
    } else {
      this.oxygenEl.classList.add('hidden');
    }

    // Bed sleep overlay, indicator & interaction prompt
    const sleep = this.game.sleepSystem;
    if (sleep && sleep.isActive) {
      this.crosshairEl.classList.add('hidden');
      this.interactPromptEl.classList.add('hidden');
      this.sleepOverlayEl.classList.remove('hidden');
      this.sleepOverlayEl.style.opacity = String(Math.max(0, Math.min(0.92, sleep.fade)));
      this.sleepIndicatorEl.classList.remove('hidden');
      if (sleep.phase === 'entering') {
        this.sleepTitleEl.textContent = 'Getting into bed...';
        this.sleepHintEl.innerHTML = 'Settling in...';
      } else if (sleep.phase === 'waking') {
        this.sleepTitleEl.textContent = 'Waking up...';
        this.sleepHintEl.innerHTML = '';
      } else {
        this.sleepTitleEl.textContent = sleep.isSkippingNight ? 'Skipping night...' : (sleep.morningReached ? 'Good morning' : 'Sleeping...');
        this.sleepHintEl.innerHTML = 'Press <span class="kbd">E</span> or <span class="kbd">Esc</span> to Wake Up';
      }
    } else {
      this.crosshairEl.classList.remove('hidden');
      this.sleepOverlayEl.classList.add('hidden');
      this.sleepOverlayEl.style.opacity = '0';
      this.sleepIndicatorEl.classList.add('hidden');

      const prompt = sleep?.prompt;
      if (prompt && this.game.state === 'playing') {
        this.interactPromptEl.classList.remove('hidden');
        this.interactPromptEl.classList.toggle('blocked', !!prompt.blocked);
        this.interactPromptEl.textContent = prompt.text;
      } else {
        this.interactPromptEl.classList.add('hidden');
      }
    }

    // Mining progress
    const mp = blockInteraction.miningProgress;
    if (mp > 0.02 && mp < 1) {
      this.miningEl.classList.remove('hidden');
      this.miningFill.style.width = `${Math.min(100, mp * 100)}%`;
    } else {
      this.miningEl.classList.add('hidden');
    }
  }
}
