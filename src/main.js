import './styles/main.css';
import { GameEngine } from './game/GameEngine.js';
import { SceneManager } from './render/SceneManager.js';
import { HUDController } from './ui/HUDController.js';

function bootstrap() {
  const viewport = document.getElementById('viewport');

  let sceneManager = null;
  let hud = null;

  const engine = new GameEngine({
    onStateChange: (snapshot) => {
      hud?.sync(snapshot);
    },
    onGameOver: (leakInfo, snapshot) => {
      sceneManager?.waterEffects.triggerLeak(leakInfo);
      hud?.sync(snapshot);
    },
    onLevelClear: (snapshot) => {
      hud?.sync(snapshot);
    }
  });

  sceneManager = new SceneManager(viewport, engine);
  hud = new HUDController({ engine, sceneManager });

  // Expose debug handle for automated inspection/testing if needed
  window.__pipeNightmare = { engine, sceneManager, hud };

  let lastTime = performance.now();
  let elapsed = 0;

  function animate(now) {
    window.requestAnimationFrame(animate);
    const dtMs = Math.min(100, Math.max(0, now - lastTime));
    lastTime = now;

    const dtSec = dtMs / 1000;
    elapsed += dtSec;

    engine.update(dtMs);
    sceneManager.render(dtSec, elapsed);
  }

  window.requestAnimationFrame(animate);
}

window.addEventListener('DOMContentLoaded', bootstrap);
