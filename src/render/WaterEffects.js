import * as THREE from 'three';
import { WATER_COLOR_HEX, WATER_GLOW_HEX } from '../constants/settings.js';
import { gridToWorld } from './PipeMesh.js';

export class WaterEffects {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.leakPosition = null;
    this.leakDirection = new THREE.Vector3(0, 0, 1);

    this.flowLight = new THREE.PointLight(WATER_GLOW_HEX, 2.2, 4.5, 1.8);
    this.flowLight.position.set(9.5, 0.8, -5.5);
    this.scene.add(this.flowLight);

    this.dropletGeometry = new THREE.SphereGeometry(0.065, 8, 8);
    this.dropletMaterial = new THREE.MeshStandardMaterial({
      color: WATER_COLOR_HEX,
      emissive: WATER_GLOW_HEX,
      emissiveIntensity: 0.7,
      roughness: 0.15,
      transparent: true,
      opacity: 0.9
    });

    this.leakRingGeo = new THREE.RingGeometry(0.16, 0.26, 24);
    this.leakRingGeo.rotateX(-Math.PI / 2);
    this.leakRingMat = new THREE.MeshBasicMaterial({
      color: 0xf87171,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    this.leakRing = new THREE.Mesh(this.leakRingGeo, this.leakRingMat);
    this.leakRing.visible = false;
    this.scene.add(this.leakRing);
  }

  triggerLeak(leakInfo) {
    const pos = gridToWorld(leakInfo.fromCol, leakInfo.fromRow);
    const dir = new THREE.Vector3();
    switch (leakInfo.exit) {
      case 'left':
        dir.set(-1, 0, 0);
        break;
      case 'right':
        dir.set(1, 0, 0);
        break;
      case 'top':
        dir.set(0, 0, -1);
        break;
      case 'bottom':
        dir.set(0, 0, 1);
        break;
      default:
        dir.set(0, 0, 1);
    }

    this.leakDirection.copy(dir);
    this.leakPosition = new THREE.Vector3(
      pos.x + dir.x * 0.48,
      0.27,
      pos.z + dir.z * 0.48
    );

    this.leakRing.visible = true;
    this.leakRing.position.set(this.leakPosition.x, 0.08, this.leakPosition.z);

    for (let i = 0; i < 28; i += 1) {
      this.spawnDroplet(true);
    }
  }

  spawnDroplet(burst = false) {
    if (!this.leakPosition) return;
    const mesh = new THREE.Mesh(this.dropletGeometry, this.dropletMaterial);
    mesh.position.copy(this.leakPosition);

    const speed = burst ? 1.4 + Math.random() * 2.2 : 1.0 + Math.random() * 1.4;
    const spreadX = (Math.random() - 0.5) * 1.4;
    const spreadZ = (Math.random() - 0.5) * 1.4;

    const velocity = new THREE.Vector3(
      this.leakDirection.x * speed + spreadX,
      0.9 + Math.random() * 1.8,
      this.leakDirection.z * speed + spreadZ
    );

    this.scene.add(mesh);
    this.particles.push({
      mesh,
      velocity,
      age: 0,
      maxAge: 0.7 + Math.random() * 0.6
    });
  }

  clearLeak() {
    this.leakPosition = null;
    this.leakRing.visible = false;
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
    }
    this.particles = [];
  }

  update(dt, elapsed, tipWorldPos, isPlaying, isGameOver) {
    if (isPlaying && tipWorldPos) {
      this.flowLight.intensity = 2.4 + 0.5 * Math.sin(elapsed * 7);
      this.flowLight.position.lerp(
        new THREE.Vector3(tipWorldPos.x, 0.75, tipWorldPos.z),
        Math.min(1, dt * 12)
      );
    } else if (isGameOver && this.leakPosition) {
      this.flowLight.intensity = 1.6;
      this.flowLight.position.set(this.leakPosition.x, 0.7, this.leakPosition.z);

      const pulse = 0.85 + 0.35 * Math.sin(elapsed * 10);
      this.leakRing.scale.set(pulse, 1, pulse);

      if (this.particles.length < 40 && Math.random() < dt * 24) {
        this.spawnDroplet(false);
      }
    } else {
      this.flowLight.intensity = 0.8;
    }

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }

      p.velocity.y -= 7.5 * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      if (p.mesh.position.y < 0.06) {
        p.mesh.position.y = 0.06;
        p.velocity.y *= -0.35;
        p.velocity.x *= 0.75;
        p.velocity.z *= 0.75;
      }
      const scale = Math.max(0.1, 1 - p.age / p.maxAge);
      p.mesh.scale.setScalar(scale);
    }
  }
}
