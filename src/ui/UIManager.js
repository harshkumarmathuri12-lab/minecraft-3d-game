import { MainMenu } from './MainMenu.js';
import { HUD } from './HUD.js';
import { InventoryUI } from './InventoryUI.js';
import { PauseMenu } from './PauseMenu.js';
import { SettingsMenu } from './SettingsMenu.js';

export class UIManager {
  constructor(root, game) {
    this.root = root;
    this.game = game;

    this.mainMenu = new MainMenu(root, game);
    this.hud = new HUD(root, game);
    this.inventoryUI = new InventoryUI(root, game);
    this.pauseMenu = new PauseMenu(root, game);
    this.settingsMenu = new SettingsMenu(root, game);

    this.toastWrap = document.createElement('div');
    this.toastWrap.className = 'toast-container';
    this.root.appendChild(this.toastWrap);
  }

  showMainMenu() {
    this.hud.hide();
    this.inventoryUI.close();
    this.pauseMenu.hide();
    this.settingsMenu.hide();
    this.mainMenu.show('home');
  }

  showPlaying() {
    this.mainMenu.hide();
    this.pauseMenu.hide();
    this.settingsMenu.hide();
    this.inventoryUI.close();
    this.hud.show();
    this.hud.refreshHotbar();
  }

  showPause() {
    this.inventoryUI.close();
    this.settingsMenu.hide();
    this.hud.setLockBanner(false);
    this.pauseMenu.showPause();
  }

  showDeath() {
    this.inventoryUI.close();
    this.settingsMenu.hide();
    this.hud.setLockBanner(false);
    this.pauseMenu.showDeath();
  }

  showInventory(mode = null, furnacePos = null) {
    this.pauseMenu.hide();
    this.settingsMenu.hide();
    this.hud.setLockBanner(false);
    this.inventoryUI.open(mode, furnacePos);
  }

  openSettings(onBack) {
    this.mainMenu.hide();
    this.pauseMenu.hide();
    this.settingsMenu.show(onBack);
  }

  flashDamage() {
    this.hud.flashDamage();
  }

  toast(message, duration = 2200) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    this.toastWrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, duration);
  }

  update(dt) {
    if (this.game.state === 'playing' || this.game.state === 'paused' || this.game.state === 'inventory') {
      this.hud.update(dt);
    }
  }
}
