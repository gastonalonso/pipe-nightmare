import { GRID_COLS, GRID_ROWS, START_PIPE } from '../constants/settings.js';
import { Straight } from './Straight.js';
import { Elbow } from './Elbow.js';

export class GridModel {
  constructor(cols = GRID_COLS, rows = GRID_ROWS) {
    this.cols = cols;
    this.rows = rows;
    this.cells = [];
    this.populate();
  }

  populate() {
    this.cells = [];
    for (let col = 0; col < this.cols; col += 1) {
      this.cells[col] = [];
      for (let row = 0; row < this.rows; row += 1) {
        this.cells[col][row] = this.createRandomPipe(col, row);
      }
    }

    // Ensure the start pipe accepts water from top (rotation = 0)
    const startPipe = this.at(START_PIPE.col, START_PIPE.row);
    if (startPipe) {
      startPipe.rotation = 0;
      startPipe.visualTurns = 0;
    }
  }

  createRandomPipe(col, row) {
    return Math.random() <= 0.5
      ? new Elbow(col, row)
      : new Straight(col, row);
  }

  at(col, row) {
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) {
      return undefined;
    }
    return this.cells[col][row];
  }

  forEach(callback) {
    for (let col = 0; col < this.cols; col += 1) {
      for (let row = 0; row < this.rows; row += 1) {
        callback(this.cells[col][row], col, row);
      }
    }
  }
}
