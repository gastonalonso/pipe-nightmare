export const GRID_COLS = 20;
export const GRID_ROWS = 12;
export const CELL_SIZE = 1;

export const START_PIPE = {
  col: 19,
  row: 0,
  entry: 'top'
};

// Base fill duration per pipe in ms (matches original 200ms * 10 steps = 2000ms)
export const BASE_FILL_DURATION_MS = 2000;
export const MIN_FILL_DURATION_MS = 900;
export const FAST_FORWARD_MULTIPLIER = 4.0;

export const WATER_COLOR_HEX = 0x33ccff;
export const WATER_GLOW_HEX = 0x00e5ff;

export const SCORE_PER_PIPE = 100;
export const FAST_FORWARD_BONUS = 50;

export const BEST_SCORE_STORAGE_KEY = 'pipe-nightmare-best-score-v2';

export const EXIT_TO_ENTRY = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left'
};

export function getLevelConfig(level) {
  const targetPipes = 10 + (level - 1) * 4;
  const fillDurationMs = Math.max(
    MIN_FILL_DURATION_MS,
    Math.round(BASE_FILL_DURATION_MS * Math.pow(0.88, level - 1))
  );
  return {
    level,
    targetPipes,
    fillDurationMs
  };
}
