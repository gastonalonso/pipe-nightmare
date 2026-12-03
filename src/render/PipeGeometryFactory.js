import * as THREE from 'three';
import { WATER_COLOR_HEX, WATER_GLOW_HEX } from '../constants/settings.js';

export const ELBOW_TUBULAR_SEGMENTS = 48;
export const ELBOW_RADIAL_SEGMENTS = 14;
export const ELBOW_INDICES_PER_SEG = ELBOW_RADIAL_SEGMENTS * 6;

function createElbowArcAttributes(majorRadius, tubeRadius, tubularSegs, radialSegs) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegs; i += 1) {
    const u = i / tubularSegs;
    const t = u * (Math.PI / 2);
    const cosT = Math.cos(t);
    const sinT = Math.sin(t);

    const cx = -0.5 + majorRadius * cosT;
    const cz = -0.5 + majorRadius * sinT;

    for (let j = 0; j <= radialSegs; j += 1) {
      const v = j / radialSegs;
      const phi = v * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const nx = cosP * cosT;
      const ny = sinP;
      const nz = cosP * sinT;

      positions.push(
        cx + tubeRadius * nx,
        tubeRadius * ny,
        cz + tubeRadius * nz
      );
      normals.push(nx, ny, nz);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);

      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  return {
    position: new THREE.Float32BufferAttribute(positions, 3),
    normal: new THREE.Float32BufferAttribute(normals, 3),
    uv: new THREE.Float32BufferAttribute(uvs, 2),
    index: new THREE.Uint16BufferAttribute(indices, 1)
  };
}

function createGeometryFromAttributes(attrs) {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', attrs.position);
  geom.setAttribute('normal', attrs.normal);
  geom.setAttribute('uv', attrs.uv);
  geom.setIndex(attrs.index);
  geom.computeBoundingSphere();
  return geom;
}

export class PipeGeometryFactory {
  constructor() {
    // Shared materials
    this.pipeShellMaterial = new THREE.MeshStandardMaterial({
      color: 0xaadcf0,
      metalness: 0.2,
      roughness: 0.16,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    this.couplingMaterial = new THREE.MeshStandardMaterial({
      color: 0x8d9fb3,
      metalness: 0.82,
      roughness: 0.26
    });

    this.couplingFilledMaterial = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.22,
      metalness: 0.78,
      roughness: 0.24
    });

    this.cradleMaterial = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.65,
      roughness: 0.45
    });

    this.waterMaterial = new THREE.MeshStandardMaterial({
      color: WATER_COLOR_HEX,
      emissive: WATER_GLOW_HEX,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.08,
      transparent: true,
      opacity: 0.94
    });

    this.tileBaseMaterial = new THREE.MeshStandardMaterial({
      color: 0x131d2e,
      metalness: 0.35,
      roughness: 0.65
    });

    // Shared geometries
    this.tileGeometry = new THREE.BoxGeometry(0.92, 0.06, 0.92);

    this.straightShellGeometry = new THREE.CylinderGeometry(0.215, 0.215, 0.86, 20, 1, true);
    this.straightShellGeometry.rotateX(Math.PI / 2);

    this.straightWaterGeometry = new THREE.CylinderGeometry(0.155, 0.155, 0.96, 16);
    this.straightWaterGeometry.rotateX(Math.PI / 2);

    this.couplingGeometry = new THREE.CylinderGeometry(0.258, 0.258, 0.1, 20);
    this.couplingGeometry.rotateX(Math.PI / 2);

    this.couplingRimGeometry = new THREE.CylinderGeometry(0.275, 0.275, 0.032, 20);
    this.couplingRimGeometry.rotateX(Math.PI / 2);

    this.cradleGeometry = new THREE.BoxGeometry(0.32, 0.12, 0.32);

    this.elbowShellAttrs = createElbowArcAttributes(0.5, 0.215, 28, 16);
    this.elbowShellGeometry = createGeometryFromAttributes(this.elbowShellAttrs);

    this.elbowWaterAttrs = createElbowArcAttributes(
      0.5,
      0.155,
      ELBOW_TUBULAR_SEGMENTS,
      ELBOW_RADIAL_SEGMENTS
    );

    this.meniscusGeometry = new THREE.SphereGeometry(0.155, 14, 12);
  }

  createElbowWaterGeometry() {
    const geom = createGeometryFromAttributes(this.elbowWaterAttrs);
    geom.setDrawRange(0, 0);
    return geom;
  }

  dispose() {
    this.pipeShellMaterial.dispose();
    this.couplingMaterial.dispose();
    this.couplingFilledMaterial.dispose();
    this.cradleMaterial.dispose();
    this.waterMaterial.dispose();
    this.tileBaseMaterial.dispose();
    this.tileGeometry.dispose();
    this.straightShellGeometry.dispose();
    this.straightWaterGeometry.dispose();
    this.couplingGeometry.dispose();
    this.couplingRimGeometry.dispose();
    this.cradleGeometry.dispose();
    this.elbowShellGeometry.dispose();
    this.meniscusGeometry.dispose();
  }
}
