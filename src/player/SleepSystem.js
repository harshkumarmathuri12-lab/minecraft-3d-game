import * as THREE from 'three';
import { BLOCK, CHUNK_HEIGHT, CHUNK_SIZE, PLAYER_EYE_HEIGHT, WORLD_BORDER_CHUNKS } from '../core/Constants.js';
import { BlockRegistry } from '../blocks/BlockRegistry.js';

const ENTER_DURATION = 1.45;
const WAKE_DURATION = 1.15;
const INTERACT_RANGE = 3.2;

function clamp01(t) {
  return Math.max(0, Math.min(1, t));
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class SleepSystem {
  constructor(game) {
    this.game = game;
    this.phase = 'awake'; // 'awake' | 'entering' | 'sleeping' | 'waking'
    this.phaseTime = 0;
    this.sleepTime = 0;
    this.fade = 0; // 0..1 cozy dimming overlay intensity

    this.bed = null; // canonical bed info from world.getBedInfo
    this.startPos = { x: 0, y: 0, z: 0 };
    this.startYaw = 0;
    this.exitPos = { x: 0, y: 0, z: 0 };
    this.bedLiePos = { x: 0, y: 0, z: 0 };
    this.bedBodyYaw = 0;
    this.wakeLookYaw = 0;

    this.camStartPos = new THREE.Vector3();
    this.camStartLook = new THREE.Vector3();
    this.camBedPos = new THREE.Vector3();
    this.camBedLook = new THREE.Vector3();

    this.prompt = null; // { text, blocked, bed } | null
    this.isSkippingNight = false;
    this.nightSkipProgress = 0;
    this.nightStartTime = 0;
    this.morningReached = false;
  }

  get isActive() {
    return this.phase !== 'awake';
  }

  get isSleeping() {
    return this.phase === 'sleeping';
  }

  get isTransitioning() {
    return this.phase === 'entering' || this.phase === 'waking';
  }

  _isSpaceClear(x, y, z) {
    const { world } = this.game;
    const id = world.getBlock(x, y, z);
    if (id === BLOCK.AIR) return true;
    return !world.isBlockSolid(x, y, z) && !BlockRegistry.isLiquid(id);
  }

  _isBedClearAbove(bed) {
    if (!bed) return false;
    // Require headroom above both foot and head halves (1 full block above bed voxel y+1)
    if (bed.footY + 1 >= CHUNK_HEIGHT - 1) return false;
    return (
      this._isSpaceClear(bed.footX, bed.footY + 1, bed.footZ) &&
      this._isSpaceClear(bed.headX, bed.headY + 1, bed.headZ)
    );
  }

  _isValidExitTile(bx, by, bz) {
    const { world } = this.game;
    const border = WORLD_BORDER_CHUNKS * CHUNK_SIZE - 1;
    if (Math.abs(bx) >= border || Math.abs(bz) >= border) return null;
    if (by < 1 || by + 1 >= CHUNK_HEIGHT - 1) return null;
    if (!world.chunkManager) return null;
    const { cx, cz } = world.worldToChunk(bx, bz);
    if (!world.chunkManager.getChunk(cx, cz)) return null;

    // Candidate foot Y: same level as bed, or 1 block lower if bed sits on a raised platform
    for (const yOff of [0, -1]) {
      const fy = by + yOff;
      if (fy < 1) continue;
      const groundId = world.getBlock(bx, fy - 1, bz);
      if (groundId === BLOCK.AIR || BlockRegistry.isLiquid(groundId) || !world.isBlockSolid(bx, fy - 1, bz)) {
        continue;
      }
      const gbh = world.getBlockBoxHeight(bx, fy - 1, bz);
      if (!this._isSpaceClear(bx, fy, bz) || !this._isSpaceClear(bx, fy + 1, bz)) {
        continue;
      }
      return {
        x: bx + 0.5,
        y: fy - 1 + (gbh > 0 ? gbh : 1.0) + 0.01,
        z: bz + 0.5,
      };
    }
    return null;
  }

  findSafeExitSpot(bed, preferPos = null) {
    const rx = -bed.dz;
    const rz = bed.dx;
    const rawCandidates = [
      // Both sides of head & foot first (most natural Minecraft-like wake spot)
      { x: bed.headX + rx, z: bed.headZ + rz },
      { x: bed.headX - rx, z: bed.headZ - rz },
      { x: bed.footX + rx, z: bed.footZ + rz },
      { x: bed.footX - rx, z: bed.footZ - rz },
      // Foot & head ends as fallback
      { x: bed.footX - bed.dx, z: bed.footZ - bed.dz },
      { x: bed.headX + bed.dx, z: bed.headZ + bed.dz },
    ];

    const valid = [];
    for (const c of rawCandidates) {
      const spot = this._isValidExitTile(c.x, bed.footY, c.z);
      if (spot) valid.push(spot);
    }
    if (valid.length === 0) return null;

    if (preferPos) {
      valid.sort((a, b) => {
        const da = (a.x - preferPos.x) ** 2 + (a.z - preferPos.z) ** 2;
        const db = (b.x - preferPos.x) ** 2 + (b.z - preferPos.z) ** 2;
        return da - db;
      });
    }
    return valid[0];
  }

  checkBedUsability(bed) {
    if (!bed || !this.game.world.isBedValidAt({ x: bed.footX, y: bed.footY, z: bed.footZ })) {
      return { ok: false, reason: 'Bed is missing' };
    }
    if (!this._isBedClearAbove(bed)) {
      return { ok: false, reason: 'Bed is obstructed' };
    }
    const exit = this.findSafeExitSpot(bed, this.game.player.position);
    if (!exit) {
      return { ok: false, reason: 'No clear space beside bed' };
    }
    return { ok: true, exit };
  }

  findNearbyBed() {
    const { world, player, blockInteraction } = this.game;
    if (!world || !player) return null;

    // 1. Prioritize currently targeted bed if within reach
    const target = blockInteraction?.target;
    if (target && (target.blockId === BLOCK.BED_FOOT || target.blockId === BLOCK.BED_HEAD)) {
      const info = world.getBedInfo(target.x, target.y, target.z);
      if (info) {
        const dist = Math.hypot(player.position.x - info.centerX, player.position.z - info.centerZ);
        if (dist <= INTERACT_RANGE + 1.5 && Math.abs(player.position.y - info.footY) <= 2.4) {
          return info;
        }
      }
    }

    // 2. Otherwise scan radius around player for nearest bed
    const px = Math.floor(player.position.x);
    const py = Math.floor(player.position.y);
    const pz = Math.floor(player.position.z);
    let best = null;
    let bestDistSq = INTERACT_RANGE * INTERACT_RANGE;
    const seen = new Set();

    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -3; dz <= 3; dz++) {
        for (let dx = -3; dx <= 3; dx++) {
          const id = world.getBlock(px + dx, py + dy, pz + dz);
          if (id !== BLOCK.BED_FOOT && id !== BLOCK.BED_HEAD) continue;
          const info = world.getBedInfo(px + dx, py + dy, pz + dz);
          if (!info) continue;
          const key = `${info.footX},${info.footY},${info.footZ}`;
          if (seen.has(key)) continue;
          seen.add(key);

          const distSq = (player.position.x - info.centerX) ** 2 + (player.position.z - info.centerZ) ** 2;
          if (distSq <= bestDistSq) {
            bestDistSq = distSq;
            best = info;
          }
        }
      }
    }
    return best;
  }

  updatePrompt() {
    if (this.phase !== 'awake' || this.game.state !== 'playing' || this.game.player?.health.dead) {
      this.prompt = null;
      return;
    }
    const bed = this.findNearbyBed();
    if (!bed) {
      this.prompt = null;
      return;
    }
    const check = this.checkBedUsability(bed);
    if (!check.ok) {
      this.prompt = { text: check.reason, blocked: true, bed };
    } else {
      this.prompt = { text: 'Press E to Sleep', blocked: false, bed };
    }
  }

  _hasNearbyHostile(bed) {
    for (const m of this.game.mobManager.mobs) {
      if (m.hostile && !m.dead) {
        const d = Math.hypot(m.position.x - bed.centerX, m.position.z - bed.centerZ);
        if (d < 8) return true;
      }
    }
    return false;
  }

  _computeBedCamera(bed, preferSideSign) {
    const { world } = this.game;
    const rx = -bed.dz;
    const rz = bed.dx;
    const look = new THREE.Vector3(bed.centerX, bed.footY + 0.68, bed.centerZ);

    // Choose a cozy 3/4 bedside angle showing both bed profile and face on pillow
    const candidates = [
      new THREE.Vector3(-bed.dx * 1.15 + rx * preferSideSign * 2.35, 1.38, -bed.dz * 1.15 + rz * preferSideSign * 2.35),
      new THREE.Vector3(-bed.dx * 1.15 - rx * preferSideSign * 2.35, 1.38, -bed.dz * 1.15 - rz * preferSideSign * 2.35),
      new THREE.Vector3(-bed.dx * 2.4, 1.55, -bed.dz * 2.4),
      new THREE.Vector3(rx * preferSideSign * 2.1, 1.45, rz * preferSideSign * 2.1),
      new THREE.Vector3(0, 2.55, 0.05),
    ];

    let bestPos = look.clone().add(new THREE.Vector3(0, 1.65, 0.05));
    let bestDist = 0;

    for (const off of candidates) {
      const dir = off.clone().normalize();
      const maxD = off.length();
      let safeD = maxD;
      for (let d = 0.45; d <= maxD; d += 0.16) {
        const sx = look.x + dir.x * d;
        const sy = look.y + dir.y * d;
        const sz = look.z + dir.z * d;
        if (world.isBlockSolid(sx, sy, sz)) {
          safeD = Math.max(0.45, d - 0.28);
          break;
        }
      }
      if (safeD > bestDist) {
        bestDist = safeD;
        bestPos = look.clone().addScaledVector(dir, safeD);
      }
      if (safeD >= maxD - 0.05) break;
    }

    return { pos: bestPos, look };
  }

  tryStartSleep(targetBed = null) {
    if (this.phase !== 'awake') return false;
    const { player, world, cameraController, audio, ui, blockInteraction } = this.game;
    if (!player || player.health.dead) return false;

    const bed = targetBed || this.prompt?.bed || this.findNearbyBed();
    if (!bed) return false;

    // Always check bed validity & obstruction first
    const usable = this.checkBedUsability(bed);
    if (!usable.ok) {
      ui.toast(usable.reason, 1800);
      return false;
    }

    // Minecraft-style night-only sleeping rule
    if (!world.isNight()) {
      ui.toast('You can sleep only at night.', 2200);
      return false;
    }

    // Prevent sleeping if monsters are nearby at night
    if (this._hasNearbyHostile(bed)) {
      ui.toast('Cannot sleep — monsters are nearby!', 2200);
      return false;
    }

    // Save canonical bed spawn upon valid sleep
    player.bedSpawn = { x: bed.footX + 0.5, y: bed.footY + 0.62, z: bed.footZ + 0.5 };
    player.spawnPoint = { ...usable.exit };

    // Disable flying/sprinting/crouching/mining cleanly
    player.flying = false;
    player.sprinting = false;
    player.crouching = false;
    player.velocity.x = 0;
    player.velocity.y = 0;
    player.velocity.z = 0;
    player.fallDistance = 0;
    blockInteraction?.resetMining();

    this.bed = bed;
    this.startPos = { ...player.position };
    this.startYaw = cameraController.yaw;
    this.exitPos = usable.exit;

    // Compute exact lying root position (avatar root is at feet; head is +1.60 along +Z after X=+PI/2 tilt)
    // With root 0.96 back from bed center along (dx, dz):
    //   feet at 0.04 from foot edge, torso centered at 1.08, head at 1.64 (centered right on the pillow [1.36..1.84])
    this.bedLiePos = {
      x: bed.centerX - bed.dx * 0.96,
      y: bed.footY + 0.72,
      z: bed.centerZ - bed.dz * 0.96,
    };
    this.bedBodyYaw = Math.atan2(bed.dx, bed.dz);

    // Determine which side player approached from for natural bedside camera
    const rx = -bed.dz;
    const rz = bed.dx;
    const sideDot = (player.position.x - bed.centerX) * rx + (player.position.z - bed.centerZ) * rz;
    const preferSideSign = sideDot >= 0 ? 1 : -1;

    // Capture current camera pose so transition glides seamlessly from exact current view
    this.camStartPos.copy(cameraController.camera.position);
    const fwd = cameraController.getForwardDirection();
    this.camStartLook.copy(this.camStartPos).addScaledVector(fwd, 3.0);

    const bedCam = this._computeBedCamera(bed, preferSideSign);
    this.camBedPos.copy(bedCam.pos);
    this.camBedLook.copy(bedCam.look);

    // Face outward toward bed center when waking up
    this.wakeLookYaw = Math.atan2(this.exitPos.x - bed.centerX, this.exitPos.z - bed.centerZ);

    // Enable external cinematic camera and show articulated avatar
    cameraController.externalCameraActive = true;
    cameraController.handGroup.visible = false;
    cameraController.avatar.visible = true;
    cameraController.resetAvatarPose();
    cameraController.avatar.position.set(this.startPos.x, this.startPos.y, this.startPos.z);
    cameraController.avatar.rotation.set(0, this.startYaw, 0);

    this.phase = 'entering';
    this.phaseTime = 0;
    this.sleepTime = 0;
    this.fade = 0;
    this.morningReached = false;
    this.prompt = null;

    this.isSkippingNight = true;
    this.nightSkipProgress = 0;
    this.nightStartTime = world.timeOfDay;
    this.wakeHoldTimer = 0;

    audio.playSleep();
    return true;
  }

  requestWakeUp() {
    if (this.phase !== 'sleeping') return false;
    // Re-validate exit spot in case terrain changed nearby while sleeping
    if (this.bed && this.game.world.isBedValidAt({ x: this.bed.footX, y: this.bed.footY, z: this.bed.footZ })) {
      const safe = this.findSafeExitSpot(this.bed, this.exitPos);
      if (safe) this.exitPos = safe;
    }
    this.isSkippingNight = false;
    this.phase = 'waking';
    this.phaseTime = 0;
    return true;
  }

  onBedRemoved(x, y, z) {
    if (!this.isActive || !this.bed) return;
    const matchFoot = x === this.bed.footX && y === this.bed.footY && z === this.bed.footZ;
    const matchHead = x === this.bed.headX && y === this.bed.headY && z === this.bed.headZ;
    if (matchFoot || matchHead) {
      this.forceWake('Your bed was destroyed!');
    }
  }

  forceWake(reason = null) {
    if (this.phase === 'awake') return;
    const { player, cameraController, world, ui } = this.game;

    // Pick safest standing spot so player never falls through or gets stuck
    let safePos = this.exitPos;
    if (!safePos || world.isBlockSolid(safePos.x, safePos.y + 0.1, safePos.z) || world.isBlockSolid(safePos.x, safePos.y + 1.4, safePos.z)) {
      const fallback = this.startPos || player.position;
      safePos = {
        x: fallback.x,
        y: Math.max(fallback.y, world.getSurfaceY(fallback.x, fallback.z) + 0.05),
        z: fallback.z,
      };
    }

    player.position = { x: safePos.x, y: safePos.y, z: safePos.z };
    player.velocity = { x: 0, y: 0, z: 0 };
    player.grounded = true;
    player.fallDistance = 0;

    cameraController.externalCameraActive = false;
    cameraController.resetAvatarPose();
    cameraController.avatar.visible = cameraController.perspectiveMode !== 0;
    cameraController.handGroup.visible = cameraController.perspectiveMode === 0;
    cameraController.update(
      0,
      player.position,
      0,
      true,
      false,
      player.headUnderwater,
      this.game.settings.viewBobbing,
      false,
      world
    );

    this.phase = 'awake';
    this.phaseTime = 0;
    this.sleepTime = 0;
    this.fade = 0;
    this.bed = null;
    this.isSkippingNight = false;
    this.morningReached = false;
    if (reason) ui.toast(reason, 2200);
  }

  reset() {
    if (this.isActive) {
      this.forceWake();
    } else {
      this.prompt = null;
      this.fade = 0;
    }
  }

  _applyLyingPose(avatar, cc, lieT, breathPhase = 0) {
    // Recline smoothly backward onto mattress (+PI/2) so eyes face UP and head rests on pillow
    const tilt = easeInOutCubic(lieT) * (Math.PI / 2);
    cc.avatarBodyPivot.rotation.set(tilt, 0, 0);

    // Subtle pillow rest (negative X pitches head slightly forward/up onto raised pillow) & cozy breathing motion
    const breath = Math.sin(breathPhase) * 0.5 + 0.5;
    cc.avatarHeadPivot.rotation.set(-lieT * 0.22 - breath * 0.015 * lieT, 0, 0);
    cc.avatarArmLPivot.rotation.set(-0.06 * lieT, 0, -0.10 * lieT - breath * 0.018 * lieT);
    cc.avatarArmRPivot.rotation.set(-0.06 * lieT, 0, 0.10 * lieT + breath * 0.018 * lieT);
    cc.avatarLegLPivot.rotation.set(0.02 * lieT, 0, -0.02 * lieT);
    cc.avatarLegRPivot.rotation.set(0.02 * lieT, 0, 0.02 * lieT);
    cc.avatarTorso.scale.set(0.5, 0.68, 0.26 + breath * 0.02 * lieT);
    cc.setEyesClosed(lieT > 0.65);

    void avatar;
  }

  _finishWakeUp() {
    const { player, cameraController, world } = this.game;
    player.position = { x: this.exitPos.x, y: this.exitPos.y, z: this.exitPos.z };
    player.velocity = { x: 0, y: 0, z: 0 };
    player.grounded = true;
    player.fallDistance = 0;

    cameraController.externalCameraActive = false;
    cameraController.resetAvatarPose();
    cameraController.avatar.visible = cameraController.perspectiveMode !== 0;
    cameraController.handGroup.visible = cameraController.perspectiveMode === 0;
    cameraController.update(
      0,
      player.position,
      0,
      true,
      false,
      player.headUnderwater,
      this.game.settings.viewBobbing,
      false,
      world
    );

    this.phase = 'awake';
    this.phaseTime = 0;
    this.sleepTime = 0;
    this.fade = 0;
    this.bed = null;
    this.isSkippingNight = false;
    this.morningReached = false;
  }

  update(dt) {
    const { world, player, cameraController, ui } = this.game;
    if (!world || !player) return;

    if (this.phase === 'awake') {
      this.updatePrompt();
      return;
    }

    // Safety check every frame: if bed vanished while sleeping/animating, safely wake player
    if (!this.bed || !world.isBedValidAt({ x: this.bed.footX, y: this.bed.footY, z: this.bed.footZ })) {
      this.forceWake('Your bed was destroyed!');
      return;
    }

    const avatar = cameraController.avatar;
    const cam = cameraController.camera;
    const seatPos = {
      x: this.bed.centerX,
      y: this.bed.footY + 0.57,
      z: this.bed.centerZ,
    };

    if (this.phase === 'entering') {
      this.phaseTime += dt;
      const t = clamp01(this.phaseTime / ENTER_DURATION);

      // Step 1 (0..0.42): Move onto bed edge with natural walk swing
      // Step 2 (0.42..0.68): Turn cleanly to bed orientation & lower onto mattress
      // Step 3 (0.68..1.00): Lie back horizontally with head resting on pillow
      const moveT = easeInOutCubic(t / 0.48);
      const sitT = easeInOutCubic((t - 0.36) / 0.32);
      const lieT = easeInOutCubic((t - 0.58) / 0.42);

      const walkAmp = Math.sin(clamp01(t / 0.48) * Math.PI) * 0.45;
      const walkSwing = Math.sin(this.phaseTime * 11) * walkAmp;

      const x = lerp(lerp(this.startPos.x, seatPos.x, moveT), this.bedLiePos.x, lieT);
      const z = lerp(lerp(this.startPos.z, seatPos.z, moveT), this.bedLiePos.z, lieT);
      const arcY = Math.sin(moveT * Math.PI) * 0.16;
      const y = lerp(lerp(this.startPos.y, seatPos.y, sitT) + arcY, this.bedLiePos.y, lieT);

      avatar.position.set(x, y, z);
      avatar.rotation.set(0, lerpAngle(this.startYaw, this.bedBodyYaw, easeInOutCubic(t / 0.65)), 0);

      if (lieT < 0.01) {
        cameraController.avatarBodyPivot.rotation.set(0, 0, 0);
        cameraController.avatarLegLPivot.rotation.set(walkSwing - sitT * 0.85, 0, 0);
        cameraController.avatarLegRPivot.rotation.set(-walkSwing - sitT * 0.85, 0, 0);
        cameraController.avatarArmLPivot.rotation.set(-walkSwing * 0.7, 0, -0.06);
        cameraController.avatarArmRPivot.rotation.set(walkSwing * 0.7, 0, 0.06);
        cameraController.avatarHeadPivot.rotation.set(sitT * 0.12, 0, 0);
        cameraController.setEyesClosed(false);
      } else {
        this._applyLyingPose(avatar, cameraController, lieT, 0);
      }

      // Sync player logical position smoothly above the bed (prevents falling or wrong mob distances)
      player.position.x = x;
      player.position.y = Math.max(this.bed.footY + 0.56, y);
      player.position.z = z;

      // Smooth cinematic bedside camera glide
      const camT = easeOutCubic(t);
      cam.position.lerpVectors(this.camStartPos, this.camBedPos, camT);
      const look = new THREE.Vector3().lerpVectors(this.camStartLook, this.camBedLook, camT);
      cam.lookAt(look);

      // Gradual fade to black as player lies back
      this.fade = lieT * 0.68;

      if (t >= 1) {
        this.phase = 'sleeping';
        this.phaseTime = 0;
        this.sleepTime = 0;
      }
      return;
    }

    if (this.phase === 'sleeping') {
      this.sleepTime += dt;

      avatar.position.set(this.bedLiePos.x, this.bedLiePos.y, this.bedLiePos.z);
      avatar.rotation.set(0, this.bedBodyYaw, 0);
      this._applyLyingPose(avatar, cameraController, 1.0, this.sleepTime * 2.0);

      // Very gentle peaceful breathing sway on bedside camera
      const swayX = Math.sin(this.sleepTime * 0.55) * 0.08;
      const swayY = Math.cos(this.sleepTime * 0.75) * 0.04;
      cam.position.set(this.camBedPos.x + swayX, this.camBedPos.y + swayY, this.camBedPos.z);
      cam.lookAt(this.camBedLook);

      // Smooth fade to black -> night-to-morning transition -> fade in -> auto wake up
      if (this.isSkippingNight) {
        this.nightSkipProgress += dt / 2.6;
        const p = easeInOutCubic(this.nightSkipProgress);
        // Compute forward distance along 0..1 clock to sunrise (0.25)
        let delta = 0.25 - this.nightStartTime;
        if (delta <= 0) delta += 1.0;
        world.timeOfDay = (this.nightStartTime + delta * p) % 1.0;
        // Fade smoothly to full black in the middle of the night, then back toward morning light
        if (p < 0.35) {
          this.fade = lerp(0.68, 1.0, p / 0.35);
        } else if (p < 0.72) {
          this.fade = 1.0;
        } else {
          this.fade = lerp(1.0, 0.38, (p - 0.72) / 0.28);
        }

        if (this.nightSkipProgress >= 1) {
          this.isSkippingNight = false;
          this.morningReached = true;
          this.wakeHoldTimer = 0.35;
          world.timeOfDay = 0.25;
          world.dayCount += 1;
          world.weather = 'clear';
          player.health.heal(6);
          ui.toast(`Good morning · Day ${world.dayCount}`, 2400);
        }
      } else {
        this.wakeHoldTimer -= dt;
        this.fade = Math.max(0.24, this.fade - dt * 0.6);
        if (this.wakeHoldTimer <= 0) {
          this.requestWakeUp();
        }
      }
      return;
    }

    if (this.phase === 'waking') {
      this.phaseTime += dt;
      const t = clamp01(this.phaseTime / WAKE_DURATION);

      // Step 1 (0..0.52): Sit back up & open eyes
      // Step 2 (0.42..1.00): Step down onto validated standing spot beside bed
      const lieT = 1.0 - easeInOutCubic(t / 0.50);
      const stepT = easeInOutCubic((t - 0.38) / 0.62);

      const walkAmp = Math.sin(clamp01((t - 0.38) / 0.62) * Math.PI) * 0.45;
      const walkSwing = Math.sin(this.phaseTime * 11) * walkAmp;

      const x = lerp(lerp(this.bedLiePos.x, seatPos.x, 1.0 - lieT), this.exitPos.x, stepT);
      const z = lerp(lerp(this.bedLiePos.z, seatPos.z, 1.0 - lieT), this.exitPos.z, stepT);
      const arcY = Math.sin(stepT * Math.PI) * 0.14;
      const y = lerp(lerp(this.bedLiePos.y, seatPos.y, 1.0 - lieT), this.exitPos.y, stepT) + arcY;

      avatar.position.set(x, y, z);
      avatar.rotation.set(0, lerpAngle(this.bedBodyYaw, this.wakeLookYaw, easeInOutCubic(t / 0.72)), 0);

      if (lieT > 0.01) {
        this._applyLyingPose(avatar, cameraController, lieT, 0);
      } else {
        cameraController.avatarBodyPivot.rotation.set(0, 0, 0);
        cameraController.avatarLegLPivot.rotation.set(walkSwing, 0, 0);
        cameraController.avatarLegRPivot.rotation.set(-walkSwing, 0, 0);
        cameraController.avatarArmLPivot.rotation.set(-walkSwing * 0.7, 0, 0);
        cameraController.avatarArmRPivot.rotation.set(walkSwing * 0.7, 0, 0);
        cameraController.avatarHeadPivot.rotation.set(0, 0, 0);
        cameraController.setEyesClosed(false);
      }

      player.position.x = x;
      player.position.y = Math.max(this.exitPos.y, y);
      player.position.z = z;

      // Fade out sleep overlay smoothly back to bright morning
      this.fade = (1.0 - easeOutCubic(t)) * 0.32;

      // Compute destination camera matching current perspective mode
      const destEye = new THREE.Vector3(this.exitPos.x, this.exitPos.y + PLAYER_EYE_HEIGHT, this.exitPos.z);
      let destCamPos = destEye.clone();
      let destLook = destEye.clone().add(new THREE.Vector3(-Math.sin(cameraController.yaw), Math.sin(cameraController.pitch), -Math.cos(cameraController.yaw)));
      if (cameraController.perspectiveMode !== 0) {
        const sign = cameraController.perspectiveMode === 1 ? 1 : -1;
        const cosP = Math.cos(cameraController.pitch);
        const dx = Math.sin(cameraController.yaw) * cosP * sign;
        const dy = -Math.sin(cameraController.pitch) * sign;
        const dz = Math.cos(cameraController.yaw) * cosP * sign;
        const safeD = cameraController._computeSafeCameraDist(destEye.x, destEye.y, destEye.z, dx, dy, dz, 3.8, world);
        destCamPos.set(destEye.x + dx * safeD, destEye.y + dy * safeD + 0.15, destEye.z + dz * safeD);
        destLook.set(destEye.x, destEye.y - 0.12, destEye.z);
      }

      const camT = easeInOutCubic(t);
      cam.position.lerpVectors(this.camBedPos, destCamPos, camT);
      const look = new THREE.Vector3().lerpVectors(this.camBedLook, destLook, camT);
      cam.lookAt(look);

      if (t >= 1) {
        this._finishWakeUp();
      }
    }
  }
}
