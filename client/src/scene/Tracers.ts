import * as THREE from 'three';
import type { ShotEvent } from '@multi-fps/shared';

const TRACER_LIFETIME_MS = 120;
const TRACER_COLOR = 0xfff4c2;

interface ActiveTracer {
  line: THREE.Line;
  expiresAt: number;
}

/** Spawns a short-lived line for every ShotEvent (hit or miss) and cleans it up after a fixed lifetime. */
export class TracerManager {
  readonly root = new THREE.Group();
  private readonly active: ActiveTracer[] = [];

  spawn(event: ShotEvent, now: number): void {
    const geometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(event.origin.x, event.origin.y, event.origin.z),
      new THREE.Vector3(event.hitPoint.x, event.hitPoint.y, event.hitPoint.z),
    ]);
    const material = new THREE.LineBasicMaterial({ color: TRACER_COLOR, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geometry, material);
    this.root.add(line);
    this.active.push({ line, expiresAt: now + TRACER_LIFETIME_MS });
  }

  update(now: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const tracer = this.active[i];
      if (!tracer || now < tracer.expiresAt) continue;
      this.root.remove(tracer.line);
      tracer.line.geometry.dispose();
      (tracer.line.material as THREE.Material).dispose();
      this.active.splice(i, 1);
    }
  }
}
