import * as THREE from 'three';

// Single InstancedMesh pooled particle system (1 draw call!)
export class ParticleSystem {
  constructor(scene, maxParticles = 140) {
    this.scene = scene;
    this.maxParticles = maxParticles;
    this.pool = [];
    this.cursor = 0;

    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.instanced = new THREE.InstancedMesh(geo, mat, maxParticles);
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instanced.frustumCulled = false;

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    for (let i = 0; i < maxParticles; i++) {
      this.pool.push({
        active: false,
        x: 0, y: -100, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 0.5, scale: 1,
      });
      this._dummy.position.set(0, -1000, 0);
      this._dummy.scale.set(0, 0, 0);
      this._dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this._dummy.matrix);
      this.instanced.setColorAt(i, this._color.setHex(0xffffff));
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.instanced);
    this.enabled = true;
    this.scaleCap = 1.0;
  }

  setLimit(limit) {
    this.scaleCap = Math.max(0.25, Math.min(1.0, limit / this.maxParticles));
  }

  spawnBlockBurst(x, y, z, colorHex, count = 10) {
    if (!this.enabled) return;
    const actual = Math.max(1, Math.round(count * this.scaleCap));
    this._color.set(colorHex || '#aaaaaa');

    for (let i = 0; i < actual; i++) {
      const p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % this.maxParticles;

      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.65;
      p.y = y + (Math.random() - 0.5) * 0.65;
      p.z = z + (Math.random() - 0.5) * 0.65;
      p.vx = (Math.random() - 0.5) * 4.2;
      p.vy = 1.8 + Math.random() * 3.4;
      p.vz = (Math.random() - 0.5) * 4.2;
      p.maxLife = 0.35 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.scale = 0.6 + Math.random() * 0.7;
      this.instanced.setColorAt(this.cursor === 0 ? this.maxParticles - 1 : this.cursor - 1, this._color);
    }
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
  }

  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.scale.set(0, 0, 0);
        this._dummy.position.set(0, -1000, 0);
        this._dummy.updateMatrix();
        this.instanced.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (p.life / p.maxLife);
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.scale.set(s, s, s);
      this._dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this._dummy.matrix);
    }
    if (dirty) {
      this.instanced.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this.instanced.geometry.dispose();
    this.instanced.material.dispose();
    this.instanced.removeFromParent();
  }
}
