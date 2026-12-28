import * as THREE from 'three';
import { Entity } from './Entity.js';
import { AIController } from './AIController.js';
import { ITEM } from '../core/Constants.js';

const SHARED_GEO = new THREE.BoxGeometry(1, 1, 1);

const ENEMY_SPECS = {
  zombie: {
    hp: 18, speed: 2.35, damage: 3, range: 1.55, width: 0.6, height: 1.85,
    skin: 0x5f8f54, shirt: 0x3b6e7f, pants: 0x3c436b,
    drop: ITEM.ROTTEN_FLESH, xp: 6, burnsInDay: true,
  },
  skeleton: {
    hp: 14, speed: 2.65, damage: 3.5, range: 1.6, width: 0.56, height: 1.85,
    skin: 0xdcdad2, shirt: 0xbbb8af, pants: 0x9c9a92,
    drop: ITEM.BONE, xp: 7, burnsInDay: true,
  },
  spider: {
    hp: 14, speed: 3.25, damage: 2.5, range: 1.55, width: 0.9, height: 0.72,
    skin: 0x2b292e, shirt: 0x36333b, pants: 0x1e1c20,
    drop: ITEM.STRING, xp: 6, burnsInDay: false,
  },
};

export class Enemy extends Entity {
  constructor(kind, x, y, z) {
    const spec = ENEMY_SPECS[kind] || ENEMY_SPECS.zombie;
    super(x, y, z, spec.width, spec.height);
    this.kind = kind;
    this.spec = spec;
    this.hostile = true;
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.ai = new AIController();
    this.attackCooldown = 0;
    this.burnTick = 0;
    this._buildMesh();
  }

  _buildMesh() {
    const s = this.spec;
    const g = new THREE.Group();
    this.skinMat = new THREE.MeshLambertMaterial({ color: s.skin });
    this.shirtMat = new THREE.MeshLambertMaterial({ color: s.shirt });
    const pantsMat = new THREE.MeshLambertMaterial({ color: s.pants });
    this.limbs = [];

    if (this.kind === 'spider') {
      const body = new THREE.Mesh(SHARED_GEO, this.skinMat);
      body.scale.set(0.68, 0.38, 0.85);
      body.position.set(0, 0.36, 0);
      g.add(body);
      const head = new THREE.Mesh(SHARED_GEO, this.shirtMat);
      head.scale.set(0.46, 0.3, 0.38);
      head.position.set(0, 0.36, 0.52);
      g.add(head);
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
      const eL = new THREE.Mesh(SHARED_GEO, eyeMat);
      eL.scale.set(0.1, 0.08, 0.04);
      eL.position.set(-0.12, 0.04, 0.2);
      head.add(eL);
      const eR = eL.clone();
      eR.position.x = 0.12;
      head.add(eR);
      for (let side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const leg = new THREE.Mesh(SHARED_GEO, pantsMat);
          leg.scale.set(0.55, 0.08, 0.08);
          leg.position.set(side * 0.45, 0.22, -0.25 + i * 0.18);
          leg.rotation.z = side * -0.4;
          g.add(leg);
          this.limbs.push(leg);
        }
      }
    } else {
      const legW = this.kind === 'skeleton' ? 0.12 : 0.2;
      const legL = new THREE.Mesh(SHARED_GEO, pantsMat);
      legL.scale.set(legW, 0.68, legW);
      legL.position.set(-0.14, 0.34, 0);
      g.add(legL);
      const legR = legL.clone();
      legR.position.x = 0.14;
      g.add(legR);
      this.limbs.push(legL, legR);

      const torso = new THREE.Mesh(SHARED_GEO, this.shirtMat);
      torso.scale.set(this.kind === 'skeleton' ? 0.36 : 0.48, 0.68, 0.26);
      torso.position.set(0, 1.02, 0);
      g.add(torso);

      const head = new THREE.Mesh(SHARED_GEO, this.skinMat);
      head.scale.set(0.42, 0.42, 0.42);
      head.position.set(0, 1.58, 0);
      g.add(head);

      const eyeMat = new THREE.MeshBasicMaterial({ color: this.kind === 'skeleton' ? 0x111111 : 0x220000 });
      const eL = new THREE.Mesh(SHARED_GEO, eyeMat);
      eL.scale.set(0.08, 0.06, 0.03);
      eL.position.set(-0.1, 0.02, 0.21);
      head.add(eL);
      const eR = eL.clone();
      eR.position.x = 0.1;
      head.add(eR);

      // Arms raised forward for zombie vibe
      const armL = new THREE.Mesh(SHARED_GEO, this.skinMat);
      armL.scale.set(legW, 0.6, legW);
      armL.position.set(-0.34, 1.16, this.kind === 'zombie' ? 0.24 : 0.1);
      armL.rotation.x = this.kind === 'zombie' ? -1.3 : -0.4;
      g.add(armL);
      const armR = armL.clone();
      armR.position.x = 0.34;
      g.add(armR);
    }

