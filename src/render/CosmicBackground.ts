import * as THREE from 'three';
import { PALETTE } from '../math/palette';
import { mulberry32 } from '../math/rotor';
import fragmentShader from './shaders/starfield.frag?raw';
import vertexShader from './shaders/starfield.vert?raw';
import { createNebulaTexture } from './textures/NebulaTexture';

const STAR_COUNT = 3200;

/** Locally generated deep-space dome and a separate, sparse layer of bright stars. */
export class CosmicBackground {
  public readonly group = new THREE.Group();
  private readonly domeGeometry = new THREE.SphereGeometry(60, 48, 32);
  private readonly nebulaTexture: THREE.CanvasTexture;
  private readonly domeMaterial: THREE.MeshBasicMaterial;
  private readonly starsGeometry = new THREE.BufferGeometry();
  private readonly foregroundGeometry = new THREE.BufferGeometry();
  private readonly starsMaterial: THREE.ShaderMaterial;

  public constructor() {
    const mobile = window.matchMedia('(pointer: coarse)').matches;
    this.nebulaTexture = createNebulaTexture(mobile ? 512 : 1024, mobile ? 256 : 512);
    this.domeMaterial = new THREE.MeshBasicMaterial({
      map: this.nebulaTexture,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    const dome = new THREE.Mesh(this.domeGeometry, this.domeMaterial);
    dome.renderOrder = -100;
    dome.frustumCulled = false;
    dome.layers.set(0);
    this.group.add(dome);

    const random = mulberry32(0xc05c1c);
    const positions = new Float32Array(STAR_COUNT * 3);
    const sizes = new Float32Array(STAR_COUNT);
    const phases = new Float32Array(STAR_COUNT);
    const tints = new Float32Array(STAR_COUNT);
    for (let index = 0; index < STAR_COUNT; index += 1) {
      const theta = random() * Math.PI * 2;
      const z = random() * 2 - 1;
      const ring = Math.sqrt(1 - z * z);
      const radius = 25 + random() * 25;
      positions[index * 3] = Math.cos(theta) * ring * radius;
      positions[index * 3 + 1] = z * radius;
      positions[index * 3 + 2] = Math.sin(theta) * ring * radius;
      sizes[index] = 1.2 + Math.pow(random(), 6) * 5;
      phases[index] = random();
      tints[index] = random();
    }
    this.starsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.starsGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.starsGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.starsGeometry.setAttribute('aTint', new THREE.BufferAttribute(tints, 1));
    this.starsMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uBlue: { value: new THREE.Color(PALETTE.starlight) },
        uViolet: { value: new THREE.Color(PALETTE.cosmicViolet) },
        uGold: { value: new THREE.Color(PALETTE.cosmicGold) },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stars = new THREE.Points(this.starsGeometry, this.starsMaterial);
    stars.renderOrder = -50;
    stars.frustumCulled = false;
    stars.layers.set(0);
    this.group.add(stars);

    const foregroundRandom = mulberry32(0xf03e9a11);
    const foregroundCount = 90;
    const foregroundPositions = new Float32Array(foregroundCount * 3);
    const foregroundSizes = new Float32Array(foregroundCount);
    const foregroundPhases = new Float32Array(foregroundCount);
    const foregroundTints = new Float32Array(foregroundCount);
    for (let index = 0; index < foregroundCount; index += 1) {
      foregroundPositions[index * 3] = (foregroundRandom() - 0.5) * 12;
      foregroundPositions[index * 3 + 1] = (foregroundRandom() - 0.5) * 8;
      foregroundPositions[index * 3 + 2] = 3 + foregroundRandom() * 3;
      foregroundSizes[index] = 0.7 + foregroundRandom() ** 2 * 1.8;
      foregroundPhases[index] = foregroundRandom();
      foregroundTints[index] = foregroundRandom();
    }
    this.foregroundGeometry.setAttribute('position', new THREE.BufferAttribute(foregroundPositions, 3));
    this.foregroundGeometry.setAttribute('aSize', new THREE.BufferAttribute(foregroundSizes, 1));
    this.foregroundGeometry.setAttribute('aPhase', new THREE.BufferAttribute(foregroundPhases, 1));
    this.foregroundGeometry.setAttribute('aTint', new THREE.BufferAttribute(foregroundTints, 1));
    const foreground = new THREE.Points(this.foregroundGeometry, this.starsMaterial);
    foreground.name = 'foreground-parallax-stars';
    foreground.frustumCulled = false;
    foreground.renderOrder = 20;
    foreground.layers.set(0);
    this.group.add(foreground);
  }

  public update(time: number): void {
    const uniform = this.starsMaterial.uniforms.uTime;
    if (uniform) uniform.value = time;
  }

  public setPixelRatio(ratio: number): void {
    const uniform = this.starsMaterial.uniforms.uPixelRatio;
    if (uniform) uniform.value = ratio;
  }

  public dispose(): void {
    this.domeGeometry.dispose();
    this.nebulaTexture.dispose();
    this.domeMaterial.dispose();
    this.starsGeometry.dispose();
    this.foregroundGeometry.dispose();
    this.starsMaterial.dispose();
    this.group.removeFromParent();
  }
}