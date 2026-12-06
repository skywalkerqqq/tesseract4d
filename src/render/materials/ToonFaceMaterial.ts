import * as THREE from 'three';
import { PALETTE } from '../../math/palette';
import fragmentShader from '../shaders/toon.frag?raw';
import vertexShader from '../shaders/toon.vert?raw';

export class ToonFaceMaterial extends THREE.ShaderMaterial {
  public constructor() {
    super({
      vertexShader,
      fragmentShader,
      uniforms: {
        uNear: { value: new THREE.Color(PALETTE.cosmicCyan) },
        uFar: { value: new THREE.Color(PALETTE.cosmicViolet) },
        uMiddle: { value: new THREE.Color(PALETTE.cosmicBlue) },
        uShadow: { value: new THREE.Color(PALETTE.deepSpace) },
        uLit: { value: new THREE.Color(PALETTE.starlight) },
        uLightDirection: { value: new THREE.Vector3(-0.4, 0.7, 0.8).normalize() },
        uRadius: { value: 2 },
        uNearAlpha: { value: 0.16 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
    });
  }

  public setTime(time: number): void {
    const uniform = this.uniforms.uTime;
    if (uniform) uniform.value = time;
  }

  public setNearAlpha(alpha: number): void {
    const uniform = this.uniforms.uNearAlpha;
    if (uniform) uniform.value = Math.min(0.24, Math.max(0.04, alpha));
  }
}