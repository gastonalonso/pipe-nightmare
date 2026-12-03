export class Pipe {
  constructor(col, row, type) {
    this.col = col;
    this.row = row;
    this.type = type;
    this.waterLevel = 0; // 0..100
    this.entry = null;
    this.exit = null;
    this.isActive = false;
    this.isFilled = false;
    this.rotation = Math.floor(Math.random() * 4);
    this.visualTurns = this.rotation; // Monotonic turn count for smooth 3D rotation
  }

  get isLocked() {
    return this.waterLevel > 0 || this.isActive;
  }

  hasEntry(_entry) {
    return false;
  }

  getExit(_entry) {
    return null;
  }

  getOpenings() {
    return [];
  }

  rotate(clockwise = true) {
    if (this.isLocked) {
      return false;
    }
    if (clockwise) {
      this.rotation = (this.rotation + 1) % 4;
      this.visualTurns += 1;
    } else {
      this.rotation = (this.rotation + 3) % 4;
      this.visualTurns -= 1;
    }
    return true;
  }
}
