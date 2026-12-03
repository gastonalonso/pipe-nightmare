import { Pipe } from './Pipe.js';

const OPENINGS = {
  0: ['left', 'top'],
  1: ['right', 'top'],
  2: ['right', 'bottom'],
  3: ['left', 'bottom']
};

export class Elbow extends Pipe {
  constructor(col, row) {
    super(col, row, 'elbow');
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
