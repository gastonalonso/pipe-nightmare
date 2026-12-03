import * as THREE from 'three';
import { GRID_COLS, GRID_ROWS } from '../constants/settings.js';
import { PipeGeometryFactory } from './PipeGeometryFactory.js';
import { PipeMesh } from './PipeMesh.js';
import { BoardMesh } from './BoardMesh.js';
import { WaterEffects } from './WaterEffects.js';
import { GAME_STATES } from '../game/GameEngine.js';

export class SceneManager {
  constructor(container, engine) {
    this.container = container;
    this.engine = engine;
    this.viewMode = 'angled'; // 'angled' | 'top'

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x09111e);
    this.scene.fog = new THREE.FogExp2(0x09111e, 0.015);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.currentCamPos = new THREE.Vector3(0, 17.5, 7.6);
    this.targetCamPos = new THREE.Vector3(0, 17.5, 7.6);
    this.currentLookAt = new THREE.Vector3(0, 0, -0.2);
    this.targetLookAt = new THREE.Vector3(0, 0, -0.2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.container.appendChild(this.renderer.domElement);

    this.setupLighting();

    this.factory = new PipeGeometryFactory();
    this.boardMesh = new BoardMesh();
    this.scene.add(this.boardMesh.group);

    this.waterEffects = new WaterEffects(this.scene);

    this.pipeMeshes = [];
    this.pipeMeshGrid = [];
    this.raycastTargets = [];
    this.hoveredMesh = null;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-99, -99);
    this.tipPosition = new THREE.Vector3();

    this.rebuildPipes();
    this.updateCameraFraming(true);

    this.bindEvents();
  }

  setupLighting() {
    const hemi = new THREE.HemisphereLight(0xcbe8ff, 0x162235, 1.05);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 1.55);
    keyLight.position.set(8, 22, 11);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 45;
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0006;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-12, 10, -10);
    this.scene.add(rimLight);
  }

  rebuildPipes() {
    for (const pm of this.pipeMeshes) {
      this.scene.remove(pm.group);
      pm.dispose();
    }
    this.pipeMeshes = [];
    this.pipeMeshGrid = [];
    this.raycastTargets = [];
    this.hoveredMesh = null;

    for (let col = 0; col < GRID_COLS; col += 1) {
      this.pipeMeshGrid[col] = [];
      for (let row = 0; row < GRID_ROWS; row += 1) {
        const pipe = this.engine.grid.at(col, row);
        const pm = new PipeMesh(pipe, this.factory);
        this.scene.add(pm.group);
        this.pipeMeshes.push(pm);
        this.pipeMeshGrid[col][row] = pm;
        this.raycastTargets.push(pm.tileMesh, ...pm.couplings);
      }
    }

    this.waterEffects.clearLeak();
  }

  getPipeMesh(col, row) {
    return this.pipeMeshGrid[col]?.[row] ?? null;
  }

  setViewMode(mode) {
    this.viewMode = mode === 'top' ? 'top' : 'angled';
    this.updateCameraFraming(false);
    return this.viewMode;
  }

  toggleViewMode() {
    return this.setViewMode(this.viewMode === 'angled' ? 'top' : 'angled');
  }

  updateCameraFraming(immediate = false) {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = Math.max(0.5, width / height);

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);

    // Compute distance so the 20x12 board + valve comfortably fits both horizontally and vertically
    const boardW = 22.6;
    const boardH = 14.8;
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

    const distForH = boardH / (2 * Math.tan(vFovRad / 2));
    const distForW = boardW / (2 * Math.tan(hFovRad / 2));
    const baseDist = Math.max(distForH, distForW);

    if (this.viewMode === 'top') {
      this.targetCamPos.set(0, baseDist * 1.03, 0.9);
      this.targetLookAt.set(0, 0, -0.25);
    } else {
      this.targetCamPos.set(0, baseDist * 0.94, baseDist * 0.41);
      this.targetLookAt.set(0, 0, -0.2);
    }

    if (immediate) {
      this.currentCamPos.copy(this.targetCamPos);
      this.currentLookAt.copy(this.targetLookAt);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);
    }
  }

  bindEvents() {
    this.onResize = () => this.updateCameraFraming(false);
    window.addEventListener('resize', this.onResize);

    const dom = this.renderer.domElement;

    this.onPointerMove = (evt) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((evt.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((evt.clientY - rect.top) / rect.height) * 2 + 1;
      this.updateHover();
    };

    this.onPointerLeave = () => {
      if (this.hoveredMesh) {
        this.hoveredMesh.setHovered(false);
        this.hoveredMesh = null;
      }
      dom.style.cursor = 'default';
    };

    this.onPointerDown = (evt) => {
      if (evt.button !== 0 && evt.button !== 2) return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((evt.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((evt.clientY - rect.top) / rect.height) * 2 + 1;

      const hit = this.pickCell();
      if (!hit) return;

      const clockwise = evt.button === 0;
      const result = this.engine.rotatePipe(hit.col, hit.row, clockwise);
      if (result.reason === 'locked') {
        const pm = this.getPipeMesh(hit.col, hit.row);
        pm?.triggerLockedFlash();
      }
    };

    this.onContextMenu = (evt) => {
      evt.preventDefault();
    };

    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('contextmenu', this.onContextMenu);
  }

  pickCell() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.raycastTargets, false);
    if (hits.length === 0) return null;
    const { col, row } = hits[0].object.userData;
    if (col === undefined || row === undefined) return null;
    return { col, row };
  }

  updateHover() {
    const hit = this.pickCell();
    const nextMesh = hit ? this.getPipeMesh(hit.col, hit.row) : null;

    if (this.hoveredMesh !== nextMesh) {
      if (this.hoveredMesh) {
        this.hoveredMesh.setHovered(false);
      }
      this.hoveredMesh = nextMesh;
      if (this.hoveredMesh) {
        this.hoveredMesh.setHovered(true);
      }
    }

    if (
      this.hoveredMesh &&
      this.engine.state === GAME_STATES.PLAYING &&
      !this.hoveredMesh.pipe.isLocked
    ) {
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.renderer.domElement.style.cursor = 'default';
    }
  }

  render(dt, elapsed) {
    // Camera smooth transition
    const camStep = Math.min(1, dt * 8);
    this.currentCamPos.lerp(this.targetCamPos, camStep);
    this.currentLookAt.lerp(this.targetLookAt, camStep);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);

    // Update all pipe meshes
    for (const pm of this.pipeMeshes) {
      pm.update(dt, elapsed);
    }

    const activePipe = this.engine.activePipe;
    const isPlaying = this.engine.state === GAME_STATES.PLAYING;
    const isGameOver = this.engine.state === GAME_STATES.GAME_OVER;

    this.boardMesh.update(dt, elapsed, activePipe, isPlaying);

    let tipPos = null;
    if (activePipe) {
      const activeMesh = this.getPipeMesh(activePipe.col, activePipe.row);
      if (activeMesh) {
        tipPos = activeMesh.getWaterTipWorldPosition(this.tipPosition);
      }
    }

    this.waterEffects.update(dt, elapsed, tipPos, isPlaying, isGameOver);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    window.removeEventListener('resize', this.onResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('contextmenu', this.onContextMenu);

    for (const pm of this.pipeMeshes) {
      pm.dispose();
    }
    this.factory.dispose();
    this.renderer.dispose();
  }
}
