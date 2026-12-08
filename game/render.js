// 2.5D Elevated Broadcast-TV Night-Stadium Renderer using trapezoidal perspective projection.

import { CANVAS_W, CANVAS_H, PITCH, GOALS } from './pitch.js';
import { TEAMS, findPassTarget } from './players.js';
import { projectPoint } from './camera.js';
import { drawPitchEffects } from './setpieces.js';

export function renderMatch(ctx, state) {
  ctx.save();
  try {
    if (state.shakeTimer > 0) {
      const amp = state.shakeTimer * 10;
      ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
    }

    drawSkyAndStadiumStructure(ctx, state);
    drawPerspectivePitch(ctx, state.time);
    drawPassAndAimGuides(ctx, state);
    if (state.effects) drawPitchEffects(ctx, state.effects, projectPoint);
    draw3DGoal(ctx, 'left', state.ball, 'back');
    draw3DGoal(ctx, 'right', state.ball, 'back');
    drawDepthSortedActors(ctx, state);
    draw3DGoal(ctx, 'left', state.ball, 'front');
    draw3DGoal(ctx, 'right', state.ball, 'front');
    drawParticles(ctx, state.particles);
    drawForegroundFloodlightGlare(ctx, state.phase === 'goal');
    drawTacticalRadar(ctx, state);
  } finally {
    ctx.restore();
  }
}

