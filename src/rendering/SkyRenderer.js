import * as THREE from 'three';

export class SkyRenderer {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    // Sun
    this.sun = new THREE.Mesh(
      new THREE.BoxGeometry(16, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe484, fog: false })
    );
    this.group.add(this.sun);

    // Moon
    this.moon = new THREE.Mesh(
      new THREE.BoxGeometry(12, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xdce6f5, fog: false })
    );
    this.group.add(this.moon);

    // Stars (single Points draw call)
    const starCount = 240;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.85 + 0.12);
      const r = 175;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.8,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.group.add(this.stars);

    // Lightweight drifting voxel clouds (single InstancedMesh draw call!)
    const cloudCount = 26;
    const cloudGeo = new THREE.BoxGeometry(18, 3.2, 14);
    this.cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      fog: true,
    });
    this.clouds = new THREE.InstancedMesh(cloudGeo, this.cloudMat, cloudCount);
    this.clouds.frustumCulled = false;
    this.cloudOffsets = [];
    this._dummy = new THREE.Object3D();
    for (let i = 0; i < cloudCount; i++) {
      const ox = (Math.random() - 0.5) * 260;
      const oz = (Math.random() - 0.5) * 260;
      const sx = 0.8 + Math.random() * 1.4;
      const sz = 0.7 + Math.random() * 1.2;
      this.cloudOffsets.push({ ox, oz, sx, sz });
    }
    this.scene.add(this.clouds);
    this.cloudDrift = 0;
  }

  setCloudsVisible(visible) {
    this.clouds.visible = visible;
  }

  update(dt, timeOfDay, playerPos, sunBrightness) {
    this.group.position.set(playerPos.x, Math.max(30, playerPos.y), playerPos.z);

    // Orbit sun & moon around the sky dome
    const angle = (timeOfDay - 0.25) * Math.PI * 2;
    const orbit = 165;
    this.sun.position.set(Math.cos(angle) * orbit, Math.sin(angle) * orbit, -25);
    this.sun.lookAt(this.group.position);

    this.moon.position.set(-Math.cos(angle) * orbit, -Math.sin(angle) * orbit, 25);
    this.moon.lookAt(this.group.position);

    // Fade stars in at night
    this.starMat.opacity = Math.max(0, Math.min(0.95, 1.0 - sunBrightness * 2.2));
    this.stars.visible = this.starMat.opacity > 0.02;

    // Tint clouds gently by time of day
    if (sunBrightness > 0.6) {
      this.cloudMat.color.setHex(0xffffff);
      this.cloudMat.opacity = 0.74;
    } else if (sunBrightness > 0.2) {
      this.cloudMat.color.setHex(0xffc99e);
      this.cloudMat.opacity = 0.64;
    } else {
      this.cloudMat.color.setHex(0x4a556e);
      this.cloudMat.opacity = 0.35;
    }

    // Drift clouds relative to player
    if (this.clouds.visible) {
      this.cloudDrift = (this.cloudDrift + dt * 2.2) % 260;
      for (let i = 0; i < this.cloudOffsets.length; i++) {
        const c = this.cloudOffsets[i];
        const x = playerPos.x + (((c.ox + this.cloudDrift + 130) % 260) - 130);
        const z = playerPos.z + c.oz;
        this._dummy.position.set(x, 84, z);
        this._dummy.scale.set(c.sx, 1, c.sz);
        this._dummy.updateMatrix();
        this.clouds.setMatrixAt(i, this._dummy.matrix);
      }
      this.clouds.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this.sun.geometry.dispose();
    this.sun.material.dispose();
    this.moon.geometry.dispose();
    this.moon.material.dispose();
    this.stars.geometry.dispose();
    this.starMat.dispose();
    this.clouds.geometry.dispose();
    this.cloudMat.dispose();
    this.group.removeFromParent();
    this.clouds.removeFromParent();
  }
}
