import * as THREE from 'three';

/** Face-only normal/depth pre-pass. Lines and vertices stay on beauty layer 0. */
export class NormalDepthPass {
  public readonly target: THREE.WebGLRenderTarget;
  private readonly normalMaterial = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });

  public constructor() {
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    });
    const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    depth.format = THREE.DepthFormat;
    this.target.depthTexture = depth;
  }

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
  ): void {
    const previousOverride = scene.overrideMaterial;
    const previousBackground = scene.background;
    const previousLayerMask = camera.layers.mask;
    scene.overrideMaterial = this.normalMaterial;
    scene.background = null;
    camera.layers.set(1);
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, camera);
    camera.layers.mask = previousLayerMask;
    scene.overrideMaterial = previousOverride;
    scene.background = previousBackground;
    renderer.setRenderTarget(null);
  }

  public setSize(width: number, height: number): void {
    this.target.setSize(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
  }

  public dispose(): void {
    this.target.depthTexture?.dispose();
    this.target.dispose();
    this.normalMaterial.dispose();
  }
}