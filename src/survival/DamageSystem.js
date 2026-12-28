export class DamageSystem {
  constructor(healthSystem, difficultyFn) {
    this.healthSystem = healthSystem;
    this.difficultyFn = difficultyFn;
  }

  applyFallDamage(fallDistance, isCreative, inWater) {
    if (isCreative || inWater) return 0;
    if (fallDistance <= 3.5) return 0;
    const dmg = Math.floor(fallDistance - 3.0);
    if (dmg > 0 && this.healthSystem.damage(dmg, true)) {
      return dmg;
    }
    return 0;
  }

  applyEnemyDamage(baseDamage, isCreative) {
    if (isCreative) return 0;
    const diff = this.difficultyFn();
    const scaled = baseDamage * (diff.enemyDamage ?? 1);
    if (scaled <= 0) return 0;
    if (this.healthSystem.damage(scaled)) {
      return scaled;
    }
    return 0;
  }

  applyVoidDamage(y, isCreative) {
    if (y >= -6) return 0;
    if (isCreative) return 0;
    return this.healthSystem.damage(4, false) ? 4 : 0;
  }

  applyDrowningDamage(amount = 2, isCreative = false) {
    if (isCreative || amount <= 0) return 0;
    return this.healthSystem.damage(amount, true) ? amount : 0;
  }
}
