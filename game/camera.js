// 2.5D broadcast-camera trapezoidal perspective projection and screen-to-ground unprojection.

import { CANVAS_W, PITCH } from './pitch.js';

export const FAR_Y = 216;
export const NEAR_Y = 632;
export const CAM_DEPTH = 2.65;
export const X_SPREAD = 1.03;
export const Z_SCALE = 1.38;
export const SCALE_TOP = CAM_DEPTH / (CAM_DEPTH + 1);

export function getScaleAtY(wy) {
  const u = (wy - PITCH.top) / PITCH.height;
  const denom = Math.max(0.85, CAM_DEPTH + (1 - u));
  return CAM_DEPTH / denom;
}

export function projectPoint(wx, wy, wz = 0) {
  const scale = getScaleAtY(wy);
  const tPersp = (scale - SCALE_TOP) / (1 - SCALE_TOP);
  const groundY = FAR_Y + tPersp * (NEAR_Y - FAR_Y);
  const sx = CANVAS_W / 2 + (wx - PITCH.centerX) * scale * X_SPREAD;
  const sy = groundY - wz * scale * Z_SCALE;
  return { sx, sy, groundY, scale };
}

export function unprojectScreen(sx, sy) {
  const tPersp = (sy - FAR_Y) / (NEAR_Y - FAR_Y);
  const scale = Math.max(0.55, SCALE_TOP + tPersp * (1 - SCALE_TOP));
  const denom = CAM_DEPTH / scale;
  const u = 1 - (denom - CAM_DEPTH);
  const wy = PITCH.top + u * PITCH.height;
  const wx = PITCH.centerX + (sx - CANVAS_W / 2) / (scale * X_SPREAD);
  return { wx, wy };
}
