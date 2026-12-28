export class AIController {
  constructor() {
    this.wanderTimer = 1 + Math.random() * 3;
    this.moveAngle = Math.random() * Math.PI * 2;
    this.idle = false;
    this.fleeTimer = 0;
  }

  updateWander(dt) {
    this.wanderTimer -= dt;
    if (this.wanderTimer <= 0) {
      this.idle = Math.random() < 0.35;
      this.moveAngle = Math.random() * Math.PI * 2;
      this.wanderTimer = 2 + Math.random() * 4;
    }
    if (this.idle) return { x: 0, z: 0 };
    return { x: Math.sin(this.moveAngle), z: Math.cos(this.moveAngle) };
  }

  steerToward(from, to) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const d = Math.hypot(dx, dz) || 1;
    return { x: dx / d, z: dz / d, dist: d, yaw: Math.atan2(dx, dz) };
  }

  steerAway(from, threat) {
    const dx = from.x - threat.x;
    const dz = from.z - threat.z;
    const d = Math.hypot(dx, dz) || 1;
    return { x: dx / d, z: dz / d, dist: d, yaw: Math.atan2(dx, dz) };
  }
}
