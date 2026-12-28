export class HealthSystem {
  constructor(maxHealth = 20) {
    this.maxHealth = maxHealth;
    this.health = maxHealth;
    this.invulnTimer = 0;
    this.flashTimer = 0;
    this.dead = false;
  }

  update(dt) {
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);
  }

  damage(amount, ignoreInvuln = false) {
    if (this.dead || amount <= 0) return false;
    if (!ignoreInvuln && this.invulnTimer > 0) return false;
    this.health = Math.max(0, this.health - amount);
    this.invulnTimer = 0.45;
    this.flashTimer = 0.35;
    if (this.health <= 0) {
      this.dead = true;
    }
    return true;
  }

  heal(amount) {
    if (this.dead || amount <= 0) return;
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  reset() {
    this.health = this.maxHealth;
    this.invulnTimer = 0.6;
    this.flashTimer = 0;
    this.dead = false;
  }
}
