export class OxygenSystem {
  constructor(maxOxygen = 15) {
    this.maxOxygen = maxOxygen; // seconds of breath underwater
    this.oxygen = maxOxygen;
    this.drownTimer = 0;
    this.drownInterval = 1.0; // seconds between drowning damage ticks
    this.drownDamage = 2; // HP per tick
    this.recoverRate = 4.0; // seconds restored per real second at surface
  }

  getRatio() {
    return Math.max(0, Math.min(1, this.oxygen / this.maxOxygen));
  }

  getBubbleCount(total = 10) {
    return Math.ceil(this.getRatio() * total);
  }

  update(dt, headUnderwater, isDead, isCreative, damageSystem) {
    if (isDead) return 0;

    if (headUnderwater && !isCreative) {
      if (this.oxygen > 0) {
        this.oxygen = Math.max(0, this.oxygen - dt);
        if (this.oxygen < 0.001) this.oxygen = 0;
        this.drownTimer = 0;
        return 0;
      }
      // Oxygen exhausted — apply gradual drowning damage at regular intervals
      this.drownTimer += dt;
      if (this.drownTimer >= this.drownInterval) {
        this.drownTimer -= this.drownInterval;
        return damageSystem.applyDrowningDamage(this.drownDamage, isCreative);
      }
      return 0;
    }

    // Head is above water (or Creative): immediately stop drowning & recover air
    this.drownTimer = 0;
    if (this.oxygen < this.maxOxygen) {
      this.oxygen = Math.min(this.maxOxygen, this.oxygen + this.recoverRate * dt);
    }
    return 0;
  }

  reset() {
    this.oxygen = this.maxOxygen;
    this.drownTimer = 0;
  }
}
