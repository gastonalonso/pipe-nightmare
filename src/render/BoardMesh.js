import * as THREE from 'three';
import {
  CELL_SIZE,
  GRID_COLS,
  GRID_ROWS,
  START_PIPE,
  WATER_COLOR_HEX,
  WATER_GLOW_HEX
} from '../constants/settings.js';
import { gridToWorld } from './PipeMesh.js';

export class BoardMesh {
  constructor() {
    this.group = new THREE.Group();
    this.valveWheel = null;
    this.exitBeacon = null;
    this.buildBoard();
    this.buildStartValve();
    this.buildExitBeacon();
  }

  buildBoard() {
    const boardWidth = GRID_COLS * CELL_SIZE;
    const boardDepth = GRID_ROWS * CELL_SIZE;

    // Outer chassis
    const frameGeo = new THREE.BoxGeometry(boardWidth + 1.0, 0.52, boardDepth + 1.0);
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.72,
      roughness: 0.35
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.y = -0.26;
    frame.receiveShadow = true;
    this.group.add(frame);

    // Recessed deck
    const deckGeo = new THREE.PlaneGeometry(boardWidth + 0.16, boardDepth + 0.16);
    deckGeo.rotateX(-Math.PI / 2);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x0b1322,
      metalness: 0.35,
      roughness: 0.78
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = 0.002;
    deck.receiveShadow = true;
    this.group.add(deck);

    // Crisp grid lines
    const points = [];
    const halfW = boardWidth / 2;
    const halfD = boardDepth / 2;

    for (let c = 0; c <= GRID_COLS; c += 1) {
      const x = -halfW + c * CELL_SIZE;
      points.push(new THREE.Vector3(x, 0.008, -halfD));
      points.push(new THREE.Vector3(x, 0.008, halfD));
    }
    for (let r = 0; r <= GRID_ROWS; r += 1) {
      const z = -halfD + r * CELL_SIZE;
      points.push(new THREE.Vector3(-halfW, 0.008, z));
      points.push(new THREE.Vector3(halfW, 0.008, z));
    }

    const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x26415f,
      transparent: true,
      opacity: 0.65
    });
    const gridLines = new THREE.LineSegments(lineGeo, lineMat);
    this.group.add(gridLines);

    // Corner bolts for industrial look
    const boltGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12);
    const boltMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.85,
      roughness: 0.25
    });
    const corners = [
      [-halfW - 0.28, -halfD - 0.28],
      [halfW + 0.28, -halfD - 0.28],
      [-halfW - 0.28, halfD + 0.28],
      [halfW + 0.28, halfD + 0.28]
    ];
    for (const [bx, bz] of corners) {
      const bolt = new THREE.Mesh(boltGeo, boltMat);
      bolt.position.set(bx, 0.03, bz);
      this.group.add(bolt);
    }
  }

  buildStartValve() {
    const startPos = gridToWorld(START_PIPE.col, START_PIPE.row);
    const valveGroup = new THREE.Group();
    valveGroup.position.set(startPos.x, 0, startPos.z - 0.72);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.78,
      roughness: 0.28
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.75,
      roughness: 0.35
    });
    const waterStreamMat = new THREE.MeshStandardMaterial({
      color: WATER_COLOR_HEX,
      emissive: WATER_GLOW_HEX,
      emissiveIntensity: 0.85,
      roughness: 0.12
    });

    // Vertical manifold block
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.64, 0.46), darkMat);
    block.position.set(0, 0.32, -0.05);
    block.castShadow = true;
    valveGroup.add(block);

    // Horizontal feed nozzle connecting into top of (19, 0)
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.38, 16),
      brassMat
    );
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.27, 0.12);
    valveGroup.add(nozzle);

    // Glowing water core inside feed nozzle
    const waterCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.32, 12),
      waterStreamMat
    );
    waterCore.rotation.x = Math.PI / 2;
    waterCore.position.set(0, 0.27, 0.18);
    valveGroup.add(waterCore);

    // Valve handwheel on top
    this.valveWheel = new THREE.Group();
    this.valveWheel.position.set(0, 0.72, -0.05);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.14, 12),
      brassMat
    );
    stem.position.y = -0.05;
    this.valveWheel.add(stem);

    const wheelRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.04, 10, 24),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        metalness: 0.4,
        roughness: 0.35
      })
    );
    wheelRing.rotation.x = Math.PI / 2;
    this.valveWheel.add(wheelRing);

    const spokeGeo = new THREE.BoxGeometry(0.46, 0.03, 0.04);
    const spoke1 = new THREE.Mesh(spokeGeo, wheelRing.material);
    const spoke2 = new THREE.Mesh(spokeGeo, wheelRing.material);
    spoke2.rotation.y = Math.PI / 2;
    this.valveWheel.add(spoke1, spoke2);

    valveGroup.add(this.valveWheel);
    this.group.add(valveGroup);
  }

  buildExitBeacon() {
    const beaconGeo = new THREE.RingGeometry(0.09, 0.15, 20);
    beaconGeo.rotateX(-Math.PI / 2);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: WATER_GLOW_HEX,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    this.exitBeacon = new THREE.Mesh(beaconGeo, beaconMat);
    this.exitBeacon.position.y = 0.09;
    this.exitBeacon.visible = false;
    this.group.add(this.exitBeacon);
  }

  update(dt, elapsed, activePipe, isPlaying) {
    if (this.valveWheel && isPlaying) {
      this.valveWheel.rotation.y += dt * 2.2;
    }

    if (this.exitBeacon) {
      if (activePipe && isPlaying) {
        const pos = gridToWorld(activePipe.col, activePipe.row);
        const offset = 0.48;
        let ox = 0;
        let oz = 0;
        switch (activePipe.exit) {
          case 'left':
            ox = -offset;
            break;
          case 'right':
            ox = offset;
            break;
          case 'top':
            oz = -offset;
            break;
          case 'bottom':
            oz = offset;
            break;
          default:
            break;
        }
        this.exitBeacon.visible = true;
        this.exitBeacon.position.set(pos.x + ox, 0.09, pos.z + oz);
        const s = 0.85 + 0.25 * Math.sin(elapsed * 8);
        this.exitBeacon.scale.set(s, 1, s);
      } else {
        this.exitBeacon.visible = false;
      }
    }
  }
}
