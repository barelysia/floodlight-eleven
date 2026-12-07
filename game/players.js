// Team rosters, 5v5 formations, player movement, passing, shooting, and tackling.

import { PITCH, clampToPitch } from './pitch.js';
import {
  STAMINA_MAX,
  updatePlayerStamina,
  canPlayerSprint,
  getStaminaSpeedMultiplier,
  getStaminaAccuracyMultiplier,
} from './stamina.js';
import { kickBall } from './ball.js';

export const TEAMS = {
  home: {
    id: 'home',
    name: 'SUNRISE FC',
    abbr: 'SUN',
    primary: '#e63946',
    secondary: '#ffd166',
    shorts: '#1e293b',
    gkPrimary: '#f59e0b',
    attackDir: 1,
  },
  away: {
    id: 'away',
    name: 'HARBOR ATHLETIC',
    abbr: 'HRB',
    primary: '#00b4d8',
    secondary: '#f8fafc',
    shorts: '#0f172a',
    gkPrimary: '#a855f7',
    attackDir: -1,
  },
};

const HOME_ROSTER = [
  { num: 1, name: 'ALVAREZ', role: 'GK', hx: 0.05, hy: 0.50 },
  { num: 4, name: 'SANTOS', role: 'DEF', hx: 0.24, hy: 0.30 },
  { num: 5, name: 'OKONKWO', role: 'DEF', hx: 0.24, hy: 0.70 },
  { num: 8, name: 'KOWALSKI', role: 'MID', hx: 0.42, hy: 0.44 },
  { num: 9, name: 'ROJAS', role: 'FWD', hx: 0.47, hy: 0.56 },
];

const AWAY_ROSTER = [
  { num: 1, name: 'LINDQVIST', role: 'GK', hx: 0.95, hy: 0.50 },
  { num: 3, name: 'MOREAU', role: 'DEF', hx: 0.76, hy: 0.30 },
  { num: 6, name: 'TAKAHASHI', role: 'DEF', hx: 0.76, hy: 0.70 },
  { num: 10, name: 'DELGADO', role: 'MID', hx: 0.58, hy: 0.56 },
  { num: 11, name: 'MENSAH', role: 'FWD', hx: 0.53, hy: 0.44 },
];

export function createPlayers() {
  const players = [];
  for (const spec of HOME_ROSTER) {
    players.push(makePlayer('home', spec));
  }
  for (const spec of AWAY_ROSTER) {
    players.push(makePlayer('away', spec));
  }
  return players;
}

const SKIN_TONES = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
const HAIR_TONES = ['#1a1a1a', '#3b2416', '#6b4423', '#d4a359', '#111827'];

function makePlayer(team, spec) {
  const homeX = PITCH.left + spec.hx * PITCH.width;
  const homeY = PITCH.top + spec.hy * PITCH.height;
  const toneIdx = (spec.num + (team === 'home' ? 0 : 2)) % SKIN_TONES.length;
  return {
    id: `${team}-${spec.num}`,
    team,
    num: spec.num,
    name: spec.name,
    role: spec.role,
    x: homeX,
    y: homeY,
    baseHx: spec.hx,
    baseHy: spec.hy,
    homeX,
    homeY,
    vx: 0,
    vy: 0,
    facing: team === 'home' ? 0 : Math.PI,
    radius: 14,
    baseSpeed: spec.role === 'GK' ? 168 : spec.role === 'FWD' ? 196 : 186,
    sprintSpeed: spec.role === 'GK' ? 215 : spec.role === 'FWD' ? 270 : 254,
    stamina: STAMINA_MAX,
    fatigueLock: 0,
    tackleCooldown: 0,
    tackleTimer: 0,
    stunTimer: 0,
    isPressing: false,
    celebrating: false,
    diving: 0,
    stridePhase: spec.num * 0.9,
    skinColor: SKIN_TONES[toneIdx],
    hairColor: HAIR_TONES[(spec.num * 3) % HAIR_TONES.length],
  };
}

