import { EventManager } from './EventManager.js';
import { InputManager } from './InputManager.js';
import { GameLoop } from './GameLoop.js';
import { DIFFICULTIES, GRAPHICS_PRESETS } from './Constants.js';
import { Renderer } from '../rendering/Renderer.js';
import { TextureManager } from '../rendering/TextureManager.js';
import { Lighting } from '../rendering/Lighting.js';
import { SkyRenderer } from '../rendering/SkyRenderer.js';
import { WeatherSystem } from '../rendering/WeatherSystem.js';
import { AudioManager } from '../audio/AudioManager.js';
import { SaveManager } from '../storage/SaveManager.js';
import { WorldGenerator } from '../world/WorldGenerator.js';
import { World } from '../world/World.js';
import { ChunkManager } from '../world/ChunkManager.js';
import { BlockRenderer } from '../blocks/BlockRenderer.js';
import { BlockManager } from '../blocks/BlockManager.js';
import { BlockInteraction } from '../blocks/BlockInteraction.js';
import { Player } from '../player/Player.js';
import { PlayerPhysics } from '../player/PlayerPhysics.js';
import { CameraController } from '../player/CameraController.js';
import { PlayerController } from '../player/PlayerController.js';
import { SleepSystem } from '../player/SleepSystem.js';
import { CraftingSystem } from '../crafting/CraftingSystem.js';
import { MobManager } from '../entities/MobManager.js';
import { DroppedItem } from '../entities/DroppedItem.js';
import { ParticleSystem } from '../entities/ParticleSystem.js';
import { UIManager } from '../ui/UIManager.js';

export class Game {
  constructor(canvas, uiRoot) {
    this.events = new EventManager();
    this.saveManager = new SaveManager();
    this.settings = this.saveManager.loadSettings();

    this.renderer = new Renderer(canvas);
    this.textures = new TextureManager();
    this.lighting = new Lighting(this.renderer.scene);
    this.sky = new SkyRenderer(this.renderer.scene);
    this.weather = new WeatherSystem(this.renderer.scene, 160);
    this.particles = new ParticleSystem(this.renderer.scene, 180);
    this.audio = new AudioManager();
    this.input = new InputManager(canvas);
    this.crafting = new CraftingSystem();

    this.cameraController = new CameraController(this.renderer.camera, this.textures);
    this.cameraController.attachAvatarToScene(this.renderer.scene);
    this.blockRenderer = new BlockRenderer(this.textures);

    this.worldMeta = null;
    this.world = null;
    this.chunkManager = null;
    this.blockManager = null;
    this.blockInteraction = null;
    this.physics = null;
    this.player = null;
    this.playerController = new PlayerController(this);
    this.sleepSystem = new SleepSystem(this);
    this.mobManager = new MobManager(this);
    this.droppedItems = [];

    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'inventory' | 'dead'
    this.gameMode = 'survival';
    this.difficulty = 'normal';
    this.menuOrbitAngle = 0;
    this.furnaceRefreshTimer = 0;

    this.ui = new UIManager(uiRoot, this);
    this.applySettings(false);

    // Wire pointer lock release to pause smoothly when playing
    this.input.onPointerLockChange = (locked) => {
      if (this.state === 'playing') {
        this.ui.hud.setLockBanner(!locked);
      }
    };

    // Global shortcut keys (Tab, E, Escape) — ignore repeats & typing in inputs
    window.addEventListener('keydown', (e) => {
      if (this.state === 'menu') return;
      if (this.ui.settingsMenu.rebindingAction) return;
      const tag = document.activeElement?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.code === 'Tab' || e.code === this.settings.keybinds.backpack) {
        e.preventDefault();
        if (e.repeat || this.sleepSystem?.isActive) return;
        if (this.state === 'playing') {
          this.openInventory();
        } else if (this.state === 'inventory') {
          this.resume();
        }
        return;
      }

      if (e.code === 'Escape') {
        if (this.sleepSystem?.isActive) {
          if (this.sleepSystem.isSleeping) {
            this.sleepSystem.requestWakeUp();
          }
          return;
        }
        if (this.state === 'inventory') {
          this.resume();
        } else if (this.state === 'playing') {
          this.pause();
        } else if (this.state === 'paused' && this.ui.settingsMenu.el.classList.contains('hidden')) {
          this.resume();
        }
      } else if (!isTyping && !e.repeat && e.code === this.settings.keybinds.inventory) {
        if (this.sleepSystem?.isActive) {
          if (this.sleepSystem.isSleeping) {
            this.sleepSystem.requestWakeUp();
          }
          return;
        }
        if (this.state === 'playing' && this.sleepSystem?.prompt?.bed) {
          this.sleepSystem.tryStartSleep(this.sleepSystem.prompt.bed);
          return;
        }
        if (this.state === 'playing') {
          this.openInventory();
        } else if (this.state === 'inventory') {
          this.resume();
        }
      }
    });

