import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { PALETTE } from '../../math/palette';
import fragmentShader from '../shaders/nprComposite.frag?raw';

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Combines beauty, depth/normal ink, fixed paper grain and a restrained vignette. */
export class NprCompositePass extends ShaderPass {
  public constructor(camera: THREE.PerspectiveCamera) {
    super({
      uniforms: {
        tDiffuse: { value: null },
        tNormal: { value: null },
        tDepth: { value: null },
        uInvResolution: { value: new THREE.Vector2(1, 1) },
        uCameraNear: { value: camera.near },
        uCameraFar: { value: camera.far },
        uGrainStrength: { value: 0.008 },
        uVignetteStrength: { value: 0.22 },
        uEdgeStrength: { value: 0 },
        uInk: { value: new THREE.Color(PALETTE.ink) },
      },
      vertexShader,
      fragmentShader,
    });
  }

  public setNormalDepth(target: THREE.WebGLRenderTarget): void {
    const normal = this.uniforms.tNormal;
    const depth = this.uniforms.tDepth;
    if (normal) normal.value = target.texture;
    if (depth) depth.value = target.depthTexture;
  }

  public setEdgeEnabled(enabled: boolean): void {
    const uniform = this.uniforms.uEdgeStrength;
    if (uniform) uniform.value = enabled ? 1 : 0;
  }

  public override setSize(width: number, height: number): void {
    const uniform = this.uniforms.uInvResolution;
    if (uniform?.value instanceof THREE.Vector2) {
      uniform.value.set(1 / Math.max(width, 1), 1 / Math.max(height, 1));
    }
  }

  public setGrainEnabled(enabled: boolean): void {
    const uniform = this.uniforms.uGrainStrength;
    if (uniform) uniform.value = enabled ? 0.008 : 0;
  }
}