import * as THREE from 'three';

const COL_DAY_SKY = new THREE.Color(0x78b7f5);
const COL_SUNSET_SKY = new THREE.Color(0xea8a56);
const COL_NIGHT_SKY = new THREE.Color(0x0c1428);
const COL_WATER_FOG = new THREE.Color(0x1f5ca8);

export class Lighting {
  constructor(scene) {
    this.scene = scene;
    this.skyColor = new THREE.Color(0x78b7f5);
    this.scene.background = this.skyColor;
    this.scene.fog = new THREE.Fog(0x78b7f5, 36, 92);

    this.hemi = new THREE.HemisphereLight(0xcbe5ff, 0x4d5b3e, 0.95);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff5de, 1.0);
    this.sun.position.set(45, 80, 35);
    this.sun.castShadow = false;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 160;
    const d = 42;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this._tmpColor = new THREE.Color();
  }

  setShadows(enabled) {
    this.sun.castShadow = enabled;
  }

  setFogRange(renderDistance) {
    const far = Math.max(48, renderDistance * 16 - 4);
    const near = Math.max(20, far * 0.48);
    this.scene.fog.near = near;
    this.scene.fog.far = far;
  }

  update(timeOfDay, playerPos, underwater = false) {
    const angle = (timeOfDay - 0.25) * Math.PI * 2;
    const sinA = Math.sin(angle);
    const sunB = Math.max(0, Math.min(1, sinA * 1.6 + 0.25));

    // Smooth day / sunset / night sky ramp
    if (sinA > 0.25) {
      this.skyColor.copy(COL_DAY_SKY);
    } else if (sinA > -0.22) {
      const t = (sinA + 0.22) / 0.47;
      if (t < 0.5) {
        this._tmpColor.copy(COL_NIGHT_SKY).lerp(COL_SUNSET_SKY, t * 2);
      } else {
        this._tmpColor.copy(COL_SUNSET_SKY).lerp(COL_DAY_SKY, (t - 0.5) * 2);
      }
      this.skyColor.copy(this._tmpColor);
    } else {
      this.skyColor.copy(COL_NIGHT_SKY);
    }

    if (underwater) {
      this.scene.fog.color.copy(COL_WATER_FOG);
      this.scene.background = COL_WATER_FOG;
      this.scene.fog.near = 2;
      this.scene.fog.far = 22;
    } else {
      this.scene.fog.color.copy(this.skyColor);
      this.scene.background = this.skyColor;
    }

    // Light positions track player for crisp shadows
    this.sun.position.set(
      playerPos.x + Math.cos(angle) * 58,
      playerPos.y + Math.max(12, Math.abs(sinA) * 65),
      playerPos.z - 28
    );
    this.sun.target.position.set(playerPos.x, playerPos.y, playerPos.z);
    this.sun.target.updateMatrixWorld();

    this.sun.intensity = 0.2 + sunB * 0.9;
    this.hemi.intensity = 0.34 + sunB * 0.65;
    if (sinA > -0.15 && sinA < 0.25) {
      this.sun.color.setHex(0xffbe82);
    } else if (sinA <= -0.15) {
      this.sun.color.setHex(0x88a8e8);
    } else {
      this.sun.color.setHex(0xfff7e6);
    }

    return sunB;
  }
}