export function setHalfSides(players, half) {
  const swapped = half === 2;
  TEAMS.home.attackDir = swapped ? -1 : 1;
  TEAMS.away.attackDir = swapped ? 1 : -1;
  for (const p of players) {
    const hx = swapped ? 1 - p.baseHx : p.baseHx;
    const hy = swapped ? 1 - p.baseHy : p.baseHy;
    p.homeX = PITCH.left + hx * PITCH.width;
    p.homeY = PITCH.top + hy * PITCH.height;
  }
}

export function resetPlayersForKickoff(players, kickoffTeam = 'home') {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.facing = TEAMS[p.team].attackDir > 0 ? 0 : Math.PI;
    p.tackleCooldown = 0;
    p.tackleTimer = 0;
    p.stunTimer = 0;
    p.isPressing = false;
    p.celebrating = false;
    p.diving = 0;
    p.stamina = Math.min(STAMINA_MAX, p.stamina + 25);
  }
  const striker = players.find((p) => p.team === kickoffTeam && p.role === 'FWD');
  if (striker) {
    striker.x = PITCH.centerX - TEAMS[kickoffTeam].attackDir * 18;
    striker.y = PITCH.centerY;
  }
}

export function movePlayer(player, dirX, dirY, dt, wantsSprint, isPressing) {
  if (player.tackleCooldown > 0) player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  if (player.stunTimer > 0) {
    player.stunTimer = Math.max(0, player.stunTimer - dt);
    player.vx *= Math.exp(-8 * dt);
    player.vy *= Math.exp(-8 * dt);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    clampToPitch(player);
    updatePlayerStamina(player, dt, false, false, 0);
    return;
  }

  if (player.tackleTimer > 0) {
    player.tackleTimer = Math.max(0, player.tackleTimer - dt);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.vx *= Math.exp(-4.5 * dt);
    player.vy *= Math.exp(-4.5 * dt);
    clampToPitch(player);
    updatePlayerStamina(player, dt, false, true, 0.8);
    return;
  }

  const mag = Math.hypot(dirX, dirY);
  const nx = mag > 0.01 ? dirX / mag : 0;
  const ny = mag > 0.01 ? dirY / mag : 0;
  const sprinting = wantsSprint && mag > 0.1 && canPlayerSprint(player);
  const maxSpd = (sprinting ? player.sprintSpeed : player.baseSpeed) * getStaminaSpeedMultiplier(player);
  const targetVx = nx * maxSpd;
  const targetVy = ny * maxSpd;

  const accel = Math.min(1, dt * 14);
  player.vx += (targetVx - player.vx) * accel;
  player.vy += (targetVy - player.vy) * accel;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampToPitch(player);

  if (mag > 0.15) {
    player.facing = Math.atan2(ny, nx);
  }
  player.isPressing = isPressing;
  const speedRatio = Math.hypot(player.vx, player.vy) / player.sprintSpeed;
  updatePlayerStamina(player, dt, sprinting, isPressing, speedRatio);
}

