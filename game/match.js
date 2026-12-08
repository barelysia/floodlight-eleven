// Match state machine, clock, scoring, celebration particles, and showcase presets.

import { PITCH, createCrowd, clampToPitch } from './pitch.js';
import { createBall, resetBall, updateBall } from './ball.js';
import {
  TEAMS,
  createPlayers,
  setHalfSides,
  resetPlayersForKickoff,
  resolveBallPossession,
  separatePlayers,
} from './players.js';
import { updateAI } from './ai.js';
import {
  createTacticsState,
  setTeamTacticalPlan,
  cycleHomeTacticalPlan,
  registerPassInChain,
  registerTurnoverShift,
  registerGoalMomentum,
  updateAdaptiveOpponentTactics,
} from './tactics.js';
import {
  createPitchEffects,
  triggerPowerShotBurst,
  triggerTackleSlideSpray,
  updatePitchEffects,
} from './setpieces.js';
import {
  createCommentaryFeed,
  announceKickoff,
  announcePassChain,
  announceShotAttempt,
  announceTackleWon,
  announceTacticalShift,
  announceGoalScored,
  announceFullTimeResult,
  updateCommentaryFeed,
} from './commentary.js';
import {
  createMatchAnalytics,
  recordAnalyticsPass,
  recordAnalyticsShot,
  recordAnalyticsTackle,
  recordAnalyticsGoal,
} from './analytics.js';

export const MATCH_DURATION_SEC = 120; // 2 minutes real-time -> 90:00 match clock

export function createMatchState() {
  const players = createPlayers();
  const state = {
    phase: 'title', // title | playing | goal | halftime | fulltime
    time: 0,
    matchElapsed: 0,
    matchDuration: MATCH_DURATION_SEC,
    half: 1,
    score: { home: 0, away: 0 },
    ball: createBall(),
    players,
    crowd: createCrowd(),
    activePlayer: players.find((p) => p.team === 'home' && p.role === 'FWD'),
    aimAngle: 0,
    shotCharge: 0,
    goalTimer: 0,
    lastGoalText: '',
    shakeTimer: 0,
    particles: [],
    stats: createEmptyStats(),
    tactics: createTacticsState(),
    effects: createPitchEffects(),
    commentary: createCommentaryFeed(),
    analytics: createMatchAnalytics(players),
    frozenShot: false,
  };
  setHalfSides(state.players, 1);
  resetPlayersForKickoff(state.players, 'home');
  return state;
}

function createEmptyStats() {
  return {
    home: { possTime: 0, shots: 0, shotsOnTarget: 0, passes: 0, tackles: 0 },
    away: { possTime: 0, shots: 0, shotsOnTarget: 0, passes: 0, tackles: 0 },
  };
}

export function startNewMatch(state, audio) {
  state.phase = 'playing';
  state.matchElapsed = 0;
  state.half = 1;
  state.score.home = 0;
  state.score.away = 0;
  state.stats = createEmptyStats();
  state.tactics = createTacticsState();
  state.effects = createPitchEffects();
  state.commentary = createCommentaryFeed();
  state.analytics = createMatchAnalytics(state.players);
  state.particles.length = 0;
  state.shotCharge = 0;
  state.frozenShot = false;
  resetBall(state.ball);
  setHalfSides(state.players, 1);
  resetPlayersForKickoff(state.players, 'home');
  state.activePlayer = state.players.find((p) => p.team === 'home' && p.role === 'FWD');
  announceKickoff(state.commentary, 1);
  if (audio) audio.playWhistle(false);
}

export function startSecondHalf(state, audio) {
  state.phase = 'playing';
  state.half = 2;
  state.shotCharge = 0;
  resetBall(state.ball);
  setHalfSides(state.players, 2);
  setTeamTacticalPlan(state.tactics, state.players, 'home', state.tactics.homePlan, 2);
  setTeamTacticalPlan(state.tactics, state.players, 'away', state.tactics.awayPlan, 2);
  resetPlayersForKickoff(state.players, 'away');
  state.activePlayer = state.players.find((p) => p.team === 'home' && p.role === 'FWD');
  announceKickoff(state.commentary, 2);
  if (audio) audio.playWhistle(false);
}

