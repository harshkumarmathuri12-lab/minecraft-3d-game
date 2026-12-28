export class PauseMenu {
  constructor(root, game) {
    this.root = root;
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'screen overlay-backdrop hidden';
    this.root.appendChild(this.el);
  }

  showPause() {
    this.el.classList.remove('hidden');
    this.el.innerHTML = `
      <div class="main-menu-card" style="width:min(360px, 90vw);">
        <h2 class="panel-title" style="margin-bottom:18px; font-size:1.5rem;">Paused</h2>
        <div class="menu-actions">
          <button class="btn btn-primary" data-a="resume">Resume Game</button>
          <button class="btn" data-a="save">Save World</button>
          <button class="btn" data-a="settings">Settings</button>
          <button class="btn" data-a="save-quit">Save &amp; Quit to Menu</button>
          <button class="btn btn-ghost btn-sm" data-a="quit">Quit Without Saving</button>
        </div>
      </div>
    `;

    this.el.querySelector('[data-a="resume"]').onclick = () => this.game.resume();
    this.el.querySelector('[data-a="save"]').onclick = async () => {
      await this.game.saveCurrentWorld();
      this.game.ui.toast('World saved!');
    };
    this.el.querySelector('[data-a="settings"]').onclick = () => {
      this.hide();
      this.game.ui.openSettings(() => this.showPause());
    };
    this.el.querySelector('[data-a="save-quit"]').onclick = async () => {
      await this.game.saveCurrentWorld();
      this.game.returnToMenu();
    };
    this.el.querySelector('[data-a="quit"]').onclick = () => {
      this.game.returnToMenu();
    };
  }

  showDeath() {
    this.el.classList.remove('hidden');
    this.el.innerHTML = `
      <div class="main-menu-card" style="width:min(360px, 90vw); border-color:rgba(240,90,90,0.55);">
        <h2 class="panel-title" style="color:var(--danger); margin-bottom:10px; font-size:1.6rem;">You Died</h2>
        <p style="color:var(--text-dim); font-size:0.9rem; margin:0 0 20px;">Your journey isn't over yet. Respawn back at your world spawn point.</p>
        <div class="menu-actions">
          <button class="btn btn-primary" data-a="respawn">Respawn</button>
          <button class="btn" data-a="menu">Save &amp; Main Menu</button>
        </div>
      </div>
    `;
    this.el.querySelector('[data-a="respawn"]').onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.blur();
      this.game.respawn();
    };
    this.el.querySelector('[data-a="menu"]').onclick = async () => {
      await this.game.saveCurrentWorld();
      this.game.returnToMenu();
    };
  }

  hide() {
    this.el.classList.add('hidden');
  }
}
