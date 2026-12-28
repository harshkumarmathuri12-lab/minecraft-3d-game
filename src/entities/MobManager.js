import { Animal } from './Animal.js';
import { Enemy } from './Enemy.js';
import { SEA_LEVEL, BLOCK } from '../core/Constants.js';
import { BlockRegistry } from '../blocks/BlockRegistry.js';

export class MobManager {
  constructor(game) {
    this.game = game;
    this.mobs = [];
    this.spawnTimer = 2.0;
    this.maxMobs = 18;
  }

  setMaxMobs(n) {
    this.maxMobs = Math.max(4, n | 0);
  }

  spawnInitial(playerPos) {
    for (let i = 0; i < 6; i++) {
      this._trySpawnAnimal(playerPos, 10, 28);
    }
  }

  _trySpawnAnimal(playerPos, minDist = 14, maxDist = 42) {
    const world = this.game.world;
    const angle = Math.random() * Math.PI * 2;
    const dist = minDist + Math.random() * (maxDist - minDist);
    const x = Math.floor(playerPos.x + Math.cos(angle) * dist) + 0.5;
    const z = Math.floor(playerPos.z + Math.sin(angle) * dist) + 0.5;
    const y = world.getSurfaceY(x, z);
    if (y <= SEA_LEVEL + 1 || y > 80) return false;
    const ground = world.getBlock(x, y - 1, z);
    if (!BlockRegistry.isSolid(ground) || ground === BLOCK.WATER) return false;

    const kinds = ['cow', 'sheep', 'pig', 'chicken'];
    const kind = kinds[(Math.random() * kinds.length) | 0];
    const mob = new Animal(kind, x, y + 0.05, z);
    this.game.renderer.scene.add(mob.mesh);
    this.mobs.push(mob);
    return true;
  }

  _trySpawnEnemy(playerPos) {
    const world = this.game.world;
    const angle = Math.random() * Math.PI * 2;
    const dist = 18 + Math.random() * 24;
    const x = Math.floor(playerPos.x + Math.cos(angle) * dist) + 0.5;
    const z = Math.floor(playerPos.z + Math.sin(angle) * dist) + 0.5;
    const y = world.getSurfaceY(x, z);
    if (y <= SEA_LEVEL || y > 80) return false;
    const kinds = ['zombie', 'skeleton', 'spider'];
    const kind = kinds[(Math.random() * kinds.length) | 0];
    const mob = new Enemy(kind, x, y + 0.05, z);
    this.game.renderer.scene.add(mob.mesh);
    this.mobs.push(mob);
    return true;
  }

  raycastMob(origin, dir, maxDist = 4.2) {
    let best = null;
    let bestDist = maxDist;
    for (const m of this.mobs) {
      if (m.dead) continue;
      const cx = m.position.x;
      const cy = m.position.y + m.height * 0.55;
      const cz = m.position.z;
      const tx = cx - origin.x;
      const ty = cy - origin.y;
      const tz = cz - origin.z;
      const proj = tx * dir.x + ty * dir.y + tz * dir.z;
      if (proj < 0 || proj > bestDist) continue;
      const closestX = origin.x + dir.x * proj - cx;
      const closestY = origin.y + dir.y * proj - cy;
      const closestZ = origin.z + dir.z * proj - cz;
      const hitRadius = Math.max(m.width * 0.72, m.height * 0.45);
      if (closestX * closestX + closestY * closestY + closestZ * closestZ <= hitRadius * hitRadius) {
        bestDist = proj;
        best = m;
      }
    }
    return best;
  }

  damageMob(mob, amount, dirX, dirZ) {
    const p = this.game.player.position;
    mob.onHit(amount, dirX, dirZ, p);
    this.game.particles.spawnBlockBurst(mob.position.x, mob.position.y + mob.height * 0.6, mob.position.z, '#e04848', 7);
    if (mob.dead) {
      if (mob.spec.drop) {
        this.game.spawnDroppedItem(mob.spec.drop, 1 + (Math.random() < 0.35 ? 1 : 0), mob.position.x, mob.position.y + 0.5, mob.position.z);
      }
      this.game.player.addXp(mob.spec.xp || 3);
    }
  }

  update(dt) {
    const { world, player, audio, particles } = this.game;
    const diff = this.game.getDifficultyConfig();
    const isNight = world.isNight();
    const isCreative = this.game.gameMode === 'creative';

    // Spawning
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 4.5;
      const animals = this.mobs.filter((m) => !m.hostile).length;
      const enemies = this.mobs.filter((m) => m.hostile).length;
      if (animals < Math.floor(this.maxMobs * 0.55)) {
        this._trySpawnAnimal(player.position);
      }
      if (isNight && diff.spawnHostiles && enemies < Math.floor(this.maxMobs * 0.45)) {
        this._trySpawnEnemy(player.position);
      }
    }

    // Update & prune distant/dead mobs
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      if (!m.dead) {
        const dist = Math.hypot(m.position.x - player.position.x, m.position.z - player.position.z);
        if (dist > 68 || m.position.y < -10) {
          m.dead = true;
        } else if (m.hostile) {
          if (!diff.spawnHostiles) {
            m.dead = true;
          } else {
            m.update(dt, world, player.position, !isNight, (dmg, kx, kz) => {
              const applied = player.damage.applyEnemyDamage(dmg, isCreative);
              if (applied > 0) {
                player.velocity.x += kx * 4.5;
                player.velocity.z += kz * 4.5;
                player.velocity.y = Math.max(player.velocity.y, 3.2);
                audio.playHurt();
                this.game.ui.flashDamage();
              }
            });
          }
        } else {
          m.update(dt, world);
        }
      }

      if (m.dead) {
        if (m.hp <= 0) {
          particles.spawnBlockBurst(m.position.x, m.position.y + 0.5, m.position.z, '#d0d0d0', 10);
        }
        m.dispose();
        this.mobs.splice(i, 1);
      }
    }
  }

  clear() {
    for (const m of this.mobs) m.dispose();
    this.mobs.length = 0;
  }
}
