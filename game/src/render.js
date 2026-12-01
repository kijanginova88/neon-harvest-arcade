// Neon Harvest — all drawing. Canvas 2D, neon palette on a deep-space field.
// The HUD is part of the game screen: score at the top, lives in the corner,
// wave number opposite, combo under the score.
import { CFG } from './config.js';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(world, state, best) {
    const ctx = this.ctx;
    const t = performance.now() / 1000;
    ctx.save();
    if (world.shake > 0) {
      ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    }
    this._background(ctx, world, t);
    this._shards(ctx, world, t);
    this._powerups(ctx, world, t);
    this._enemies(ctx, world, t);
    this._bullets(ctx, world);
    this._ship(ctx, world, t);
    this._particles(ctx, world);
    this._popups(ctx, world);
    ctx.restore();
    this._hud(ctx, world, state);
    if (state === 'title') this._title(ctx, world, best, t);
    if (state === 'paused') this._paused(ctx);
    if (state === 'gameover') this._gameover(ctx, world, best, t);
    if (world.waveBanner > 0 && state === 'playing') this._waveBanner(ctx, world);
  }

  _background(ctx, world, t) {
    const g = ctx.createLinearGradient(0, 0, 0, CFG.H);
    g.addColorStop(0, '#070b1e');
    g.addColorStop(0.55, '#0a1030');
    g.addColorStop(1, '#12082e');
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, CFG.W + 40, CFG.H + 40);
    // Nebula blobs.
    const blobs = [
      { x: 180, y: 140, r: 190, c: 'rgba(64,40,160,0.20)' },
      { x: 800, y: 420, r: 220, c: 'rgba(20,90,140,0.18)' },
      { x: 620, y: 90, r: 150, c: 'rgba(160,40,120,0.12)' },
    ];
    for (const b of blobs) {
      const rg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      rg.addColorStop(0, b.c);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    }
    // Parallax starfield.
    for (const st of world.stars) {
      const a = 0.35 + 0.55 * Math.abs(Math.sin(t * 0.7 + st.tw));
      ctx.globalAlpha = a * st.z;
      ctx.fillStyle = '#cfe8ff';
      const sz = st.z > 0.8 ? 2.2 : 1.4;
      ctx.fillRect(st.x, st.y, sz, sz);
    }
    ctx.globalAlpha = 1;
  }

  _shards(ctx, world, t) {
    for (const sh of world.shards) {
      const pulse = 1 + Math.sin(sh.phase) * 0.18;
      const r = sh.radius * pulse;
      const big = sh.kind === 'big';
      const col = big ? '#ffd94a' : '#4ae3ff';
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(Math.PI / 4 + Math.sin(sh.phase * 0.6) * 0.2);
      ctx.shadowColor = col;
      ctx.shadowBlur = 14;
      ctx.fillStyle = col;
      ctx.fillRect(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(-r * 0.28, -r * 0.28, r * 0.56, r * 0.56);
      ctx.restore();
    }
  }

  _powerups(ctx, world, t) {
    const labels = { shield: 'S', rapid: 'R', magnet: 'M' };
    const cols = { shield: '#7dffb0', rapid: '#ffb14a', magnet: '#c07dff' };
    for (const p of world.powerups) {
      const bob = Math.sin(p.phase) * 3;
      const col = cols[p.kind];
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, TAU);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = col;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[p.kind], 0, 1);
      ctx.restore();
    }
  }

  _enemies(ctx, world, t) {
    for (const d of world.drifters) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.shadowColor = '#ff7a5c';
      ctx.shadowBlur = 10;
      ctx.fillStyle = d.size === 'big' ? '#3a1c22' : '#2c1620';
      ctx.strokeStyle = '#ff7a5c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < d.verts.length; i++) {
        const a = (i / d.verts.length) * TAU;
        const r = d.radius * d.verts[i];
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    for (const sk of world.seekers) {
      ctx.save();
      ctx.translate(sk.x, sk.y);
      ctx.rotate(sk.angle);
      ctx.shadowColor = '#ff5c7a';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff5c7a';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-12, -11);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-12, 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (const sp of world.spinners) {
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.rot);
      ctx.shadowColor = '#c07dff';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#c07dff';
      ctx.lineWidth = 2.5;
      for (let k = 0; k < 3; k++) {
        ctx.rotate(TAU / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(sp.radius, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sp.radius, 0, 5, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = '#2a1740';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  _bullets(ctx, world) {
    for (const b of world.bullets) {
      ctx.save();
      ctx.shadowColor = '#ffe9a8';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  _ship(ctx, world, t) {
    const s = world.ship;
    if (!s.alive) return;
    if (s.invuln > 0 && Math.floor(t * 12) % 2 === 0) return; // blink while invulnerable
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.shadowColor = '#4ae3ff';
    ctx.shadowBlur = 16;
    // Thruster flame.
    if (s.thrust) {
      const fl = 12 + Math.random() * 10;
      ctx.fillStyle = '#ffb14a';
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12 - fl, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#123a4d';
    ctx.strokeStyle = '#4ae3ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8f6ff';
    ctx.beginPath();
    ctx.arc(4, 0, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Shield ring.
    if (world.shield) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.strokeStyle = 'rgba(125,255,176,0.85)';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#7dffb0';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius + 10 + Math.sin(t * 5) * 2, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  _particles(ctx, world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  _popups(ctx, world) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of world.popups) {
      ctx.globalAlpha = Math.min(1, p.life / 0.4);
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  _hud(ctx, world, state) {
    // Top bar.
    ctx.fillStyle = 'rgba(4,8,22,0.55)';
    ctx.fillRect(0, 0, CFG.W, 48);
    ctx.fillStyle = 'rgba(74,227,255,0.35)';
    ctx.fillRect(0, 48, CFG.W, 1);
    // Score, top centre.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8f9bb0';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('S C O R E', CFG.W / 2, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(String(world.score).padStart(6, '0'), CFG.W / 2, 32);
    // Combo meter under the score.
    if (world.combo > 1) {
      const w = 90;
      const frac = world.comboTimer / CFG.COMBO_WINDOW;
      ctx.fillStyle = 'rgba(255,217,74,0.25)';
      ctx.fillRect(CFG.W / 2 - w / 2, 44, w, 4);
      ctx.fillStyle = '#ffd94a';
      ctx.fillRect(CFG.W / 2 - w / 2, 44, w * frac, 4);
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = '#ffd94a';
      ctx.fillText(`COMBO x${world.combo}`, CFG.W / 2 + w / 2 + 8, 46);
      ctx.textAlign = 'left';
    }
    // Lives, top-left corner.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8f9bb0';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('L I V E S', 16, 12);
    for (let i = 0; i < CFG.LIVES; i++) {
      const x = 22 + i * 26;
      const y = 32;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = i < world.lives ? '#ff5c7a' : 'rgba(255,92,122,0.22)';
      ctx.shadowColor = i < world.lives ? '#ff5c7a' : 'transparent';
      ctx.shadowBlur = i < world.lives ? 8 : 0;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(-9, -3, -5, -10, 0, -4);
      ctx.bezierCurveTo(5, -10, 9, -3, 0, 6);
      ctx.fill();
      ctx.restore();
    }
    if (world.shield) {
      ctx.fillStyle = '#7dffb0';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText('SHIELD', 100, 32);
    }
    // Wave, top-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8f9bb0';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('W A V E', CFG.W - 16, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(String(world.wave).padStart(2, '0'), CFG.W - 16, 32);
    ctx.fillStyle = '#8f9bb0';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`${world.enemiesLeft()} left`, CFG.W - 52, 32);
    ctx.textAlign = 'left';
    // Active power-up timers, bottom-left.
    let ty = CFG.H - 18;
    ctx.font = 'bold 12px system-ui, sans-serif';
    if (world.rapidTimer > 0) {
      ctx.fillStyle = '#ffb14a';
      ctx.fillText(`RAPID ${Math.ceil(world.rapidTimer)}s`, 16, ty);
      ty -= 18;
    }
    if (world.magnetTimer > 0) {
      ctx.fillStyle = '#c07dff';
      ctx.fillText(`MAGNET ${Math.ceil(world.magnetTimer)}s`, 16, ty);
    }
  }

  _waveBanner(ctx, world) {
    const a = Math.min(1, world.waveBanner);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.shadowColor = '#4ae3ff';
    ctx.shadowBlur = 24;
    ctx.fillText(`WAVE ${world.wave}`, CFG.W / 2, CFG.H / 2 - 60);
    ctx.shadowBlur = 0;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#bfe9ff';
    ctx.fillText('Harvest the shards — blast everything else', CFG.W / 2, CFG.H / 2 - 28);
    ctx.restore();
  }

  _panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(4,8,22,0.82)';
    rr(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(74,227,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  _title(ctx, world, best, t) {
    ctx.fillStyle = 'rgba(3,6,18,0.55)';
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    this._panel(ctx, CFG.W / 2 - 330, 84, 660, 420);
    ctx.textAlign = 'center';
    const glow = 0.7 + Math.sin(t * 2.4) * 0.3;
    ctx.fillStyle = '#4ae3ff';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.shadowColor = '#4ae3ff';
    ctx.shadowBlur = 26 * glow;
    ctx.fillText('NEON HARVEST', CFG.W / 2, 158);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('A FAST ARCADE HARVESTER', CFG.W / 2, 192);
    ctx.fillStyle = '#d7e6ff';
    ctx.font = '15px system-ui, sans-serif';
    const lines = [
      'Pilot your harvester through the shard field.',
      'Collect glowing shards to build your combo — up to x8.',
      'Blast drifters, seekers and spinners. Big rocks split in two.',
      'Chain pickups before the combo timer runs out. Survive the waves.',
    ];
    lines.forEach((ln, i) => ctx.fillText(ln, CFG.W / 2, 232 + i * 24));
    ctx.fillStyle = '#8f9bb0';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK / SPACE — fire', CFG.W / 2, 348);
    ctx.fillText('P — pause      M — mute      S / R / M drops — shield, rapid fire, magnet', CFG.W / 2, 372);
    if (best > 0) {
      ctx.fillStyle = '#ffd94a';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(`BEST SCORE  ${String(best).padStart(6, '0')}`, CFG.W / 2, 408);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    const blink = Math.floor(t * 1.6) % 2 === 0;
    if (blink) ctx.fillText('— PRESS ENTER OR CLICK TO START —', CFG.W / 2, 456);
  }

  _paused(ctx) {
    ctx.fillStyle = 'rgba(3,6,18,0.6)';
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    this._panel(ctx, CFG.W / 2 - 180, CFG.H / 2 - 70, 360, 140);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('PAUSED', CFG.W / 2, CFG.H / 2 - 8);
    ctx.fillStyle = '#8f9bb0';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Press P to resume', CFG.W / 2, CFG.H / 2 + 28);
  }

  _gameover(ctx, world, best, t) {
    ctx.fillStyle = 'rgba(10,4,12,0.62)';
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    this._panel(ctx, CFG.W / 2 - 300, 110, 600, 360);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5c7a';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.shadowColor = '#ff5c7a';
    ctx.shadowBlur = 22;
    ctx.fillText('GAME OVER', CFG.W / 2, 182);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#8f9bb0';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('F I N A L   S C O R E', CFG.W / 2, 226);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText(String(world.score).padStart(6, '0'), CFG.W / 2, 282);
    ctx.fillStyle = '#d7e6ff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`Wave reached: ${world.wave}      Shards harvested: ${world.shardsCollected}      Kills: ${world.kills}`, CFG.W / 2, 322);
    if (world.score >= best && world.score > 0) {
      ctx.fillStyle = '#ffd94a';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText('★ NEW BEST SCORE ★', CFG.W / 2, 356);
    } else if (best > 0) {
      ctx.fillStyle = '#8f9bb0';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best score: ${String(best).padStart(6, '0')}`, CFG.W / 2, 356);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    if (Math.floor(t * 1.6) % 2 === 0) ctx.fillText('— PRESS ENTER TO PLAY AGAIN —', CFG.W / 2, 424);
  }
}
