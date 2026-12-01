// Neon Harvest — deterministic screenshot scenes. ?shot=start|play|frenzy|end
// (with &seed=N) builds a fixed scene from a seeded RNG and steps it a fixed
// number of frames, so the screenshots are stable, real renders of the game.
import { mulberry32, range } from './random.js';
import { World } from './world.js';
import { CFG } from './config.js';

function step(world, input, audio, n, dt = 1 / 60) {
  for (let i = 0; i < n; i++) world.update(dt, input, audio);
}

function fakeInput() {
  return {
    moveVector: () => ({ x: 0, y: 0 }),
    firing: () => false,
    mouseX: 640,
    mouseY: 200,
    down: () => false,
    hit: () => false,
  };
}

// Enemies spawn at the edges in real play; for a screenshot, pull them into
// the visible field so the action reads at a glance.
function scatter(world, rng) {
  for (const list of [world.drifters, world.seekers, world.spinners]) {
    for (const e of list) {
      e.x = range(rng, 90, CFG.W - 90);
      e.y = range(rng, 100, CFG.H - 70);
    }
  }
}

export function buildShotScene(name, seed) {
  const rng = mulberry32(seed);
  const input = fakeInput();
  const world = new World(rng);
  const silent = { shoot() {}, pickup() {}, explosion() {}, hit() {}, powerup() {}, waveClear() {}, gameOver() {} };

  if (name === 'start') {
    // Title screen over a live-looking field: a few shards and drifters placed.
    for (let i = 0; i < 5; i++) world.spawnShard();
    world.spawnEnemy('drifter');
    world.spawnEnemy('drifter');
    step(world, input, silent, 40);
    return { world, state: 'title' };
  }

  if (name === 'play') {
    // Mid-wave-3 action: score, combo, a couple of kills' worth of play.
    world.score = 12480;
    world.combo = 4;
    world.comboTimer = CFG.COMBO_WINDOW * 0.7;
    world.lives = 2;
    world.wave = 3;
    world.spawnQueue = [];
    for (let i = 0; i < 4; i++) world.spawnShard();
    world.spawnEnemy('drifter');
    world.spawnEnemy('drifter');
    world.spawnEnemy('seeker');
    world.spawnEnemy('spinner');
    scatter(world, rng);
    world.ship.x = 430;
    world.ship.y = 380;
    world.bullets.push({ x: 470, y: 350, vx: 500, vy: -260, life: 0.6, radius: 4 });
    world.bullets.push({ x: 500, y: 330, vx: 520, vy: -200, life: 0.6, radius: 4 });
    world.burst(620, 210, '#ff7a5c', 18, 180);
    step(world, input, silent, 24);
    world.waveBanner = 0;
    return { world, state: 'playing' };
  }

  if (name === 'frenzy') {
    // Wave 5 at full tilt: many enemies, high combo, a power-up on the field.
    world.score = 24860;
    world.combo = 8;
    world.comboTimer = CFG.COMBO_WINDOW * 0.8;
    world.lives = 2;
    world.wave = 5;
    world.spawnQueue = [];
    world.shield = true;
    world.rapidTimer = 6;
    for (let i = 0; i < 7; i++) world.spawnShard();
    for (let i = 0; i < 3; i++) world.spawnEnemy('drifter');
    for (let i = 0; i < 2; i++) world.spawnEnemy('seeker');
    for (let i = 0; i < 2; i++) world.spawnEnemy('spinner');
    scatter(world, rng);
    world.powerups.push({ x: 700, y: 300, vx: 0, vy: 0, kind: 'magnet', radius: 13, phase: 0 });
    world.ship.x = 380;
    world.ship.y = 420;
    world.bullets.push({ x: 420, y: 390, vx: 520, vy: -240, life: 0.6, radius: 4 });
    world.bullets.push({ x: 450, y: 370, vx: 540, vy: -180, life: 0.6, radius: 4 });
    world.bullets.push({ x: 400, y: 400, vx: 480, vy: -300, life: 0.6, radius: 4 });
    world.burst(600, 180, '#c07dff', 22, 200);
    world.burst(300, 240, '#ff7a5c', 16, 180);
    step(world, input, silent, 30);
    world.waveBanner = 0;
    return { world, state: 'playing' };
  }

  if (name === 'end') {
    // Game over: final score shown, last life lost, wreckage particles.
    world.score = 24860;
    world.wave = 5;
    world.lives = 0;
    world.shardsCollected = 87;
    world.kills = 41;
    world.gameOver = true;
    world.ship.alive = false;
    world.burst(world.ship.x, world.ship.y, '#ffffff', 50, 300);
    step(world, input, silent, 18);
    return { world, state: 'gameover' };
  }

  return { world, state: 'title' };
}

export function shotNames() {
  return ['start', 'play', 'frenzy', 'end'];
}
