import { WALK_SPEED, SPRINT_SPEED, SWIM_SPEED, FLY_SPEED, JUMP_SPEED, BLOCK } from '../core/Constants.js';
import { BlockRegistry } from '../blocks/BlockRegistry.js';
import { ItemRegistry } from '../inventory/ItemRegistry.js';

const DOUBLE_TAP_WINDOW_MS = 1000;

export class PlayerController {
  constructor(game) {
    this.game = game;
    this.stepTimer = 0;
    this.attackCooldown = 0;
    this.eatCooldown = 0;
    this.lastHeldVisualKey = '';
    this.lastSpaceTapTime = 0;
  }

  resetTransientState() {
    this.stepTimer = 0;
    this.attackCooldown = 0;
    this.eatCooldown = 0;
    this.lastHeldVisualKey = '';
    this.lastSpaceTapTime = 0;
    this.game.blockInteraction?.resetMining();
  }

  _setFlying(enabled, silent = false) {
    const { player } = this.game;
    player.flying = enabled;
    player.fallDistance = 0;
    this.lastSpaceTapTime = 0;
    if (enabled) {
      player.velocity.y = 0;
      player.grounded = false;
      player.crouching = false;
    } else {
      // Drop any upward flight momentum so normal gravity engages cleanly
      player.velocity.y = Math.min(player.velocity.y, 0);
    }
    if (!silent) {
      this.game.ui.toast(enabled ? 'Flight enabled' : 'Flight disabled', 1200);
    }
  }

