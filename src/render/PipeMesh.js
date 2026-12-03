import * as THREE from 'three';
import {
  CELL_SIZE,
  GRID_COLS,
  GRID_ROWS
} from '../constants/settings.js';
import {
  ELBOW_INDICES_PER_SEG,
  ELBOW_TUBULAR_SEGMENTS
} from './PipeGeometryFactory.js';

const ROTATION_DIRECTION_AT_ZERO = ['top', 'right', 'bottom', 'left'];

export function gridToWorld(col, row) {
  return {
    x: (col - (GRID_COLS - 1) / 2) * CELL_SIZE,
    z: (row - (GRID_ROWS - 1) / 2) * CELL_SIZE
  };
}

export class PipeMesh {
  constructor(pipe, factory) {
    this.pipe = pipe;
    this.factory = factory;
    this.group = new THREE.Group();

    const { x, z } = gridToWorld(pipe.col, pipe.row);
    this.group.position.set(x, 0, z);

    this.tileMaterial = factory.tileBaseMaterial.clone();
    this.tileMesh = new THREE.Mesh(factory.tileGeometry, this.tileMaterial);
    this.tileMesh.position.y = 0.03;
    this.tileMesh.receiveShadow = true;
    this.tileMesh.userData = { col: pipe.col, row: pipe.row };
    this.group.add(this.tileMesh);

    this.pivot = new THREE.Group();
    this.baseY = 0.27;
    this.pivot.position.y = this.baseY;
    this.currentRotY = -pipe.visualTurns * (Math.PI / 2);
    this.pivot.rotation.y = this.currentRotY;
    this.group.add(this.pivot);

    this.couplings = [];
    this.waterMesh = null;
    this.meniscusMesh = null;
    this.elbowWaterGeom = null;

    this.isHovered = false;
    this.lockFlash = 0;

    this.buildPipeGeometry();
  }

  buildPipeGeometry() {
    const f = this.factory;

    const cradle = new THREE.Mesh(f.cradleGeometry, f.cradleMaterial);
    cradle.position.y = -0.18;
    cradle.castShadow = true;
    cradle.receiveShadow = true;
    this.pivot.add(cradle);

    if (this.pipe.type === 'straight') {
      const shell = new THREE.Mesh(f.straightShellGeometry, f.pipeShellMaterial);
      shell.renderOrder = 2;
      this.pivot.add(shell);

      this.addCoupling(0, 0, -0.45, 0);
      this.addCoupling(0, 0, 0.45, 0);

      this.waterMesh = new THREE.Mesh(f.straightWaterGeometry, f.waterMaterial);
      this.waterMesh.visible = false;
      this.waterMesh.renderOrder = 1;
      this.pivot.add(this.waterMesh);
    } else {
      const shell = new THREE.Mesh(f.elbowShellGeometry, f.pipeShellMaterial);
      shell.renderOrder = 2;
      this.pivot.add(shell);

      this.addCoupling(0, 0, -0.45, 0);
      this.addCoupling(-0.45, 0, 0, Math.PI / 2);

      this.elbowWaterGeom = f.createElbowWaterGeometry();
      this.waterMesh = new THREE.Mesh(this.elbowWaterGeom, f.waterMaterial);
      this.waterMesh.visible = false;
      this.waterMesh.renderOrder = 1;
      this.pivot.add(this.waterMesh);
    }

    this.meniscusMesh = new THREE.Mesh(f.meniscusGeometry, f.waterMaterial);
    this.meniscusMesh.visible = false;
    this.meniscusMesh.renderOrder = 1;
    this.pivot.add(this.meniscusMesh);
  }

  addCoupling(x, y, z, rotY) {
    const f = this.factory;
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = rotY;

    const collar = new THREE.Mesh(f.couplingGeometry, f.couplingMaterial);
    collar.castShadow = true;
    collar.receiveShadow = true;
    collar.userData = { col: this.pipe.col, row: this.pipe.row };

    const rim = new THREE.Mesh(f.couplingRimGeometry, f.couplingMaterial);
    rim.castShadow = true;
    rim.userData = { col: this.pipe.col, row: this.pipe.row };

    holder.add(collar, rim);
    this.pivot.add(holder);
    this.couplings.push(collar, rim);
  }

  setHovered(hovered) {
    this.isHovered = hovered;
  }

  triggerLockedFlash() {
    this.lockFlash = 1.0;
  }

  getWaterTipWorldPosition(outVec) {
    const progress = Math.min(1, Math.max(0, this.pipe.waterLevel / 100));
    const localPos = new THREE.Vector3();

    if (this.pipe.type === 'straight') {
      const fromNegZ =
        this.pipe.entry === ROTATION_DIRECTION_AT_ZERO[this.pipe.rotation];
      const z = fromNegZ ? -0.48 + 0.96 * progress : 0.48 - 0.96 * progress;
      localPos.set(0, 0, z);
    } else {
      const fromAngleZero =
        this.pipe.entry === ROTATION_DIRECTION_AT_ZERO[this.pipe.rotation];
      const t = fromAngleZero
        ? progress * (Math.PI / 2)
        : (1 - progress) * (Math.PI / 2);
      localPos.set(-0.5 + 0.5 * Math.cos(t), 0, -0.5 + 0.5 * Math.sin(t));
    }

    this.pivot.localToWorld(localPos);
    outVec.copy(localPos);
    return outVec;
  }