export function toggleHomeMentality(state) {
  const plan = cycleHomeTacticalPlan(state.tactics, state.players, state.half);
  if (plan) announceTacticalShift(state.commentary, 'home', plan);
  return plan;
}

export function notifyPlayerPass(state, passer, isThrough) {
  const chain = registerPassInChain(state.tactics, passer.team);
  recordAnalyticsPass(state.analytics, passer, isThrough);
  announcePassChain(state.commentary, passer, isThrough, chain);
}

export function notifyPlayerShot(state, shooter, powerRatio) {
  const attacksRight = TEAMS[shooter.team].attackDir > 0;
  const onTarget = attacksRight ? Math.cos(shooter.facing) > 0.35 : Math.cos(shooter.facing) < -0.35;
  recordAnalyticsShot(state.analytics, shooter, powerRatio, onTarget);
  triggerPowerShotBurst(state.effects, shooter);
  announceShotAttempt(state.commentary, shooter, powerRatio);
}

export function notifyPlayerTackle(state, defender, wonBall) {
  triggerTackleSlideSpray(state.effects, defender);
  if (wonBall) {
    registerTurnoverShift(state.tactics, defender.team);
    recordAnalyticsTackle(state.analytics, defender);
    announceTackleWon(state.commentary, defender);
  }
}

export function switchActivePlayer(state) {
  let best = null;
  let bestDist = Infinity;
  for (const p of state.players) {
    if (p.team !== 'home' || p.role === 'GK' || p === state.activePlayer) continue;
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best) state.activePlayer = best;
}

export function spawnGoalCelebration(state, side) {
  const originX = side === 'right' ? PITCH.right - 10 : PITCH.left + 10;
  const colors = ['#ffd166', '#e63946', '#00b4d8', '#ffffff', '#fb923c'];
  for (let i = 0; i < 140; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 90 + Math.random() * 290;
    state.particles.push({
      x: originX + (Math.random() - 0.5) * 65,
      y: PITCH.centerY + (Math.random() - 0.5) * 180,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 65,
      size: 8 + Math.random() * 7,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 12,
      color: colors[i % colors.length],
      life: 1.8 + Math.random() * 1.1,
      maxLife: 2.9,
    });
  }
}

