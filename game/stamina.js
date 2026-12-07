// Stamina management: sprinting, pressing, recovery, and fatigue performance curves.

export const STAMINA_MAX = 100;
const SPRINT_DRAIN_PER_SEC = 26;
const PRESS_DRAIN_PER_SEC = 14;
const IDLE_RECOVER_PER_SEC = 18;
const JOG_RECOVER_PER_SEC = 7.5;

export function updatePlayerStamina(player, dt, isSprinting, isPressing, speedRatio) {
  if (isSprinting && speedRatio > 0.25 && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - SPRINT_DRAIN_PER_SEC * dt);
    player.fatigueLock = player.stamina < 8 ? 1.1 : Math.max(0, player.fatigueLock - dt);
  } else {
    if (isPressing && speedRatio > 0.2) {
      player.stamina = Math.max(0, player.stamina - PRESS_DRAIN_PER_SEC * dt);
    } else {
      const rate = speedRatio < 0.15 ? IDLE_RECOVER_PER_SEC : JOG_RECOVER_PER_SEC;
      player.stamina = Math.min(STAMINA_MAX, player.stamina + rate * dt);
    }
    player.fatigueLock = Math.max(0, player.fatigueLock - dt);
  }
}

export function canPlayerSprint(player) {
  return player.stamina > 6 && player.fatigueLock <= 0;
}

export function getStaminaSpeedMultiplier(player) {
  if (player.stamina >= 35) return 1.0;
  if (player.stamina <= 5) return 0.72;
  return 0.72 + ((player.stamina - 5) / 30) * 0.28;
}

export function getStaminaAccuracyMultiplier(player) {
  if (player.stamina >= 30) return 1.0;
  return 0.78 + (player.stamina / 30) * 0.22;
}
