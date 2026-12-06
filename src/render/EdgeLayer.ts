import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { PROJECTION_EPSILON } from '../app/Config';
import { clipSegment4 } from '../math/clip4';
import { nearnessFromW, projectPoint4 } from '../math/projection';
import type { Projection4DMode, Vec4 } from '../math/projection';
import type { TesseractTopology } from '../math/tesseract';
import type { EnergyNetworkUniforms } from './materials/EnergyNetworkUniforms';
import {
  createEnergyNetworkUniforms,
  energyPhaseForVertex,
} from './materials/EnergyNetworkUniforms';

const SEGMENT_CAPACITY = 64;
const ENERGY_PROGRAM_KEY = 'unified-energy-network-v1';

interface SegmentBuffer {
  readonly line: LineSegments2;
  readonly aura: LineSegments2;
  readonly geometry: LineSegmentsGeometry;
  readonly material: LineMaterial;
  readonly auraMaterial: LineMaterial;
  readonly data: Float32Array;
  readonly nearnessStart: Float32Array;
  readonly nearnessEnd: Float32Array;
  readonly phases: Float32Array;
  count: number;
}

function createEnergyLineMaterial(
  far: boolean,
  aura: boolean,
  uniforms: EnergyNetworkUniforms,
): LineMaterial {
  const material = new LineMaterial({
    color: 0xffffff,
    linewidth: aura ? (far ? 2.8 : 4.2) : (far ? 0.5 : 0.8),
    worldUnits: false,
    transparent: true,
    opacity: aura ? (far ? 0.022 : 0.1) : (far ? 0.065 : 0.44),
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });
  material.uniforms.uTime = uniforms.uTime;
  material.uniforms.uNear = uniforms.uNear;
  material.uniforms.uFar = uniforms.uFar;
  material.uniforms.uPulse = uniforms.uPulse;
  const auraUniform = { value: aura ? 1 : 0 };
  material.uniforms.uAura = auraUniform;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uNear = uniforms.uNear;
    shader.uniforms.uFar = uniforms.uFar;
    shader.uniforms.uPulse = uniforms.uPulse;
    shader.uniforms.uAura = auraUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `
        #include <common>
        attribute float aEnergyNearnessStart;
        attribute float aEnergyNearnessEnd;
        attribute float aEnergyPhase;
        varying float vEnergyNearness;
        varying float vEnergyPhase;
        varying float vEnergyT;
      `)
      .replace('void main() {', `
        void main() {
          vEnergyNearness = position.y < 0.5
            ? aEnergyNearnessStart
            : aEnergyNearnessEnd;
          vEnergyPhase = aEnergyPhase;
          vEnergyT = clamp(position.y, 0.0, 1.0);
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('uniform float linewidth;', `
        uniform float linewidth;
        uniform float uTime;
        uniform float uAura;
        uniform vec3 uNear;
        uniform vec3 uFar;
        uniform vec3 uPulse;
        varying float vEnergyNearness;
        varying float vEnergyPhase;
        varying float vEnergyT;
      `)
      .replace('gl_FragColor = vec4( diffuseColor.rgb, alpha );', `
        float sharedPhase = 0.85 + 0.15 * sin(
          uTime * 0.8 + vEnergyPhase * 6.2831853
        );
        float wave = 0.5 + 0.5 * sin(6.2831853 * (
          vEnergyT - uTime * 0.16 + vEnergyPhase
        ));
        float travellingPulse = pow(wave, 10.0);
        float across = abs(vUv.x);
        float coreProfile = exp(-across * across * 4.5);
        float auraProfile = exp(-across * across * 2.4)
          * (1.0 - smoothstep(0.55, 1.0, across));
        float profile = mix(coreProfile, auraProfile, uAura);
        float pulseWeight = mix(
          0.76 + 0.24 * travellingPulse,
          0.34 + 0.38 * travellingPulse,
          uAura
        );
        alpha *= profile * sharedPhase * pulseWeight;
        vec3 energyColor = mix(uFar, uNear, clamp(vEnergyNearness, 0.0, 1.0));
        diffuseColor.rgb = mix(
          energyColor,
          uPulse,
          travellingPulse * mix(0.3, 0.12, uAura)
        );
        gl_FragColor = vec4(diffuseColor.rgb, alpha);
      `);
  };
  material.customProgramCacheKey = () => ENERGY_PROGRAM_KEY;
  return material;
}

function createBuffer(far: boolean, uniforms: EnergyNetworkUniforms): SegmentBuffer {
  const geometry = new LineSegmentsGeometry();
  geometry.setPositions(new Float32Array(SEGMENT_CAPACITY * 6));
  const attribute = geometry.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute;
  const data = attribute.data.array as Float32Array;
  const nearnessStart = new Float32Array(SEGMENT_CAPACITY);
  const nearnessEnd = new Float32Array(SEGMENT_CAPACITY);
  const phases = new Float32Array(SEGMENT_CAPACITY);
  geometry.setAttribute(
    'aEnergyNearnessStart',
    new THREE.InstancedBufferAttribute(nearnessStart, 1).setUsage(THREE.DynamicDrawUsage),
  );
  geometry.setAttribute(
    'aEnergyNearnessEnd',
    new THREE.InstancedBufferAttribute(nearnessEnd, 1).setUsage(THREE.DynamicDrawUsage),
  );
  geometry.setAttribute(
    'aEnergyPhase',
    new THREE.InstancedBufferAttribute(phases, 1).setUsage(THREE.DynamicDrawUsage),
  );
  const material = createEnergyLineMaterial(far, false, uniforms);
  const auraMaterial = createEnergyLineMaterial(far, true, uniforms);
  const line = new LineSegments2(geometry, material);
  const aura = new LineSegments2(geometry, auraMaterial);
  line.frustumCulled = false;
  aura.frustumCulled = false;
  line.renderOrder = far ? 2 : 4;
  aura.renderOrder = far ? 1 : 3;
  line.layers.set(0);
  aura.layers.set(0);
  geometry.instanceCount = 0;
  return {
    line,
    aura,
    geometry,
    material,
    auraMaterial,
    data,
    nearnessStart,
    nearnessEnd,
    phases,
    count: 0,
  };
}

/** Continuous energy filaments with shared depth, color and time at every endpoint. */
export class EdgeLayer {
  public readonly group = new THREE.Group();
  private readonly front: SegmentBuffer;
  private readonly back: SegmentBuffer;
  private readonly topology: TesseractTopology;
  private readonly uniforms: EnergyNetworkUniforms;

  public constructor(
    topology: TesseractTopology,
    uniforms: EnergyNetworkUniforms = createEnergyNetworkUniforms(),
  ) {
    this.topology = topology;
    this.uniforms = uniforms;
    this.front = createBuffer(false, uniforms);
    this.back = createBuffer(true, uniforms);
    this.group.add(this.back.aura, this.front.aura, this.back.line, this.front.line);
  }

  public update(
    cameraPositions: Float64Array,
    projection: Projection4DMode,
    viewDistance: number,
    time = 0,
  ): void {
    this.front.count = 0;
    this.back.count = 0;
    for (const [a, b] of this.topology.edges) {
      const pointA: Vec4 = [
        cameraPositions[a * 4] ?? 0,
        cameraPositions[a * 4 + 1] ?? 0,
        cameraPositions[a * 4 + 2] ?? 0,
        cameraPositions[a * 4 + 3] ?? 0,
      ];
      const pointB: Vec4 = [
        cameraPositions[b * 4] ?? 0,
        cameraPositions[b * 4 + 1] ?? 0,
        cameraPositions[b * 4 + 2] ?? 0,
        cameraPositions[b * 4 + 3] ?? 0,
      ];
      const clipped = projection === 'persp'
        ? clipSegment4(pointA, pointB, viewDistance, PROJECTION_EPSILON)
        : { a: pointA, b: pointB };
      if (!clipped) continue;
      const phase = (energyPhaseForVertex(a) + energyPhaseForVertex(b)) * 0.5;
      const wa = clipped.a[3];
      const wb = clipped.b[3];
      if (wa >= 0 && wb >= 0) {
        this.emit(this.front, clipped.a, clipped.b, phase, projection, viewDistance);
      } else if (wa <= 0 && wb <= 0) {
        this.emit(this.back, clipped.a, clipped.b, phase, projection, viewDistance);
      } else {
        const t = wa / (wa - wb);
        const middle: Vec4 = [
          clipped.a[0] + t * (clipped.b[0] - clipped.a[0]),
          clipped.a[1] + t * (clipped.b[1] - clipped.a[1]),
          clipped.a[2] + t * (clipped.b[2] - clipped.a[2]),
          0,
        ];
        this.emit(
          wa > 0 ? this.front : this.back,
          clipped.a,
          middle,
          phase,
          projection,
          viewDistance,
        );
        this.emit(
          wa > 0 ? this.back : this.front,
          middle,
          clipped.b,
          phase,
          projection,
          viewDistance,
        );
      }
    }
    this.uniforms.uTime.value = time;
    this.commit(this.front);
    this.commit(this.back);
  }

  private emit(
    buffer: SegmentBuffer,
    a: Vec4,
    b: Vec4,
    phase: number,
    projection: Projection4DMode,
    viewDistance: number,
  ): void {
    if (buffer.count >= SEGMENT_CAPACITY) return;
    try {
      const pa = projectPoint4(a, projection, viewDistance, PROJECTION_EPSILON);
      const pb = projectPoint4(b, projection, viewDistance, PROJECTION_EPSILON);
      if (!pa.every(Number.isFinite) || !pb.every(Number.isFinite)) return;
      if (pa.some((value) => Math.abs(value) > 1e4)) return;
      if (pb.some((value) => Math.abs(value) > 1e4)) return;
      const offset = buffer.count * 6;
      buffer.data.set(pa, offset);
      buffer.data.set(pb, offset + 3);
      buffer.nearnessStart[buffer.count] = nearnessFromW(a[3]);
      buffer.nearnessEnd[buffer.count] = nearnessFromW(b[3]);
      buffer.phases[buffer.count] = phase;
      buffer.count += 1;
    } catch {
      // A defensive skip near the clipping plane; no invalid vertex reaches WebGL.
    }
  }

  private commit(buffer: SegmentBuffer): void {
    buffer.geometry.instanceCount = buffer.count;
    buffer.geometry.getAttribute('instanceStart').needsUpdate = true;
    buffer.geometry.getAttribute('instanceEnd').needsUpdate = true;
    buffer.geometry.getAttribute('aEnergyNearnessStart').needsUpdate = true;
    buffer.geometry.getAttribute('aEnergyNearnessEnd').needsUpdate = true;
    buffer.geometry.getAttribute('aEnergyPhase').needsUpdate = true;
  }

  public setSize(width: number, height: number): void {
    for (const buffer of [this.front, this.back]) {
      buffer.material.resolution.set(width, height);
      buffer.auraMaterial.resolution.set(width, height);
    }
  }

  public get segmentCount(): number { return this.front.count + this.back.count; }

  public dispose(): void {
    for (const buffer of [this.front, this.back]) {
      buffer.geometry.dispose();
      buffer.material.dispose();
      buffer.auraMaterial.dispose();
    }
    this.group.removeFromParent();
  }
}