export function updateMatch(state, dt, audio) {
  state.time += dt;
  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  updatePitchEffects(state.effects, dt);
  updateCommentaryFeed(state.commentary, dt);

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 120 * dt;
    pt.rot += pt.vrot * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  if (state.frozenShot) return;

  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    updateBall(state.ball, dt * 0.4, null);
    // Keep players animated during goal celebration so the pitch never looks frozen
    for (const p of state.players) {
      if (p.team === state.lastScorerTeam && p.role !== 'GK') {
        p.celebrating = true;
        p.x += Math.cos(p.facing) * 65 * dt;
        p.y += Math.sin(p.facing) * 65 * dt;
        clampToPitch(p);
      }
    }
    if (state.goalTimer <= 0) {
      resumeAfterGoal(state, audio);
    }
    return;
  }

  if (state.phase !== 'playing') return;

  // Auto-switch to home ball carrier if a teammate wins possession
  if (state.ball.owner && state.ball.owner.team === 'home' && state.ball.owner.role !== 'GK') {
    state.activePlayer = state.ball.owner;
  }

  const adapted = updateAdaptiveOpponentTactics(state.tactics, state, dt);
  if (adapted) announceTacticalShift(state.commentary, 'away', adapted);
  updateAI(state.players, state.ball, state.activePlayer, dt, state.stats, audio);
  separatePlayers(state.players);
  resolveBallPossession(state.players, state.ball, audio);

  const goalEvent = updateBall(state.ball, dt, audio, TEAMS.home.attackDir > 0);
  if (state.ball.owner) {
    state.stats[state.ball.owner.team].possTime += dt;
  }

  if (goalEvent) {
    state.score[goalEvent.scoredBy] += 1;
    state.phase = 'goal';
    state.goalTimer = 1.6;
    state.shakeTimer = 0.4;
    state.lastScorerTeam = goalEvent.scoredBy;
    const scorer = state.ball.lastTouchPlayer;
    const teamName = TEAMS[goalEvent.scoredBy].name;
    const minuteMark = Math.min(90, Math.max(1, Math.round((state.matchElapsed / state.matchDuration) * 90)));
    registerGoalMomentum(state.tactics, goalEvent.scoredBy);
    recordAnalyticsGoal(state.analytics, goalEvent.scoredBy, scorer);
    announceGoalScored(state.commentary, goalEvent.scoredBy, scorer, minuteMark);
    state.lastGoalText = scorer
      ? `${teamName}  #${scorer.num} ${scorer.name}`
      : `${teamName} SCORES!`;
    spawnGoalCelebration(state, goalEvent.side);
    if (audio) {
      audio.playWhistle(false);
      audio.playGoalRoar();
    }
    return;
  }

  // Match clock progression
  state.matchElapsed += dt;
  if (state.half === 1 && state.matchElapsed >= state.matchDuration / 2) {
    state.phase = 'halftime';
    if (audio) audio.playWhistle(true);
  } else if (state.matchElapsed >= state.matchDuration) {
    state.matchElapsed = state.matchDuration;
    state.phase = 'fulltime';
    announceFullTimeResult(state.commentary, state.score);
    if (audio) audio.playWhistle(true);
  }
}

export function resumeAfterGoal(state, audio) {
  state.phase = 'playing';
  state.shotCharge = 0;
  const kickoffTeam = state.lastScorerTeam === 'home' ? 'away' : 'home';
  resetBall(state.ball);
  resetPlayersForKickoff(state.players, kickoffTeam);
  state.activePlayer = state.players.find((p) => p.team === 'home' && p.role === 'FWD');
  if (audio) audio.playWhistle(false);
}

