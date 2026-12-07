// Tactical AI for goalkeepers, supporting teammates, and opposing team build-up & pressing.

import { PITCH, GOALS } from './pitch.js';
import { TEAMS, movePlayer, executePass, executeShot, executeTackle } from './players.js';

export function updateAI(players, ball, activePlayer, dt, stats, audio) {
  // Determine closest outfield presser per team
  const pressers = {
    home: findClosestOutfield(players, 'home', ball, activePlayer),
    away: findClosestOutfield(players, 'away', ball, null),
  };

  for (const p of players) {
    if (p === activePlayer) continue;
    if (p.role === 'GK') {
      updateGoalkeeper(p, ball, players, dt, stats, audio);
    } else if (ball.owner === p) {
      updateBallCarrierAI(p, ball, players, dt, stats, audio);
    } else {
      updateOffBallAI(p, ball, players, pressers[p.team] === p, dt, stats, audio);
    }
  }
}

function findClosestOutfield(players, team, ball, exclude) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'GK' || p === exclude) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function updateGoalkeeper(gk, ball, players, dt, stats, audio) {
  const defendsLeft = TEAMS[gk.team].attackDir > 0;
  const goal = defendsLeft ? GOALS.left : GOALS.right;
  const lineX = defendsLeft ? PITCH.left + 26 : PITCH.right - 26;

  if (ball.owner === gk) {
    // Distribute ball safely to a forward/midfielder
    const aim = defendsLeft ? 0 : Math.PI;
    executePass(gk, ball, players, aim, false, stats, audio);
    return;
  }

  const targetY = Math.max(goal.topY + 18, Math.min(goal.bottomY - 18, ball.y));
  const distToBall = Math.hypot(ball.x - gk.x, ball.y - gk.y);
  const ballNearBox = defendsLeft ? ball.x < PITCH.left + 150 : ball.x > PITCH.right - 150;
  const targetX = ballNearBox && !ball.owner && distToBall < 120 ? ball.x : lineX;

  const dx = targetX - gk.x;
  const dy = targetY - gk.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 6) {
    movePlayer(gk, dx, dy, dt, dist > 45 && ballNearBox, false);
  } else {
    movePlayer(gk, 0, 0, dt, false, false);
    gk.facing = defendsLeft ? 0 : Math.PI;
  }
}

function updateBallCarrierAI(p, ball, players, dt, stats, audio) {
  const dir = TEAMS[p.team].attackDir;
  const enemyGoalX = dir > 0 ? PITCH.right : PITCH.left;
  const enemyGoalY = PITCH.centerY;
  const distToGoal = Math.hypot(enemyGoalX - p.x, enemyGoalY - p.y);

  // Shoot when in range
  if (distToGoal < 300 && Math.random() < dt * 2.2) {
    const aimY = enemyGoalY + (Math.random() - 0.5) * 95;
    const angle = Math.atan2(aimY - p.y, enemyGoalX - p.x);
    executeShot(p, ball, angle, 0.55 + Math.random() * 0.35, stats, audio);
    return;
  }

  // Check nearby opponent pressure
  let nearestOpp = Infinity;
  for (const other of players) {
    if (other.team === p.team) continue;
    const d = Math.hypot(other.x - p.x, other.y - p.y);
    if (d < nearestOpp) nearestOpp = d;
  }

  if (nearestOpp < 72 && Math.random() < dt * 3.4) {
    const aimAngle = Math.atan2(enemyGoalY - p.y, enemyGoalX - p.x);
    executePass(p, ball, players, aimAngle, distToGoal > 360 && Math.random() < 0.45, stats, audio);
    return;
  }

  // Advance toward goal with slight lane weaving
  const weaveY = (enemyGoalY - p.y) * 0.45;
  const wantSprint = nearestOpp > 85 && p.stamina > 45;
  movePlayer(p, dir * 120, weaveY, dt, wantSprint, false);
}

function updateOffBallAI(p, ball, players, isPresser, dt, stats, audio) {
  const teamHasBall = ball.owner && ball.owner.team === p.team;
  const dir = TEAMS[p.team].attackDir;

  if (!teamHasBall && isPresser) {
    // Press the ball carrier or chase loose ball
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const dist = Math.hypot(dx, dy);
    const shouldSprint = dist > 55 && p.stamina > 30;
    movePlayer(p, dx, dy, dt, shouldSprint, true);

    if (ball.owner && ball.owner.team !== p.team && dist < 38 && Math.random() < dt * 3.8) {
      executeTackle(p, ball, false, stats, audio);
    }
    return;
  }

  // Positional support / defensive shape
  const ballShiftX = (ball.x - PITCH.centerX) * (teamHasBall ? 0.46 : 0.34);
  const ballShiftY = (ball.y - PITCH.centerY) * 0.32;
  const attackPush = teamHasBall ? dir * (p.role === 'FWD' ? 140 : p.role === 'MID' ? 95 : 40) : -dir * 35;

  const targetX = Math.max(PITCH.left + 64, Math.min(PITCH.right - 64, p.homeX + ballShiftX + attackPush));
  const targetY = Math.max(PITCH.top + 40, Math.min(PITCH.bottom - 40, p.homeY + ballShiftY));

  const dx = targetX - p.x;
  const dy = targetY - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 14) {
    movePlayer(p, dx, dy, dt, dist > 160 && p.stamina > 50, false);
  } else {
    movePlayer(p, 0, 0, dt, false, false);
    p.facing = Math.atan2(ball.y - p.y, ball.x - p.x);
  }
}
