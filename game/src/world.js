// Neon Harvest — the world: ship, shards, enemies, bullets, power-ups,
// particles, waves, combo scoring and lives. Pure logic; render.js draws it.
import { CFG } from './config.js';
import { angleTo, range } from './random.js';

const TAU = Math.PI * 2;

export class World {
  constructor(rng) {
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.ship = {
      x: CFG.W / 2, y: CFG.H / 2 + 60, vx: 0, vy: 0,
      angle: -Math.PI / 2, radius: CFG.SHIP_R, alive: true,
      invuln: 0, fireCd: 0, thrust: 0,
    };
    this.bullets = [];
    this.shards = [];
    this.drifters = [];
    this.seekers = [];
    this.spinners = [];
    this.powerups = [];
    this.particles = [];
    this.popups = [];
    this.score = 0;
    this.lives = CFG.LIVES;
    this.wave = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.shardsCollected = 0;
    this.kills = 0;
    this.shield = false;
    this.rapidTimer = 0;
    this.magnetTimer = 0;
    this.shake = 0;
    this.waveBanner = 0;
    this.waveClearTimer = 0;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.gameOver = false;
    this.stars = [];
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: this.rng() * CFG.W, y: this.rng() * CFG.H,
        z: 0.3 + this.rng() * 0.7, tw: this.rng() * TAU,
      });
    }
    this.startWave(1);
  }

  startWave(n) {
    this.wave = n;
    this.waveBanner = 2.4;
    this.spawnQueue = [];
    const drifters = 3 + n;
    const seekers = Math.floor(n / 2);
    const spinners = Math.floor((n - 1) / 2);
    for (let i = 0; i < drifters; i++) this.spawnQueue.push('drifter');
    for (let i = 0; i < seekers; i++) this.spawnQueue.push('seeker');
    for (let i = 0; i < spinners; i++) this.spawnQueue.push('spinner');
    // Shuffle the queue so waves don't arrive in blocks.
    for (let i = this.spawnQueue.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [this.spawnQueue[i], this.spawnQueue[j]] = [this.spawnQueue[j], this.spawnQueue[i]];
    }
    this.spawnTimer = 0.4;
    // A few shards are always on the field so the player can score at once.
    for (let i = 0; i < 6; i++) this.spawnShard();
  }

  spawnShard(x, y) {
    const px = x ?? range(this.rng, 40, CFG.W - 40);
    const py = y ?? range(this.rng, 80, CFG.H - 40);
    this.shards.push({
      x: px, y: py, vx: range(this.rng, -14, 14), vy: range(this.rng, -14, 14),
      phase: this.rng() * TAU, radius: CFG.SHARD_R, kind: this.rng() < 0.12 ? 'big' : 'small',
    });
  }

  _edgeSpawn() {
    const side = Math.floor(this.rng() * 4);
    if (side === 0) return { x: -30, y: range(this.rng, 60, CFG.H - 20) };
    if (side === 1) return { x: CFG.W + 30, y: range(this.rng, 60, CFG.H - 20) };
    if (side === 2) return { x: range(this.rng, 20, CFG.W - 20), y: -30 };
    return { x: range(this.rng, 20, CFG.W - 20), y: CFG.H + 30 };
  }

  spawnEnemy(kind) {
    const p = this._edgeSpawn();
    const speed = 40 + this.wave * 7 + this.rng() * 30;
    const a = angleTo(p.x, p.y, CFG.W / 2 + range(this.rng, -160, 160), CFG.H / 2 + range(this.rng, -120, 120));
    if (kind === 'drifter') {
      const verts = [];
      const n = 8 + Math.floor(this.rng() * 3);
      for (let i = 0; i < n; i++) verts.push(0.75 + this.rng() * 0.5);
      this.drifters.push({
        x: p.x, y: p.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        radius: 30 + this.rng() * 10, rot: this.rng() * TAU, rotV: range(this.rng, -1.2, 1.2),
        verts, hp: 3, size: 'big',
      });
    } else if (kind === 'seeker') {
      this.seekers.push({
        x: p.x, y: p.y, vx: 0, vy: 0, radius: 16, angle: a,
        speed: 95 + this.wave * 6, hp: 2, wobble: this.rng() * TAU,
      });
    } else {
      this.spinners.push({
        x: p.x, y: p.y, vx: Math.cos(a) * speed * 0.7, vy: Math.sin(a) * speed * 0.7,
        radius: 20, rot: 0, rotV: range(this.rng, 2.4, 3.6) * (this.rng() < 0.5 ? -1 : 1),
        hp: 4, t: this.rng() * TAU,
      });
    }
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= CFG.MAX_PARTICLES) return;
      const a = this.rng() * TAU;
      const s = range(this.rng, speed * 0.3, speed);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: range(this.rng, 0.35, 0.8), max: 0.8, color, size: range(this.rng, 1.5, 3.5),
      });
    }
  }

  popup(x, y, text, color) {
    this.popups.push({ x, y, text, color, life: 0.9 });
  }

  addScore(base, x, y) {
    const mult = Math.max(1, this.combo);
    const pts = base * mult;
    this.score += pts;
    this.popup(x, y, `+${pts}`, mult > 1 ? '#ffd94a' : '#e8f6ff');
    return pts;
  }

  collectShard(s, audio) {
    this.combo = Math.min(this.combo + 1, CFG.COMBO_MAX);
    this.comboTimer = CFG.COMBO_WINDOW;
    this.shardsCollected++;
    const pts = CFG.SHARD_POINTS * (s.kind === 'big' ? 4 : 1);
    this.addScore(pts, s.x, s.y - 14);
    this.burst(s.x, s.y, s.kind === 'big' ? '#ffd94a' : '#4ae3ff', s.kind === 'big' ? 16 : 8, 120);
    if (audio) audio.pickup(this.combo);
    this.spawnShard();
  }

  dropPowerup(x, y) {
    if (this.rng() > CFG.POWERUP_DROP_CHANCE) return;
    const kinds = ['shield', 'rapid', 'magnet'];
    this.powerups.push({
      x, y, vx: range(this.rng, -20, 20), vy: range(this.rng, -20, 20),
      kind: kinds[Math.floor(this.rng() * kinds.length)], radius: 13, phase: this.rng() * TAU,
    });
  }

  killDrifter(d, audio, idx) {
    this.kills++;
    this.addScore(d.size === 'big' ? CFG.DRIFTER_POINTS : CFG.DRIFTER_SMALL_POINTS, d.x, d.y - 10);
    this.burst(d.x, d.y, '#ff7a5c', d.size === 'big' ? 22 : 12, 200);
    if (audio) audio.explosion(d.size === 'big');
    this.dropPowerup(d.x, d.y);
    this.drifters.splice(idx, 1);
    if (d.size === 'big') {
      // Big rocks split into two small ones — the risk/reward heart of the game.
      for (let i = 0; i < 2; i++) {
        const a = this.rng() * TAU;
        const verts = [];
        for (let j = 0; j < 7; j++) verts.push(0.75 + this.rng() * 0.5);
        this.drifters.push({
          x: d.x, y: d.y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130,
          radius: 15, rot: this.rng() * TAU, rotV: range(this.rng, -2, 2),
          verts, hp: 1, size: 'small',
        });
      }
    }
  }

  damageShip(audio) {
    if (this.ship.invuln > 0 || this.gameOver) return;
    if (this.shield) {
      this.shield = false;
      this.ship.invuln = 1.2;
      this.burst(this.ship.x, this.ship.y, '#7dffb0', 24, 220);
      if (audio) audio.explosion(false);
      return;
    }
    this.lives--;
    this.combo = 0;
    this.comboTimer = 0;
    this.ship.invuln = CFG.INVULN_TIME;
    this.shake = 14;
    this.burst(this.ship.x, this.ship.y, '#ff5c7a', 34, 260);
    if (audio) audio.hit();
    if (this.lives <= 0) {
      this.gameOver = true;
      this.ship.alive = false;
      this.burst(this.ship.x, this.ship.y, '#ffffff', 60, 320);
      if (audio) audio.gameOver();
    }
  }

  fire(audio) {
    const s = this.ship;
    const interval = this.rapidTimer > 0 ? CFG.FIRE_INTERVAL_RAPID : CFG.FIRE_INTERVAL;
    if (s.fireCd > 0) return;
    s.fireCd = interval;
    const spread = this.rapidTimer > 0 ? 0.06 : 0;
    const a = s.angle + (this.rng() - 0.5) * spread;
    this.bullets.push({
      x: s.x + Math.cos(a) * (s.radius + 6), y: s.y + Math.sin(a) * (s.radius + 6),
      vx: Math.cos(a) * CFG.BULLET_SPEED + s.vx * 0.4,
      vy: Math.sin(a) * CFG.BULLET_SPEED + s.vy * 0.4,
      life: 0.9, radius: CFG.BULLET_R,
    });
    if (audio) audio.shoot();
  }

  update(dt, input, audio) {
    const s = this.ship;
    if (this.waveBanner > 0) this.waveBanner -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.rapidTimer > 0) this.rapidTimer -= dt;
    if (this.magnetTimer > 0) this.magnetTimer -= dt;
    if (this.waveClearTimer > 0) {
      this.waveClearTimer -= dt;
      if (this.waveClearTimer <= 0 && !this.gameOver) this.startWave(this.wave + 1);
    }

    // Spawn the wave's queue a little at a time.
    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEnemy(this.spawnQueue.shift());
        this.spawnTimer = Math.max(0.25, 0.9 - this.wave * 0.05);
      }
    }

    // Ship movement with inertia.
    if (s.alive) {
      const mv = input.moveVector();
      s.vx += mv.x * CFG.SHIP_ACCEL * dt;
      s.vy += mv.y * CFG.SHIP_ACCEL * dt;
      const drag = Math.exp(-CFG.SHIP_DRAG * dt);
      s.vx *= drag;
      s.vy *= drag;
      const sp = Math.hypot(s.vx, s.vy);
      if (sp > CFG.SHIP_MAX_SPEED) {
        s.vx = (s.vx / sp) * CFG.SHIP_MAX_SPEED;
        s.vy = (s.vy / sp) * CFG.SHIP_MAX_SPEED;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.thrust = Math.hypot(mv.x, mv.y) > 0 ? 1 : 0;
      // Wrap around the edges — an arcade cabinet feel.
      if (s.x < -20) s.x = CFG.W + 20;
      if (s.x > CFG.W + 20) s.x = -20;
      if (s.y < 62) { s.y = 62; if (s.vy < 0) s.vy = 0; }
      if (s.y > CFG.H + 20) s.y = CFG.H + 20;
      s.angle = Math.atan2(input.mouseY - s.y, input.mouseX - s.x);
      if (s.fireCd > 0) s.fireCd -= dt;
      if (input.firing()) this.fire(audio);
      if (s.invuln > 0) s.invuln -= dt;
    }

    // Bullets.
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > CFG.W + 20 || b.y < -20 || b.y > CFG.H + 20) {
        this.bullets.splice(i, 1);
      }
    }

    // Shards drift, pulse, and get magnet-pulled.
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      sh.phase += dt * 3;
      if (this.magnetTimer > 0 && s.alive) {
        const d = Math.hypot(s.x - sh.x, s.y - sh.y);
        if (d < CFG.MAGNET_R && d > 1) {
          sh.vx += ((s.x - sh.x) / d) * 500 * dt;
          sh.vy += ((s.y - sh.y) / d) * 500 * dt;
        }
      }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      if (sh.x < 16 || sh.x > CFG.W - 16) sh.vx *= -1;
      if (sh.y < 56 || sh.y > CFG.H - 16) sh.vy *= -1;
      if (s.alive && Math.hypot(s.x - sh.x, s.y - sh.y) < s.radius + sh.radius + 4) {
        this.collectShard(sh, audio);
        this.shards.splice(i, 1);
      }
    }

    // Drifters tumble across the field.
    for (const d of this.drifters) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.rotV * dt;
      if (d.x < -50) d.x = CFG.W + 50;
      if (d.x > CFG.W + 50) d.x = -50;
      if (d.y < 30) d.y = CFG.H + 50;
      if (d.y > CFG.H + 50) d.y = 30;
    }

    // Seekers steer toward the ship.
    for (const sk of this.seekers) {
      sk.wobble += dt * 4;
      const a = angleTo(sk.x, sk.y, s.x, s.y) + Math.sin(sk.wobble) * 0.35;
      sk.vx += (Math.cos(a) * sk.speed - sk.vx) * Math.min(1, dt * 2.2);
      sk.vy += (Math.sin(a) * sk.speed - sk.vy) * Math.min(1, dt * 2.2);
      sk.x += sk.vx * dt;
      sk.y += sk.vy * dt;
      sk.angle = Math.atan2(sk.vy, sk.vx);
      if (sk.x < -40) sk.x = CFG.W + 40;
      if (sk.x > CFG.W + 40) sk.x = -40;
      if (sk.y < 40) sk.y = CFG.H + 40;
      if (sk.y > CFG.H + 40) sk.y = 40;
    }

    // Spinners drift in sine paths.
    for (const sp of this.spinners) {
      sp.t += dt;
      sp.x += sp.vx * dt + Math.sin(sp.t * 2.2) * 40 * dt;
      sp.y += sp.vy * dt + Math.cos(sp.t * 1.7) * 40 * dt;
      sp.rot += sp.rotV * dt;
      if (sp.x < -40) sp.x = CFG.W + 40;
      if (sp.x > CFG.W + 40) sp.x = -40;
      if (sp.y < 40) sp.y = CFG.H + 40;
      if (sp.y > CFG.H + 40) sp.y = 40;
    }

    // Power-ups drift and expire slowly.
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.phase += dt * 3;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 16 || p.x > CFG.W - 16) p.vx *= -1;
      if (p.y < 56 || p.y > CFG.H - 16) p.vy *= -1;
      if (s.alive && Math.hypot(s.x - p.x, s.y - p.y) < s.radius + p.radius + 4) {
        if (p.kind === 'shield') this.shield = true;
        if (p.kind === 'rapid') this.rapidTimer = CFG.POWERUP_TIME;
        if (p.kind === 'magnet') this.magnetTimer = CFG.POWERUP_TIME;
        this.popup(p.x, p.y - 16, p.kind.toUpperCase() + '!', '#7dffb0');
        this.burst(p.x, p.y, '#7dffb0', 14, 140);
        if (audio) audio.powerup();
        this.powerups.splice(i, 1);
      }
    }

    // Bullets vs enemies.
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      let consumed = false;
      for (let j = this.drifters.length - 1; j >= 0; j--) {
        const d = this.drifters[j];
        if (Math.hypot(b.x - d.x, b.y - d.y) < d.radius + b.radius) {
          d.hp--;
          this.burst(b.x, b.y, '#ffb14a', 5, 120);
          if (d.hp <= 0) this.killDrifter(d, audio, j);
          consumed = true;
          break;
        }
      }
      if (!consumed) {
        for (let j = this.seekers.length - 1; j >= 0; j--) {
          const sk = this.seekers[j];
          if (Math.hypot(b.x - sk.x, b.y - sk.y) < sk.radius + b.radius) {
            sk.hp--;
            this.burst(b.x, b.y, '#ff5c7a', 5, 120);
            if (sk.hp <= 0) {
              this.kills++;
              this.addScore(CFG.SEEKER_POINTS, sk.x, sk.y - 10);
              this.burst(sk.x, sk.y, '#ff5c7a', 18, 200);
              if (audio) audio.explosion(false);
              this.dropPowerup(sk.x, sk.y);
              this.seekers.splice(j, 1);
            }
            consumed = true;
            break;
          }
        }
      }
      if (!consumed) {
        for (let j = this.spinners.length - 1; j >= 0; j--) {
          const sp = this.spinners[j];
          if (Math.hypot(b.x - sp.x, b.y - sp.y) < sp.radius + b.radius) {
            sp.hp--;
            this.burst(b.x, b.y, '#c07dff', 5, 120);
            if (sp.hp <= 0) {
              this.kills++;
              this.addScore(CFG.SPINNER_POINTS, sp.x, sp.y - 10);
              this.burst(sp.x, sp.y, '#c07dff', 22, 220);
              if (audio) audio.explosion(false);
              this.dropPowerup(sp.x, sp.y);
              this.spinners.splice(j, 1);
            }
            consumed = true;
            break;
          }
        }
      }
      if (consumed) this.bullets.splice(i, 1);
    }

    // Ship vs enemies.
    if (s.alive && s.invuln <= 0) {
      let hit = false;
      for (const d of this.drifters) {
        if (Math.hypot(s.x - d.x, s.y - d.y) < d.radius * 0.85 + s.radius * 0.7) { hit = true; break; }
      }
      if (!hit) {
        for (const sk of this.seekers) {
          if (Math.hypot(s.x - sk.x, s.y - sk.y) < sk.radius + s.radius * 0.7) { hit = true; break; }
        }
      }
      if (!hit) {
        for (const sp of this.spinners) {
          if (Math.hypot(s.x - sp.x, s.y - sp.y) < sp.radius * 0.9 + s.radius * 0.7) { hit = true; break; }
        }
      }
      if (hit) this.damageShip(audio);
    }

    // Particles and popups age out.
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-2 * dt);
      p.vy *= Math.exp(-2 * dt);
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y -= 34 * dt;
      p.life -= dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }

    // Wave cleared: no enemies left and nothing left to spawn.
    if (!this.gameOver && this.waveClearTimer <= 0 && this.spawnQueue.length === 0
      && this.drifters.length === 0 && this.seekers.length === 0 && this.spinners.length === 0) {
      const bonus = CFG.WAVE_CLEAR_BONUS * this.wave;
      this.score += bonus;
      this.popup(CFG.W / 2, CFG.H / 2 - 40, `WAVE BONUS +${bonus}`, '#ffd94a');
      if (audio) audio.waveClear();
      this.waveClearTimer = 2.2;
    }
  }

  enemiesLeft() {
    return this.spawnQueue.length + this.drifters.length + this.seekers.length + this.spinners.length;
  }
}
