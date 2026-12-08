// Live tactical mentality profiles, dynamic formation anchors, and adaptive AI match pressure.

import { PITCH } from './pitch.js';
import { TEAMS } from './players.js';

export const TACTICAL_PLANS = {
  balanced: {
    key: 'balanced',
    code: 'BAL',
    title: 'Balanced 2-1-1',
    forwardPush: 1.0,
    defensiveLineOffset: 0,
    pressRadius: 185,
    pressIntensity: 1.0,
    passRiskBias: 0.25,
    staminaTax: 1.0,
    formation: {
      DEF_TOP: { hx: 0.24, hy: 0.28 },
      DEF_BOT: { hx: 0.24, hy: 0.72 },
      MID: { hx: 0.43, hy: 0.45 },
      FWD: { hx: 0.49, hy: 0.55 },
    },
  },
  attack: {
    key: 'attack',
    code: 'ATK',
    title: 'High Press 1-2-1',
    forwardPush: 1.38,
    defensiveLineOffset: 68,
    pressRadius: 255,
    pressIntensity: 1.28,
    passRiskBias: 0.52,
    staminaTax: 1.18,
    formation: {
      DEF_TOP: { hx: 0.31, hy: 0.34 },
      DEF_BOT: { hx: 0.34, hy: 0.68 },
      MID: { hx: 0.50, hy: 0.38 },
      FWD: { hx: 0.56, hy: 0.58 },
    },
  },
  compact: {
    key: 'compact',
    code: 'DEF',
    title: 'Compact Counter 2-2',
    forwardPush: 0.72,
    defensiveLineOffset: -54,
    pressRadius: 138,
    pressIntensity: 0.82,
    passRiskBias: 0.14,
    staminaTax: 0.84,
    formation: {
      DEF_TOP: { hx: 0.19, hy: 0.32 },
      DEF_BOT: { hx: 0.19, hy: 0.68 },
      MID: { hx: 0.35, hy: 0.42 },
      FWD: { hx: 0.44, hy: 0.56 },
    },
  },
};

export function createTacticsState() {
  return {
    homePlan: 'balanced',
    awayPlan: 'balanced',
    awayAdaptCooldown: 0,
    momentum: 0, // -100 (away dominant) .. +100 (home dominant)
    passChain: { team: null, count: 0 },
  };
}

export function setTeamTacticalPlan(tactics, players, teamId, planKey, half = 1) {
  const plan = TACTICAL_PLANS[planKey];
  if (!plan) return null;
  if (teamId === 'home') tactics.homePlan = planKey;
  else tactics.awayPlan = planKey;

  applyFormationAnchors(players, teamId, plan, half);
  return plan;
}

export function cycleHomeTacticalPlan(tactics, players, half = 1) {
  const order = ['balanced', 'attack', 'compact'];
  const idx = order.indexOf(tactics.homePlan);
  const nextKey = order[(idx + 1) % order.length];
  return setTeamTacticalPlan(tactics, players, 'home', nextKey, half);
}

export function applyFormationAnchors(players, teamId, plan, half = 1) {
  const teamOutfield = players.filter((p) => p.team === teamId && p.role !== 'GK');
  const slots = ['DEF_TOP', 'DEF_BOT', 'MID', 'FWD'];
  const swapped = half === 2;
  const isDefaultLeft = teamId === 'home';
  const occupiesLeft = swapped ? !isDefaultLeft : isDefaultLeft;

  for (let i = 0; i < teamOutfield.length && i < slots.length; i++) {
    const p = teamOutfield[i];
    const slot = plan.formation[slots[i]];
    if (!slot) continue;
    const rawHx = occupiesLeft ? slot.hx : 1 - slot.hx;
    const rawHy = occupiesLeft ? slot.hy : 1 - slot.hy;
    p.homeX = PITCH.left + rawHx * PITCH.width;
    p.homeY = PITCH.top + rawHy * PITCH.height;
  }
}

export function getActivePlanForTeam(tactics, teamId) {
  const key = teamId === 'home' ? tactics.homePlan : tactics.awayPlan;
  return TACTICAL_PLANS[key] || TACTICAL_PLANS.balanced;
}

export function registerPassInChain(tactics, teamId) {
  if (tactics.passChain.team === teamId) {
    tactics.passChain.count += 1;
  } else {
    tactics.passChain.team = teamId;
    tactics.passChain.count = 1;
  }
  const delta = teamId === 'home' ? 5 : -5;
  tactics.momentum = clampMomentum(tactics.momentum + delta);
  return tactics.passChain.count;
}

export function registerTurnoverShift(tactics, winningTeam) {
  tactics.passChain.team = winningTeam;
  tactics.passChain.count = 0;
  const swing = winningTeam === 'home' ? 11 : -11;
  tactics.momentum = clampMomentum(tactics.momentum + swing);
}

export function registerGoalMomentum(tactics, scoringTeam) {
  tactics.passChain.team = null;
  tactics.passChain.count = 0;
  const burst = scoringTeam === 'home' ? 28 : -28;
  tactics.momentum = clampMomentum(tactics.momentum + burst);
}

export function updateAdaptiveOpponentTactics(tactics, state, dt) {
  tactics.momentum *= Math.exp(-0.14 * dt);
  if (tactics.awayAdaptCooldown > 0) {
    tactics.awayAdaptCooldown = Math.max(0, tactics.awayAdaptCooldown - dt);
    return null;
  }

  const goalDiff = state.score.away - state.score.home;
  const lateStage = state.matchElapsed > state.matchDuration * 0.62;
  let desired = 'balanced';

  if (goalDiff < 0 && (lateStage || goalDiff <= -2)) {
    desired = 'attack';
  } else if (goalDiff > 0 && lateStage) {
    desired = 'compact';
  } else if (tactics.momentum > 42) {
    desired = 'compact';
  } else if (tactics.momentum < -38) {
    desired = 'attack';
  }

  if (desired !== tactics.awayPlan) {
    tactics.awayAdaptCooldown = 14;
    return setTeamTacticalPlan(tactics, state.players, 'away', desired, state.half);
  }
  return null;
}

export function computeSupportRunOffset(player, tactics, ball) {
  const plan = getActivePlanForTeam(tactics, player.team);
  const dir = TEAMS[player.team].attackDir;
  const wideChannel = player.homeY < PITCH.centerY ? -1 : 1;
  const ballProgress = (ball.x - PITCH.centerX) * dir;
  const surge = Math.max(-40, Math.min(85, ballProgress * 0.22)) * plan.forwardPush;

  let dx = dir * plan.defensiveLineOffset + dir * surge;
  let dy = 0;

  if (player.role === 'FWD') {
    dx += dir * 36 * plan.forwardPush;
    dy += wideChannel * 18 * (plan.key === 'attack' ? 1.25 : 0.85);
  } else if (player.role === 'MID') {
    dx += dir * 20 * plan.forwardPush;
    dy -= wideChannel * 14;
  } else if (player.role === 'DEF') {
    dx += dir * 8 * (plan.forwardPush - 1);
  }

  return { dx, dy, pressRadius: plan.pressRadius };
}

function clampMomentum(value) {
  return Math.max(-100, Math.min(100, value));
}