    // Save automatically before tab unload if in a world
    window.addEventListener('beforeunload', () => {
      if (this.worldMeta && this.world && this.player) {
        this.saveManager.saveWorldState(this.worldMeta, this.world, this.player, this.chunkManager).catch(() => {});
      }
    });

    // Boot live animated backdrop world behind the main menu
    this._setupWorldRuntime({
      id: '__preview__',
      name: 'Preview',
      seed: 'terraforge-vista',
      gameMode: 'creative',
      difficulty: 'peaceful',
      options: { worldType: 'standard', caves: true, trees: true, ores: true },
    }, {}, true);

    this.ui.showMainMenu();
    this.loop = new GameLoop(
      (dt) => this._update(dt),
      () => this.renderer.render()
    );
    this.loop.start();
  }

  getDifficultyConfig() {
    return DIFFICULTIES[this.difficulty] || DIFFICULTIES.normal;
  }

  setGameMode(mode) {
    this.gameMode = mode === 'creative' ? 'creative' : 'survival';
    if (this.worldMeta) this.worldMeta.gameMode = this.gameMode;
    if (this.gameMode !== 'creative' && this.player?.flying) {
      this.playerController._setFlying(false, true);
    }
    if (this.ui && this.state !== 'menu') {
      this.ui.hud.refreshHotbar();
    }
  }

  applySettings(rebuildMeshes = true) {
    const s = this.settings;
    const preset = this.renderer.applyQualityPreset(s.graphicsQuality);
    this.lighting.setShadows(preset.shadows);
    this.lighting.setFogRange(s.renderDistance);
    this.sky.setCloudsVisible(preset.clouds);
    this.particles.setLimit(preset.particles);
    this.mobManager.setMaxMobs(preset.maxMobs);
    this.cameraController.setFov(s.fov);
    this.audio.setVolumes(s.masterVolume, s.sfxVolume);
    this.input.setKeybinds(s.keybinds);

    const aoChanged = this.blockRenderer.useAO !== preset.ao;
    this.blockRenderer.useAO = preset.ao;

    if (this.chunkManager) {
      this.chunkManager.setRenderDistance(s.renderDistance);
      if (rebuildMeshes && aoChanged) {
        this.chunkManager.rebuildAllMeshes();
      }
    }
    this.saveManager.saveSettings(s);
  }

  _clearWorldRuntime() {
    this.sleepSystem?.reset();
    this.mobManager.clear();
    for (const d of this.droppedItems) d.dispose();
    this.droppedItems.length = 0;

    if (this.blockInteraction) {
      this.blockInteraction.dispose();
      this.blockInteraction = null;
    }
    if (this.chunkManager) {
      this.chunkManager.dispose();
      this.chunkManager = null;
    }
  }

  _setupWorldRuntime(meta, savedChunks = {}, isPreview = false) {
    this._clearWorldRuntime();

    this.worldMeta = isPreview ? null : meta;
    this.gameMode = meta.gameMode || 'survival';
    this.difficulty = meta.difficulty || 'normal';

    const gen = new WorldGenerator(meta.seed || 'terraforge', meta.options || {});
    this.world = new World(gen);
    this.world.timeOfDay = typeof meta.timeOfDay === 'number' ? meta.timeOfDay : 0.34;
    this.world.dayCount = meta.dayCount || 1;
    if (meta.weather === 'rain' || meta.weather === 'clear') this.world.weather = meta.weather;
    if (Array.isArray(meta.furnaces)) {
      this.world.furnaces = new Map(meta.furnaces);
    }
    if (Array.isArray(meta.chests)) {
      this.world.chests = new Map(meta.chests);
    }
    if (Array.isArray(meta.blockMeta)) {
      this.world.blockMeta = new Map(meta.blockMeta);
    }
    this.world.onDropStoredItems = (x, y, z, stacks) => {
      for (const s of stacks) {
        this.spawnDroppedItem(s.id, s.count, x + 0.5, y + 0.5, z + 0.5);
      }
    };
    this.world.onMultiBlockRemoved = (type, x, y, z, meta) => {
      if (type === 'bed') {
        this.sleepSystem?.onBedRemoved(x, y, z);
        if (this.player?.bedSpawn) {
          const bs = this.player.bedSpawn;
          const bfx = Math.floor(bs.x);
          const bfy = Math.floor(bs.y);
          const bfz = Math.floor(bs.z);
          const matched =
            (bfx === x && bfy === y && bfz === z) ||
            (meta && typeof meta.partnerX === 'number' && bfx === meta.partnerX && bfy === meta.partnerY && bfz === meta.partnerZ) ||
            !this.world.isBedValidAt(bs);
          if (matched) {
            this.player.bedSpawn = null;
            this.player.spawnPoint = { ...this.player.worldSpawnPoint };
            this.ui.toast('Bed destroyed — respawn point reset', 2000);
          }
        }
      }
    };

    const rd = isPreview ? Math.min(4, this.settings.renderDistance) : this.settings.renderDistance;
    this.chunkManager = new ChunkManager(this.world, this.renderer.scene, this.blockRenderer, gen, rd);
    this.chunkManager.setSavedChunks(savedChunks);
    this.world.setChunkManager(this.chunkManager);

    this.blockManager = new BlockManager(this.world);
    this.blockInteraction = new BlockInteraction(this.world, this.renderer.scene, this.blockManager);
    this.physics = new PlayerPhysics(this.world);

    this.player = new Player(() => this.getDifficultyConfig());
    this.player.inventory.onChange = () => {
      if (this.ui && this.state !== 'menu') {
        this.ui.hud.refreshHotbar();
        this.cameraController.setHeldItem(this.player.hotbar.getSelectedItemId());
      }
    };
    this.player.hotbar.onSelect = () => {
      if (this.ui && this.state !== 'menu') {
        this.ui.hud.refreshHotbar();
        this.cameraController.setHeldItem(this.player.hotbar.getSelectedItemId());
      }
    };

    if (meta.player) {
      this.chunkManager.ensureSpawnArea(meta.player.position.x, meta.player.position.z, 1);
      this.player.deserialize(meta.player);
      if (this.gameMode !== 'creative') {
        this.player.flying = false;
      }
    } else {
      this.chunkManager.ensureSpawnArea(0, 0, 1);
      const spawnY = this.world.getSurfaceY(0, 0) + 0.5;
      this.player.position = { x: 0.5, y: Math.max(36, spawnY), z: 0.5 };
      this.player.spawnPoint = { ...this.player.position };
      this.player.worldSpawnPoint = { ...this.player.position };
      this.player.giveStarterKit(this.gameMode);
    }

    this.cameraController.handGroup.visible = !isPreview;
    this.lighting.setFogRange(rd);

    if (!isPreview) {
      this.mobManager.spawnInitial(this.player.position);
      this.ui.hud.refreshHotbar();
      this.cameraController.setHeldItem(this.player.hotbar.getSelectedItemId());
    }
  }

  async quickPlay() {
    const worlds = await this.saveManager.listWorlds();
    if (worlds.length > 0) {
      await this.loadWorldById(worlds[0].id);
    } else {
      this.createWorld({
        name: 'My First World',
        gameMode: 'survival',
        difficulty: 'normal',
        seed: String(Math.floor(Math.random() * 999999)),
        options: { worldType: 'standard', caves: true, trees: true, ores: true },
      });
    }
  }

  async createWorld({ name, gameMode, difficulty, seed, options }) {
    const meta = {
      id: `w_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name,
      gameMode,
      difficulty,
      seed,
      options,
      createdAt: Date.now(),
      lastPlayed: Date.now(),
      timeOfDay: 0.32,
      dayCount: 1,
    };
    this._setupWorldRuntime(meta, {}, false);
    this.state = 'playing';
    this.input.enabled = true;
    this.ui.showPlaying();
    this.input.requestPointerLock();
    this.ui.toast(`Entered "${name}"`);
    await this.saveCurrentWorld();
  }

  async loadWorldById(id) {
    const loaded = await this.saveManager.loadWorld(id);
    if (!loaded) {
      this.ui.toast('Could not load world');
      return;
    }
    this._setupWorldRuntime(loaded.meta, loaded.chunks, false);
    this.state = 'playing';
    this.input.enabled = true;
    this.ui.showPlaying();
    this.input.requestPointerLock();
    this.ui.toast(`Loaded "${loaded.meta.name}"`);
  }

  async saveCurrentWorld() {
    if (!this.worldMeta || !this.world || !this.player) return;
    try {
      this.worldMeta = await this.saveManager.saveWorldState(
        this.worldMeta,
        this.world,
        this.player,
        this.chunkManager
      );
    } catch (err) {
      this.ui.toast(`Save error: ${err?.message || 'Storage full'}`);
    }
  }

  pause() {
    if (this.sleepSystem?.isSleeping) {
      this.sleepSystem.requestWakeUp();
      return;
    }
    this.state = 'paused';
    this.input.enabled = false;
    this.input.resetStates();
    this.input.exitPointerLock();
    this.ui.showPause();
  }

  resume() {
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    this.state = 'playing';
    this.input.resetStates();
    this.input.enabled = true;
    this.ui.showPlaying();
    this.input.requestPointerLock();
    // Sync banner immediately and after browser async lock attempt
    this.ui.hud.setLockBanner(!this.input.pointerLocked);
    setTimeout(() => {
      if (this.state === 'playing') {
        this.ui.hud.setLockBanner(!this.input.pointerLocked);
      }
    }, 150);
  }

  openInventory(mode = null) {
    this.state = 'inventory';
    this.input.enabled = false;
    this.input.resetStates();
    this.input.exitPointerLock();
    this.ui.showInventory(mode);
  }

  toggleBackpack() {
    if (this.state === 'inventory') {
      this.resume();
    } else if (this.state === 'playing') {
      this.openInventory();
    }
  }

  cycleCameraPerspective() {
    if (!this.cameraController) return;
    this.cameraController.cyclePerspective();
    this.ui.toast(this.cameraController.getPerspectiveLabel(), 1100);
  }

  openFurnace(x, y, z) {
    this.state = 'inventory';
    this.input.enabled = false;
    this.input.resetStates();
    this.input.exitPointerLock();
    this.ui.showInventory('furnace', { x, y, z });
  }

  openChest(x, y, z) {
    this.state = 'inventory';
    this.input.enabled = false;
    this.input.resetStates();
    this.input.exitPointerLock();
    this.ui.showInventory('chest', { x, y, z });
  }

  interactWithBed(x, y, z) {
    const info = this.world.getBedInfo(x, y, z);
    if (!info) return false;
    return this.sleepSystem.tryStartSleep(info);
  }

  respawn() {
    if (!this.player || !this.world || !this.chunkManager) return;

    // 1. Reset survival & movement state on existing player instance
    this.sleepSystem?.reset();
    this.player.resetForRespawn();
    this.playerController.resetTransientState();
    this.ui.hud.clearStatusOverlays();

    // 2. Determine target spawn point & guarantee chunks are loaded synchronously
    const defaultSpawn = this.player.worldSpawnPoint || this.player.spawnPoint;
    let tx = defaultSpawn.x;
    let ty = defaultSpawn.y;
    let tz = defaultSpawn.z;
    let usingBed = false;

    if (this.player.bedSpawn) {
      const bs = this.player.bedSpawn;
      this.chunkManager.ensureSpawnArea(bs.x, bs.z, 1);
      if (this.world.isBedValidAt(bs)) {
        const bedInfo = this.world.getBedInfo(bs.x, bs.y, bs.z);
        const safeExit = bedInfo ? this.sleepSystem?.findSafeExitSpot(bedInfo) : null;
        if (safeExit) {
          tx = safeExit.x;
          ty = safeExit.y;
          tz = safeExit.z;
          usingBed = true;
        } else {
          this.ui.toast('Your bed was obstructed — spawning at default spawn', 2400);
        }
      } else {
        this.player.bedSpawn = null;
        this.player.spawnPoint = { ...defaultSpawn };
        this.ui.toast('Your bed was missing or destroyed — spawning at default spawn', 2400);
      }
    }

    if (!usingBed) {
      this.chunkManager.ensureSpawnArea(tx, tz, 1);
      const surfaceY = this.world.getSurfaceY(tx, tz);
      ty = Math.max(surfaceY + 0.2, 12);
    }

    // Ensure spawn spot is never embedded inside solid terrain
    for (let lift = 0; lift < 8; lift++) {
      const blockedFeet = this.world.isBlockSolid(tx, ty + 0.2, tz);
      const blockedHead = this.world.isBlockSolid(tx, ty + 1.5, tz);
      if (!blockedFeet && !blockedHead) break;
      ty += 1;
    }

    this.player.position = { x: tx, y: ty, z: tz };
    this.player.velocity = { x: 0, y: 0, z: 0 };
    this.player.fallDistance = 0;

    // 3. Snap camera & held item immediately to respawned player before next frame
    this.cameraController.setHeldItem(this.player.hotbar.getSelectedItemId());
    this.cameraController.update(
      0,
      this.player.position,
      0,
      false,
      false,
      false,
      this.settings.viewBobbing,
      false,
      this.world
    );

    // 4. Reactivate gameplay loop, input, HUD, and pointer lock
    this.resume();
    this.ui.toast('Respawned', 1400);
  }

  returnToMenu() {
    this.input.enabled = false;
    this.input.resetStates();
    this.input.exitPointerLock();
    this.state = 'menu';
    this._setupWorldRuntime({
      id: '__preview__',
      name: 'Preview',
      seed: 'terraforge-vista',
      gameMode: 'creative',
      difficulty: 'peaceful',
      options: { worldType: 'standard', caves: true, trees: true, ores: true },
    }, {}, true);
    this.ui.showMainMenu();
  }

  spawnDroppedItem(itemId, count, x, y, z, vx = 0, vy = 2.8, vz = 0) {
    const drop = new DroppedItem(itemId, count, x, y, z, vx, vy, vz);
    this.renderer.scene.add(drop.mesh);
    this.droppedItems.push(drop);
  }

  _update(dt) {
    if (!this.world) return;

    // Main menu scenic camera orbit
    if (this.state === 'menu') {
      this.menuOrbitAngle += dt * 0.08;
      const rx = Math.cos(this.menuOrbitAngle) * 34;
      const rz = Math.sin(this.menuOrbitAngle) * 34;
      const cy = Math.max(54, this.world.getSurfaceY(rx, rz) + 16);
      this.renderer.camera.position.set(rx, cy, rz);
      this.renderer.camera.lookAt(0, 38, 0);
      this.chunkManager.update(0, 0);
      const sunB = this.lighting.update(0.36, { x: rx, y: cy, z: rz }, false);
      this.sky.update(dt, 0.36, { x: rx, y: cy, z: rz }, sunB);
      return;
    }

    // Active gameplay update
    if (this.state === 'playing' || this.state === 'inventory') {
      // Advance day/night clock
      const dayDur = Math.max(60, this.settings.dayDuration || 480);
      this.world.timeOfDay += dt / dayDur;
      if (this.world.timeOfDay >= 1.0) {
        this.world.timeOfDay -= 1.0;
        this.world.dayCount += 1;
      }

      // Tick furnaces in place (no full DOM wipe!)
      this.crafting.tickFurnaces(this.world.furnaces, dt);
      if (this.state === 'inventory' && this.ui.inventoryUI.mode === 'furnace') {
        this.furnaceRefreshTimer += dt;
        if (this.furnaceRefreshTimer >= 0.18) {
          this.furnaceRefreshTimer = 0;
          this.ui.inventoryUI.updateFurnaceProgress();
        }
      }

      if (this.state === 'playing') {
        if (this.sleepSystem?.isActive) {
          // Disable normal movement/jumping while sleeping or animating; keep world & sleep animation running
          this.input.consumeMouseDelta();
          this.input.consumeWheel();
          this.sleepSystem.update(dt);
        } else {
          this.playerController.update(dt);
          this.sleepSystem?.updatePrompt();
        }
        this.player.health.update(dt);
        const isCreative = this.gameMode === 'creative';
        const starved = this.player.hunger.update(dt, this.getDifficultyConfig(), this.player.health, isCreative);
        if (starved) {
          this.audio.playHurt();
          this.ui.flashDamage();
        }
        const drowned = this.player.oxygen.update(dt, this.player.headUnderwater, this.player.health.dead, isCreative, this.player.damage);
        if (drowned > 0) {
          this.audio.playHurt();
          this.ui.flashDamage();
        }
        if (this.player.health.dead) {
          this.sleepSystem?.reset();
          this.state = 'dead';
          this.input.enabled = false;
          this.input.resetStates();
          this.input.exitPointerLock();
          this.ui.showDeath();
        }

        // Autosave timer
        this.saveManager.autosaveTimer += dt;
        if (this.saveManager.autosaveTimer >= this.saveManager.autosaveInterval) {
          this.saveManager.autosaveTimer = 0;
          this.saveCurrentWorld();
        }
      }

      // Update world chunks, weather, mobs, dropped items, particles
      this.world.updateWeather(dt);
      this.chunkManager.update(this.player.position.x, this.player.position.z);
      this.mobManager.update(dt);
      this.particles.update(dt);
      this.weather.update(dt, this.world.weather, this.world.getBiome(this.player.position.x, this.player.position.z), this.player.position);
      this.audio.updateAmbient(dt, this.world.isNight());

      for (let i = this.droppedItems.length - 1; i >= 0; i--) {
        const d = this.droppedItems[i];
        const picked = d.update(dt, this.world, this.player.position);
        if (picked) {
          const left = this.player.inventory.addItem(d.itemId, d.count);
          if (left < d.count) {
            this.audio.playPickup();
            d.count = left;
            if (left <= 0) d.dead = true;
          }
        }
        if (d.dead) {
          d.dispose();
          this.droppedItems.splice(i, 1);
        }
      }

      // Update sky & dynamic lighting
      const sunB = this.lighting.update(this.world.timeOfDay, this.player.position, this.player.headUnderwater);
      this.sky.update(dt, this.world.timeOfDay, this.player.position, sunB);
    }

    this.ui.update(dt);
    this.input.endFrame();
  }
}
