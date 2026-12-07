// 3D soccer ball physics: ground roll, aerial elevation (z), bounce, net ripple, and goal detection.

import { PITCH, GOALS } from './pitch.js';

const GRAVITY = 560;
const GROUND_DRAG = 1.65;
const AIR_DRAG = 0.28;
const BOUNCE_RESTITUTION = 0.56;
const MAX_TRAIL = 14;

export function createBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: 8,
    spin: 0,
    rotation: 0,
    owner: null,
    lastTouchTeam: null,
    lastTouchPlayer: null,
    pickupCooldown: 0,
    trail: [],
    netRipple: { left: 0, right: 0 },
  };
}

export function resetBall(ball, x = PITCH.centerX, y = PITCH.centerY) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
  ball.owner = null;
  ball.pickupCooldown = 0;
  ball.trail.length = 0;
}

export function kickBall(ball, player, dx, dy, speed, loftVz = 0, spin = 0) {
  const len = Math.hypot(dx, dy) || 1;
  const nx = dx / len;
  const ny = dy / len;
  ball.owner = null;
  ball.pickupCooldown = 0.16;
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayer = player;
  ball.vx = nx * speed;
  ball.vy = ny * speed;
  ball.vz = loftVz;
  ball.spin = spin;
}

export function updateBall(ball, dt, audio, homeAttacksRight = true) {
  const leftGoalScorer = homeAttacksRight ? 'away' : 'home';
  const rightGoalScorer = homeAttacksRight ? 'home' : 'away';
  if (ball.pickupCooldown > 0) {
    ball.pickupCooldown = Math.max(0, ball.pickupCooldown - dt);
  }
  ball.netRipple.left = Math.max(0, ball.netRipple.left - dt * 1.4);
  ball.netRipple.right = Math.max(0, ball.netRipple.right - dt * 1.4);

  if (ball.owner) {
    const p = ball.owner;
    const lead = p.radius + ball.radius + 3;
    const targetX = p.x + Math.cos(p.facing) * lead;
    const targetY = p.y + Math.sin(p.facing) * lead;
    ball.x += (targetX - ball.x) * Math.min(1, dt * 22);
    ball.y += (targetY - ball.y) * Math.min(1, dt * 22);
    ball.z = 0;
    ball.vx = p.vx;
    ball.vy = p.vy;
    ball.vz = 0;
    ball.rotation += Math.hypot(p.vx, p.vy) * dt * 0.08;
    recordTrail(ball);
    // Allow dribbling the ball directly across the goal line to count as a goal
    const inLeft = ball.y > GOALS.left.topY + ball.radius && ball.y < GOALS.left.bottomY - ball.radius;
    const inRight = ball.y > GOALS.right.topY + ball.radius && ball.y < GOALS.right.bottomY - ball.radius;
    if (ball.x < PITCH.left - ball.radius && inLeft) {
      ball.owner = null;
      ball.netRipple.left = 1.0;
      return { scoredBy: leftGoalScorer, side: 'left' };
    }
    if (ball.x > PITCH.right + ball.radius && inRight) {
      ball.owner = null;
      ball.netRipple.right = 1.0;
      return { scoredBy: rightGoalScorer, side: 'right' };
    }
    return null;
  }

  // Apply spin curve while travelling fast
  if (Math.abs(ball.spin) > 0.01) {
    const curve = ball.spin * dt * 2.2;
    const cos = Math.cos(curve);
    const sin = Math.sin(curve);
    const nvx = ball.vx * cos - ball.vy * sin;
    const nvy = ball.vx * sin + ball.vy * cos;
    ball.vx = nvx;
    ball.vy = nvy;
    ball.spin *= Math.max(0, 1 - dt * 1.6);
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  const wasAirborne = ball.z > 0 || ball.vz !== 0;
  if (wasAirborne) {
    ball.z += ball.vz * dt;
    ball.vz -= GRAVITY * dt;
    const drag = Math.exp(-AIR_DRAG * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 45) {
        ball.vz = -ball.vz * BOUNCE_RESTITUTION;
        ball.vx *= 0.88;
        ball.vy *= 0.88;
      } else {
        ball.vz = 0;
      }
    }
  } else {
    ball.z = 0;
    ball.vz = 0;
    const drag = Math.exp(-GROUND_DRAG * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) < 4) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }

  ball.rotation += Math.hypot(ball.vx, ball.vy) * dt * 0.09;
  recordTrail(ball);

  // Touchline (top / bottom) bounce
  if (ball.y - ball.radius < PITCH.top) {
    ball.y = PITCH.top + ball.radius;
    ball.vy = Math.abs(ball.vy) * 0.72;
  } else if (ball.y + ball.radius > PITCH.bottom) {
    ball.y = PITCH.bottom - ball.radius;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }

  // Check goals & goalposts
  const inLeftMouth = ball.y > GOALS.left.topY + ball.radius && ball.y < GOALS.left.bottomY - ball.radius;
  const inRightMouth = ball.y > GOALS.right.topY + ball.radius && ball.y < GOALS.right.bottomY - ball.radius;

  // Goalpost collisions
  const posts = [
    { x: GOALS.left.x, y: GOALS.left.topY },
    { x: GOALS.left.x, y: GOALS.left.bottomY },
    { x: GOALS.right.x, y: GOALS.right.topY },
    { x: GOALS.right.x, y: GOALS.right.bottomY },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    if (dist < ball.radius + 5 && ball.z < PITCH.goalHeight) {
      const nx = dx / (dist || 1);
      const ny = dy / (dist || 1);
      ball.x = post.x + nx * (ball.radius + 6);
      ball.y = post.y + ny * (ball.radius + 6);
      const dot = ball.vx * nx + ball.vy * ny;
      ball.vx = (ball.vx - 2 * dot * nx) * 0.78;
      ball.vy = (ball.vy - 2 * dot * ny) * 0.78;
      if (audio) audio.playPostHit();
    }
  }

  // Left goal
  if (ball.x < PITCH.left - ball.radius) {
    if (inLeftMouth && ball.z <= PITCH.goalHeight) {
      ball.netRipple.left = 1.0;
      ball.vx *= 0.35;
      ball.vy *= 0.5;
      ball.x = Math.max(GOALS.left.backX + ball.radius, ball.x);
      return { scoredBy: leftGoalScorer, side: 'left' };
    }
    ball.x = PITCH.left + ball.radius;
    ball.vx = Math.abs(ball.vx) * 0.7;
  }

  // Right goal
  if (ball.x > PITCH.right + ball.radius) {
    if (inRightMouth && ball.z <= PITCH.goalHeight) {
      ball.netRipple.right = 1.0;
      ball.vx *= 0.35;
      ball.vy *= 0.5;
      ball.x = Math.min(GOALS.right.backX - ball.radius, ball.x);
      return { scoredBy: rightGoalScorer, side: 'right' };
    }
    ball.x = PITCH.right - ball.radius;
    ball.vx = -Math.abs(ball.vx) * 0.7;
  }

  return null;
}

function recordTrail(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 210 || ball.z > 8) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > MAX_TRAIL) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }
}
