// Pitch geometry, goal dimensions, stadium stands, and boundary helpers.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const PITCH = {
  left: 96,
  right: 1184,
  top: 76,
  bottom: 644,
  width: 1088,
  height: 568,
  centerX: 640,
  centerY: 360,
  centerRadius: 72,
  penaltyW: 164,
  penaltyH: 316,
  goalAreaW: 60,
  goalAreaH: 176,
  penaltySpotOffset: 114,
  goalWidth: 140,
  goalDepth: 40,
  goalHeight: 54,
};

export const GOALS = {
  left: {
    x: PITCH.left,
    backX: PITCH.left - PITCH.goalDepth,
    topY: PITCH.centerY - PITCH.goalWidth / 2,
    bottomY: PITCH.centerY + PITCH.goalWidth / 2,
  },
  right: {
    x: PITCH.right,
    backX: PITCH.right + PITCH.goalDepth,
    topY: PITCH.centerY - PITCH.goalWidth / 2,
    bottomY: PITCH.centerY + PITCH.goalWidth / 2,
  },
};

export function createCrowd() {
  const spectators = [];
  const homeColors = ['#e63946', '#ff5964', '#ffd166', '#f8fafc', '#b91c1c'];
  const awayColors = ['#00b4d8', '#48cae4', '#f8fafc', '#0284c7', '#90e0ef'];
  const neutralColors = ['#cbd5e1', '#94a3b8', '#f1f5f9', '#e2e8f0'];
  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pickColor = (x) => {
    const r = rand();
    if (r < 0.16) return neutralColors[Math.floor(rand() * neutralColors.length)];
    const pool = x < CANVAS_W * 0.52 ? homeColors : awayColors;
    return pool[Math.floor(rand() * pool.length)];
  };

  // Top & bottom terraced stadium stands (with aisle gaps every 180px)
  for (let row = 0; row < 3; row++) {
    const topY = 12 + row * 14;
    const botY = CANVAS_H - 12 - row * 14;
    for (let x = 92; x <= CANVAS_W - 92; x += 14) {
      if ((x - 92) % 182 < 16) continue; // stadium stairwell aisle
      if (rand() < 0.08) continue; // natural sparse empty seat
      spectators.push({
        x: x + (rand() - 0.5) * 3,
        y: topY,
        color: pickColor(x),
        teamSide: x < CANVAS_W * 0.52 ? 'home' : 'away',
        hasScarf: rand() < 0.24,
        phase: rand() * Math.PI * 2,
      });
      spectators.push({
        x: x + (rand() - 0.5) * 3,
        y: botY,
        color: pickColor(x),
        teamSide: x < CANVAS_W * 0.52 ? 'home' : 'away',
        hasScarf: rand() < 0.24,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  // Left & right behind-goal stands (home end on left, away end on right)
  for (let col = 0; col < 2; col++) {
    const leftX = 14 + col * 16;
    const rightX = CANVAS_W - 14 - col * 16;
    for (let y = 78; y <= CANVAS_H - 78; y += 16) {
      if (y > GOALS.left.topY - 14 && y < GOALS.left.bottomY + 14) continue;
      spectators.push({
        x: leftX,
        y: y + (rand() - 0.5) * 3,
        color: homeColors[Math.floor(rand() * homeColors.length)],
        teamSide: 'home',
        hasScarf: rand() < 0.3,
        phase: rand() * Math.PI * 2,
      });
      spectators.push({
        x: rightX,
        y: y + (rand() - 0.5) * 3,
        color: awayColors[Math.floor(rand() * awayColors.length)],
        teamSide: 'away',
        hasScarf: rand() < 0.3,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  return spectators;
}

export function clampToPitch(entity, margin = 12) {
  entity.x = Math.max(PITCH.left - margin, Math.min(PITCH.right + margin, entity.x));
  entity.y = Math.max(PITCH.top - margin, Math.min(PITCH.bottom + margin, entity.y));
}

export function isInsidePenaltyBox(x, y, side) {
  const halfH = PITCH.penaltyH / 2;
  if (y < PITCH.centerY - halfH || y > PITCH.centerY + halfH) return false;
  if (side === 'left') return x >= PITCH.left && x <= PITCH.left + PITCH.penaltyW;
  return x <= PITCH.right && x >= PITCH.right - PITCH.penaltyW;
}
