import { GRAPHICS_PRESETS, DEFAULT_SETTINGS, DEFAULT_KEYBINDS } from '../core/Constants.js';

export class SettingsMenu {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'screen overlay-backdrop hidden';
    this.root.appendChild(this.el);
    this.onBack = null;
    this.rebindingAction = null;
  }

  show(onBack = null) {
    this.onBack = onBack;
    this.el.classList.remove('hidden');
    this.render();
  }

  hide() {
    this.rebindingAction = null;
    this.game.input.onKeyDownHook = null;
    this.el.classList.add('hidden');
  }

  render() {
    const s = this.game.settings;
    const binds = s.keybinds || DEFAULT_KEYBINDS;

    const bindRows = [
      ['forward', 'Move Forward'],
      ['backward', 'Move Backward'],
      ['left', 'Move Left'],
      ['right', 'Move Right'],
      ['jump', 'Jump / Swim'],
      ['sprint', 'Sprint'],
      ['crouch', 'Sneak / Crouch'],
      ['cameraToggle', 'Camera (3-Mode)'],
      ['inventory', 'Inventory'],
      ['backpack', 'Backpack'],
      ['drop', 'Drop Item'],
    ].map(([act, label]) => `
      <div class="control-item">
        <span>${label}</span>
        <button class="btn btn-sm ${this.rebindingAction === act ? 'btn-primary' : ''}" data-bind="${act}">
          ${this.rebindingAction === act ? 'Press key...' : (binds[act] || '').replace(/^Key/, '')}
        </button>
      </div>
    `).join('');

    this.el.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Settings</h2>
          <button class="btn btn-ghost btn-sm" data-a="back">Done</button>
        </div>

        <div class="setting-row">
          <div>Graphics Quality</div>
          <select class="select" id="set-quality" style="width:170px;">
            ${Object.entries(GRAPHICS_PRESETS).map(([k, p]) =>
              `<option value="${k}" ${s.graphicsQuality === k ? 'selected' : ''}>${p.label}</option>`
            ).join('')}
          </select>
        </div>

        <div class="setting-row">
          <div>Render Distance (chunks)</div>
          <div style="display:flex; align-items:center; gap:8px;">
            <input type="range" id="set-rd" min="3" max="9" step="1" value="${s.renderDistance}" />
            <span class="setting-val" id="val-rd">${s.renderDistance}</span>
          </div>
        </div>

        <div class="setting-row">
          <div>Field of View</div>
          <div style="display:flex; align-items:center; gap:8px;">
            <input type="range" id="set-fov" min="55" max="105" step="1" value="${s.fov}" />
            <span class="setting-val" id="val-fov">${s.fov}°</span>
          </div>
        </div>

        <div class="setting-row">
          <div>Mouse Sensitivity</div>
          <div style="display:flex; align-items:center; gap:8px;">
            <input type="range" id="set-sens" min="0.2" max="2.5" step="0.05" value="${s.mouseSensitivity}" />
            <span class="setting-val" id="val-sens">${s.mouseSensitivity.toFixed(2)}</span>
          </div>
        </div>

        <div class="setting-row">
          <div>Master Volume</div>
          <div style="display:flex; align-items:center; gap:8px;">
            <input type="range" id="set-mvol" min="0" max="1" step="0.05" value="${s.masterVolume}" />
            <span class="setting-val" id="val-mvol">${Math.round(s.masterVolume * 100)}%</span>
          </div>
        </div>

        <div class="setting-row">
          <div>SFX Volume</div>
          <div style="display:flex; align-items:center; gap:8px;">
            <input type="range" id="set-svol" min="0" max="1" step="0.05" value="${s.sfxVolume}" />
            <span class="setting-val" id="val-svol">${Math.round(s.sfxVolume * 100)}%</span>
          </div>
        </div>

        <div class="setting-row">
          <div>Day/Night Cycle (min)</div>
          <div style="display:flex; align-items:center; gap:8px;">
            <input type="range" id="set-day" min="2" max="20" step="1" value="${Math.round(s.dayDuration / 60)}" />
            <span class="setting-val" id="val-day">${Math.round(s.dayDuration / 60)}m</span>
          </div>
        </div>

        <div class="setting-row">
          <div class="toggle-group">
            <label class="checkbox-label"><input type="checkbox" id="set-bob" ${s.viewBobbing ? 'checked' : ''} /> Camera Bob</label>
            <label class="checkbox-label"><input type="checkbox" id="set-inv" ${s.invertY ? 'checked' : ''} /> Invert Y</label>
            <label class="checkbox-label"><input type="checkbox" id="set-fps" ${s.showFps ? 'checked' : ''} /> Show FPS</label>
          </div>
          <button class="btn btn-sm" data-a="fullscreen">Toggle Fullscreen</button>
        </div>

        <div style="margin-top:16px;">
          <div class="inv-section-label">Key Bindings</div>
          <div class="controls-grid">${bindRows}</div>
        </div>

        <div style="display:flex; justify-content:space-between; margin-top:18px;">
          <button class="btn btn-ghost btn-sm" data-a="reset">Reset Defaults</button>
          <button class="btn btn-primary" data-a="back">Save &amp; Back</button>
        </div>
      </div>
    `;

    const applyAndSave = () => this.game.applySettings();

    const qSel = this.el.querySelector('#set-quality');
    qSel.onchange = () => {
      s.graphicsQuality = qSel.value;
      const preset = GRAPHICS_PRESETS[s.graphicsQuality];
      if (preset) {
        s.renderDistance = preset.renderDistance;
      }
      applyAndSave();
      this.render();
    };

    const bindRange = (id, valId, fmt, setter) => {
      const inp = this.el.querySelector(id);
      const out = this.el.querySelector(valId);
      inp.oninput = () => {
        const v = parseFloat(inp.value);
        out.textContent = fmt(v);
        setter(v);
        applyAndSave();
      };
    };

    bindRange('#set-rd', '#val-rd', (v) => String(v), (v) => { s.renderDistance = v; });
    bindRange('#set-fov', '#val-fov', (v) => `${v}°`, (v) => { s.fov = v; });
    bindRange('#set-sens', '#val-sens', (v) => v.toFixed(2), (v) => { s.mouseSensitivity = v; });
    bindRange('#set-mvol', '#val-mvol', (v) => `${Math.round(v * 100)}%`, (v) => { s.masterVolume = v; });
    bindRange('#set-svol', '#val-svol', (v) => `${Math.round(v * 100)}%`, (v) => { s.sfxVolume = v; });
    bindRange('#set-day', '#val-day', (v) => `${v}m`, (v) => { s.dayDuration = v * 60; });

    this.el.querySelector('#set-bob').onchange = (e) => { s.viewBobbing = e.target.checked; applyAndSave(); };
    this.el.querySelector('#set-inv').onchange = (e) => { s.invertY = e.target.checked; applyAndSave(); };
    this.el.querySelector('#set-fps').onchange = (e) => { s.showFps = e.target.checked; applyAndSave(); };

    this.el.querySelector('[data-a="fullscreen"]').onclick = () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    };

    this.el.querySelector('[data-a="reset"]').onclick = () => {
      Object.assign(s, DEFAULT_SETTINGS, { keybinds: { ...DEFAULT_KEYBINDS } });
      applyAndSave();
      this.render();
    };

    this.el.querySelectorAll('[data-bind]').forEach((btn) => {
      btn.onclick = () => {
        this.rebindingAction = btn.dataset.bind;
        this.game.input.onKeyDownHook = (e) => {
          e.preventDefault();
          s.keybinds[this.rebindingAction] = e.code;
          this.rebindingAction = null;
          this.game.input.onKeyDownHook = null;
          applyAndSave();
          this.render();
          return true;
        };
        this.render();
      };
    });

    this.el.querySelectorAll('[data-a="back"]').forEach((b) => {
      b.onclick = () => {
        const cb = this.onBack;
        this.hide();
        if (cb) cb();
      };
    });
  }
}