function drawSkyAndStadiumStructure(ctx, state) {
  const isGoal = state.phase === 'goal';

  // Rich night sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 235);
  sky.addColorStop(0, '#040814');
  sky.addColorStop(0.55, '#0b162e');
  sky.addColorStop(1, '#122344');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, 240);

  // Lower dark stadium bowl behind near touchline
  const lowerBowl = ctx.createLinearGradient(0, 240, 0, CANVAS_H);
  lowerBowl.addColorStop(0, '#0f1c32');
  lowerBowl.addColorStop(1, '#070d18');
  ctx.fillStyle = lowerBowl;
  ctx.fillRect(0, 240, CANVAS_W, CANVAS_H - 240);

  // Subtle distant night stars
  ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
  for (let i = 0; i < 34; i++) {
    const sx = ((i * 173 + 47) % (CANVAS_W - 80)) + 40;
    const sy = ((i * 61 + 13) % 72) + 8;
    ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.3, i % 3 === 0 ? 2 : 1.3);
  }

  // Stadium roof canopy & steel trusses
  ctx.fillStyle = '#091120';
  ctx.beginPath();
  ctx.moveTo(80, 92);
  ctx.quadraticCurveTo(CANVAS_W / 2, 54, CANVAS_W - 80, 92);
  ctx.lineTo(CANVAS_W - 55, 114);
  ctx.quadraticCurveTo(CANVAS_W / 2, 78, 55, 114);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.5;
  for (let x = 140; x <= CANVAS_W - 140; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 86);
    ctx.lineTo(x + 18, 108);
    ctx.stroke();
  }

  // Tall far floodlight pylons + volumetric beams
  drawFloodlightPylon(ctx, 116, 28, 174, 1, isGoal);
  drawFloodlightPylon(ctx, CANVAS_W - 116, 28, 174, -1, isGoal);

  // Central stadium jumbotron scoreboard / goal banner
  const jumboW = 300;
  const jumboH = 26;
  const jx = (CANVAS_W - jumboW) / 2;
  const jy = 56;
  ctx.fillStyle = '#060c17';
  ctx.strokeStyle = isGoal ? '#ffd166' : 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(jx, jy, jumboW, jumboH, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isGoal ? '#ffd166' : '#e2e8f0';
  ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isGoal ? '★  GOAL! FLOODLIGHT ARENA ROARS  ★' : 'FLOODLIGHT ARENA  •  NIGHT STADIUM CUP',
    CANVAS_W / 2,
    jy + jumboH / 2 + 0.5,
  );

  // Far grandstand tiered concrete seating (between y=94 and y=194)
  const tierColors = ['#0c1526', '#111e35', '#172845', '#1d3254'];
  for (let t = 0; t < 4; t++) {
    const ty = 98 + t * 23;
    const inset = 152 - t * 14;
    ctx.fillStyle = tierColors[t];
    ctx.beginPath();
    ctx.moveTo(inset, ty);
    ctx.lineTo(CANVAS_W - inset, ty);
    ctx.lineTo(CANVAS_W - inset + 12, ty + 22);
    ctx.lineTo(inset - 12, ty + 22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Far grandstand stairwell aisles
  ctx.fillStyle = 'rgba(6, 11, 20, 0.55)';
  for (let ax = 240; ax <= CANVAS_W - 240; ax += 160) {
    ctx.beginPath();
    ctx.moveTo(ax, 98);
    ctx.lineTo(ax + 10, 98);
    ctx.lineTo(ax + (ax - CANVAS_W / 2) * 0.08 + 12, 190);
    ctx.lineTo(ax + (ax - CANVAS_W / 2) * 0.08 - 2, 190);
    ctx.closePath();
    ctx.fill();
  }

  // Angled left & right side stands behind goals
  drawSideStands(ctx, state, isGoal);

  // Far grandstand spectators (with scarves & goal celebration)
  drawPerspectiveCrowd(ctx, state.time, isGoal);

  // Team dugouts behind far touchline
  drawPerspectiveDugout(ctx, PITCH.centerX - 180, PITCH.top - 22, 120, '#e63946', 'SUNRISE BENCH');
  drawPerspectiveDugout(ctx, PITCH.centerX + 60, PITCH.top - 22, 120, '#00b4d8', 'HARBOR BENCH');

  // Perspective LED perimeter boards along far touchline
  drawPerspectiveLedBoards(ctx, state.time, isGoal);
}

function drawFloodlightPylon(ctx, x, topY, baseY, dirX, isGoal) {
  // Steel lattice tower
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 6, baseY);
  ctx.lineTo(x - 2, topY + 26);
  ctx.moveTo(x + 6, baseY);
  ctx.lineTo(x + 2, topY + 26);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  for (let y = topY + 34; y < baseY; y += 18) {
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x + 5, y + 10);
    ctx.stroke();
  }

  // Lamp head frame
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - 24, topY, 48, 26, 4);
  ctx.fill();
  ctx.stroke();

  // 6x3 glowing LED bulbs
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 6; c++) {
      ctx.fillStyle = isGoal ? '#fef08a' : '#fffbeb';
      ctx.beginPath();
      ctx.arc(x - 17 + c * 6.8, topY + 6 + r * 7, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Volumetric light cone sweeping onto pitch
  ctx.save();
  const beam = ctx.createRadialGradient(x, topY + 13, 8, x + dirX * 220, topY + 260, 420);
  beam.addColorStop(0, isGoal ? 'rgba(255, 245, 190, 0.34)' : 'rgba(255, 250, 224, 0.24)');
  beam.addColorStop(0.4, 'rgba(255, 250, 224, 0.08)');
  beam.addColorStop(1, 'rgba(255, 250, 224, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - 18, topY + 24);
  ctx.lineTo(x + dirX * 480, 560);
  ctx.lineTo(x + dirX * 60, 560);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSideStands(ctx, state, isGoal) {
  const tl = projectPoint(PITCH.left - 56, PITCH.top - 22, 0);
  const bl = projectPoint(PITCH.left - 56, PITCH.bottom + 26, 0);
  const tr = projectPoint(PITCH.right + 56, PITCH.top - 22, 0);
  const br = projectPoint(PITCH.right + 56, PITCH.bottom + 26, 0);

  // Left concrete terrace
  ctx.fillStyle = '#15243d';
  ctx.beginPath();
  ctx.moveTo(0, 170);
  ctx.lineTo(tl.sx, tl.sy);
  ctx.lineTo(bl.sx, bl.sy);
  ctx.lineTo(0, CANVAS_H);
  ctx.closePath();
  ctx.fill();

  // Right concrete terrace
  ctx.fillStyle = '#15243d';
  ctx.beginPath();
  ctx.moveTo(CANVAS_W, 170);
  ctx.lineTo(tr.sx, tr.sy);
  ctx.lineTo(br.sx, br.sy);
  ctx.lineTo(CANVAS_W, CANVAS_H);
  ctx.closePath();
  ctx.fill();

  // Side spectators along left (home) and right (away) terraces
  const homePalette = ['#e63946', '#ff5964', '#ffd166', '#f8fafc'];
  const awayPalette = ['#00b4d8', '#48cae4', '#f8fafc', '#38bdf8'];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 18; i++) {
      const t = (i + 0.5) / 18;
      const bounce = isGoal ? Math.abs(Math.sin(state.time * 15 + i)) * 5 : 0;

      const lx = tl.sx + (bl.sx - tl.sx) * t - 26 - row * 22;
      const ly = tl.sy + (bl.sy - tl.sy) * t - bounce;
      ctx.fillStyle = homePalette[i % homePalette.length];
      ctx.beginPath();
      ctx.roundRect(lx - 4, ly - 4, 8, 6, 2);
      ctx.fill();
      ctx.fillStyle = '#e5c29f';
      ctx.beginPath();
      ctx.arc(lx, ly - 5.5, 2, 0, Math.PI * 2);
      ctx.fill();

      const rx = tr.sx + (br.sx - tr.sx) * t + 26 + row * 22;
      const ry = tr.sy + (br.sy - tr.sy) * t - bounce;
      ctx.fillStyle = awayPalette[i % awayPalette.length];
      ctx.beginPath();
      ctx.roundRect(rx - 4, ry - 4, 8, 6, 2);
      ctx.fill();
      ctx.fillStyle = '#e5c29f';
      ctx.beginPath();
      ctx.arc(rx, ry - 5.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPerspectiveCrowd(ctx, time, isGoal) {
  const homeColors = ['#e63946', '#ff5964', '#ffd166', '#f8fafc', '#b91c1c'];
  const awayColors = ['#00b4d8', '#48cae4', '#f8fafc', '#0284c7', '#90e0ef'];

  for (let row = 0; row < 4; row++) {
    const baseY = 112 + row * 23;
    const xStart = 152 - row * 11;
    const xEnd = CANVAS_W - xStart;
    const step = 12.5;
    for (let x = xStart; x <= xEnd; x += step) {
      // Leave stairwell aisle gaps
      if (Math.abs(((x - 240) % 160)) < 12) continue;
      const hash = ((Math.floor(x) * 37 + row * 91) % 100) / 100;
      if (hash < 0.07) continue;

      const isHome = x < CANVAS_W * 0.5;
      const palette = isHome ? homeColors : awayColors;
      const col = palette[Math.floor((x + row * 7) % palette.length)];
      const jump = isGoal ? Math.abs(Math.sin(time * 16 + x * 0.2 + row)) * 5.5 : Math.sin(time * 2.4 + x * 0.1) * 0.6;
      const sy = baseY - jump;

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(x - 4, sy - 4, 8, 6, 2);
      ctx.fill();

      ctx.fillStyle = '#e5c29f';
      ctx.beginPath();
      ctx.arc(x, sy - 5.5, 2, 0, Math.PI * 2);
      ctx.fill();

      if (isGoal && hash > 0.72) {
        ctx.strokeStyle = isHome ? '#ffd166' : '#f8fafc';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x - 5, sy - 7);
        ctx.lineTo(x + 5, sy - 9 - Math.sin(time * 18 + x) * 2.5);
        ctx.stroke();
      }
    }
  }

  // Stadium camera flashes during goal celebration
  if (isGoal) {
    for (let i = 0; i < 36; i++) {
      const h = Math.sin(i * 127.1 + Math.floor(time * 8) * 31.7) * 43758.5453;
      const frac = h - Math.floor(h);
      const fx = 140 + ((i * 73 + frac * 120) % (CANVAS_W - 280));
      const fy = 104 + frac * 84;
      const r = 4 + (i % 3) * 2.5;
      const grad = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, r * 2.4);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      grad.addColorStop(0.4, 'rgba(255, 232, 150, 0.55)');
      grad.addColorStop(1, 'rgba(255, 232, 150, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPerspectiveDugout(ctx, wx, wy, widthW, accent, label) {
  const p0 = projectPoint(wx, wy, 0);
  const p1 = projectPoint(wx + widthW, wy, 0);
  const h = 11;
  ctx.fillStyle = '#091120';
  ctx.fillRect(p0.sx, p0.sy - h, p1.sx - p0.sx, h);
  ctx.fillStyle = accent;
  ctx.fillRect(p0.sx, p0.sy - h, p1.sx - p0.sx, 2.5);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 7px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, (p0.sx + p1.sx) / 2, p0.sy - h / 2 + 1);
}

function drawPerspectiveLedBoards(ctx, t, isGoal) {
  const segCount = 6;
  const segW = PITCH.width / segCount;
  const labels = isGoal
    ? ['★  G O A L !  ★', 'SUNRISE FC', '★  G O A L !  ★', 'NIGHT CUP', '★  G O A L !  ★', 'FLOODLIGHT XI']
    : ['FLOODLIGHT XI', 'SUNRISE FC', 'NIGHT STADIUM CUP', 'HARBOR ATHLETIC', 'MATCHDAY LIVE', 'FLOODLIGHT XI'];

  for (let i = 0; i < segCount; i++) {
    const wx0 = PITCH.left + i * segW + 2;
    const wx1 = PITCH.left + (i + 1) * segW - 2;
    const b0 = projectPoint(wx0, PITCH.top - 5, 0);
    const b1 = projectPoint(wx1, PITCH.top - 5, 0);
    const h = 11;

    if (isGoal) {
      ctx.fillStyle = i % 2 === 0 ? '#f59e0b' : '#dc2626';
    } else {
      const pulse = (Math.floor(t * 0.5) + i) % 3;
      ctx.fillStyle = pulse === 0 ? '#111b2e' : pulse === 1 ? '#16243d' : '#1b2c47';
    }
    ctx.fillRect(b0.sx, b0.sy - h, b1.sx - b0.sx, h);

    ctx.fillStyle = isGoal ? '#fef08a' : i % 2 === 0 ? '#e63946' : '#00b4d8';
    ctx.fillRect(b0.sx, b0.sy - h, b1.sx - b0.sx, 2);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 7.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[i], (b0.sx + b1.sx) / 2, b0.sy - h / 2 + 1);
  }
}

function drawPerspectivePitch(ctx, time) {
  // Outer turf apron trapezoid
  const aTL = projectPoint(PITCH.left - 55, PITCH.top - 22, 0);
  const aTR = projectPoint(PITCH.right + 55, PITCH.top - 22, 0);
  const aBR = projectPoint(PITCH.right + 55, PITCH.bottom + 26, 0);
  const aBL = projectPoint(PITCH.left - 55, PITCH.bottom + 26, 0);

  ctx.fillStyle = '#154e2c';
  ctx.beginPath();
  ctx.moveTo(aTL.sx, aTL.sy);
  ctx.lineTo(aTR.sx, aTR.sy);
  ctx.lineTo(aBR.sx, aBR.sy);
  ctx.lineTo(aBL.sx, aBL.sy);
  ctx.closePath();
  ctx.fill();

  // 12 vertical mowed perspective stripes
  const stripes = 12;
  const sw = PITCH.width / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = PITCH.left + i * sw;
    const x1 = x0 + sw + 0.6;
    const pTL = projectPoint(x0, PITCH.top, 0);
    const pTR = projectPoint(x1, PITCH.top, 0);
    const pBR = projectPoint(x1, PITCH.bottom, 0);
    const pBL = projectPoint(x0, PITCH.bottom, 0);
    ctx.fillStyle = i % 2 === 0 ? '#1d7840' : '#25904e';
    ctx.beginPath();
    ctx.moveTo(pTL.sx, pTL.sy);
    ctx.lineTo(pTR.sx, pTR.sy);
    ctx.lineTo(pBR.sx, pBR.sy);
    ctx.lineTo(pBL.sx, pBL.sy);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle horizontal cross-cut grass bands
  const rows = 8;
  const rh = PITCH.height / rows;
  for (let r = 0; r < rows; r += 2) {
    const y0 = PITCH.top + r * rh;
    const y1 = y0 + rh;
    const rTL = projectPoint(PITCH.left, y0, 0);
    const rTR = projectPoint(PITCH.right, y0, 0);
    const rBR = projectPoint(PITCH.right, y1, 0);
    const rBL = projectPoint(PITCH.left, y1, 0);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.beginPath();
    ctx.moveTo(rTL.sx, rTL.sy);
    ctx.lineTo(rTR.sx, rTR.sy);
    ctx.lineTo(rBR.sx, rBR.sy);
    ctx.lineTo(rBL.sx, rBL.sy);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle worn grass inside both goal mouths
  for (const gx of [PITCH.left + 26, PITCH.right - 26]) {
    const c = projectPoint(gx, PITCH.centerY, 0);
    const grad = ctx.createRadialGradient(c.sx, c.sy, 4, c.sx, c.sy, 46 * c.scale);
    grad.addColorStop(0, 'rgba(130, 118, 62, 0.24)');
    grad.addColorStop(1, 'rgba(130, 118, 62, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(c.sx, c.sy, 46 * c.scale, 28 * c.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central floodlight pool on turf
  const mid = projectPoint(PITCH.centerX, PITCH.centerY, 0);
  const pool = ctx.createRadialGradient(mid.sx, mid.sy, 80, mid.sx, mid.sy, 620);
  pool.addColorStop(0, 'rgba(255, 252, 224, 0.09)');
  pool.addColorStop(0.68, 'rgba(0, 0, 0, 0)');
  pool.addColorStop(1, 'rgba(0, 10, 22, 0.24)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.moveTo(aTL.sx, aTL.sy);
  ctx.lineTo(aTR.sx, aTR.sy);
  ctx.lineTo(aBR.sx, aBR.sy);
  ctx.lineTo(aBL.sx, aBL.sy);
  ctx.closePath();
  ctx.fill();

  drawProjectedPitchMarkings(ctx);
  drawCornerFlags(ctx, time);
}

function strokeWorldLine(ctx, x1, y1, x2, y2) {
  const a = projectPoint(x1, y1, 0);
  const b = projectPoint(x2, y2, 0);
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.stroke();
}

function strokeWorldRect(ctx, x, y, w, h) {
  const p0 = projectPoint(x, y, 0);
  const p1 = projectPoint(x + w, y, 0);
  const p2 = projectPoint(x + w, y + h, 0);
  const p3 = projectPoint(x, y + h, 0);
  ctx.beginPath();
  ctx.moveTo(p0.sx, p0.sy);
  ctx.lineTo(p1.sx, p1.sy);
  ctx.lineTo(p2.sx, p2.sy);
  ctx.lineTo(p3.sx, p3.sy);
  ctx.closePath();
  ctx.stroke();
}

function strokeWorldArc(ctx, cx, cy, r, startA, endA, steps = 32) {
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = startA + ((endA - startA) * i) / steps;
    const pt = projectPoint(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0);
    if (i === 0) ctx.moveTo(pt.sx, pt.sy);
    else ctx.lineTo(pt.sx, pt.sy);
  }
  ctx.stroke();
}

function drawProjectedPitchMarkings(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.lineWidth = 2.4;
  ctx.shadowColor = 'rgba(255, 255, 255, 0.25)';
  ctx.shadowBlur = 4;

  strokeWorldRect(ctx, PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  strokeWorldLine(ctx, PITCH.centerX, PITCH.top, PITCH.centerX, PITCH.bottom);
  strokeWorldArc(ctx, PITCH.centerX, PITCH.centerY, PITCH.centerRadius, 0, Math.PI * 2, 48);

  const penTop = PITCH.centerY - PITCH.penaltyH / 2;
  const gaTop = PITCH.centerY - PITCH.goalAreaH / 2;
  strokeWorldRect(ctx, PITCH.left, penTop, PITCH.penaltyW, PITCH.penaltyH);
  strokeWorldRect(ctx, PITCH.right - PITCH.penaltyW, penTop, PITCH.penaltyW, PITCH.penaltyH);
  strokeWorldRect(ctx, PITCH.left, gaTop, PITCH.goalAreaW, PITCH.goalAreaH);
  strokeWorldRect(ctx, PITCH.right - PITCH.goalAreaW, gaTop, PITCH.goalAreaW, PITCH.goalAreaH);

  strokeWorldArc(ctx, PITCH.left + PITCH.penaltySpotOffset, PITCH.centerY, 58, -0.68, 0.68, 20);
  strokeWorldArc(ctx, PITCH.right - PITCH.penaltySpotOffset, PITCH.centerY, 58, Math.PI - 0.68, Math.PI + 0.68, 20);

  strokeWorldArc(ctx, PITCH.left, PITCH.top, 18, 0, Math.PI / 2, 12);
  strokeWorldArc(ctx, PITCH.right, PITCH.top, 18, Math.PI / 2, Math.PI, 12);
  strokeWorldArc(ctx, PITCH.right, PITCH.bottom, 18, Math.PI, Math.PI * 1.5, 12);
  strokeWorldArc(ctx, PITCH.left, PITCH.bottom, 18, Math.PI * 1.5, Math.PI * 2, 12);

  // Center & penalty spots
  ctx.fillStyle = '#f8fafc';
  for (const [wx, wy, rad] of [
    [PITCH.centerX, PITCH.centerY, 4.5],
    [PITCH.left + PITCH.penaltySpotOffset, PITCH.centerY, 3.8],
    [PITCH.right - PITCH.penaltySpotOffset, PITCH.centerY, 3.8],
  ]) {
    const p = projectPoint(wx, wy, 0);
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, rad * p.scale, rad * p.scale * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCornerFlags(ctx, t) {
  const corners = [
    [PITCH.left, PITCH.top, -1],
    [PITCH.right, PITCH.top, 1],
    [PITCH.left, PITCH.bottom, -1],
    [PITCH.right, PITCH.bottom, 1],
  ];
  const flutter = Math.sin(t * 7) * 2;
  for (const [cx, cy, dx] of corners) {
    const base = projectPoint(cx, cy, 0);
    const top = projectPoint(cx, cy, 26);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(base.sx, base.sy);
    ctx.lineTo(top.sx, top.sy);
    ctx.stroke();

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(top.sx, top.sy);
    ctx.lineTo(top.sx + dx * 11 * top.scale, top.sy + 3 + flutter);
    ctx.lineTo(top.sx, top.sy + 7);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPassAndAimGuides(ctx, state) {
  const active = state.activePlayer;
  if (!active || state.phase !== 'playing') return;

  const hasBall = state.ball.owner === active;
  const aim = state.aimAngle;
  const p0 = projectPoint(active.x + Math.cos(aim) * 24, active.y + Math.sin(aim) * 24, 0);
  const p1 = projectPoint(active.x + Math.cos(aim) * 44, active.y + Math.sin(aim) * 44, 0);

  // Ground-projected aim indicator
  ctx.save();
  ctx.strokeStyle = hasBall ? 'rgba(255, 209, 102, 0.92)' : 'rgba(248, 250, 252, 0.55)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(p0.sx, p0.sy);
  ctx.lineTo(p1.sx, p1.sy);
  ctx.stroke();

  if (hasBall) {
    const target = findPassTarget(active, state.players, aim, false);
    if (target) {
      const from = projectPoint(active.x, active.y, 0);
      const to = projectPoint(target.x, target.y, 0);

      ctx.setLineDash([9, 7]);
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.88)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(from.sx, from.sy);
      ctx.lineTo(to.sx, to.sy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target arrow head near receiver
      const ang = Math.atan2(to.sy - from.sy, to.sx - from.sx);
      const ax = to.sx - Math.cos(ang) * 22 * to.scale;
      const ay = to.sy - Math.sin(ang) * 16 * to.scale;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(ax + Math.cos(ang) * 11, ay + Math.sin(ang) * 11);
      ctx.lineTo(ax + Math.cos(ang + 2.4) * 8, ay + Math.sin(ang + 2.4) * 8);
      ctx.lineTo(ax + Math.cos(ang - 2.4) * 8, ay + Math.sin(ang - 2.4) * 8);
      ctx.closePath();
      ctx.fill();

      // Receiver ground ellipse highlight
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(to.sx, to.sy, 22 * to.scale, 13 * to.scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function draw3DGoal(ctx, side, ball, layer) {
  const g = GOALS[side];
  const ripple = ball.netRipple[side];
  const h = PITCH.goalHeight;
  const bulge = ripple > 0 ? (side === 'right' ? 1 : -1) * ripple * 14 : 0;

  const fTop0 = projectPoint(g.x, g.topY, 0);
  const fBot0 = projectPoint(g.x, g.bottomY, 0);
  const bTop0 = projectPoint(g.backX, g.topY, 0);
  const bBot0 = projectPoint(g.backX, g.bottomY, 0);

  const fTopH = projectPoint(g.x, g.topY, h);
  const fBotH = projectPoint(g.x, g.bottomY, h);
  const bTopH = projectPoint(g.backX + bulge * 0.4, g.topY, h * 0.84);
  const bBotH = projectPoint(g.backX + bulge * 0.4, g.bottomY, h * 0.84);

  if (layer === 'back') {
    ctx.save();
    // Interior ground shadow
    ctx.fillStyle = ripple > 0.1 ? 'rgba(255, 209, 102, 0.22)' : 'rgba(5, 10, 18, 0.38)';
    ctx.beginPath();
    ctx.moveTo(fTop0.sx, fTop0.sy);
    ctx.lineTo(bTop0.sx, bTop0.sy);
    ctx.lineTo(bBot0.sx, bBot0.sy);
    ctx.lineTo(fBot0.sx, fBot0.sy);
    ctx.closePath();
    ctx.fill();

    // Far side net (topY wall) + Back net + Roof net
    const netColor = ripple > 0.05 ? 'rgba(255, 234, 130, 0.85)' : 'rgba(241, 245, 249, 0.48)';
    drawQuadNet(ctx, fTopH, bTopH, bTop0, fTop0, 4, 5, netColor, 0);
    drawQuadNet(ctx, bTopH, bBotH, bBot0, bTop0, 8, 5, netColor, bulge);
    drawQuadNet(ctx, fTopH, fBotH, bBotH, bTopH, 8, 4, netColor, 0);

    // Goal impact burst glow when ball hits the net
    if (ripple > 0.15) {
      const impact = projectPoint(side === 'right' ? g.x + PITCH.goalDepth * 0.6 : g.backX + PITCH.goalDepth * 0.4, ball.y, ball.z);
      const grad = ctx.createRadialGradient(impact.sx, impact.sy, 4, impact.sx, impact.sy, 64);
      grad.addColorStop(0, `rgba(255, 235, 130, ${(ripple * 0.72).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(255, 235, 130, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(impact.sx, impact.sy, 64, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Front layer: near side net (semi-transparent) + crisp white 3D posts, crossbar & back stanchions
  ctx.save();
  drawQuadNet(ctx, fBotH, bBotH, bBot0, fBot0, 4, 5, 'rgba(241, 245, 249, 0.28)', 0);

  // Back support stanchions
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(fTopH.sx, fTopH.sy);
  ctx.lineTo(bTopH.sx, bTopH.sy);
  ctx.lineTo(bTop0.sx, bTop0.sy);
  ctx.moveTo(fBotH.sx, fBotH.sy);
  ctx.lineTo(bBotH.sx, bBotH.sy);
  ctx.lineTo(bBot0.sx, bBot0.sy);
  ctx.moveTo(bTopH.sx, bTopH.sy);
  ctx.lineTo(bBotH.sx, bBotH.sy);
  ctx.stroke();

  // Thick white goalposts & crossbar
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fTop0.sx, fTop0.sy);
  ctx.lineTo(fTopH.sx, fTopH.sy);
  ctx.lineTo(fBotH.sx, fBotH.sy);
  ctx.lineTo(fBot0.sx, fBot0.sy);
  ctx.stroke();
  ctx.restore();
}

function drawQuadNet(ctx, p00, p10, p11, p01, cols, rows, strokeColor, bulge) {
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.1;
  for (let c = 0; c <= cols; c++) {
    const t = c / cols;
    const ax = p00.sx + (p10.sx - p00.sx) * t;
    const ay = p00.sy + (p10.sy - p00.sy) * t;
    const bx = p01.sx + (p11.sx - p01.sx) * t;
    const by = p01.sy + (p11.sy - p01.sy) * t;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2 + bulge * 0.5, (ay + by) / 2, bx, by);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const ax = p00.sx + (p01.sx - p00.sx) * t;
    const ay = p00.sy + (p01.sy - p00.sy) * t;
    const bx = p10.sx + (p11.sx - p10.sx) * t;
    const by = p10.sy + (p11.sy - p10.sy) * t;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2 + bulge * 0.4, (ay + by) / 2, bx, by);
    ctx.stroke();
  }
}

function drawDepthSortedActors(ctx, state) {
  // 1. Draw all ground shadows first
  for (const p of state.players) {
    const gp = projectPoint(p.x, p.y, 0);
    const sc = gp.scale;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(gp.sx - 6 * sc, gp.sy + 2, 13 * sc, 5 * sc, -0.2, 0, Math.PI * 2);
    ctx.ellipse(gp.sx + 6 * sc, gp.sy + 2, 13 * sc, 5 * sc, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(gp.sx, gp.sy + 1, (p.diving ? 24 : 13) * sc, 5.5 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ball ground shadow + vertical elevation drop-line + golden 3D comet arc
  const ball = state.ball;
  const safeZ = Math.max(0, ball.z);
  const ballGround = projectPoint(ball.x + safeZ * 0.12, ball.y, 0);
  const ballAir = projectPoint(ball.x, ball.y, safeZ);
  const shadowScale = Math.max(0.45, 1 - safeZ / 170);

  ctx.fillStyle = `rgba(0, 0, 0, ${(0.52 * shadowScale).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(ballGround.sx, ballGround.sy, 10 * ballGround.scale * shadowScale, 5.5 * ballGround.scale * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (safeZ > 10) {
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(255, 232, 140, 0.62)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ballGround.sx, ballGround.sy);
    ctx.lineTo(ballAir.sx, ballAir.sy + 8 * ballAir.scale);
    ctx.stroke();
    ctx.restore();
  }

  if (ball.trail.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < ball.trail.length; i++) {
      const a = projectPoint(ball.trail[i - 1].x, ball.trail[i - 1].y, ball.trail[i - 1].z);
      const b = projectPoint(ball.trail[i].x, ball.trail[i].y, ball.trail[i].z);
      const frac = i / ball.trail.length;
      ctx.strokeStyle = `rgba(255, 224, 115, ${(frac * 0.78).toFixed(3)})`;
      ctx.lineWidth = (3 + frac * 10) * b.scale;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Sort all players and the ball far-to-near by world Y
  const actors = state.players.map((p) => ({ kind: 'player', wy: p.y, item: p }));
  actors.push({ kind: 'ball', wy: ball.y, item: ball });
  actors.sort((a, b) => a.wy - b.wy);

  for (const actor of actors) {
    if (actor.kind === 'player') {
      drawBroadcastPlayer(ctx, actor.item, state);
    } else {
      drawBroadcastBall(ctx, actor.item, ballAir);
    }
  }
}

function drawBroadcastPlayer(ctx, p, state) {
  const team = TEAMS[p.team];
  const isActive = p === state.activePlayer;
  const kitColor = p.role === 'GK' ? team.gkPrimary : team.primary;
  const gp = projectPoint(p.x, p.y, 0);
  const sc = gp.scale;
  const sx = gp.sx;
  const sy = gp.sy;

  // Ground selection / pressing ellipse
  if (isActive) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1, 20 * sc, 9.5 * sc, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (p.isPressing) {
    ctx.save();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1, 20 * sc, 9.5 * sc, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (p.diving) {
    drawDivingGoalkeeper(ctx, p, team, kitColor, sc);
  } else {
    const speed = Math.hypot(p.vx, p.vy);
    const stride = Math.sin(state.time * 13 + (p.stridePhase || 0)) * Math.min(1, speed / 140) * 6 * sc;
    const faceSign = Math.cos(p.facing) >= 0 ? 1 : -1;

    ctx.save();
    ctx.translate(sx, sy);

    // Legs & dark boots
    ctx.lineWidth = 4.2 * sc;
    ctx.lineCap = 'round';
    ctx.strokeStyle = p.skinColor || '#e0ac69';
    ctx.beginPath();
    ctx.moveTo(-4 * sc, -10 * sc);
    ctx.lineTo(-4 * sc - stride, -1 * sc);
    ctx.moveTo(4 * sc, -10 * sc);
    ctx.lineTo(4 * sc + stride, -1 * sc);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-4 * sc - stride, 0, 4 * sc, 2.4 * sc, 0, 0, Math.PI * 2);
    ctx.ellipse(4 * sc + stride, 0, 4 * sc, 2.4 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shorts
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.roundRect(-8.5 * sc, -16 * sc, 17 * sc, 8 * sc, 2.5 * sc);
    ctx.fill();

    // Arms (raised in V-shape when celebrating)
    const armY = p.celebrating ? -38 * sc : -18 * sc;
    const armX = p.celebrating ? 14 * sc : 12 * sc;
    ctx.strokeStyle = kitColor;
    ctx.lineWidth = 4.2 * sc;
    ctx.beginPath();
    ctx.moveTo(-8 * sc, -26 * sc);
    ctx.lineTo(-armX, armY);
    ctx.moveTo(8 * sc, -26 * sc);
    ctx.lineTo(armX, armY);
    ctx.stroke();

    ctx.fillStyle = p.skinColor || '#e0ac69';
    ctx.beginPath();
    ctx.arc(-armX, armY, 2.6 * sc, 0, Math.PI * 2);
    ctx.arc(armX, armY, 2.6 * sc, 0, Math.PI * 2);
    ctx.fill();

    // Athletic jersey torso with crisp contrast stripe & dark outline
    ctx.fillStyle = kitColor;
    ctx.strokeStyle = 'rgba(10, 16, 28, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-10 * sc, -30 * sc, 20 * sc, 16 * sc, 4 * sc);
    ctx.fill();
    ctx.stroke();

    // Vertical contrast sash / trim
    ctx.fillStyle = team.secondary;
    ctx.fillRect(-2.5 * sc, -29.5 * sc, 5 * sc, 15 * sc);

    // Readable jersey number badge on chest/back
    ctx.fillStyle = 'rgba(10, 16, 28, 0.72)';
    ctx.beginPath();
    ctx.arc(0, -22 * sc, 6.2 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(8, Math.round(9.5 * sc))}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), 0, -21.5 * sc);

    // Head & hair
    ctx.fillStyle = p.skinColor || '#e0ac69';
    ctx.strokeStyle = 'rgba(10, 16, 28, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(faceSign * 1 * sc, -36 * sc, 6 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = p.hairColor || '#1a1a1a';
    ctx.beginPath();
    ctx.arc(faceSign * 0.2 * sc, -37.5 * sc, 5.6 * sc, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Floating active triangle indicator or PRESS tag
  if (isActive && state.phase === 'playing') {
    const topY = sy - 48 * sc;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(sx, topY + 7 * sc);
    ctx.lineTo(sx - 5.5 * sc, topY);
    ctx.lineTo(sx + 5.5 * sc, topY);
    ctx.closePath();
    ctx.fill();
  } else if (p.isPressing) {
    const tagY = sy - 48 * sc;
    ctx.fillStyle = 'rgba(220, 38, 38, 0.92)';
    ctx.beginPath();
    ctx.roundRect(sx - 18 * sc, tagY - 5 * sc, 36 * sc, 11 * sc, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.max(7, Math.round(8 * sc))}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PRESS', sx, tagY + 0.5 * sc);
  }

  // Stamina bar under feet
  const barW = 28 * sc;
  const barH = 4;
  const bx = sx - barW / 2;
  const by = sy + 9 * sc;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
  ctx.fillStyle = p.stamina > 35 ? '#22c55e' : p.stamina > 18 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(bx, by, (barW * p.stamina) / 100, barH);
}

function drawDivingGoalkeeper(ctx, p, team, kitColor, sc) {
  const air = projectPoint(p.x, p.y, 14);
  ctx.save();
  ctx.translate(air.sx, air.sy);
  ctx.rotate(p.facing);

  // Trailing legs & boots
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(-20 * sc, -3.5 * sc, 5 * sc, 2.5 * sc, 0, 0, Math.PI * 2);
  ctx.ellipse(-18 * sc, 3.5 * sc, 5 * sc, 2.5 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shorts
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.roundRect(-14 * sc, -6 * sc, 9 * sc, 12 * sc, 2.5 * sc);
  ctx.fill();

  // Stretched GK torso
  ctx.fillStyle = kitColor;
  ctx.strokeStyle = 'rgba(10, 16, 28, 0.75)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-6 * sc, -8 * sc, 19 * sc, 16 * sc, 4 * sc);
  ctx.fill();
  ctx.stroke();

  // Outstretched arms & lime-green goalkeeper gloves
  ctx.fillStyle = kitColor;
  ctx.fillRect(10 * sc, -7 * sc, 11 * sc, 4 * sc);
  ctx.fillRect(10 * sc, 3 * sc, 11 * sc, 4 * sc);
  ctx.fillStyle = '#bef264';
  ctx.beginPath();
  ctx.arc(22 * sc, -5 * sc, 3.8 * sc, 0, Math.PI * 2);
  ctx.arc(22 * sc, 5 * sc, 3.8 * sc, 0, Math.PI * 2);
  ctx.fill();

  // Head & hair
  ctx.fillStyle = p.skinColor || '#e0ac69';
  ctx.beginPath();
  ctx.arc(6 * sc, 0, 5.5 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.hairColor || '#1a1a1a';
  ctx.beginPath();
  ctx.arc(4.8 * sc, 0, 5.2 * sc, Math.PI * 0.55, Math.PI * 1.45);
  ctx.fill();

  ctx.restore();
}

function drawBroadcastBall(ctx, ball, proj) {
  const safeZ = Math.max(0, ball.z);
  const drawR = Math.max(2, (ball.radius + 0.5) * proj.scale * (1 + Math.min(0.45, safeZ / 150)));

  ctx.save();
  ctx.translate(proj.sx, proj.sy);
  ctx.rotate(ball.rotation);

  ctx.shadowColor = 'rgba(255, 255, 255, 0.62)';
  ctx.shadowBlur = ball.z > 10 ? 12 : 5;

  const sphere = ctx.createRadialGradient(-drawR * 0.3, -drawR * 0.3, drawR * 0.15, 0, 0, drawR);
  sphere.addColorStop(0, '#ffffff');
  sphere.addColorStop(0.75, '#e2e8f0');
  sphere.addColorStop(1, '#94a3b8');
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(0, 0, drawR, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Classic dark pentagon patches
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, drawR * 0.36, 0, Math.PI * 2);
  ctx.fill();

  for (let k = 0; k < 5; k++) {
    const a = (k * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * drawR * 0.76, Math.sin(a) * drawR * 0.76, drawR * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, drawR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const pt of particles) {
    const p = projectPoint(pt.x, pt.y, 18);
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.translate(p.sx, p.sy);
    ctx.rotate(pt.rot);
    const sz = pt.size * p.scale;
    ctx.fillRect(-sz / 2, -sz / 2, sz, sz * 0.65);
    ctx.restore();
  }
}

function drawForegroundFloodlightGlare(ctx, isGoal) {
  for (const cx of [0, CANVAS_W]) {
    const grad = ctx.createRadialGradient(cx, 0, 10, cx, 0, 280);
    grad.addColorStop(0, isGoal ? 'rgba(255, 240, 175, 0.22)' : 'rgba(255, 250, 224, 0.14)');
    grad.addColorStop(1, 'rgba(255, 250, 224, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, 280);
  }
}

function drawTacticalRadar(ctx, state) {
  if (state.phase === 'title' || state.phase === 'fulltime') return;
  const rw = 148;
  const rh = 54;
  const rx = (CANVAS_W - rw) / 2;
  const ry = CANVAS_H - rh - 10;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 28, 0.88)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 6);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rx + 6, ry + 5, rw - 12, rh - 10);
  ctx.beginPath();
  ctx.moveTo(rx + rw / 2, ry + 5);
  ctx.lineTo(rx + rw / 2, ry + rh - 5);
  ctx.stroke();

  for (const p of state.players) {
    const px = rx + 6 + ((p.x - PITCH.left) / PITCH.width) * (rw - 12);
    const py = ry + 5 + ((p.y - PITCH.top) / PITCH.height) * (rh - 10);
    ctx.fillStyle = p.team === 'home' ? '#e63946' : '#00b4d8';
    ctx.beginPath();
    ctx.arc(px, py, p === state.activePlayer ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const bx = rx + 6 + ((state.ball.x - PITCH.left) / PITCH.width) * (rw - 12);
  const by = ry + 5 + ((state.ball.y - PITCH.top) / PITCH.height) * (rh - 10);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