  update(dt) {
    const { input, player, cameraController, physics, world, blockInteraction, blockManager, mobManager, audio, settings, gameMode } = this.game;
    const isCreative = gameMode === 'creative';

    if (player.health.dead || this.game.sleepSystem?.isActive) return;

    // 1. Camera look
    const { dx, dy } = input.consumeMouseDelta();
    if (dx !== 0 || dy !== 0) {
      cameraController.rotate(dx, dy, settings.mouseSensitivity, settings.invertY);
    }

    // 2. Hotbar number keys & scroll wheel
    const wheel = input.consumeWheel();
    if (wheel !== 0) player.hotbar.scroll(wheel);
    for (let i = 1; i <= 9; i++) {
      if (input.wasKeyPressed(`Digit${i}`)) {
        player.hotbar.select(i - 1);
      }
    }

    // 3. Enforce Creative-only flying + double-tap Space (1000ms) + F toggle + F5 camera
    let flightToggled = false;
    if (!isCreative) {
      this.lastSpaceTapTime = 0;
      if (player.flying) {
        this._setFlying(false, true);
        flightToggled = true;
      }
    } else {
      if (input.wasActionPressed('flyToggle')) {
        this._setFlying(!player.flying);
        flightToggled = true;
      }
      if (input.wasActionPressed('jump')) {
        const now = performance.now();
        const elapsed = this.lastSpaceTapTime > 0 ? now - this.lastSpaceTapTime : Infinity;
        if (elapsed <= DOUBLE_TAP_WINDOW_MS) {
          this._setFlying(!player.flying);
          flightToggled = true;
        } else {
          this.lastSpaceTapTime = now;
        }
      }
    }

    if (input.wasActionPressed('cameraToggle') || input.wasKeyPressed('KeyP') || input.wasKeyPressed('F5')) {
      this.game.cycleCameraPerspective();
    }

    // 4. Movement input
    const fwd = cameraController.getFlatForward();
    const right = cameraController.getFlatRight();
    let moveX = 0;
    let moveZ = 0;
    if (input.isActionDown('forward')) { moveX += fwd.x; moveZ += fwd.z; }
    if (input.isActionDown('backward')) { moveX -= fwd.x; moveZ -= fwd.z; }
    if (input.isActionDown('right')) { moveX += right.x; moveZ += right.z; }
    if (input.isActionDown('left')) { moveX -= right.x; moveZ -= right.z; }

    const mag = Math.hypot(moveX, moveZ);
    if (mag > 0) {
      moveX /= mag;
      moveZ /= mag;
    }

    // Refresh water immersion state before computing movement speed/swimming
    player.inWater = physics.isInWater(player.position);
    player.crouching = !player.flying && input.isActionDown('crouch');
    const wantsSprint = !player.crouching && input.isActionDown('sprint') && input.isActionDown('forward') && (isCreative || player.hunger.hunger > 4);
    player.sprinting = wantsSprint && mag > 0.1;

    const speed = player.flying
      ? FLY_SPEED
      : player.inWater
        ? (wantsSprint ? SWIM_SPEED * 1.15 : SWIM_SPEED * 0.85)
        : player.crouching
          ? WALK_SPEED * 0.45
          : (wantsSprint ? SPRINT_SPEED : WALK_SPEED);

    const accel = player.flying ? 18 : (player.inWater ? 5.2 : (player.grounded ? 18 : 6));
    player.velocity.x += (moveX * speed - player.velocity.x) * Math.min(1, accel * dt);
    player.velocity.z += (moveZ * speed - player.velocity.z) * Math.min(1, accel * dt);

    // Jump / swim up & down / exit water onto shore / fly up (Space) & down (Shift or Ctrl)
    if (player.flying) {
      let vy = 0;
      if (!flightToggled && input.isActionDown('jump')) vy += FLY_SPEED * 0.85;
      if (input.isActionDown('sprint') || input.isKeyDown('ShiftRight') || input.isActionDown('crouch')) {
        vy -= FLY_SPEED * 0.85;
      }
      player.velocity.y += (vy - player.velocity.y) * Math.min(1, 14 * dt);
    } else if (player.inWater) {
      if (input.isActionDown('jump')) {
        if (!physics.isHeadUnderwater(player.position, player.crouching) && physics.isNearShoreLedge(player.position, moveX, moveZ)) {
          // Crisp hop out of water onto adjacent shoreline block
          player.velocity.y = 5.4;
        } else {
          // Smooth upward swimming
          player.velocity.y += (3.8 - player.velocity.y) * Math.min(1, 10 * dt);
        }
      } else if (input.isActionDown('crouch')) {
        // Swim downward / dive
        player.velocity.y += (-3.4 - player.velocity.y) * Math.min(1, 10 * dt);
      }
    } else if (!flightToggled && input.isActionDown('jump') && player.grounded) {
      player.velocity.y = JUMP_SPEED;
      player.grounded = false;
      audio.playJump();
      if (!isCreative) player.hunger.addExhaustion(0.18);
    }

    // 5. Physics step & fall damage
    const fallDist = physics.step(player, dt, player.flying);
    if (fallDist > 0) {
      const dmg = player.damage.applyFallDamage(fallDist, isCreative, player.inWater);
      if (dmg > 0) {
        audio.playHurt();
        this.game.ui.flashDamage();
      }
    }

    const voidDmg = player.damage.applyVoidDamage(player.position.y, isCreative);
    if (voidDmg > 0) audio.playHurt();

    // Footstep sound & hunger exhaustion
    const horizSpeed = Math.hypot(player.velocity.x, player.velocity.z);
    if (!player.flying && mag > 0.1 && (player.grounded || player.inWater)) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = player.sprinting ? 0.28 : 0.42;
        const underId = world.getBlock(player.position.x, player.position.y - 0.2, player.position.z);
        const sType = player.inWater ? 'water' : BlockRegistry.get(underId).sound;
        audio.playStep(sType);
      }
      if (!isCreative) {
        player.hunger.addExhaustion((player.sprinting ? 0.14 : 0.04) * dt);
      }
    }

    // 6. Camera update & held item 3D model sync
    const selectedItemId = player.hotbar.getSelectedItemId();
    const itemDef = selectedItemId ? ItemRegistry.get(selectedItemId) : null;
    cameraController.setHeldItem(selectedItemId);

    cameraController.update(
      dt,
      player.position,
      horizSpeed,
      player.grounded,
      player.sprinting,
      player.headUnderwater,
      settings.viewBobbing,
      player.crouching,
      world
    );

    // 7. Drop selected item (Q)
    if (input.wasActionPressed('drop')) {
      const idx = player.hotbar.selectedIndex;
      const dropped = player.inventory.removeAt(idx, 1);
      if (dropped) {
        const dir = cameraController.getForwardDirection();
        this.game.spawnDroppedItem(
          dropped.id,
          1,
          player.position.x + dir.x * 1.1,
          player.position.y + 1.35,
          player.position.z + dir.z * 1.1,
          dir.x * 4.5,
          2.2,
          dir.z * 4.5
        );
        audio.playUI();
      }
    }

    // 8. Raycast target block from player eyes (works identically in all 3 camera modes)
    const eye = cameraController.getEyePosition(player.position, player.crouching);
    const lookDir = cameraController.getForwardDirection();
    const target = blockInteraction.updateTarget(eye, lookDir);

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.eatCooldown = Math.max(0, this.eatCooldown - dt);
    blockInteraction.placeCooldown = Math.max(0, blockInteraction.placeCooldown - dt);

    // 9. Left Click: Attack mob OR mine block
    if (input.wasMousePressed(0)) {
      cameraController.triggerSwing();
      const mobHit = mobManager.raycastMob(eye, lookDir, 4.2);
      if (mobHit && this.attackCooldown <= 0) {
        this.attackCooldown = 0.34;
        const dmg = itemDef ? itemDef.damage : 1.5;
        mobManager.damageMob(mobHit, dmg, lookDir.x, lookDir.z);
        audio.playMobHit();
        if (!isCreative && itemDef?.maxDurability) {
          if (player.inventory.damageTool(player.hotbar.selectedIndex, 1)) {
            audio.playBreak('wood');
            this.game.ui.toast(`${itemDef.name} broke!`, 1600);
          }
        }
        blockInteraction.resetMining();
        return;
      }
    }

    if (input.isMouseDown(0)) {
      const mobHit = mobManager.raycastMob(eye, lookDir, 4.0);
      if (mobHit) {
        if (this.attackCooldown <= 0) {
          this.attackCooldown = 0.42;
          cameraController.triggerSwing();
          mobManager.damageMob(mobHit, itemDef ? itemDef.damage : 1.5, lookDir.x, lookDir.z);
          audio.playMobHit();
          if (!isCreative && itemDef?.maxDurability) {
            if (player.inventory.damageTool(player.hotbar.selectedIndex, 1)) {
              audio.playBreak('wood');
              this.game.ui.toast(`${itemDef.name} broke!`, 1600);
            }
          }
        }
        blockInteraction.resetMining();
      } else {
        blockInteraction.stepMining(
          dt,
          selectedItemId,
          isCreative,
          (x, y, z, id) => {
            cameraController.triggerSwing();
            audio.playDig(BlockRegistry.get(id).sound);
            this.game.particles.spawnBlockBurst(x + 0.5, y + 0.5, z + 0.5, BlockRegistry.get(id).color, 3);
          },
          (x, y, z, id) => {
            cameraController.triggerSwing();
            const def = BlockRegistry.get(id);
            if (def.multiBlock) {
              world.removeMultiBlock(x, y, z);
              if (def.multiBlock === 'bed' && player.bedSpawn) {
                const bs = player.bedSpawn;
                if (!world.isBedValidAt(bs)) {
                  player.bedSpawn = null;
                }
              }
            } else {
              world.setBlock(x, y, z, BLOCK.AIR, true);
            }
            audio.playBreak(def.sound);
            this.game.particles.spawnBlockBurst(x + 0.5, y + 0.5, z + 0.5, def.color, 14);
            if (!isCreative) {
              const drop = blockManager.getDropForBlock(id, selectedItemId);
              if (drop) {
                this.game.spawnDroppedItem(drop.id, drop.count, x + 0.5, y + 0.45, z + 0.5);
              }
              if (itemDef?.maxDurability) {
                if (player.inventory.damageTool(player.hotbar.selectedIndex, 1)) {
                  audio.playBreak('wood');
                  this.game.ui.toast(`${itemDef.name} broke!`, 1600);
                }
              }
              player.hunger.addExhaustion(0.06);
              if (id === BLOCK.COAL_ORE || id === BLOCK.IRON_ORE || id === BLOCK.GOLD_ORE || id === BLOCK.DIAMOND_ORE) {
                player.addXp(id === BLOCK.DIAMOND_ORE ? 6 : 2);
              }
            }
          }
        );
      }
    } else {
      blockInteraction.resetMining();
    }

    // 10. Right Click: Interact (Table / Furnace / Chest / Door / Bed) OR Eat Food OR Place Block / Multi-Block
    if (input.isMouseDown(2) && blockInteraction.placeCooldown <= 0) {
      const targetDef = target ? BlockRegistry.get(target.blockId) : null;
      const isInteractable = !!(targetDef && targetDef.interactable);

      // Interactable block check (unless player holds sneak to place against it)
      if (isInteractable && !player.crouching) {
        if (input.wasMousePressed(2)) {
          if (targetDef.interactable === 'crafting') {
            this.game.openInventory('crafting3x3');
          } else if (targetDef.interactable === 'furnace') {
            this.game.openFurnace(target.x, target.y, target.z);
          } else if (targetDef.interactable === 'chest') {
            audio.playChestToggle(true);
            this.game.openChest(target.x, target.y, target.z);
          } else if (targetDef.interactable === 'door') {
            const isOpen = world.toggleDoor(target.x, target.y, target.z);
            if (isOpen !== null) {
              audio.playDoorToggle(isOpen);
              cameraController.triggerSwing();
            }
          } else if (targetDef.interactable === 'bed') {
            this.game.interactWithBed(target.x, target.y, target.z);
          }
        }
        blockInteraction.placeCooldown = 0.24;
        return;
      }

      // Eat food item
      if (itemDef && itemDef.food > 0 && !isCreative && this.eatCooldown <= 0) {
        if (player.hunger.eat(itemDef.food, itemDef.saturation)) {
          player.inventory.removeAt(player.hotbar.selectedIndex, 1);
          audio.playEat();
          cameraController.triggerSwing();
          this.eatCooldown = 0.45;
          blockInteraction.placeCooldown = 0.28;
          return;
        }
      }

      // Place multi-block (Bed or Oak Door) OR standard block
      if (target && itemDef) {
        const px = target.x + target.nx;
        const py = target.y + target.ny;
        const pz = target.z + target.nz;
        const aabb = physics.getAABB(player.position);

        // Snap player facing vector to cardinal horizontal axis
        let dx = 0, dz = 0;
        if (Math.abs(fwd.x) > Math.abs(fwd.z)) dx = fwd.x >= 0 ? 1 : -1;
        else dz = fwd.z >= 0 ? 1 : -1;

        if (itemDef.placesBlock === 'bed') {
          const check = blockManager.canPlaceBed(px, py, pz, dx, dz, aabb);
          if (!check.ok) {
            if (input.wasMousePressed(2)) this.game.ui.toast(check.reason, 1700);
            blockInteraction.placeCooldown = 0.22;
            return;
          }
          if (world.placeBed(px, py, pz, dx, dz)) {
            if (!isCreative) player.inventory.removeAt(player.hotbar.selectedIndex, 1);
            audio.playPlace('wood');
            cameraController.triggerSwing();
            blockInteraction.placeCooldown = 0.25;
            this.game.ui.toast('Bed placed — press E to sleep', 1800);
          }
          return;
        }

        if (itemDef.placesBlock === 'door') {
          const check = blockManager.canPlaceDoor(px, py, pz, aabb);
          if (!check.ok) {
            if (input.wasMousePressed(2)) this.game.ui.toast(check.reason, 1700);
            blockInteraction.placeCooldown = 0.22;
            return;
          }
          if (world.placeDoor(px, py, pz, dx, dz)) {
            if (!isCreative) player.inventory.removeAt(player.hotbar.selectedIndex, 1);
            audio.playPlace('wood');
            cameraController.triggerSwing();
            blockInteraction.placeCooldown = 0.25;
          }
          return;
        }

        if (itemDef.isBlock) {
          if (blockManager.canPlaceAt(px, py, pz, itemDef.id, aabb)) {
            if (world.setBlock(px, py, pz, itemDef.id, true)) {
              if (!isCreative) {
                player.inventory.removeAt(player.hotbar.selectedIndex, 1);
              }
              audio.playPlace(BlockRegistry.get(itemDef.id).sound);
              cameraController.triggerSwing();
              blockInteraction.placeCooldown = 0.19;
            }
          }
        }
      }
    }
  }
}
