import * as THREE from 'three';
import { Entity } from './Entity.js';
import { AIController } from './AIController.js';
import { ITEM } from '../core/Constants.js';

const SHARED_GEO = new THREE.BoxGeometry(1, 1, 1);

const ANIMAL_SPECS = {
  cow: {
    hp: 10, speed: 1.5, width: 0.75, height: 1.15,
    bodyCol: 0x5c4028, headCol: 0x6b4c32, legCol: 0x3f2b1b, accentCol: 0xd9cfc1,
    bodyScale: [0.68, 0.56, 1.05], headScale: [0.46, 0.44, 0.42], legScale: [0.18, 0.46, 0.18],
    drop: ITEM.RAW_BEEF, xp: 2,
  },
  sheep: {
    hp: 8, speed: 1.45, width: 0.68, height: 1.05,
    bodyCol: 0xf0efe9, headCol: 0xd8c3b0, legCol: 0xc2aa96, accentCol: 0xdddcd4,
    bodyScale: [0.62, 0.54, 0.92], headScale: [0.38, 0.36, 0.42], legScale: [0.16, 0.42, 0.16],
    drop: ITEM.WOOL, xp: 2,
  },
  pig: {
    hp: 8, speed: 1.55, width: 0.65, height: 0.85,
    bodyCol: 0xe89ca6, headCol: 0xf0aeb7, legCol: 0xd98490, accentCol: 0xc96976,
    bodyScale: [0.58, 0.46, 0.86], headScale: [0.4, 0.36, 0.4], legScale: [0.16, 0.32, 0.16],
    drop: ITEM.RAW_PORK, xp: 2,
  },
  chicken: {
    hp: 4, speed: 1.8, width: 0.45, height: 0.62,
    bodyCol: 0xf7f7f2, headCol: 0xf7f7f2, legCol: 0xe0aa32, accentCol: 0xd94436,
    bodyScale: [0.34, 0.32, 0.44], headScale: [0.22, 0.24, 0.22], legScale: [0.06, 0.22, 0.06],
    drop: ITEM.RAW_CHICKEN, xp: 1,
  },
};

export class Animal extends Entity {
  constructor(kind, x, y, z) {
    const spec = ANIMAL_SPECS[kind] || ANIMAL_SPECS.sheep;
    super(x, y, z, spec.width, spec.height);
    this.kind = kind;
    this.spec = spec;
    this.hostile = false;
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.ai = new AIController();
    this.fleeTarget = null;
    this._buildMesh();
  }

  _buildMesh() {
    const s = this.spec;
    const g = new THREE.Group();
    this.bodyMat = new THREE.MeshLambertMaterial({ color: s.bodyCol });
    this.headMat = new THREE.MeshLambertMaterial({ color: s.headCol });
    const legMat = new THREE.MeshLambertMaterial({ color: s.legCol });

    const body = new THREE.Mesh(SHARED_GEO, this.bodyMat);
    body.scale.set(...s.bodyScale);
    body.position.set(0, s.legScale[1] + s.bodyScale[1] * 0.5, 0);
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(SHARED_GEO, this.headMat);
    head.scale.set(...s.headScale);
    head.position.set(0, s.legScale[1] + s.bodyScale[1] * 0.82, s.bodyScale[2] * 0.5 + s.headScale[2] * 0.28);
    g.add(head);

    // Tiny eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const eyeL = new THREE.Mesh(SHARED_GEO, eyeMat);
    eyeL.scale.set(0.06, 0.06, 0.03);
    eyeL.position.set(-s.headScale[0] * 0.26, 0.05, s.headScale[2] * 0.51);
    head.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = s.headScale[0] * 0.26;
    head.add(eyeR);

    // Legs
    this.legs = [];
    const lx = s.bodyScale[0] * 0.34;
    const lz = s.bodyScale[2] * 0.34;
    const legOffsets = this.kind === 'chicken'
      ? [[-lx * 0.8, 0], [lx * 0.8, 0]]
      : [[-lx, lz], [lx, lz], [-lx, -lz], [lx, -lz]];
    for (const [ox, oz] of legOffsets) {
      const leg = new THREE.Mesh(SHARED_GEO, legMat);
      leg.scale.set(...s.legScale);
      leg.position.set(ox, s.legScale[1] * 0.5, oz);
      g.add(leg);
      this.legs.push(leg);
    }

    this.mesh = g;
  }

  onHit(amount, knockX, knockZ, attackerPos) {
    this.hp -= amount;
    this.hitFlash = 0.22;
    this.velocity.x += knockX * 5.2;
    this.velocity.z += knockZ * 5.2;
    this.velocity.y = 3.2;
    this.ai.fleeTimer = 3.5;
    this.fleeTarget = { x: attackerPos.x, z: attackerPos.z };
    if (this.hp <= 0) this.dead = true;
  }

  update(dt, world) {
    let dir = { x: 0, z: 0 };
    let speed = this.spec.speed;

    if (this.ai.fleeTimer > 0 && this.fleeTarget) {
      this.ai.fleeTimer -= dt;
      const flee = this.ai.steerAway(this.position, this.fleeTarget);
      dir = flee;
      this.yaw = flee.yaw;
      speed *= 1.85;
    } else {
      dir = this.ai.updateWander(dt);
      if (dir.x !== 0 || dir.z !== 0) {
        this.yaw = Math.atan2(dir.x, dir.z);
      }
    }

    this.velocity.x += (dir.x * speed - this.velocity.x) * Math.min(1, 5 * dt);
    this.velocity.z += (dir.z * speed - this.velocity.z) * Math.min(1, 5 * dt);
    this.stepPhysics(world, dt);

    // Animate mesh
    const moving = Math.hypot(this.velocity.x, this.velocity.z) > 0.25;
    if (moving) this.walkPhase += dt * 7.5;
    const swing = moving ? Math.sin(this.walkPhase) * 0.45 : 0;
    this.legs.forEach((leg, i) => {
      leg.rotation.x = i % 2 === 0 ? swing : -swing;
    });

    this.mesh.position.set(this.position.x, this.position.y, this.position.z);
    this.mesh.rotation.y = this.yaw;

    if (this.hitFlash > 0) {
      this.bodyMat.emissive.setHex(0xaa2222);
      this.headMat.emissive.setHex(0xaa2222);
    } else {
      this.bodyMat.emissive.setHex(0x000000);
      this.headMat.emissive.setHex(0x000000);
    }
  }
}
