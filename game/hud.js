// Broadcast HUD controller: scoreboard, match clock, stamina/power bars, goal banner, and overlays.

import { TEAMS } from './players.js';
import { pickManOfTheMatch } from './analytics.js';

export function createHud() {
  const els = {
    scoreHome: document.getElementById('score-home'),
    scoreAway: document.getElementById('score-away'),
    matchHalf: document.getElementById('match-half'),
    matchClock: document.getElementById('match-clock'),
    goalBanner: document.getElementById('goal-banner'),
    goalScorer: document.getElementById('goal-scorer'),
    activeNum: document.getElementById('active-num'),
    activeName: document.getElementById('active-name'),
    activeRole: document.getElementById('active-role'),
    staminaFill: document.getElementById('stamina-fill'),
    powerFill: document.getElementById('power-fill'),
    overlay: document.getElementById('overlay-screen'),
    overlayTag: document.getElementById('overlay-tag'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayScore: document.getElementById('overlay-score'),
    finalScoreNum: document.getElementById('final-score-num'),
    overlaySub: document.getElementById('overlay-sub'),
    statsGrid: document.getElementById('stats-grid'),
    btnStart: document.getElementById('btn-start'),
    btnMute: document.getElementById('btn-mute'),
    btnRestart: document.getElementById('btn-restart'),
  };

  function formatMatchClock(elapsedSeconds, totalSeconds) {
    const scaledMinutes = Math.min(90, (elapsedSeconds / totalSeconds) * 90);
    const mins = Math.floor(scaledMinutes);
    const secs = Math.floor((scaledMinutes - mins) * 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function update(state) {
    els.scoreHome.textContent = String(state.score.home);
    els.scoreAway.textContent = String(state.score.away);
    els.matchHalf.textContent = state.phase === 'fulltime' ? 'FT' : state.half === 1 ? '1ST' : '2ND';
    els.matchClock.textContent = formatMatchClock(state.matchElapsed, state.matchDuration);

    if (state.activePlayer) {
      els.activeNum.textContent = `#${state.activePlayer.num}`;
      els.activeName.textContent = state.activePlayer.name;
      els.activeRole.textContent = state.activePlayer.role;
      els.staminaFill.style.width = `${Math.round(state.activePlayer.stamina)}%`;
      els.staminaFill.style.background =
        state.activePlayer.stamina > 35
          ? 'linear-gradient(90deg, #22c55e, #86efac)'
          : state.activePlayer.stamina > 18
            ? 'linear-gradient(90deg, #f59e0b, #fde047)'
            : 'linear-gradient(90deg, #ef4444, #fca5a5)';
    }
    els.powerFill.style.width = `${Math.round(state.shotCharge * 100)}%`;

    if (state.phase === 'goal') {
      els.goalBanner.classList.remove('hidden');
      els.goalScorer.textContent = state.lastGoalText;
    } else {
      els.goalBanner.classList.add('hidden');
    }

    if (state.phase === 'title') {
      els.overlay.classList.remove('hidden');
      els.overlayTag.textContent = 'FLOODLIGHT ELEVEN';
      els.overlayTitle.textContent = 'NIGHT STADIUM CUP';
      els.overlayScore.classList.add('hidden');
      els.statsGrid.classList.add('hidden');
      els.overlaySub.textContent =
        'Shape attacks with ground & through passes, manage player stamina, and strike under the floodlights.';
      els.btnStart.textContent = 'KICK OFF';
    } else if (state.phase === 'halftime') {
      els.overlay.classList.remove('hidden');
      els.overlayTag.textContent = 'HALF TIME';
      els.overlayTitle.textContent = 'INTERVAL';
      els.overlayScore.classList.remove('hidden');
      els.finalScoreNum.textContent = `${state.score.home} - ${state.score.away}`;
      els.overlaySub.textContent = 'Teams switch sides for the second half — Sunrise FC now attacks left!';
      renderStats(els.statsGrid, state);
      els.btnStart.textContent = 'SECOND HALF';
    } else if (state.phase === 'fulltime') {
      els.overlay.classList.remove('hidden');
      els.overlayTag.textContent = 'FULL TIME';
      els.overlayTitle.textContent =
        state.score.home > state.score.away
          ? `${TEAMS.home.name} WIN`
          : state.score.away > state.score.home
            ? `${TEAMS.away.name} WIN`
            : 'MATCH DRAWN';
      els.overlayScore.classList.remove('hidden');
      els.finalScoreNum.textContent = `${state.score.home} - ${state.score.away}`;
      els.overlaySub.textContent = 'Final whistle blown under the floodlights.';
      renderStats(els.statsGrid, state);
      els.btnStart.textContent = 'PLAY AGAIN';
    } else {
      els.overlay.classList.add('hidden');
    }
  }

  function renderStats(container, state) {
    container.classList.remove('hidden');
    const totalPoss = state.stats.home.possTime + state.stats.away.possTime || 1;
    const homePoss = Math.round((state.stats.home.possTime / totalPoss) * 100);
    const awayPoss = 100 - homePoss;

    const rows = [
      [homePoss, `${homePoss}%`, 'Possession', `${awayPoss}%`, awayPoss],
      [state.stats.home.shots, String(state.stats.home.shots), 'Shots', String(state.stats.away.shots), state.stats.away.shots],
      [state.stats.home.shotsOnTarget, String(state.stats.home.shotsOnTarget), 'On Target', String(state.stats.away.shotsOnTarget), state.stats.away.shotsOnTarget],
      [state.stats.home.passes, String(state.stats.home.passes), 'Passes', String(state.stats.away.passes), state.stats.away.passes],
      [state.stats.home.tackles, String(state.stats.home.tackles), 'Tackles', String(state.stats.away.tackles), state.stats.away.tackles],
    ];

    const motm =
      state.phase === 'fulltime' && state.analytics
        ? pickManOfTheMatch(state.analytics, state.players, state.score).label
        : state.score.away > state.score.home
          ? '#11 MENSAH (HARBOR ATHLETIC)'
          : '#9 ROJAS (SUNRISE FC)';

    const motmHtml =
      state.phase === 'fulltime'
        ? `<div class="motm-pill">★ MAN OF THE MATCH: ${motm}</div>`
        : '';

    container.innerHTML =
      motmHtml +
      rows
        .map(([hv, h, label, a, av]) => {
          const sum = hv + av || 1;
          const hw = Math.round((hv / sum) * 100);
          return `<div class="stat-row">
            <div class="stat-nums"><span class="stat-home">${h}</span><span class="stat-label">${label}</span><span class="stat-away">${a}</span></div>
            <div class="stat-bar"><div class="stat-bar-home" style="width:${hw}%"></div><div class="stat-bar-away" style="width:${100 - hw}%"></div></div>
          </div>`;
        })
        .join('');
  }

  return {
    els,
    update,
  };
}
