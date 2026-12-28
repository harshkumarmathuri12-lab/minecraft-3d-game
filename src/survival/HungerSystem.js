export class HungerSystem {
  constructor(maxHunger = 20) {
    this.maxHunger = maxHunger;
    this.hunger = maxHunger;
    this.saturation = 5;
    this.exhaustion = 0;
    this.regenTimer = 0;
    this.starveTimer = 0;
  }

  addExhaustion(amount) {
    this.exhaustion += amount;
  }

  eat(foodPoints, saturationPoints = 2) {
    if (this.hunger >= this.maxHunger) return false;
    this.hunger = Math.min(this.maxHunger, this.hunger + foodPoints);
    this.saturation = Math.min(this.hunger, this.saturation + saturationPoints);
    return true;
  }

  update(dt, difficultyCfg, healthSystem, isCreative) {
    if (isCreative || healthSystem.dead) return false;

    const drain = difficultyCfg.hungerDrain ?? 1.0;
    if (drain > 0) {
      this.exhaustion += dt * 0.015 * drain;
      while (this.exhaustion >= 4.0) {
        this.exhaustion -= 4.0;
        if (this.saturation > 0) {
          this.saturation = Math.max(0, this.saturation - 1);
        } else if (this.hunger > 0) {
          this.hunger = Math.max(0, this.hunger - 1);
        }
      }
    }

    // Regenerate health when well-fed
    if (this.hunger >= 17 && healthSystem.health < healthSystem.maxHealth) {
      this.regenTimer += dt * (difficultyCfg.regenBoost ?? 1.0);
      if (this.regenTimer >= 2.8) {
        this.regenTimer = 0;
        healthSystem.heal(1);
        this.exhaustion += 1.2 * drain;
      }
    } else {
      this.regenTimer = 0;
    }

    // Starvation damage when hunger is 0
    if (this.hunger <= 0 && drain > 0) {
      this.starveTimer += dt;
      if (this.starveTimer >= 3.5) {
        this.starveTimer = 0;
        if (healthSystem.health > 1) {
          return healthSystem.damage(1, true);
        }
      }
    } else {
      this.starveTimer = 0;
    }
    return false;
  }

  reset() {
    this.hunger = this.maxHunger;
    this.saturation = 5;
    this.exhaustion = 0;
    this.regenTimer = 0;
    this.starveTimer = 0;
  }
}
