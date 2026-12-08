// Entry point: keyboard + mouse controls, game loop, and URL shot preset wiring.

import { CANVAS_W, CANVAS_H } from './pitch.js';
import { unprojectScreen } from './camera.js';
import { movePlayer, executePass, executeShot, executeTackle } from './players.js';
import { createAudio } from './audio.js';
import { renderMatch } from './render.js';
import { createHud } from './hud.js';
import {
  createMatchState,
  startNewMatch,
  startSecondHalf,
  resumeAfterGoal,
  switchActivePlayer,
  toggleHomeMentality,
  notifyPlayerPass,
  notifyPlayerShot,
  notifyPlayerTackle,
  updateMatch,
  applyShotPreset,
} from './match.js';

const canvas = document.getElementById('pitch-canvas');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const hud = createHud();
const state = createMatchState();

const keys = new Set();
const mouse = { x: CANVAS_W * 0.65, y: CANVAS_H * 0.5, active: false, leftDown: false };
let chargeHolding = false;

// Check URL query for deterministic screenshot mode
const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
if (shotMode) {
  applyShotPreset(state, shotMode);
}

// Button bindings (blur after click so Spacebar never re-triggers buttons)
hud.els.btnStart.addEventListener('click', (e) => {
  e.currentTarget.blur();
  if (state.phase === 'halftime') {
    startSecondHalf(state, audio);
  } else {
    startNewMatch(state, audio);
  }
});

hud.els.btnRestart.addEventListener('click', (e) => {
  e.currentTarget.blur();
  startNewMatch(state, audio);
});

hud.els.btnMute.addEventListener('click', (e) => {
  e.currentTarget.blur();
  const isMuted = audio.toggleMute();
  hud.els.btnMute.textContent = isMuted ? 'SFX OFF' : 'SFX ON';
});

window.addEventListener('blur', () => {
  keys.clear();
  chargeHolding = false;
  mouse.leftDown = false;
  state.shotCharge = 0;
});

// Keyboard controls
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
    e.preventDefault();
  }
  if (keys.has(code)) return;
  keys.add(code);

  if (state.phase === 'title' && (code === 'Space' || code === 'Enter')) {
    startNewMatch(state, audio);
    return;
  }
  if (state.phase === 'halftime' && (code === 'Space' || code === 'Enter')) {
    startSecondHalf(state, audio);
    return;
  }
  if (state.phase === 'fulltime' && (code === 'Space' || code === 'Enter')) {
    startNewMatch(state, audio);
    return;
  }
  if (state.phase === 'goal' && (code === 'Space' || code === 'Enter')) {
    resumeAfterGoal(state, audio);
    return;
  }
  if (state.phase !== 'playing') return;

  const active = state.activePlayer;
  const hasBall = state.ball.owner === active;

  if (code === 'KeyQ' || code === 'Tab') {
    switchActivePlayer(state);
  } else if (code === 'KeyT') {
    toggleHomeMentality(state);
  } else if (code === 'KeyJ' || code === 'Space') {
    if (hasBall) {
      executePass(active, state.ball, state.players, state.aimAngle, false, state.stats, audio);
      notifyPlayerPass(state, active, false);
    } else {
      const won = executeTackle(active, state.ball, false, state.stats, audio);
      notifyPlayerTackle(state, active, won);
    }
  } else if (code === 'KeyK' || code === 'KeyE') {
    if (hasBall) {
      executePass(active, state.ball, state.players, state.aimAngle, true, state.stats, audio);
      notifyPlayerPass(state, active, true);
    } else {
      const won = executeTackle(active, state.ball, true, state.stats, audio);
      notifyPlayerTackle(state, active, won);
    }
  } else if (code === 'KeyL' || code === 'KeyF' || code === 'KeyX') {
    if (hasBall) chargeHolding = true;
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  keys.delete(code);
  if ((code === 'KeyL' || code === 'KeyF' || code === 'KeyX') && chargeHolding) {
    releaseShot();
  }
});

// Mouse controls
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
  mouse.y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
  mouse.active = true;
});

canvas.addEventListener('mousedown', (e) => {
  if (state.phase === 'goal') {
    resumeAfterGoal(state, audio);
    return;
  }
  if (state.phase !== 'playing') return;
  const active = state.activePlayer;
  const hasBall = state.ball.owner === active;

  if (e.button === 0) {
    mouse.leftDown = true;
    if (hasBall) {
      chargeHolding = true;
    } else {
      const won = executeTackle(active, state.ball, false, state.stats, audio);
      notifyPlayerTackle(state, active, won);
    }
  } else if (e.button === 2) {
    if (hasBall) {
      executePass(active, state.ball, state.players, state.aimAngle, true, state.stats, audio);
      notifyPlayerPass(state, active, true);
    } else {
      const won = executeTackle(active, state.ball, true, state.stats, audio);
      notifyPlayerTackle(state, active, won);
    }
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0 && mouse.leftDown) {
    mouse.leftDown = false;
    if (chargeHolding) {
      if (state.shotCharge < 0.22 && state.ball.owner === state.activePlayer) {
        // Quick tap left click = crisp ground pass
        chargeHolding = false;
        state.shotCharge = 0;
        executePass(state.activePlayer, state.ball, state.players, state.aimAngle, false, state.stats, audio);
        notifyPlayerPass(state, state.activePlayer, false);
      } else {
        releaseShot();
      }
    }
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function releaseShot() {
  chargeHolding = false;
  if (state.phase === 'playing' && state.ball.owner === state.activePlayer) {
    const pwr = Math.max(0.25, state.shotCharge);
    executeShot(state.activePlayer, state.ball, state.aimAngle, pwr, state.stats, audio);
    notifyPlayerShot(state, state.activePlayer, pwr);
  }
  state.shotCharge = 0;
}

function handlePlayerInput(dt) {
  if (state.phase !== 'playing' || state.frozenShot || !state.activePlayer) return;

  let dx = 0;
  let dy = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;

  const wantsSprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const isPressing = state.ball.owner !== state.activePlayer && (dx !== 0 || dy !== 0);
  movePlayer(state.activePlayer, dx, dy, dt, wantsSprint, isPressing);

  if (mouse.active) {
    const aimWorld = unprojectScreen(mouse.x, mouse.y);
    state.aimAngle = Math.atan2(aimWorld.wy - state.activePlayer.y, aimWorld.wx - state.activePlayer.x);
  } else if (dx !== 0 || dy !== 0) {
    state.aimAngle = Math.atan2(dy, dx);
  }

  if (chargeHolding && state.ball.owner === state.activePlayer) {
    state.shotCharge = Math.min(1, state.shotCharge + dt * 1.45);
  } else if (!chargeHolding) {
    state.shotCharge = Math.max(0, state.shotCharge - dt * 3);
  }
}

let lastTs = performance.now();
function loop(ts) {
  requestAnimationFrame(loop);
  const dt = Math.max(0, Math.min(0.05, (ts - lastTs) / 1000));
  lastTs = ts;

  handlePlayerInput(dt);
  updateMatch(state, dt, audio);
  renderMatch(ctx, state);
  hud.update(state);
}

requestAnimationFrame(loop);
