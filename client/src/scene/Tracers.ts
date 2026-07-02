import * as THREE from 'three';
import type { ShotEvent } from '@multi-fps/shared';

const TRACER_LIFETIME_MS = 120;
const TRACER_COLOR = 0xfff4c2;

const PARTICLE_LIFETIME_MS = 300;
const SPARK_COLOR = 0xffaa44;

interface ActiveTracer {
  line: THREE.Line;
  expiresAt: number;
}

interface ActiveSpark {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  expiresAt: number;
}

/** Spawns a short-lived line for every ShotEvent (hit or miss) and spark particles at the impact point. */
export class TracerManager {
  readonly root = new THREE.Group();
  private readonly active: ActiveTracer[] = [];
  private readonly sparks: ActiveSpark[] = [];

  // Reusable geometry and material for performance
  private readonly sparkGeometry = new THREE.BoxGeometry(0.04, 0.04, 0.04);
  private readonly sparkMaterial = new THREE.MeshBasicMaterial({ color: SPARK_COLOR, transparent: true });

  spawn(event: ShotEvent, now: number): void {
    // 1. Spawn Tracer Line
    const geometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(event.origin.x, event.origin.y, event.origin.z),
      new THREE.Vector3(event.hitPoint.x, event.hitPoint.y, event.hitPoint.z),
    ]);
    const material = new THREE.LineBasicMaterial({ color: TRACER_COLOR, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geometry, material);
    this.root.add(line);
    this.active.push({ line, expiresAt: now + TRACER_LIFETIME_MS });

    // 2. Spawn Sparks at Hit Point
    const particleCount = 10;
    const hitPos = new THREE.Vector3(event.hitPoint.x, event.hitPoint.y, event.hitPoint.z);
    for (let i = 0; i < particleCount; i++) {
      const matInstance = this.sparkMaterial.clone();
      const sparkMesh = new THREE.Mesh(this.sparkGeometry, matInstance);
      sparkMesh.position.copy(hitPos);

      // Random velocity vector flying outward
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const speed = 1.5 + Math.random() * 2.5;

      const velocity = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.sin(phi) * Math.sin(theta) + 0.5, // slightly upward bias
        Math.cos(phi)
      ).normalize().multiplyScalar(speed);

      this.root.add(sparkMesh);
      this.sparks.push({
        mesh: sparkMesh,
        velocity,
        expiresAt: now + PARTICLE_LIFETIME_MS,
      });
    }
  }

  update(now: number, dt: number): void {
    // Update tracer lines
    for (let i = this.active.length - 1; i >= 0; i--) {
      const tracer = this.active[i];
      if (!tracer || now < tracer.expiresAt) continue;
      this.root.remove(tracer.line);
      tracer.line.geometry.dispose();
      (tracer.line.material as THREE.Material).dispose();
      this.active.splice(i, 1);
    }

    // Update sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const spark = this.sparks[i];
      if (!spark) continue;

      if (now >= spark.expiresAt) {
        this.root.remove(spark.mesh);
        (spark.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
        continue;
      }

      // Apply physics: gravity and movement
      spark.velocity.y -= 9.8 * dt; // gravity
      spark.mesh.position.addScaledVector(spark.velocity, dt);

      // Fade out
      const remainingTime = spark.expiresAt - now;
      const lifeRatio = Math.max(0, remainingTime / PARTICLE_LIFETIME_MS);
      (spark.mesh.material as THREE.Material).opacity = lifeRatio;
      spark.mesh.scale.setScalar(lifeRatio);
    }
  }
}
