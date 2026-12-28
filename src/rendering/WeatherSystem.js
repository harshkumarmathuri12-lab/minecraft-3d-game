import * as THREE from 'three';
import { BIOME } from '../core/Constants.js';

// Single InstancedMesh weather particles (rain / biome-aware snow)
export class WeatherSystem {
  constructor(scene, count = 160) {
    this.scene = scene;
    this.count = count;
    const geo = new THREE.BoxGeometry(0.06, 0.55, 0.06);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xaad4ff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, count);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.scene.add(this.mesh);

    this._dummy = new THREE.Object3D();
    this.drops = [];
    for (let i = 0; i < count; i++) {
      this.drops.push({
        ox: (Math.random() - 0.5) * 34,
        oy: Math.random() * 22,
        oz: (Math.random() - 0.5) * 34,
        speed: 13 + Math.random() * 6,
      });
    }
  }

  update(dt, weather, biome, playerPos) {
    const active = weather === 'rain' && biome !== BIOME.DESERT;
    this.mesh.visible = active;
    if (!active) return;

    const isSnow = biome === BIOME.SNOW;
    this.mat.color.setHex(isSnow ? 0xf2f7ff : 0x99ccff);
    this.mat.opacity = isSnow ? 0.8 : 0.45;
    const speedScale = isSnow ? 0.25 : 1.0;
    const sy = isSnow ? 0.25 : 1.0;
    const sxz = isSnow ? 2.1 : 1.0;

    for (let i = 0; i < this.count; i++) {
      const d = this.drops[i];
      d.oy -= d.speed * speedScale * dt;
      if (d.oy < -2) {
        d.oy = 20;
        d.ox = (Math.random() - 0.5) * 34;
        d.oz = (Math.random() - 0.5) * 34;
      }
      this._dummy.position.set(playerPos.x + d.ox, playerPos.y + d.oy, playerPos.z + d.oz);
      this._dummy.scale.set(sxz, sy, sxz);
      this._dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.removeFromParent();
  }
}
