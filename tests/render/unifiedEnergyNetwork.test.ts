import * as THREE from 'three';
import { Rotor4 } from '@holotope/core';
import { describe, expect, it } from 'vitest';
import { FrameTesseract } from '../../src/physics/FrameTesseract';
import { TesseractView } from '../../src/render/TesseractView';
import {
  FLOWING_SILK_INDEX_COUNT,
  FLOWING_SILK_SEGMENT_COUNT,
  FLOWING_SILK_VERTEX_COUNT,
} from '../../src/render/VertexLayer';

function stardustIn(view: TesseractView): THREE.Mesh<THREE.BufferGeometry> {
  let stardust: THREE.Mesh<THREE.BufferGeometry> | undefined;
  view.group.traverse((object) => {
    if (object.name === 'continuous-stardust-volume' && object instanceof THREE.Mesh) {
      stardust = object as THREE.Mesh<THREE.BufferGeometry>;
    }
  });
  if (!stardust) throw new Error('Missing continuous flowing-silk Mesh');
  return stardust;
}

function expectFiniteGeometry(geometry: THREE.BufferGeometry): void {
  for (const name of ['position', 'aTangent', 'aNearness', 'aVisible', 'aWidth']) {
    const attribute = geometry.getAttribute(name);
    expect(attribute, name).toBeDefined();
    expect(Array.from(attribute.array).every(Number.isFinite), name).toBe(true);
  }
}

describe('unified energy network', () => {
  it('uses one continuous indexed ribbon Mesh and no Points or separate solid nodes', () => {
    const frame = new FrameTesseract();
    const view = new TesseractView();
    view.update(frame, 'ortho', 8, Rotor4.identity(), 1.25);

    const separateSolids: string[] = [];
    const points: THREE.Points[] = [];
    const energyMaterials: THREE.ShaderMaterial[] = [];
    view.group.traverse((object) => {
      if (object instanceof THREE.Points) points.push(object);
      if (!(object instanceof THREE.Mesh) && !(object instanceof THREE.Points)) return;
      const geometryType = object.geometry.type;
      if (geometryType === 'IcosahedronGeometry' || geometryType === 'CylinderGeometry') {
        separateSolids.push(geometryType);
      }
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (material instanceof THREE.ShaderMaterial && material.uniforms.uPulse) {
          energyMaterials.push(material);
        }
      }
    });

    const stardust = stardustIn(view);
    expect(separateSolids).toEqual([]);
    expect(points).toEqual([]);
    expect(stardust.geometry.getAttribute('position').count).toBe(FLOWING_SILK_VERTEX_COUNT);
    expect(stardust.geometry.index?.count).toBe(FLOWING_SILK_INDEX_COUNT);
    expect(FLOWING_SILK_INDEX_COUNT / 3).toBe(2048);
    expectFiniteGeometry(stardust.geometry);
    expect(view.primitiveCounts().vertices).toBe(16);
    expect(view.primitiveCounts().edges).toBeGreaterThanOrEqual(32);
    expect(energyMaterials).toHaveLength(5);
    expect(new Set(energyMaterials.map((material) => material.uniforms.uTime)).size).toBe(1);
    expect(new Set(energyMaterials.map((material) => material.uniforms.uNear)).size).toBe(1);
    expect(new Set(energyMaterials.map((material) => material.uniforms.uFar)).size).toBe(1);
    expect(new Set(energyMaterials.map((material) => material.uniforms.uPulse)).size).toBe(1);
    expect(energyMaterials[0]?.uniforms.uTime?.value).toBe(1.25);

    view.dispose();
    frame.dispose();
  });

  it('repeats seamless ribbon topology with continuous cross-section thickness', () => {
    const frame = new FrameTesseract();
    const firstView = new TesseractView();
    const secondView = new TesseractView();
    firstView.update(frame, 'ortho', 8, Rotor4.identity(), 1.25);
    secondView.update(frame, 'ortho', 8, Rotor4.identity(), 1.25);
    const first = stardustIn(firstView);
    const second = stardustIn(secondView);

    for (const name of ['position', 'aTangent', 'aPhase', 'aWidth']) {
      expect(first.geometry.getAttribute(name).array)
        .toEqual(second.geometry.getAttribute(name).array);
    }
    const indices = first.geometry.index?.array;
    if (!indices) throw new Error('Missing flowing-silk indices');
    let cursor = 0;
    for (let edge = 0; edge < 32; edge += 1) {
      for (let sample = 0; sample < FLOWING_SILK_SEGMENT_COUNT; sample += 1) {
        const base = (edge * (FLOWING_SILK_SEGMENT_COUNT + 1) + sample) * 2;
        expect(Array.from(indices.slice(cursor, cursor + 6))).toEqual([
          base, base + 1, base + 2,
          base + 1, base + 3, base + 2,
        ]);
        cursor += 6;
      }
    }
    const across = first.geometry.getAttribute('aAcross');
    expect(Math.min(...across.array)).toBe(-1);
    expect(Math.max(...across.array)).toBe(1);
    expect(Array.from(first.geometry.getAttribute('aWidth').array).every((width) => width > 0))
      .toBe(true);

    const positions = first.geometry.getAttribute('position').array;
    const ranges = [0, 1, 2].map((axis) => {
      let minimum = Infinity;
      let maximum = -Infinity;
      for (let sample = 0; sample < 72; sample += 1) {
        const value = positions[sample * 3 + axis] ?? 0;
        minimum = Math.min(minimum, value);
        maximum = Math.max(maximum, value);
      }
      return maximum - minimum;
    });
    expect(ranges.filter((range) => range > 0.01).length).toBeGreaterThanOrEqual(2);

    firstView.dispose();
    secondView.dispose();
    frame.dispose();
  });
});