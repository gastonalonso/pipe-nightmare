import {
  BEST_SCORE_STORAGE_KEY,
  EXIT_TO_ENTRY,
  FAST_FORWARD_BONUS,
  FAST_FORWARD_MULTIPLIER,
  GRID_COLS,
  GRID_ROWS,
  SCORE_PER_PIPE,
  START_PIPE,
  getLevelConfig
} from '../constants/settings.js';
import { GridModel } from './GridModel.js';

export const GAME_STATES = {
  PLAYING: 'playing',
  PAUSED: 'paused',
  LEVEL_CLEAR: 'level_clear',
  GAME_OVER: 'game_over'
};

export class GameEngine {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.grid = new GridModel(GRID_COLS, GRID_ROWS);
    this.state = GAME_STATES.PLAYING;
    this.level = 1;
    this.score = 0;
    this.bestScore = this.loadBestScore();
    this.pipesConnected = 0;
    this.totalPipesConnected = 0;
    this.fastForward = false;
    this.endlessInLevel = false;

    this.activePipe = null;
    this.activeCoords = { col: START_PIPE.col, row: START_PIPE.row };
    this.leakInfo = null;

    this.configureLevel(1, { preserveScore: false });
  }

  loadBestScore() {
    try {
      const saved = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      return saved ? Number(saved) || 0 : 0;
    } catch {
      return 0;
    }
  }

  saveBestScore(score) {
    try {
      window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(score));
    } catch {
      // Ignore storage failures in restricted environments
    }
  }

  configureLevel(level, { preserveScore = true } = {}) {
    this.level = level;
    const config = getLevelConfig(level);
    this.targetPipes = config.targetPipes;
    this.fillDurationMs = config.fillDurationMs;

    if (!preserveScore) {
      this.score = 0;
      this.totalPipesConnected = 0;
    }

    this.pipesConnected = 0;
    this.fastForward = false;
    this.endlessInLevel = false;
    this.leakInfo = null;
    this.state = GAME_STATES.PLAYING;

    this.grid.populate();
    this.startWaterFlow();
    this.emitState();
  }

  restartGame() {
    this.configureLevel(1, { preserveScore: false });
  }

  nextLevel() {
    this.configureLevel(this.level + 1, { preserveScore: true });
  }

  continueEndless() {
    if (this.state !== GAME_STATES.LEVEL_CLEAR) return;
    this.endlessInLevel = true;
    this.state = GAME_STATES.PLAYING;
    this.advanceFromCurrentPipe();
    this.emitState();
  }

  togglePause() {
    if (this.state === GAME_STATES.PLAYING) {
      this.state = GAME_STATES.PAUSED;
    } else if (this.state === GAME_STATES.PAUSED) {
      this.state = GAME_STATES.PLAYING;
    }
    this.emitState();
  }

  setFastForward(enabled) {
    if (this.state !== GAME_STATES.PLAYING) {
      this.fastForward = false;
    } else {
      this.fastForward = Boolean(enabled);
    }
    this.emitState();
  }

  toggleFastForward() {
    this.setFastForward(!this.fastForward);
  }

  startWaterFlow() {
    const startPipe = this.grid.at(START_PIPE.col, START_PIPE.row);
    this.activeCoords = { col: START_PIPE.col, row: START_PIPE.row };
    this.beginFillingPipe(startPipe, START_PIPE.entry);
  }

  beginFillingPipe(pipe, entry) {
    this.activePipe = pipe;
    pipe.entry = entry;
    pipe.exit = pipe.getExit(entry);
    pipe.isActive = true;
    pipe.waterLevel = Math.max(pipe.waterLevel, 0.01);
  }

  rotatePipe(col, row, clockwise = true) {
    if (this.state !== GAME_STATES.PLAYING) {
      return { rotated: false, reason: 'not_playing' };
    }

    const pipe = this.grid.at(col, row);
    if (!pipe) {
      return { rotated: false, reason: 'out_of_bounds' };
    }

    if (pipe.isLocked) {
      this.callbacks.onLockedAttempt?.(pipe);
      return { rotated: false, reason: 'locked', pipe };
    }

    const rotated = pipe.rotate(clockwise);
    if (rotated) {
      this.callbacks.onPipeRotated?.(pipe);
    }
    return { rotated, pipe };
  }

  update(deltaMs) {
    if (this.state !== GAME_STATES.PLAYING || !this.activePipe) {
      return;
    }

    const speedFactor = this.fastForward ? FAST_FORWARD_MULTIPLIER : 1;
    const effectiveDelta = deltaMs * speedFactor;
    const progressPerMs = 100 / this.fillDurationMs;

    let remainingDelta = effectiveDelta;

    while (remainingDelta > 0 && this.state === GAME_STATES.PLAYING && this.activePipe) {
      const needed = 100 - this.activePipe.waterLevel;
      const timeToComplete = needed / progressPerMs;

      if (remainingDelta < timeToComplete) {
        this.activePipe.waterLevel += remainingDelta * progressPerMs;
        remainingDelta = 0;
      } else {
        this.activePipe.waterLevel = 100;
        this.activePipe.isActive = false;
        this.activePipe.isFilled = true;
        remainingDelta -= timeToComplete;

        this.onPipeCompleted(this.activePipe);
      }
    }
  }

  onPipeCompleted(pipe) {
    this.pipesConnected += 1;
    this.totalPipesConnected += 1;

    const points =
      SCORE_PER_PIPE * this.level +
      (this.fastForward ? FAST_FORWARD_BONUS : 0);
    this.score += points;

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.saveBestScore(this.bestScore);
    }

    this.callbacks.onPipeFilled?.(pipe, points);

    if (!this.endlessInLevel && this.pipesConnected >= this.targetPipes) {
      this.state = GAME_STATES.LEVEL_CLEAR;
      this.fastForward = false;
      this.callbacks.onLevelClear?.(this.getSnapshot());
      this.emitState();
      return;
    }

    this.advanceFromCurrentPipe();
    this.emitState();
  }

  advanceFromCurrentPipe() {
    if (!this.activePipe) return;

    const exit = this.activePipe.exit;
    const nextCoords = this.getNextCoords(this.activeCoords, exit);
    const nextEntry = EXIT_TO_ENTRY[exit];
    const nextPipe = this.grid.at(nextCoords.col, nextCoords.row);

    if (nextPipe && nextPipe.hasEntry(nextEntry) && !nextPipe.isFilled) {
      this.activeCoords = nextCoords;
      this.beginFillingPipe(nextPipe, nextEntry);
    } else {
      this.leakInfo = {
        fromCol: this.activeCoords.col,
        fromRow: this.activeCoords.row,
        exit,
        reason: nextPipe ? (nextPipe.isFilled ? 'loop_collision' : 'mismatch') : 'boundary'
      };
      this.activePipe = null;
      this.fastForward = false;
      this.state = GAME_STATES.GAME_OVER;
      this.callbacks.onGameOver?.(this.leakInfo, this.getSnapshot());
    }
  }

  getNextCoords(coords, exit) {
    switch (exit) {
      case 'left':
        return { col: coords.col - 1, row: coords.row };
      case 'right':
        return { col: coords.col + 1, row: coords.row };
      case 'top':
        return { col: coords.col, row: coords.row - 1 };
      case 'bottom':
        return { col: coords.col, row: coords.row + 1 };
      default:
        return coords;
    }
  }

  getSnapshot() {
    return {
      state: this.state,
      level: this.level,
      score: this.score,
      bestScore: this.bestScore,
      pipesConnected: this.pipesConnected,
      totalPipesConnected: this.totalPipesConnected,
      targetPipes: this.targetPipes,
      fillDurationMs: this.fillDurationMs,
      fastForward: this.fastForward,
      endlessInLevel: this.endlessInLevel,
      activeCoords: this.activeCoords,
      activePipe: this.activePipe,
      leakInfo: this.leakInfo
    };
  }

  emitState() {
    this.callbacks.onStateChange?.(this.getSnapshot());
  }
}
