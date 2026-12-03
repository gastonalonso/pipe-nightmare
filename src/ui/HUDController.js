import { GAME_STATES } from '../game/GameEngine.js';

export class HUDController {
  constructor({ engine, sceneManager }) {
    this.engine = engine;
    this.sceneManager = sceneManager;
    this.helpOpen = false;
    this.wasPlayingBeforeHelp = false;

    this.elLevel = document.getElementById('hud-level');
    this.elScore = document.getElementById('hud-score');
    this.elPipes = document.getElementById('hud-pipes');
    this.elSpeed = document.getElementById('hud-speed');
    this.elBest = document.getElementById('hud-best');

    this.btnFlush = document.getElementById('btn-flush');
    this.btnView = document.getElementById('btn-view');
    this.btnPause = document.getElementById('btn-pause');
    this.btnRestart = document.getElementById('btn-restart');
    this.btnHelp = document.getElementById('btn-help');

    this.backdrop = document.getElementById('overlay-backdrop');
    this.modalBadge = document.getElementById('modal-badge');
    this.modalTitle = document.getElementById('modal-title');
    this.modalSubtitle = document.getElementById('modal-subtitle');
    this.modalStats = document.getElementById('modal-stats');
    this.modalHelpBody = document.getElementById('modal-help-body');
    this.modalButtons = document.getElementById('modal-buttons');

    this.bindControls();
    this.sync(this.engine.getSnapshot());
  }

  bindControls() {
    this.btnFlush.addEventListener('click', () => {
      this.engine.toggleFastForward();
    });

    this.btnView.addEventListener('click', () => {
      const mode = this.sceneManager.toggleViewMode();
      this.btnView.textContent = mode === 'top' ? 'View: Top' : 'View: 2.5D';
    });

    this.btnPause.addEventListener('click', () => {
      this.engine.togglePause();
    });

    this.btnRestart.addEventListener('click', () => {
      this.helpOpen = false;
      this.engine.restartGame();
      this.sceneManager.rebuildPipes();
    });

    this.btnHelp.addEventListener('click', () => {
      this.toggleHelp();
    });

    window.addEventListener('keydown', (evt) => {
      if (evt.repeat) return;
      const key = evt.key.toLowerCase();

      if (key === ' ') {
        evt.preventDefault();
        if (this.engine.state === GAME_STATES.PLAYING) {
          this.engine.toggleFastForward();
        }
      } else if (key === 'v') {
        const mode = this.sceneManager.toggleViewMode();
        this.btnView.textContent = mode === 'top' ? 'View: Top' : 'View: 2.5D';
      } else if (key === 'p' || key === 'escape') {
        if (this.helpOpen) {
          this.toggleHelp(false);
        } else {
          this.engine.togglePause();
        }
      } else if (key === 'r') {
        this.helpOpen = false;
        this.engine.restartGame();
        this.sceneManager.rebuildPipes();
      }
    });
  }

  toggleHelp(force) {
    const nextOpen = force !== undefined ? force : !this.helpOpen;
    if (nextOpen === this.helpOpen) return;

    this.helpOpen = nextOpen;
    if (this.helpOpen) {
      this.wasPlayingBeforeHelp = this.engine.state === GAME_STATES.PLAYING;
      if (this.wasPlayingBeforeHelp) {
        this.engine.togglePause();
      }
    } else if (this.wasPlayingBeforeHelp && this.engine.state === GAME_STATES.PAUSED) {
      this.engine.togglePause();
    }

    this.sync(this.engine.getSnapshot());
  }

  sync(snapshot) {
    this.elLevel.textContent = `Level ${snapshot.level}`;
    this.elScore.textContent = snapshot.score.toLocaleString();
    this.elPipes.textContent = snapshot.endlessInLevel
      ? `${snapshot.pipesConnected} (∞)`
      : `${snapshot.pipesConnected} / ${snapshot.targetPipes}`;

    const effectiveSec =
      (snapshot.fillDurationMs / (snapshot.fastForward ? 4 : 1)) / 1000;
    this.elSpeed.textContent = `${effectiveSec.toFixed(1)}s`;
    this.elBest.textContent = snapshot.bestScore.toLocaleString();

    this.btnFlush.classList.toggle('active', snapshot.fastForward);
    this.btnPause.textContent =
      snapshot.state === GAME_STATES.PAUSED ? 'Resume' : 'Pause';

    this.renderModal(snapshot);
  }

