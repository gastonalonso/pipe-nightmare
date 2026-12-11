# Pipe Nightmare

A browser-based puzzle game of connecting pipes built with HTML5 Canvas, ES6 (Babel), and Webpack.

![Pipe Nightmare gameplay](docs/screenshot.png)

## How to Run

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the development server:

   ```bash
   npm run dev
   ```

3. Open [http://localhost:8080](http://localhost:8080) in your browser. Click any unfilled pipe on the grid to rotate it and keep the water flowing from the top-right starting pipe.

To create a production bundle in `dist/app.js`:

```bash
npm run build
```

---

What do we need?

- A game manager: this will start the game loop and control
the flow of the game and decide if player wins or loses.

- A render manager: will render the game grid and each of the
pipes.

- A game grid: will keep track of the position of the pipes.

- Click controller: channel click events to the right grid.

Pipes that fit in the grids.

Feature List:


