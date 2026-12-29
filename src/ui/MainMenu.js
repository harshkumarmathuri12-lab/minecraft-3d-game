const LOGO_SVG = `
<svg class="logo-mark" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <polygon points="32,4 58,19 32,34 6,19" fill="#5fb450"/>
  <polygon points="32,4 58,19 32,34 6,19" stroke="#d9f5a8" stroke-width="1.5" stroke-linejoin="round"/>
  <polygon points="6,19 32,34 32,60 6,45" fill="#7c5636"/>
  <polygon points="58,19 32,34 32,60 58,45" fill="#5a6069"/>
  <polygon points="32,20 42,26 32,32 22,26" fill="#f5b942"/>
  <polygon points="44,34 50,37 44,44 38,40" fill="#53e8f0"/>
</svg>`;

export class MainMenu {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'screen menu-backdrop';
    this.root.appendChild(this.el);
    this.view = 'home';
  }

  async show(view = 'home') {
    this.view = view;
    this.el.classList.remove('hidden');
    if (view === 'home') this._renderHome();
    else if (view === 'create') this._renderCreate();
    else if (view === 'load') await this._renderLoad();
    else if (view === 'controls') this._renderControls();
    else if (view === 'credits') this._renderCredits();
  }

  hide() {
    this.el.classList.add('hidden');
  }

  _renderHome() {
    this.el.innerHTML = `
      <div class="main-menu-card">
        ${LOGO_SVG}
        <h1 class="game-title">TERRAFORGE</h1>
        <p class="game-subtitle">Voxel Sandbox Survival</p>
        <div class="menu-actions">
          <button class="btn btn-primary" data-action="quick-play">Play World</button>
          <button class="btn" data-action="create">Create New World</button>
          <button class="btn" data-action="load">Load Existing World</button>
          <div class="menu-row">
            <button class="btn" data-action="settings">Settings</button>
            <button class="btn" data-action="controls">Controls</button>
          </div>
          <button class="btn btn-ghost btn-sm" data-action="credits">Credits & Architecture</button>
        </div>
        <div class="menu-footer">Three.js · Web Workers · IndexedDB · Web Audio</div>
      </div>
    `;

    this.el.querySelector('[data-action="quick-play"]').onclick = () => {
      this.game.audio.unlock();
      this.game.audio.playUI();
      this.game.quickPlay();
    };
    this.el.querySelector('[data-action="create"]').onclick = () => {
      this.game.audio.unlock();
      this.game.audio.playUI();
      this.show('create');
    };
    this.el.querySelector('[data-action="load"]').onclick = () => {
      this.game.audio.unlock();
      this.game.audio.playUI();
      this.show('load');
    };
    this.el.querySelector('[data-action="settings"]').onclick = () => {
      this.game.audio.unlock();
      this.game.audio.playUI();
      this.game.ui.openSettings(() => this.show('home'));
    };
    this.el.querySelector('[data-action="controls"]').onclick = () => {
      this.game.audio.playUI();
      this.show('controls');
    };
    this.el.querySelector('[data-action="credits"]').onclick = () => {
      this.game.audio.playUI();
      this.show('credits');
    };
  }

  _renderCreate() {
    const randSeed = String(Math.floor(Math.random() * 999999));
    this.el.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Create New World</h2>
          <button class="btn btn-ghost btn-sm" data-action="back">Back</button>
        </div>
        <form class="form-grid" id="create-world-form">
          <div class="field">
            <label for="cw-name">World Name</label>
            <input class="input" id="cw-name" maxlength="32" value="New Frontier" required />
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="cw-mode">Game Mode</label>
              <select class="select" id="cw-mode">
                <option value="survival">Survival</option>
                <option value="creative">Creative (Fly &amp; Unlimited)</option>
              </select>
            </div>
            <div class="field">
              <label for="cw-diff">Difficulty</label>
              <select class="select" id="cw-diff">
                <option value="peaceful">Peaceful</option>
                <option value="easy">Easy</option>
                <option value="normal" selected>Normal</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="cw-seed">World Seed</label>
              <input class="input" id="cw-seed" maxlength="32" value="${randSeed}" placeholder="Leave blank for random" />
            </div>
            <div class="field">
              <label for="cw-type">Terrain Type</label>
              <select class="select" id="cw-type">
                <option value="standard">Standard Biomes</option>
                <option value="amplified">Amplified Mountains</option>
                <option value="flat">Flat Builder</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label>Generation Features</label>
            <div class="toggle-group">
              <label class="checkbox-label"><input type="checkbox" id="cw-caves" checked /> Underground Caves</label>
              <label class="checkbox-label"><input type="checkbox" id="cw-trees" checked /> Forests &amp; Trees</label>
              <label class="checkbox-label"><input type="checkbox" id="cw-ores" checked /> Mineral Ores</label>
            </div>
          </div>
          <div class="menu-row" style="margin-top:8px;">
            <button type="button" class="btn" data-action="back">Cancel</button>
            <button type="submit" class="btn btn-primary">Create &amp; Enter World</button>
          </div>
        </form>
      </div>
    `;

    this.el.querySelectorAll('[data-action="back"]').forEach((b) => {
      b.onclick = () => this.show('home');
    });
    this.el.querySelector('#create-world-form').onsubmit = (e) => {
      e.preventDefault();
      this.game.audio.unlock();
      this.game.audio.playUI();
      const name = this.el.querySelector('#cw-name').value.trim() || 'Untitled World';
      const gameMode = this.el.querySelector('#cw-mode').value;
      const difficulty = this.el.querySelector('#cw-diff').value;
      const seed = this.el.querySelector('#cw-seed').value.trim() || String(Date.now());
      const worldType = this.el.querySelector('#cw-type').value;
      const options = {
        worldType,
        caves: this.el.querySelector('#cw-caves').checked,
        trees: this.el.querySelector('#cw-trees').checked,
        ores: this.el.querySelector('#cw-ores').checked,
      };
      this.game.createWorld({ name, gameMode, difficulty, seed, options });
    };
  }

  async _renderLoad() {
    const worlds = await this.game.saveManager.listWorlds();
    const listHtml = worlds.length === 0
      ? `<p style="color:var(--text-dim); text-align:center; padding:24px 0;">No saved worlds yet. Create one to start your adventure!</p>`
      : worlds.map((w) => {
        const dt = w.lastPlayed ? new Date(w.lastPlayed).toLocaleString() : 'Never';
        const modeClass = w.gameMode === 'creative' ? 'badge badge-creative' : 'badge';
        return `
          <div class="world-card">
            <div class="world-card-info">
              <div class="world-card-name">${this._esc(w.name)}</div>
              <div class="world-card-meta">
                <span class="${modeClass}">${this._esc(w.gameMode || 'survival')}</span>
                <span>${this._esc(w.difficulty || 'normal')}</span> ·
                <span>Seed: ${this._esc(w.seed)}</span> ·
                <span>Day ${w.dayCount || 1}</span>
              </div>
              <div class="world-card-meta">Last played: ${this._esc(dt)}</div>
            </div>
            <div class="world-card-actions">
              <button class="btn btn-primary btn-sm" data-play="${this._esc(w.id)}">Play</button>
              <button class="btn btn-danger btn-sm" data-del="${this._esc(w.id)}">Delete</button>
            </div>
          </div>
        `;
      }).join('');

    this.el.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Saved Worlds</h2>
          <button class="btn btn-ghost btn-sm" data-action="back">Back</button>
        </div>
        <div class="world-list">${listHtml}</div>
        <div style="margin-top:16px; display:flex; justify-content:space-between;">
          <button class="btn" data-action="back">Back</button>
          <button class="btn btn-primary" data-action="new">Create New World</button>
        </div>
      </div>
    `;

    this.el.querySelectorAll('[data-action="back"]').forEach((b) => {
      b.onclick = () => this.show('home');
    });
    this.el.querySelector('[data-action="new"]').onclick = () => this.show('create');

    this.el.querySelectorAll('[data-play]').forEach((btn) => {
      btn.onclick = () => {
        this.game.audio.unlock();
        this.game.audio.playUI();
        this.game.loadWorldById(btn.dataset.play);
      };
    });
    this.el.querySelectorAll('[data-del]').forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.dataset.del;
        await this.game.saveManager.deleteWorld(id);
        this.game.ui.toast('World deleted');
        this.show('load');
      };
    });
  }

  _renderControls() {
    this.el.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Controls &amp; Help</h2>
          <button class="btn btn-ghost btn-sm" data-action="back">Back</button>
        </div>
        <div class="controls-grid">
          <div class="control-item"><span>Move</span><span class="kbd">W A S D</span></div>
          <div class="control-item"><span>Jump / Swim Up</span><span class="kbd">Space</span></div>
          <div class="control-item"><span>Sprint</span><span class="kbd">Shift</span></div>
          <div class="control-item"><span>Sneak / Crouch</span><span class="kbd">Ctrl</span></div>
          <div class="control-item"><span>Fly (Creative)</span><span class="kbd">2× Space / F</span></div>
          <div class="control-item"><span>Camera View (3-Mode)</span><span class="kbd">P / F5</span></div>
          <div class="control-item"><span>Mine / Attack</span><span class="kbd">Left Click</span></div>
          <div class="control-item"><span>Place / Sleep / Use</span><span class="kbd">Right Click</span></div>
          <div class="control-item"><span>Backpack / Inventory</span><span class="kbd">Tab / E</span></div>
          <div class="control-item"><span>Drop Item</span><span class="kbd">Q</span></div>
          <div class="control-item"><span>Hotbar Slot</span><span class="kbd">1 - 9 / Scroll</span></div>
          <div class="control-item"><span>Pause Menu</span><span class="kbd">Esc</span></div>
        </div>
        <p style="font-size:0.84rem; color:var(--text-dim); margin-top:16px; line-height:1.5;">
          <strong style="color:var(--text)">Tips:</strong> Craft a <strong>Bed</strong> (3 wool + 3 planks), place it, then press <span class="kbd">E</span> near it to sleep &amp; set spawn (press <span class="kbd">E</span> or <span class="kbd">Esc</span> to wake up).
          Craft <strong>Oak Doors</strong> (6 planks) to toggle open/close, and <strong>Chests</strong> (8 planks) for 27-slot storage.
          Hold <span class="kbd">Ctrl</span> while right-clicking to place blocks against chests, beds, doors, or tables!
        </p>
        <div style="margin-top:14px; text-align:right;">
          <button class="btn btn-primary" data-action="back">Got It</button>
        </div>
      </div>
    `;
    this.el.querySelectorAll('[data-action="back"]').forEach((b) => {
      b.onclick = () => this.show('home');
    });
  }

  _renderCredits() {
    this.el.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Credits &amp; Architecture</h2>
          <button class="btn btn-ghost btn-sm" data-action="back">Back</button>
        </div>
        <p style="font-size:0.9rem; line-height:1.6; color:var(--text-dim);">
          <strong style="color:var(--accent)">TERRAFORGE</strong> is an original browser-based 3D voxel sandbox survival game engineered with:
        </p>
        <ul style="font-size:0.86rem; line-height:1.7; color:var(--text-dim); padding-left:20px;">
          <li><strong style="color:var(--text)">Rendering:</strong> Three.js chunked geometry with hidden-face removal, 4-corner vertex AO, and single-draw-call instanced particles &amp; clouds.</li>
          <li><strong style="color:var(--text)">Procedural Assets:</strong> 100% original 16×16 pixel-art texture atlas, isometric UI icons, and Web Audio API synthesized SFX — zero external asset downloads.</li>
          <li><strong style="color:var(--text)">World Gen:</strong> Deterministic seeded noise biomes, mountains, caves, ores, forests &amp; deserts offloaded to Web Workers.</li>
          <li><strong style="color:var(--text)">Persistence:</strong> Compact Run-Length Encoded (RLE) modified chunks stored in IndexedDB.</li>
        </ul>
        <div style="margin-top:16px; text-align:right;">
          <button class="btn btn-primary" data-action="back">Back</button>
        </div>
      </div>
    `;
    this.el.querySelectorAll('[data-action="back"]').forEach((b) => {
      b.onclick = () => this.show('home');
    });
  }

  _esc(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
}