  renderModal(snapshot) {
    if (this.helpOpen) {
      this.showModal({
        badge: 'How to Play',
        badgeClass: '',
        title: 'Pipe Nightmare',
        subtitle: 'Keep the water flowing through the 20×12 pipe network.',
        stats: [],
        showHelp: true,
        buttons: [
          {
            label: 'Back to Game',
            primary: true,
            onClick: () => this.toggleHelp(false)
          }
        ]
      });
      return;
    }

    if (snapshot.state === GAME_STATES.PAUSED) {
      this.showModal({
        badge: 'Paused',
        badgeClass: '',
        title: 'Flow Paused',
        subtitle: `Level ${snapshot.level} • ${snapshot.pipesConnected} pipes connected`,
        stats: [
          { label: 'Score', value: snapshot.score.toLocaleString() },
          { label: 'Best', value: snapshot.bestScore.toLocaleString() }
        ],
        buttons: [
          {
            label: 'Resume',
            primary: true,
            onClick: () => this.engine.togglePause()
          },
          {
            label: 'Restart',
            onClick: () => {
              this.engine.restartGame();
              this.sceneManager.rebuildPipes();
            }
          }
        ]
      });
      return;
    }

    if (snapshot.state === GAME_STATES.LEVEL_CLEAR) {
      this.showModal({
        badge: 'Target Reached',
        badgeClass: 'success',
        title: `Level ${snapshot.level} Complete!`,
        subtitle: 'All required pipes connected. Advance to faster flow or keep riding this chain.',
        stats: [
          { label: 'Score', value: snapshot.score.toLocaleString() },
          { label: 'Pipes Connected', value: String(snapshot.pipesConnected) }
        ],
        buttons: [
          {
            label: `Next Level (${snapshot.level + 1}) →`,
            primary: true,
            onClick: () => {
              this.engine.nextLevel();
              this.sceneManager.rebuildPipes();
            }
          },
          {
            label: 'Keep Flowing',
            onClick: () => this.engine.continueEndless()
          }
        ]
      });
      return;
    }

    if (snapshot.state === GAME_STATES.GAME_OVER) {
      const reasonText =
        snapshot.leakInfo?.reason === 'boundary'
          ? 'Water reached the edge of the board.'
          : snapshot.leakInfo?.reason === 'loop_collision'
            ? 'Water collided with an already-filled pipe.'
            : 'Water leaked from an unconnected pipe end.';

      this.showModal({
        badge: 'Pipe Leak',
        badgeClass: 'danger',
        title: 'Game Over',
        subtitle: reasonText,
        stats: [
          { label: 'Final Score', value: snapshot.score.toLocaleString() },
          { label: 'Best Score', value: snapshot.bestScore.toLocaleString() },
          { label: 'Pipes Connected', value: String(snapshot.totalPipesConnected) },
          { label: 'Level Reached', value: String(snapshot.level) }
        ],
        buttons: [
          {
            label: 'Play Again',
            primary: true,
            onClick: () => {
              this.engine.restartGame();
              this.sceneManager.rebuildPipes();
            }
          }
        ]
      });
      return;
    }

    this.backdrop.classList.add('hidden');
  }

  showModal({ badge, badgeClass, title, subtitle, stats, showHelp = false, buttons }) {
    this.backdrop.classList.remove('hidden');
    this.modalBadge.textContent = badge;
    this.modalBadge.className = `modal-badge ${badgeClass}`.trim();
    this.modalTitle.textContent = title;
    this.modalSubtitle.textContent = subtitle;

    this.modalHelpBody.classList.toggle('hidden', !showHelp);

    this.modalStats.innerHTML = '';
    this.modalStats.style.display = stats.length ? 'grid' : 'none';
    for (const s of stats) {
      const box = document.createElement('div');
      box.className = 'modal-stat-box';
      box.innerHTML = `<span class="label"></span><span class="value"></span>`;
      box.querySelector('.label').textContent = s.label;
      box.querySelector('.value').textContent = s.value;
      this.modalStats.appendChild(box);
    }

    this.modalButtons.innerHTML = '';
    for (const b of buttons) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = b.primary ? 'btn btn-primary' : 'btn';
      btn.textContent = b.label;
      btn.addEventListener('click', b.onClick);
      this.modalButtons.appendChild(btn);
    }
  }
}
