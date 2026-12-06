import * as THREE from 'three';
import { Rotor4 } from '@holotope/core';
import { describe, expect, it } from 'vitest';
import { FIXED_DT } from '../../src/app/Config';
import { FrameTesseract } from '../../src/physics/FrameTesseract';
import { TesseractView } from '../../src/render/TesseractView';
import { FLOWING_SILK_INDEX_COUNT } from '../../src/render/VertexLayer';

describe('render projection integrity', () => {
  it('never applies the perspective clipping plane in Ortho mode', () => {
    const frame = new FrameTesseract();
    frame.forceProbe(5, 'W', 12, 0.2, true);
    for (let step = 0; step < 1200; step += 1) frame.step(FIXED_DT);
    const view = new TesseractView();
    view.setCellsVisible(true);

    view.update(frame, 'ortho', 4, Rotor4.identity(), 0);
    const nearDistance = view.primitiveCounts();
    let stardust: THREE.Mesh<THREE.BufferGeometry> | undefined;
    view.group.traverse((object) => {
      if (object.name === 'continuous-stardust-volume' && object instanceof THREE.Mesh) {
        stardust = object as THREE.Mesh<THREE.BufferGeometry>;
      }
    });
    if (!stardust) throw new Error('Missing continuous flowing-silk Mesh');
    const nearPositions = stardust.geometry.getAttribute('position').array.slice();
    const nearVisibility = stardust.geometry.getAttribute('aVisible').array.slice();

    view.update(frame, 'ortho', 12, Rotor4.identity(), 0);
    const farDistance = view.primitiveCounts();
    expect(farDistance).toEqual(nearDistance);
    expect(farDistance.vertices).toBe(16);
    expect(farDistance.faceIndices).toBe(144);
    expect(farDistance.edges).toBeGreaterThanOrEqual(32);
    expect(stardust.geometry.getAttribute('position').array).toEqual(nearPositions);
    expect(stardust.geometry.getAttribute('aVisible').array).toEqual(nearVisibility);
    expect(Array.from(nearVisibility).every((value) => value === 1)).toBe(true);

    view.update(frame, 'persp', 12, Rotor4.identity(), 0);
    for (const name of ['position', 'aTangent', 'aNearness', 'aVisible', 'aWidth']) {
      const attribute = stardust.geometry.getAttribute(name);
      expect(Array.from(attribute.array).every(Number.isFinite), name).toBe(true);
    }
    expect(stardust.geometry.index?.count).toBe(FLOWING_SILK_INDEX_COUNT);

    view.dispose();
    frame.dispose();
  });
});