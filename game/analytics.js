// Match analytics engine: shot expected-goals (xG), zone momentum, and player ratings (6.0-10.0).

import { PITCH } from './pitch.js';
import { TEAMS } from './players.js';

export function createMatchAnalytics(players) {
  const ratings = {};
  for (const p of players) {
    ratings[p.id] = {
      goals: 0,
      assists: 0,
      keyPasses: 0,
      shotsOnTarget: 0,
      tacklesWon: 0,
      saves: 0,
      xgTotal: 0,
      score: 6.4,
    };
  }
  return {
    teamXg: { home: 0, away: 0 },
    zoneTouches: { leftThird: 0, middleThird: 0, rightThird: 0 },
    shotLog: [],
    lastPasserByTeam: { home: null, away: null },
    ratings,
  };
}

export function computeShotExpectedGoals(shooter, powerRatio) {
  const attacksRight = TEAMS[shooter.team].attackDir > 0;
  const goalX = attacksRight ? PITCH.right : PITCH.left;
  const goalY = PITCH.centerY;
  const dx = Math.abs(goalX - shooter.x);
  const dy = Math.abs(goalY - shooter.y);
  const dist = Math.hypot(dx, dy);

  // Angle openness to the 140px goal mouth
  const halfMouth = PITCH.goalWidth * 0.5;
  const a1 = Math.atan2(goalY - halfMouth - shooter.y, goalX - shooter.x);
  const a2 = Math.atan2(goalY + halfMouth - shooter.y, goalX - shooter.x);
  let subtended = Math.abs(a2 - a1);
  if (subtended > Math.PI) subtended = Math.PI * 2 - subtended;

  const distFactor = Math.exp(-dist / 255);
  const angleFactor = Math.min(1, subtended / 0.85);
  const sweetPower = 1 - Math.abs(powerRatio - 0.72) * 0.38;
  const rawXg = 0.04 + 0.74 * distFactor * (0.45 + 0.55 * angleFactor) * sweetPower;
  return Math.max(0.02, Math.min(0.88, Number(rawXg.toFixed(2))));
}

export function recordAnalyticsPass(analytics, passer, isThrough) {
  if (!analytics) return;
  analytics.lastPasserByTeam[passer.team] = passer;
  const entry = analytics.ratings[passer.id];
  if (entry) {
    if (isThrough) entry.keyPasses += 1;
    entry.score = clampRating(entry.score + (isThrough ? 0.14 : 0.05));
  }
  recordZoneTouch(analytics, passer.x);
}

export function recordAnalyticsShot(analytics, shooter, powerRatio, onTarget) {
  if (!analytics) return 0;
  const xg = computeShotExpectedGoals(shooter, powerRatio);
  analytics.teamXg[shooter.team] = Number((analytics.teamXg[shooter.team] + xg).toFixed(2));
  analytics.shotLog.push({
    team: shooter.team,
    playerId: shooter.id,
    x: shooter.x,
    y: shooter.y,
    xg,
    onTarget,
  });

  const entry = analytics.ratings[shooter.id];
  if (entry) {
    entry.xgTotal = Number((entry.xgTotal + xg).toFixed(2));
    if (onTarget) {
      entry.shotsOnTarget += 1;
      entry.score = clampRating(entry.score + 0.16);
    }
  }
  return xg;
}

export function recordAnalyticsTackle(analytics, defender) {
  if (!analytics) return;
  const entry = analytics.ratings[defender.id];
  if (entry) {
    entry.tacklesWon += 1;
    entry.score = clampRating(entry.score + 0.24);
  }
}

export function recordAnalyticsGoal(analytics, scoringTeam, scorer) {
  if (!analytics) return;
  if (scorer && analytics.ratings[scorer.id]) {
    const entry = analytics.ratings[scorer.id];
    entry.goals += 1;
    entry.score = clampRating(entry.score + 0.95);
  }
  const assister = analytics.lastPasserByTeam[scoringTeam];
  if (assister && assister !== scorer && analytics.ratings[assister.id]) {
    const aEntry = analytics.ratings[assister.id];
    aEntry.assists += 1;
    aEntry.score = clampRating(aEntry.score + 0.55);
  }
}

export function recordZoneTouch(analytics, wx) {
  if (!analytics) return;
  const rel = (wx - PITCH.left) / PITCH.width;
  if (rel < 0.33) analytics.zoneTouches.leftThird += 1;
  else if (rel < 0.67) analytics.zoneTouches.middleThird += 1;
  else analytics.zoneTouches.rightThird += 1;
}

export function pickManOfTheMatch(analytics, players, score) {
  if (!analytics || !players.length) return { label: '#9 ROJAS (SUNRISE FC)', rating: '8.8' };
  const winningTeam = score.home > score.away ? 'home' : score.away > score.home ? 'away' : null;

  let bestPlayer = players[0];
  let bestVal = -Infinity;
  for (const p of players) {
    const r = analytics.ratings[p.id];
    const base = r ? r.score : 6.4;
    const winBonus = winningTeam && p.team === winningTeam ? 0.35 : 0;
    const total = base + winBonus;
    if (total > bestVal) {
      bestVal = total;
      bestPlayer = p;
    }
  }

  const finalRating = clampRating(bestVal).toFixed(1);
  const club = TEAMS[bestPlayer.team].name;
  return {
    label: `#${bestPlayer.num} ${bestPlayer.name} (${club})  •  ${finalRating}`,
    rating: finalRating,
  };
}

function clampRating(v) {
  return Math.max(5.5, Math.min(9.9, v));
}
