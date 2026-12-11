import { CELL_SIZE } from './constants/settings';

class ClickController {
    constructor(canvas, pipes) {
        this.canvas = canvas;
        this.pipes  = pipes;

        this.canvas.addEventListener('click', this.handleClick.bind(this), false);
    }

    handleClick(evt) {
        const rect = this.canvas.getBoundingClientRect();
        const col  = Math.floor((evt.clientX - rect.left) / CELL_SIZE);
        const row  = Math.floor((evt.clientY - rect.top) / CELL_SIZE);
        const pipe = this.pipes.at(col, row);

        if (pipe) {
            pipe.rotate();
        }
    }
}

export default ClickController;