  update(dt, elapsed) {
    // 1. Smooth rotation & subtle tactile hop
    const targetRotY = -this.pipe.visualTurns * (Math.PI / 2);
    const diff = targetRotY - this.currentRotY;

    if (Math.abs(diff) > 0.0005) {
      const step = 1 - Math.exp(-18 * dt);
      this.currentRotY += diff * step;
      const normalized = Math.min(1, Math.abs(diff) / (Math.PI / 2));
      this.pivot.position.y = this.baseY + Math.sin(normalized * Math.PI) * 0.1;
    } else {
      this.currentRotY = targetRotY;
      this.pivot.position.y = this.baseY;
    }
    this.pivot.rotation.y = this.currentRotY;

    // 2. Water fill animation
    const progress = Math.min(1, Math.max(0, this.pipe.waterLevel / 100));
    if (progress > 0) {
      this.waterMesh.visible = true;

      if (this.pipe.type === 'straight') {
        const fromNegZ =
          this.pipe.entry === ROTATION_DIRECTION_AT_ZERO[this.pipe.rotation];
        this.waterMesh.scale.z = Math.max(0.002, progress);
        this.waterMesh.position.z = fromNegZ
          ? -0.48 + 0.48 * progress
          : 0.48 - 0.48 * progress;

        if (this.pipe.isActive && progress < 1) {
          this.meniscusMesh.visible = true;
          this.meniscusMesh.position.set(
            0,
            0,
            fromNegZ ? -0.48 + 0.96 * progress : 0.48 - 0.96 * progress
          );
        } else {
          this.meniscusMesh.visible = false;
        }
      } else {
        const fromAngleZero =
          this.pipe.entry === ROTATION_DIRECTION_AT_ZERO[this.pipe.rotation];
        const activeSegs = Math.max(
          1,
          Math.min(ELBOW_TUBULAR_SEGMENTS, Math.round(progress * ELBOW_TUBULAR_SEGMENTS))
        );
        const startIndex = fromAngleZero
          ? 0
          : (ELBOW_TUBULAR_SEGMENTS - activeSegs) * ELBOW_INDICES_PER_SEG;

        this.elbowWaterGeom.setDrawRange(
          startIndex,
          activeSegs * ELBOW_INDICES_PER_SEG
        );

        if (this.pipe.isActive && progress < 1) {
          const tTip = fromAngleZero
            ? progress * (Math.PI / 2)
            : (1 - progress) * (Math.PI / 2);
          this.meniscusMesh.visible = true;
          this.meniscusMesh.position.set(
            -0.5 + 0.5 * Math.cos(tTip),
            0,
            -0.5 + 0.5 * Math.sin(tTip)
          );
        } else {
          this.meniscusMesh.visible = false;
        }
      }

      const couplingMat = this.factory.couplingFilledMaterial;
      for (const c of this.couplings) {
        if (c.material !== couplingMat) c.material = couplingMat;
      }
    } else {
      this.waterMesh.visible = false;
      this.meniscusMesh.visible = false;
      const couplingMat = this.factory.couplingMaterial;
      for (const c of this.couplings) {
        if (c.material !== couplingMat) c.material = couplingMat;
      }
    }

    // 3. Tile pad hover / active / locked feedback
    if (this.lockFlash > 0) {
      this.lockFlash = Math.max(0, this.lockFlash - dt * 3.5);
    }

    if (this.lockFlash > 0) {
      this.tileMaterial.emissive.setHex(0xef4444);
      this.tileMaterial.emissiveIntensity = 0.55 * this.lockFlash;
    } else if (this.pipe.isActive) {
      const pulse = 0.3 + 0.15 * Math.sin(elapsed * 8);
      this.tileMaterial.emissive.setHex(0x06b6d4);
      this.tileMaterial.emissiveIntensity = pulse;
    } else if (this.pipe.isFilled) {
      this.tileMaterial.emissive.setHex(0x0369a1);
      this.tileMaterial.emissiveIntensity = 0.18;
    } else if (this.isHovered) {
      this.tileMaterial.emissive.setHex(0x38bdf8);
      this.tileMaterial.emissiveIntensity = 0.38;
    } else {
      this.tileMaterial.emissive.setHex(0x000000);
      this.tileMaterial.emissiveIntensity = 0;
    }

    const targetPadY = this.isHovered && !this.pipe.isLocked ? 0.055 : 0.03;
    this.tileMesh.position.y += (targetPadY - this.tileMesh.position.y) * Math.min(1, dt * 16);
  }

  dispose() {
    this.tileMaterial.dispose();
    if (this.elbowWaterGeom) {
      this.elbowWaterGeom.dispose();
    }
  }
}
