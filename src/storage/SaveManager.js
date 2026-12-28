import { Database } from './Database.js';
import { DEFAULT_SETTINGS, DEFAULT_KEYBINDS } from '../core/Constants.js';

const SETTINGS_KEY = 'terraforge_settings_v1';

export class SaveManager {
  constructor() {
    this.db = new Database();
    this.autosaveTimer = 0;
    this.autosaveInterval = 45; // seconds
  }

  loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_KEYBINDS } };
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        keybinds: { ...DEFAULT_KEYBINDS, ...(parsed.keybinds || {}) },
      };
    } catch {
      return { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_KEYBINDS } };
    }
  }

  saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors for settings
    }
  }

  async listWorlds() {
    try {
      const list = await this.db.getAllWorlds();
      return list.sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0));
    } catch {
      return [];
    }
  }

  async loadWorld(id) {
    const meta = await this.db.getWorld(id);
    if (!meta) return null;
    const chunks = await this.db.loadChunks(id);
    return { meta, chunks };
  }

  async saveWorldState(worldMeta, world, player, chunkManager) {
    const meta = {
      ...worldMeta,
      lastPlayed: Date.now(),
      timeOfDay: world.timeOfDay,
      dayCount: world.dayCount,
      weather: world.weather,
      player: player.serialize(),
      furnaces: Array.from(world.furnaces.entries()),
      chests: Array.from(world.chests.entries()),
      blockMeta: Array.from(world.blockMeta.entries()),
    };
    const modifiedChunks = chunkManager ? chunkManager.exportModifiedChunks() : {};
    await this.db.saveWorld(meta, modifiedChunks);
    return meta;
  }

  async deleteWorld(id) {
    return this.db.deleteWorld(id);
  }
}
