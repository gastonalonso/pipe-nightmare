# Pipe Nightmare

A 3D puzzle game of connecting pipes, modernized with **Three.js**, **ES Modules**, and **Vite**.

## Gameplay

Water enters from the brass intake valve at the **top-right corner** (`col: 19, row: 0`) and flows continuously from pipe to pipe:

- **Left-click** any dry pipe to rotate it 90° clockwise (**right-click** to rotate counter-clockwise).
- Once water enters a pipe, that pipe locks in place until it fills.
- Connect enough pipes to meet the level target and advance to faster flow speeds, or choose **Keep Flowing** to continue your chain in endless mode.
- Use **Flush 4×** (`Space`) to accelerate water flow for bonus points once your path is ready.

### Controls

- **Left-click**: Rotate pipe clockwise
- **Right-click**: Rotate pipe counter-clockwise
- **Space**: Toggle Flush 4× speed boost
- **V**: Toggle camera view (`2.5D` / `Top`)
- **P** / **Esc**: Pause / Resume
- **R**: Restart game

## Running Locally

Requires **Node.js** (v18+ recommended) and **npm**.

```bash
# Install dependencies
npm install

# Start the Vite development server
npm run dev
```

Then open the URL printed by Vite (by default `http://127.0.0.1:5173`).

### Production Build

```bash
npm run build
npm run preview
```

## Architecture

- `src/main.js` — Application bootstrap and animation loop
- `src/constants/settings.js` — Board dimensions, timing, scoring, and level scaling
- `src/game/` — Core game state and pipe logic (`GameEngine`, `GridModel`, `Pipe`, `Straight`, `Elbow`)
- `src/render/` — Three.js 3D scene, procedural pipe/water geometries, board & intake valve, and leak particle effects (`SceneManager`, `PipeGeometryFactory`, `PipeMesh`, `BoardMesh`, `WaterEffects`)
- `src/ui/HUDController.js` & `src/styles/main.css` — HTML HUD, controls, and modals
