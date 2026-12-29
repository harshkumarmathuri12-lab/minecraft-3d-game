import * as THREE from 'three';
import { PLAYER_EYE_HEIGHT } from '../core/Constants.js';
import { HeldItemModelFactory } from '../rendering/HeldItemModelFactory.js';

export class CameraController {
  constructor(camera, textureManager = null) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = 0;
    this.baseFov = 75;
    this.currentFov = 75;
    this.bobTime = 0;
    this.bobAmount = 0;
    this.swingTime = 0;
    this.swingDuration = 0.24;
    this.swingActive = false;
    this.perspectiveMode = 0; // 0 = first-person, 1 = third-person back, 2 = third-person front
    this.currentCamDist = 0;
    this.avatarWalkPhase = 0;
    this.crouchOffset = 0;

    this._dir = new THREE.Vector3();

    // First-person held item viewmodel attached to camera
    this.handGroup = new THREE.Group();
    this.handGroup.position.set(0.42, -0.32, -0.6);
    this.modelFactory = textureManager ? new HeldItemModelFactory(textureManager) : null;
    this.currentHeldId = undefined;
    this.activeModel = null;
    if (this.modelFactory) {
      this.setHeldItem(null);
    }
    this.camera.add(this.handGroup);

    // Articulated third-person & sleeping player avatar mesh
    // Hierarchy: avatar -> bodyPivot (for lying down / breathing) -> torso, headPivot, armLPivot, armRPivot, legLPivot, legRPivot
    this.avatar = new THREE.Group();
    this.avatar.rotation.order = 'YXZ';
    this.avatarBodyPivot = new THREE.Group();
    this.avatarBodyPivot.rotation.order = 'YXZ';
    this.avatar.add(this.avatarBodyPivot);

    const skinMat = new THREE.MeshLambertMaterial({ color: 0xd9b38c });
    const hairMat = new THREE.MeshLambertMaterial({ color: 0x4a311e });
    const jacketMat = new THREE.MeshLambertMaterial({ color: 0x3b82f6 });
    const pantsMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    const lidMat = new THREE.MeshBasicMaterial({ color: 0x3b2a1d });
    const box = new THREE.BoxGeometry(1, 1, 1);

    const torso = new THREE.Mesh(box, jacketMat);
    torso.scale.set(0.5, 0.68, 0.26);
    torso.position.set(0, 1.04, 0);
    torso.castShadow = true;
    this.avatarTorso = torso;

    // Head pivoted at the neck (y = 1.38)
    this.avatarHeadPivot = new THREE.Group();
    this.avatarHeadPivot.position.set(0, 1.38, 0);
    const head = new THREE.Mesh(box, skinMat);
    head.scale.set(0.42, 0.42, 0.42);
    head.position.set(0, 0.22, 0);
    head.castShadow = true;
    const hair = new THREE.Mesh(box, hairMat);
    hair.scale.set(0.44, 0.14, 0.44);
    hair.position.set(0, 0.38, 0.01);
    // Open eyes on -Z (player forward direction)
    this.avatarEyeL = new THREE.Mesh(box, eyeMat);
    this.avatarEyeL.scale.set(0.06, 0.06, 0.03);
    this.avatarEyeL.position.set(-0.09, 0.22, -0.215);
    this.avatarEyeR = this.avatarEyeL.clone();
    this.avatarEyeR.position.x = 0.09;
    // Closed peaceful eyelids (shown while sleeping)
    this.avatarLidL = new THREE.Mesh(box, lidMat);
    this.avatarLidL.scale.set(0.085, 0.022, 0.032);
    this.avatarLidL.position.set(-0.09, 0.215, -0.216);
    this.avatarLidL.visible = false;
    this.avatarLidR = this.avatarLidL.clone();
    this.avatarLidR.position.x = 0.09;
    this.avatarLidR.visible = false;
    this.avatarHeadPivot.add(head, hair, this.avatarEyeL, this.avatarEyeR, this.avatarLidL, this.avatarLidR);

    // Arms pivoted at shoulders (y = 1.34)
    this.avatarArmLPivot = new THREE.Group();
    this.avatarArmLPivot.position.set(-0.36, 1.34, 0);
    this.avatarArmL = new THREE.Mesh(box, jacketMat);
    this.avatarArmL.scale.set(0.2, 0.64, 0.2);
    this.avatarArmL.position.set(0, -0.30, 0);
    this.avatarArmL.castShadow = true;
    this.avatarArmLPivot.add(this.avatarArmL);

    this.avatarArmRPivot = new THREE.Group();
    this.avatarArmRPivot.position.set(0.36, 1.34, 0);
    this.avatarArmR = new THREE.Mesh(box, jacketMat);
    this.avatarArmR.scale.set(0.2, 0.64, 0.2);
    this.avatarArmR.position.set(0, -0.30, 0);
    this.avatarArmR.castShadow = true;
    this.avatarArmRPivot.add(this.avatarArmR);

    // Legs pivoted at hips (y = 0.68)
    this.avatarLegLPivot = new THREE.Group();
    this.avatarLegLPivot.position.set(-0.13, 0.68, 0);
    this.avatarLegL = new THREE.Mesh(box, pantsMat);
    this.avatarLegL.scale.set(0.22, 0.68, 0.22);
    this.avatarLegL.position.set(0, -0.34, 0);
    this.avatarLegL.castShadow = true;
    this.avatarLegLPivot.add(this.avatarLegL);

    this.avatarLegRPivot = new THREE.Group();
    this.avatarLegRPivot.position.set(0.13, 0.68, 0);
    this.avatarLegR = new THREE.Mesh(box, pantsMat);
    this.avatarLegR.scale.set(0.22, 0.68, 0.22);
    this.avatarLegR.position.set(0, -0.34, 0);
    this.avatarLegR.castShadow = true;
    this.avatarLegRPivot.add(this.avatarLegR);

    this.avatarBodyPivot.add(
      torso,
      this.avatarHeadPivot,
      this.avatarArmLPivot,
      this.avatarArmRPivot,
      this.avatarLegLPivot,
      this.avatarLegRPivot
    );
    this.avatar.visible = false;
    this.externalCameraActive = false;
  }

  get thirdPerson() {
    return this.perspectiveMode !== 0;
  }

  attachAvatarToScene(scene) {
    if (!this.avatar.parent) scene.add(this.avatar);
  }

  cyclePerspective() {
    this.perspectiveMode = (this.perspectiveMode + 1) % 3;
    return this.perspectiveMode;
  }

  getPerspectiveLabel() {
    if (this.perspectiveMode === 1) return 'Third-person (Back)';
    if (this.perspectiveMode === 2) return 'Third-person (Front)';
    return 'First-person';
  }

  togglePerspective() {
    return this.cyclePerspective() !== 0;
  }

  setFov(fov) {
    this.baseFov = Math.max(50, Math.min(110, fov));
    this.currentFov = this.baseFov;
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
  }

  rotate(dx, dy, sensitivity = 1.0, invertY = false) {
    const scale = 0.0022 * sensitivity;
    this.yaw -= dx * scale;
    this.pitch -= dy * scale * (invertY ? -1 : 1);
    const limit = Math.PI / 2 - 0.015;
    this.pitch = Math.max(-limit, Math.min(limit, this.pitch));
  }

  triggerSwing() {
    this.swingActive = true;
    this.swingTime = 0;
  }

  setHeldItem(itemId) {
    const normalized = itemId ?? null;
    if (this.currentHeldId === normalized || !this.modelFactory) return;
    this.currentHeldId = normalized;
    if (this.activeModel) {
      this.handGroup.remove(this.activeModel);
    }
    this.activeModel = this.modelFactory.getModel(normalized);
    this.handGroup.add(this.activeModel);
  }

  dispose() {
    if (this.modelFactory) {
      this.modelFactory.dispose();
      this.modelFactory = null;
    }
  }

  _computeSafeCameraDist(px, py, pz, dx, dy, dz, maxDist, world) {
    if (!world || !world.isBlockSolid) return maxDist;
    const step = 0.18;
    for (let d = 0.4; d <= maxDist; d += step) {
      if (world.isBlockSolid(px + dx * d, py + dy * d, pz + dz * d)) {
        return Math.max(0.35, d - 0.24);
      }
    }
    return maxDist;
  }

  setEyesClosed(closed) {
    this.avatarEyeL.visible = !closed;
    this.avatarEyeR.visible = !closed;
    this.avatarLidL.visible = closed;
    this.avatarLidR.visible = closed;
  }

  resetAvatarPose() {
    this.avatarBodyPivot.position.set(0, 0, 0);
    this.avatarBodyPivot.rotation.set(0, 0, 0);
    this.avatarHeadPivot.rotation.set(0, 0, 0);
    this.avatarArmLPivot.rotation.set(0, 0, 0);
    this.avatarArmRPivot.rotation.set(0, 0, 0);
    this.avatarLegLPivot.rotation.set(0, 0, 0);
    this.avatarLegRPivot.rotation.set(0, 0, 0);
    this.avatarTorso.scale.set(0.5, 0.68, 0.26);
    this.setEyesClosed(false);
  }

  update(dt, playerPos, horizontalSpeed, isGrounded, isSprinting, isInWater, viewBobbing, isCrouching = false, world = null) {
    if (this.externalCameraActive) {
      return;
    }

    // Smooth FOV boost while sprinting
    const targetFov = isSprinting ? this.baseFov + 9 : (isInWater ? this.baseFov - 6 : this.baseFov);
    if (Math.abs(targetFov - this.currentFov) > 0.05) {
      this.currentFov += (targetFov - this.currentFov) * Math.min(1, dt * 10);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Smooth crouch eye offset
    const targetCrouch = isCrouching ? -0.28 : 0;
    this.crouchOffset += (targetCrouch - this.crouchOffset) * Math.min(1, dt * 14);

    // View bobbing
    const bobTarget = viewBobbing && isGrounded && horizontalSpeed > 0.5 ? Math.min(1, horizontalSpeed / 6) : 0;
    this.bobAmount += (bobTarget - this.bobAmount) * Math.min(1, dt * 12);
    if (this.bobAmount > 0.001) {
      this.bobTime += dt * (isSprinting ? 11.5 : 8.5);
    }
    const bobY = Math.sin(this.bobTime * 2) * 0.045 * this.bobAmount;
    const bobX = Math.cos(this.bobTime) * 0.03 * this.bobAmount;

    const eyeX = playerPos.x;
    const eyeY = playerPos.y + PLAYER_EYE_HEIGHT + this.crouchOffset;
    const eyeZ = playerPos.z;

    if (this.perspectiveMode !== 0) {
      this.handGroup.visible = false;
      this.avatar.visible = true;
      this.resetAvatarPose();
      this.avatar.position.set(playerPos.x, playerPos.y, playerPos.z);
      this.avatar.rotation.set(0, this.yaw, 0);

      // Articulated avatar limb walk/swim animation around shoulder & hip pivots
      if (horizontalSpeed > 0.3) {
        this.avatarWalkPhase += dt * (isSprinting ? 12 : 8.5);
      }
      const swing = horizontalSpeed > 0.3 ? Math.sin(this.avatarWalkPhase) * 0.52 : 0;
      this.avatarLegLPivot.rotation.x = swing;
      this.avatarLegRPivot.rotation.x = -swing;
      this.avatarArmLPivot.rotation.x = -swing * 0.75;
      this.avatarArmRPivot.rotation.x = swing * 0.75;

      // Back view (+1 behind player) vs Front view (-1 in front of player)
      const sign = this.perspectiveMode === 1 ? 1 : -1;
      const cosP = Math.cos(this.pitch);
      const sinP = Math.sin(this.pitch);
      const dx = Math.sin(this.yaw) * cosP * sign;
      const dy = -sinP * sign;
      const dz = Math.cos(this.yaw) * cosP * sign;

      const targetDist = 3.8;
      const safeDist = this._computeSafeCameraDist(eyeX, eyeY, eyeZ, dx, dy, dz, targetDist, world);
      // Pull in immediately on wall collision, ease back out smoothly
      if (safeDist < this.currentCamDist || dt === 0) {
        this.currentCamDist = safeDist;
      } else {
        this.currentCamDist += (safeDist - this.currentCamDist) * Math.min(1, dt * 12);
      }

      this.camera.position.set(
        eyeX + dx * this.currentCamDist,
        eyeY + dy * this.currentCamDist + 0.15,
        eyeZ + dz * this.currentCamDist
      );
      this.camera.lookAt(eyeX, eyeY - 0.12, eyeZ);
    } else {
      this.currentCamDist = 0;
      this.handGroup.visible = true;
      this.avatar.visible = false;
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      this.camera.rotation.z = 0;
      this.camera.position.set(eyeX + bobX, eyeY + bobY, eyeZ);
    }

    // Hand swing animation
    let swingAngle = 0;
    let swingZ = 0;
    if (this.swingActive) {
      this.swingTime += dt;
      const t = Math.min(1, this.swingTime / this.swingDuration);
      swingAngle = Math.sin(t * Math.PI) * 1.15;
      swingZ = Math.sin(t * Math.PI) * 0.14;
      if (t >= 1) this.swingActive = false;
    }
    this.handGroup.position.set(
      0.4 + bobX * 0.6,
      -0.31 + bobY * 0.8 + swingZ * 0.35,
      -0.58 - swingZ
    );
    this.handGroup.rotation.set(-swingAngle * 0.85, -swingAngle * 0.25, swingAngle * 0.35);
  }

  // Always returns the player's true forward aim vector (works in 1P, 3P Back, and 3P Front!)
  getForwardDirection() {
    const cosP = Math.cos(this.pitch);
    return this._dir.set(
      -Math.sin(this.yaw) * cosP,
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * cosP
    );
  }

  getEyePosition(playerPos, isCrouching = false) {
    return {
      x: playerPos.x,
      y: playerPos.y + PLAYER_EYE_HEIGHT + (isCrouching ? -0.28 : 0),
      z: playerPos.z,
    };
  }

  getFlatForward() {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  getFlatRight() {
    return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
  }
}
