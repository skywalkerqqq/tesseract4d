import * as THREE from 'three';
import { Rotor4 } from '@holotope/core';
import type { Projection4DMode } from '../math/projection';
import { createTesseract } from '../math/tesseract';
import type { PhysicsDriver } from '../physics/PhysicsDriver';
import { EdgeLayer } from './EdgeLayer';
import { FaceLayer } from './FaceLayer';
import { createEnergyNetworkUniforms } from './materials/EnergyNetworkUniforms';
import { VertexLayer } from './VertexLayer';

/** Read-only physics consumer. No Three.js TRS is used to emulate 4D motion. */
export class TesseractView {
  public readonly group = new THREE.Group();
  private readonly topology = createTesseract();
  private readonly energyUniforms = createEnergyNetworkUniforms();
  private readonly faceLayer = new FaceLayer(this.topology);
  private readonly edgeLayer = new EdgeLayer(this.topology, this.energyUniforms);
  private readonly vertexLayer = new VertexLayer(this.topology, this.energyUniforms);
  private readonly cameraPositions = new Float64Array(64);

  public constructor() {
    this.group.add(
      this.faceLayer.mesh,
      this.edgeLayer.group,
      this.vertexLayer.group,
    );
  }

  public update(
    driver: PhysicsDriver,
    projection: Projection4DMode,
    viewDistance: number,
    viewRotation: Rotor4,
    time = 0,
  ): void {
    viewRotation.applyToPositions(driver.positions4(), this.cameraPositions, 16);
    this.faceLayer.update(this.cameraPositions, projection, viewDistance);
    this.faceLayer.setTime(time);
    this.edgeLayer.update(this.cameraPositions, projection, viewDistance, time);
    this.vertexLayer.update(this.cameraPositions, projection, viewDistance, time);
  }

  public setCellsVisible(visible: boolean): void { this.faceLayer.setVisible(visible); }
  public setFaceAlpha(alpha: number): void { this.faceLayer.setAlpha(alpha); }
  public setSize(width: number, height: number): void { this.edgeLayer.setSize(width, height); }
  public setPixelRatio(ratio: number): void { this.vertexLayer.setPixelRatio(ratio); }

  public primitiveCounts(): { edges: number; faceIndices: number; vertices: number } {
    return {
      edges: this.edgeLayer.segmentCount,
      faceIndices: this.faceLayer.triangleIndexCount,
      vertices: this.vertexLayer.visibleVertexCount,
    };
  }

  public nearnessRange(): readonly [number, number] {
    let minimum = Infinity;
    let maximum = -Infinity;
    for (let vertex = 0; vertex < 16; vertex += 1) {
      const w = this.cameraPositions[vertex * 4 + 3] ?? 0;
      minimum = Math.min(minimum, w);
      maximum = Math.max(maximum, w);
    }
    return [minimum, maximum];
  }

  public dispose(): void {
    this.faceLayer.dispose();
    this.edgeLayer.dispose();
    this.vertexLayer.dispose();
    this.group.removeFromParent();
  }
}