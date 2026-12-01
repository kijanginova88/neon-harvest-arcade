// Neon Harvest — entry point: game loop, state machine, pause/mute/restart,
// best-score persistence, and the deterministic ?shot= screenshot mode.
import { CFG } from './config.js';
import { mulberry32 } from './random.js';
import { Input } from './input.js';
import { AudioSys } from './audio.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { buildShotScene } from './shots.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const audio = new AudioSys();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

const BEST_KEY = 'neon-harvest-best';
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
} catch {
  best = 0;
}

function saveBest(score) {
  if (score > best) {
    best = score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Storage unavailable (private mode): best score just isn't kept.
    }
  }
}

let world;
let state = 'title';

if (shotName) {
  // Screenshot mode: build the fixed scene, draw one frame, stop.
  // No animation loop, so headless captures are pixel-stable.
  const scene = buildShotScene(shotName, seed);
  world = scene.world;
  state = scene.state;
  if (state === 'gameover') saveBest(world.score);
  renderer.draw(world, state, best);
  window.__shotReady = true;
} else {
  const rng = mulberry32((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
  world = new World(rng);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (input.hit('KeyM')) {
      audio.ensure();
      audio.toggleMute();
    }

    if (state === 'title') {
      if (input.hit('Enter') || input.mousePressed) {
        audio.ensure();
        state = 'playing';
      }
    } else if (state === 'playing') {
      if (input.hit('KeyP')) {
        state = 'paused';
      } else {
        world.update(dt, input, audio);
        if (world.gameOver) {
          saveBest(world.score);
          state = 'gameover';
        }
      }
    } else if (state === 'paused') {
      if (input.hit('KeyP') || input.hit('Escape')) state = 'playing';
    } else if (state === 'gameover') {
      if (input.hit('Enter') || input.mousePressed) {
        const fresh = mulberry32((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
        world = new World(fresh);
        state = 'playing';
      }
    }

    renderer.draw(world, state, best);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
