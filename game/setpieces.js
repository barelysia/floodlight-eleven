// Match micro-events, turf grass-spray bursts, woodwork rebound sparks, and dead-ball restart helpers.

import { PITCH, GOALS } from './pitch.js';
import { TEAMS } from './players.js';

export function createPitchEffects() {
  return {
    turfBlades: [],
    impactRings: [],
    restartBanner: null,
    restartTimer: 0,
  };
}

export function spawnTurfSpray(effects, wx, wy, power = 1.0, tint = '#4ade80') {
  const count = Math.min(18, Math.max(5, Math.round(7 * power)));
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = (32 + Math.random() * 88) * power;
    effects.turfBlades.push({
      x: wx + (Math.random() - 0.5) * 8,
      y: wy + (Math.random() - 0.5) * 6,
      z: 2 + Math.random() * 6,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      vz: 55 + Math.random() * 95 * power,
      size: 2.4 + Math.random() * 2.2,
      color: i % 3 === 0 ? '#bbf7d0' : tint,
      life: 0.34 + Math.random() * 0.24,
      maxLife: 0.58,
    });
  }
}

export function spawnImpactRing(effects, wx, wy, wz, color = '#ffd166', maxRadius = 32) {
  effects.impactRings.push({
    x: wx,
    y: wy,
    z: wz,
    radius: 5,
    maxRadius,
    color,
    life: 0.38,
    maxLife: 0.38,
  });
}

export function triggerWoodworkRattle(effects, postX, postY, ballZ) {
  spawnImpactRing(effects, postX, postY, Math.max(8, ballZ), '#fef08a', 40);
  spawnTurfSpray(effects, postX, postY, 0.85, '#fde047');
}

export function triggerTackleSlideSpray(effects, player) {
  spawnTurfSpray(effects, player.x, player.y, 1.15, '#86efac');
  spawnImpactRing(effects, player.x, player.y, 2, '#f8fafc', 24);
}

export function triggerPowerShotBurst(effects, shooter) {
  spawnTurfSpray(effects, shooter.x, shooter.y, 1.35, '#4ade80');
  spawnImpactRing(effects, shooter.x, shooter.y, 4, '#ffd166', 30);
}

export function setupCornerFormation(players, attackingTeam, cornerSideY) {
  const attacksRight = TEAMS[attackingTeam].attackDir > 0;
  const targetGoalX = attacksRight ? PITCH.right : PITCH.left;
  const boxSign = attacksRight ? -1 : 1;
  const cornerX = targetGoalX + boxSign * 14;
  const cornerY = cornerSideY === 'top' ? PITCH.top + 14 : PITCH.bottom - 14;

  const attackers = players.filter((p) => p.team === attackingTeam && p.role !== 'GK');
  const defenders = players.filter((p) => p.team !== attackingTeam && p.role !== 'GK');

  if (attackers[0]) {
    attackers[0].x = cornerX;
    attackers[0].y = cornerY;
  }
  const attackSpots = [
    { dx: boxSign * 92, dy: -44 },
    { dx: boxSign * 76, dy: 28 },
    { dx: boxSign * 168, dy: 0 },
  ];
  for (let i = 1; i < attackers.length; i++) {
    const spot = attackSpots[i - 1] || attackSpots[0];
    attackers[i].x = targetGoalX + spot.dx;
    attackers[i].y = PITCH.centerY + spot.dy;
  }

  const defendSpots = [
    { dx: boxSign * 56, dy: -36 },
    { dx: boxSign * 58, dy: 24 },
    { dx: boxSign * 112, dy: -10 },
    { dx: boxSign * 210, dy: 0 },
  ];
  for (let i = 0; i < defenders.length; i++) {
    const spot = defendSpots[i] || defendSpots[0];
    defenders[i].x = targetGoalX + spot.dx;
    defenders[i].y = PITCH.centerY + spot.dy;
  }

  return { x: cornerX, y: cornerY, taker: attackers[0] || null };
}

export function setupGoalKickFormation(players, defendingTeam) {
  const defendsLeft = TEAMS[defendingTeam].attackDir > 0;
  const gk = players.find((p) => p.team === defendingTeam && p.role === 'GK');
  const spotX = defendsLeft ? GOALS.left.x + 42 : GOALS.right.x - 42;
  const spotY = PITCH.centerY;

  if (gk) {
    gk.x = spotX - (defendsLeft ? 14 : -14);
    gk.y = spotY;
    gk.facing = defendsLeft ? 0 : Math.PI;
  }
  return { x: spotX, y: spotY, taker: gk || null };
}

export function updatePitchEffects(effects, dt) {
  if (effects.restartTimer > 0) {
    effects.restartTimer = Math.max(0, effects.restartTimer - dt);
    if (effects.restartTimer === 0) effects.restartBanner = null;
  }

  for (let i = effects.turfBlades.length - 1; i >= 0; i--) {
    const b = effects.turfBlades[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z = Math.max(0, b.z + b.vz * dt);
    b.vz -= 340 * dt;
    b.life -= dt;
    if (b.life <= 0) effects.turfBlades.splice(i, 1);
  }

  for (let i = effects.impactRings.length - 1; i >= 0; i--) {
    const r = effects.impactRings[i];
    r.life -= dt;
    const progress = 1 - Math.max(0, r.life / r.maxLife);
    r.radius = 5 + (r.maxRadius - 5) * progress;
    if (r.life <= 0) effects.impactRings.splice(i, 1);
  }
}

export function drawPitchEffects(ctx, effects, projectFn) {
  for (const r of effects.impactRings) {
    const p = projectFn(r.x, r.y, r.z);
    const alpha = Math.max(0, r.life / r.maxLife) * 0.72;
    ctx.save();
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2.2 * p.scale;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, r.radius * p.scale, r.radius * p.scale * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const b of effects.turfBlades) {
    const p = projectFn(b.x, b.y, b.z);
    ctx.save();
    ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
    ctx.fillStyle = b.color;
    const sz = b.size * p.scale;
    ctx.fillRect(p.sx - sz / 2, p.sy - sz / 2, sz, sz);
    ctx.restore();
  }
}
