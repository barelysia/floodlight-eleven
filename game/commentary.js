// Broadcast commentary ticker, match event log, and highlight headline generator.

import { TEAMS } from './players.js';

const PASS_LINES = [
  'Crisp one-touch distribution keeps the move flowing.',
  'Sharp passing triangle opens space across midfield.',
  'Patient build-up play stretches the defensive block.',
];

const THROUGH_LINES = [
  'Incisive through ball splits the back line!',
  'Weighted pass into space behind the defenders!',
  'Clever ball threaded down the attacking channel!',
];

const SHOT_LINES = [
  'Rising strike unleashed under the floodlights!',
  'Thunderous effort fizzing toward the top corner!',
  'Driven half-volley tests the goalkeeper!',
];

const TACKLE_LINES = [
  'Timed challenge wins possession cleanly!',
  'Firm pressing forces the turnover in midfield!',
  'Crucial defensive intervention halts the break!',
];

export function createCommentaryFeed() {
  return {
    currentLine: 'Welcome to Floodlight Arena for tonight’s Cup clash!',
    badge: 'LIVE',
    accent: '#ffd166',
    timer: 3.5,
    history: [],
    pickIndex: 0,
  };
}

function pushFeed(feed, badge, line, accent = '#ffd166', duration = 3.2) {
  feed.badge = badge;
  feed.currentLine = line;
  feed.accent = accent;
  feed.timer = duration;
  feed.history.push({ badge, line });
  if (feed.history.length > 16) feed.history.shift();
}

function nextLine(feed, pool) {
  const text = pool[feed.pickIndex % pool.length];
  feed.pickIndex += 1;
  return text;
}

export function announceKickoff(feed, half) {
  if (half === 1) {
    pushFeed(feed, 'KICK OFF', 'First half underway under the stadium floodlights!', '#22c55e', 3.4);
  } else {
    pushFeed(feed, '2ND HALF', 'Teams switch ends — Sunrise FC now attack toward the left goal!', '#38bdf8', 3.8);
  }
}

export function announcePassChain(feed, passer, isThrough, chainCount) {
  const team = TEAMS[passer.team];
  if (isThrough) {
    pushFeed(feed, team.abbr, `#${passer.num} ${passer.name}: ${nextLine(feed, THROUGH_LINES)}`, team.primary, 2.6);
  } else if (chainCount >= 3) {
    pushFeed(feed, `${chainCount}x PASS`, `${team.name}: ${nextLine(feed, PASS_LINES)}`, team.secondary, 2.5);
  }
}

export function announceShotAttempt(feed, shooter, powerRatio) {
  const team = TEAMS[shooter.team];
  if (powerRatio >= 0.62) {
    pushFeed(feed, 'STRIKE!', `#${shooter.num} ${shooter.name} — ${nextLine(feed, SHOT_LINES)}`, '#f59e0b', 2.8);
  } else {
    pushFeed(feed, team.abbr, `#${shooter.num} ${shooter.name} fires low toward goal!`, team.primary, 2.2);
  }
}

export function announceTackleWon(feed, defender) {
  const team = TEAMS[defender.team];
  pushFeed(feed, 'STEAL', `#${defender.num} ${defender.name}: ${nextLine(feed, TACKLE_LINES)}`, '#22c55e', 2.5);
}

export function announceWoodworkHit(feed) {
  pushFeed(feed, 'POST!', 'Off the woodwork! The goal frame shakes!', '#fef08a', 2.8);
}

export function announceTacticalShift(feed, teamId, plan) {
  const team = TEAMS[teamId];
  pushFeed(feed, `TAC • ${plan.code}`, `${team.name} switch to ${plan.title}.`, '#a78bfa', 3.0);
}

export function announceGoalScored(feed, teamId, scorer, minuteStr) {
  const team = TEAMS[teamId];
  const who = scorer ? `#${scorer.num} ${scorer.name}` : team.name;
  pushFeed(
    feed,
    'GOAL!',
    `${minuteStr}' ${who}buries it! ${team.name} send the stands wild!`.replace('buries', ' buries'),
    '#ffd166',
    4.2,
  );
}

export function announceFullTimeResult(feed, score) {
  if (score.home > score.away) {
    pushFeed(feed, 'FULL TIME', `Sunrise FC claim victory (${score.home}-${score.away}) at Floodlight Arena!`, '#e63946', 6.0);
  } else if (score.away > score.home) {
    pushFeed(feed, 'FULL TIME', `Harbor Athletic take the win (${score.home}-${score.away}) on the road!`, '#00b4d8', 6.0);
  } else {
    pushFeed(feed, 'FULL TIME', `Honors even after a thrilling ${score.home}-${score.away} draw!`, '#ffd166', 6.0);
  }
}

export function updateCommentaryFeed(feed, dt) {
  if (feed.timer > 0) {
    feed.timer = Math.max(0, feed.timer - dt);
  }
}