export function applyShotPreset(state, shotName) {
  state.frozenShot = true;
  state.particles.length = 0;
  setHalfSides(state.players, 1);

  const byId = (id) => state.players.find((p) => p.id === id);

  if (shotName === 'cover') {
    state.phase = 'playing';
    state.half = 2;
    state.matchElapsed = 98;
    state.score = { home: 2, away: 1 };
    state.shotCharge = 0.82;

    // Dramatic lofted strike curving into the top corner past a diving goalkeeper
    Object.assign(byId('home-1'), { x: 145, y: 360, facing: 0, stamina: 96 });
    Object.assign(byId('home-4'), { x: 480, y: 245, facing: 0.15, stamina: 72 });
    Object.assign(byId('home-5'), { x: 520, y: 495, facing: -0.25, stamina: 68 });
    Object.assign(byId('home-8'), { x: 760, y: 255, facing: 0.18, stamina: 61 });
    Object.assign(byId('home-9'), { x: 880, y: 415, facing: -0.38, vx: 130, vy: -45, stamina: 54 });

    Object.assign(byId('away-1'), { x: 1148, y: 344, facing: -0.9, diving: 1, stamina: 90 });
    Object.assign(byId('away-3'), { x: 965, y: 332, facing: 2.6, isPressing: true, stamina: 48 });
    Object.assign(byId('away-6'), { x: 925, y: 482, facing: -1.9, stamina: 64 });
    Object.assign(byId('away-10'), { x: 785, y: 392, facing: 0.1, stamina: 58 });
    Object.assign(byId('away-11'), { x: 640, y: 300, facing: 0.2, stamina: 77 });

    state.activePlayer = byId('home-9');
    state.aimAngle = -0.38;
    state.ball.owner = null;
    state.ball.x = 1062;
    state.ball.y = 345;
    state.ball.z = 56;
    state.ball.vx = 560;
    state.ball.vy = -170;
    state.ball.trail = [
      { x: 896, y: 409, z: 4 },
      { x: 920, y: 400, z: 15 },
      { x: 944, y: 390, z: 27 },
      { x: 968, y: 381, z: 38 },
      { x: 992, y: 372, z: 46 },
      { x: 1016, y: 363, z: 52 },
      { x: 1040, y: 354, z: 55 },
      { x: 1062, y: 345, z: 56 },
    ];
  } else if (shotName === 'buildup') {
    state.phase = 'playing';
    state.half = 1;
    state.matchElapsed = 38;
    state.score = { home: 1, away: 1 };
    state.shotCharge = 0;

    // Midfield build-up with clear passing lane, pressing defender & stamina contrast
    Object.assign(byId('home-1'), { x: 140, y: 360, stamina: 98 });
    Object.assign(byId('home-4'), { x: 380, y: 240, stamina: 84 });
    Object.assign(byId('home-5'), { x: 410, y: 500, stamina: 79 });
    Object.assign(byId('home-8'), { x: 595, y: 425, facing: -0.54, stamina: 52 });
    Object.assign(byId('home-9'), { x: 835, y: 280, facing: 0.1, stamina: 78 });

    Object.assign(byId('away-1'), { x: 1152, y: 360, stamina: 95 });
    Object.assign(byId('away-3'), { x: 905, y: 295, stamina: 68 });
    Object.assign(byId('away-6'), { x: 860, y: 465, stamina: 72 });
    Object.assign(byId('away-10'), { x: 665, y: 412, isPressing: true, stamina: 26 });
    Object.assign(byId('away-11'), { x: 560, y: 285, stamina: 62 });

    state.activePlayer = byId('home-8');
    state.aimAngle = Math.atan2(280 - 425, 835 - 595);
    state.ball.owner = byId('home-8');
    state.ball.x = 612;
    state.ball.y = 415;
    state.ball.z = 0;
  } else if (shotName === 'goal') {
    state.phase = 'goal';
    state.half = 2;
    state.matchElapsed = 104;
    state.score = { home: 3, away: 1 };
    state.lastGoalText = "78'  SUNRISE FC  #9 ROJAS";
    state.ball.owner = null;
    state.ball.x = PITCH.right + 24;
    state.ball.y = PITCH.centerY - 14;
    state.ball.z = 24;
    state.ball.netRipple.right = 1.0;

    Object.assign(byId('home-9'), { x: 1015, y: 325, facing: -0.5, celebrating: true, stamina: 44 });
    Object.assign(byId('home-8'), { x: 940, y: 385, facing: -0.2, celebrating: true, stamina: 56 });
    Object.assign(byId('home-4'), { x: 660, y: 270, facing: 0.1, celebrating: true, stamina: 70 });
    Object.assign(byId('away-1'), { x: 1158, y: 388, diving: 1, facing: 1.4, stamina: 80 });
    state.activePlayer = byId('home-9');
    spawnGoalCelebration(state, 'right');
  } else if (shotName === 'fulltime') {
    state.phase = 'fulltime';
    state.half = 2;
    state.matchElapsed = state.matchDuration;
    state.score = { home: 3, away: 2 };
    state.stats = {
      home: { possTime: 68, shots: 11, shotsOnTarget: 7, passes: 34, tackles: 9 },
      away: { possTime: 52, shots: 8, shotsOnTarget: 4, passes: 27, tackles: 6 },
    };
    Object.assign(byId('home-9'), { x: 580, y: 340, facing: 0.3, celebrating: true });
    Object.assign(byId('home-8'), { x: 520, y: 385, facing: -0.2, celebrating: true });
    Object.assign(byId('home-4'), { x: 470, y: 310, facing: 0.4, celebrating: true });
    Object.assign(byId('home-5'), { x: 495, y: 440, facing: -0.3, celebrating: true });
    Object.assign(byId('away-10'), { x: 760, y: 360, facing: Math.PI });
    Object.assign(byId('away-11'), { x: 810, y: 320, facing: Math.PI });
  }
}