export function findPassTarget(passer, players, aimAngle, isThrough = false) {
  let best = null;
  let bestScore = -Infinity;
  const ax = Math.cos(aimAngle);
  const ay = Math.sin(aimAngle);

  for (const mate of players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 40 || dist > 620) continue;
    const dot = (dx / dist) * ax + (dy / dist) * ay;
    if (dot < 0.25) continue;
    const forwardBonus = isThrough ? (dx * TEAMS[passer.team].attackDir > 0 ? 0.35 : -0.2) : 0;
    const score = dot * 2.2 - dist / 900 + forwardBonus;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function executePass(passer, ball, players, aimAngle, isThrough, stats, audio) {
  const target = findPassTarget(passer, players, aimAngle, isThrough);
  const acc = getStaminaAccuracyMultiplier(passer);
  const jitter = (1 - acc) * 0.18 * (Math.random() - 0.5);
  let dx = Math.cos(aimAngle + jitter);
  let dy = Math.sin(aimAngle + jitter);
  let speed = isThrough ? 490 : 420;
  let loft = isThrough ? 70 : 12;

  if (target) {
    const leadTime = isThrough ? 0.45 : 0.18;
    const tx = target.x + target.vx * leadTime + (isThrough ? TEAMS[passer.team].attackDir * 52 : 0);
    const ty = target.y + target.vy * leadTime;
    const toX = tx - passer.x;
    const toY = ty - passer.y;
    const dist = Math.hypot(toX, toY) || 1;
    dx = toX / dist;
    dy = toY / dist;
    speed = Math.min(isThrough ? 580 : 510, Math.max(300, dist * (isThrough ? 1.55 : 1.35)));
  }

  passer.facing = Math.atan2(dy, dx);
  kickBall(ball, passer, dx, dy, speed, loft, 0);
  if (stats) stats[passer.team].passes += 1;
  if (audio) audio.playKick(false);
  return target;
}

export function executeShot(shooter, ball, aimAngle, powerRatio, stats, audio) {
  const acc = getStaminaAccuracyMultiplier(shooter);
  const spread = (1 - acc) * 0.14 * (Math.random() - 0.5);
  const angle = aimAngle + spread;
  const speed = 460 + powerRatio * 340;
  const loftVz = 95 + powerRatio * 155;
  const spin = Math.sin(angle) * 0.45 * powerRatio;

  shooter.facing = angle;
  kickBall(ball, shooter, Math.cos(angle), Math.sin(angle), speed, loftVz, spin);
  if (stats) {
    stats[shooter.team].shots += 1;
    const attackingRight = TEAMS[shooter.team].attackDir > 0;
    const towardGoal = attackingRight ? Math.cos(angle) > 0.35 : Math.cos(angle) < -0.35;
    if (towardGoal) stats[shooter.team].shotsOnTarget += 1;
  }
  if (audio) audio.playKick(true);
}

export function executeTackle(player, ball, isSlide, stats, audio) {
  if (player.tackleCooldown > 0 || player.stunTimer > 0) return false;
  const lungeSpeed = isSlide ? 360 : 240;
  player.tackleTimer = isSlide ? 0.28 : 0.14;
  player.tackleCooldown = isSlide ? 0.85 : 0.45;
  player.vx = Math.cos(player.facing) * lungeSpeed;
  player.vy = Math.sin(player.facing) * lungeSpeed;
  player.stamina = Math.max(0, player.stamina - (isSlide ? 12 : 6));

  if (ball.owner && ball.owner.team !== player.team) {
    const dist = Math.hypot(ball.x - player.x, ball.y - player.y);
    if (dist < (isSlide ? 56 : 40)) {
      const victim = ball.owner;
      victim.stunTimer = isSlide ? 0.32 : 0.18;
      ball.owner = player;
      ball.lastTouchTeam = player.team;
      ball.lastTouchPlayer = player;
      if (stats) stats[player.team].tackles += 1;
      if (audio) audio.playTackle();
      return true;
    }
  }
  return false;
}

export function resolveBallPossession(players, ball, audio) {
  if (ball.owner || ball.pickupCooldown > 0 || ball.z > 24) return;
  for (const p of players) {
    if (p.stunTimer > 0) continue;
    const dist = Math.hypot(ball.x - p.x, ball.y - p.y);
    const reach = p.role === 'GK' ? p.radius + ball.radius + 10 : p.radius + ball.radius + 4;
    if (dist <= reach) {
      ball.owner = p;
      ball.lastTouchTeam = p.team;
      ball.lastTouchPlayer = p;
      ball.vx = p.vx;
      ball.vy = p.vy;
      ball.vz = 0;
      ball.z = 0;
      if (p.role === 'GK' && audio) audio.playKick(false);
      return;
    }
  }
}

export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.radius + b.radius + 2;
      if (dist > 0.001 && dist < minDist) {
        const push = (minDist - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
