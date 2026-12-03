import { Pipe } from './Pipe.js';

const OPENINGS = {
  0: ['top', 'bottom'],
  1: ['left', 'right'],
  2: ['top', 'bottom'],
  3: ['left', 'right']
};

export class Straight extends Pipe {
  constructor(col, row) {
    super(col, row, 'straight');
  }

  getOpenings() {
    return OPENINGS[this.rotation];
  }

  hasEntry(entry) {
    return OPENINGS[this.rotation].includes(entry);
  }

  getExit(entry) {
    const openings = OPENINGS[this.rotation];
    return openings[0] === entry ? openings[1] : openings[0];
  }
}