    this.mesh = g;
  }

  onHit(amount, knockX, knockZ) {
    this.hp -= amount;
    this.hitFlash = 0.22;
    this.velocity.x += knockX * 6.0;
    this.velocity.z += knockZ * 6.0;
    this.velocity.y = 3.5;
    if (this.hp <= 0) this.dead = true;
  }

  update(dt, world, playerPos, isDay, onAttackPlayer) {
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    // Undead take slow sunlight damage during daytime
    if (isDay && this.spec.burnsInDay) {
      this.burnTick += dt;
      if (this.burnTick >= 1.5) {
        this.burnTick = 0;
        this.hp -= 2;
        this.hitFlash = 0.2;
        if (this.hp <= 0) {
          this.dead = true;
          return;
        }
      }
    }

    const steer = this.ai.steerToward(this.position, playerPos);
    let dir = { x: 0, z: 0 };
    let speed = this.spec.speed;

    if (steer.dist < 22) {
      dir = steer;
      this.yaw = steer.yaw;
      if (steer.dist < this.spec.range && Math.abs(playerPos.y - this.position.y) < 1.9 && this.attackCooldown <= 0) {
        this.attackCooldown = 1.05;
        onAttackPlayer(this.spec.damage, steer.x, steer.z);
      }
    } else {
      dir = this.ai.updateWander(dt);
      speed *= 0.55;
      if (dir.x !== 0 || dir.z !== 0) this.yaw = Math.atan2(dir.x, dir.z);
    }

    this.velocity.x += (dir.x * speed - this.velocity.x) * Math.min(1, 5.5 * dt);
    this.velocity.z += (dir.z * speed - this.velocity.z) * Math.min(1, 5.5 * dt);
    this.stepPhysics(world, dt);

    const moving = Math.hypot(this.velocity.x, this.velocity.z) > 0.25;
    if (moving) this.walkPhase += dt * 8.5;
    const swing = moving ? Math.sin(this.walkPhase) * 0.5 : 0;
    if (this.kind === 'spider') {
      this.limbs.forEach((l, i) => { l.rotation.y = i % 2 === 0 ? swing * 0.5 : -swing * 0.5; });
    } else {
      this.limbs[0].rotation.x = swing;
      this.limbs[1].rotation.x = -swing;
    }

    this.mesh.position.set(this.position.x, this.position.y, this.position.z);
    this.mesh.rotation.y = this.yaw;

    if (this.hitFlash > 0) {
      this.skinMat.emissive.setHex(0xcc3311);
      this.shirtMat.emissive.setHex(0xcc3311);
    } else if (isDay && this.spec.burnsInDay) {
      this.skinMat.emissive.setHex(0x662200);
      this.shirtMat.emissive.setHex(0x441100);
    } else {
      this.skinMat.emissive.setHex(0x000000);
      this.shirtMat.emissive.setHex(0x000000);
    }
  }
}
