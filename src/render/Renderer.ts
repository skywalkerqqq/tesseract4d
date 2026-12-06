import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { PALETTE } from '../math/palette';
import { NormalDepthPass } from './post/NormalDepthPass';
import { NprCompositePass } from './post/NprCompositePass';
import { CosmicBackground } from './CosmicBackground';

export interface RenderStatistics {
  readonly drawCalls: number;
  readonly triangles: number;
  readonly qualityLevel: number;
  readonly pixelRatio: number;
  readonly renderCount: number;
  readonly cameraPosition: number[];
  readonly cameraTarget: number[];
}

export function isWebGL2Available(): boolean {
  const canvas = document.createElement('canvas');
  return canvas.getContext('webgl2') !== null;
}

export class Renderer {
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  public readonly renderer: THREE.WebGLRenderer;
  public readonly controls: OrbitControls;
  private readonly composer: EffectComposer;
  private readonly renderPass: RenderPass;
  private readonly normalDepthPass = new NormalDepthPass();
  private readonly compositePass: NprCompositePass;
  private readonly outputPass = new OutputPass();
  private width = 1;
  private height = 1;
  private basePixelRatio = 1;
  private qualityLevel = 0;
  private readonly frameTimes = new Float32Array(120);
  private frameTimeCursor = 0;
  private fastWindows = 0;
  private adaptiveEnabled: boolean;
  private outlinesEnabled = false;
  private readonly background = new CosmicBackground();
  private renderedFrames = 0;
  private cameraFitted = false;
  private previousAspect = 1;
  private readonly cameraOffset = new THREE.Vector3();

  public constructor(canvas: HTMLCanvasElement, adaptive = true) {
    this.adaptiveEnabled = adaptive;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = false;
    this.renderer.info.autoReset = false;
    this.scene.background = new THREE.Color(PALETTE.void);
    this.scene.add(this.background.group);
    this.camera.position.set(0, 0, 9);
    this.camera.lookAt(0, 0, 0);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = false;
    this.controls.enablePan = true;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 50;
    this.controls.saveState();

    // renderTarget2 is the RenderPass beauty target (4× MSAA); the full-screen
    // composite write target needs no multisampling.
    const target = new THREE.WebGLRenderTarget(1, 1, { samples: 0 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.renderTarget2.samples = 4;
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.compositePass = new NprCompositePass(this.camera);
    this.compositePass.setNormalDepth(this.normalDepthPass.target);
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.compositePass);
    this.composer.addPass(this.outputPass);
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    const mobile = window.matchMedia('(pointer: coarse)').matches;
    this.basePixelRatio = Math.min(window.devicePixelRatio, mobile ? 1.5 : 2);
    this.applyQuality();
    this.background.setPixelRatio(this.renderer.getPixelRatio());
    const aspect = this.width / this.height;
    const previousFit = 8.2 * Math.max(1, 0.78 / this.previousAspect);
    const nextFit = 8.2 * Math.max(1, 0.78 / aspect);
    if (!this.cameraFitted) {
      this.camera.position.set(nextFit * 0.18, nextFit * 0.1, nextFit * 0.975);
      this.camera.lookAt(this.controls.target);
    } else if (Math.abs(aspect - this.previousAspect) > 1e-9) {
      this.cameraOffset.copy(this.camera.position).sub(this.controls.target);
      this.cameraOffset.multiplyScalar(nextFit / previousFit);
      this.camera.position.copy(this.controls.target).add(this.cameraOffset);
      this.camera.lookAt(this.controls.target);
    }
    this.cameraFitted = true;
    this.previousAspect = aspect;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  private applyQuality(): void {
    const cap = this.qualityLevel === 0 ? this.basePixelRatio : this.qualityLevel === 1 ? 1.5 : 1;
    const pixelRatio = Math.min(this.basePixelRatio, cap);
    const postScale = this.qualityLevel === 2 ? 0.75 : 1;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.composer.setPixelRatio(pixelRatio * postScale);
    this.composer.setSize(this.width, this.height);
    this.normalDepthPass.setSize(this.width * pixelRatio * postScale, this.height * pixelRatio * postScale);
    this.compositePass.setSize(this.width * pixelRatio * postScale, this.height * pixelRatio * postScale);
    this.compositePass.setGrainEnabled(this.qualityLevel === 0);
  }

  public setOutlinesEnabled(enabled: boolean): void {
    this.outlinesEnabled = enabled;
    this.compositePass.setEdgeEnabled(enabled);
  }

  public render(time = 0): void {
    this.renderedFrames += 1;
    this.renderer.info.reset();
    this.background.update(time);
    if (this.outlinesEnabled) this.normalDepthPass.render(this.renderer, this.scene, this.camera);
    this.composer.render();
  }

  /** Called with real frame time; test mode leaves quality fixed for visual comparisons. */
  public recordFrameTime(milliseconds: number): void {
    if (!this.adaptiveEnabled || !Number.isFinite(milliseconds)) return;
    this.frameTimes[this.frameTimeCursor] = milliseconds;
    this.frameTimeCursor += 1;
    if (this.frameTimeCursor < this.frameTimes.length) return;
    this.frameTimeCursor = 0;
    const sorted = Array.from(this.frameTimes).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
    if (median > 20) {
      this.qualityLevel = Math.min(2, this.qualityLevel + 1);
      this.fastWindows = 0;
      this.applyQuality();
    } else if (median < 14 && this.qualityLevel > 0) {
      this.fastWindows += 1;
      if (this.fastWindows >= 3) {
        this.qualityLevel -= 1;
        this.fastWindows = 0;
        this.applyQuality();
      }
    } else {
      this.fastWindows = 0;
    }
  }

  public resetCamera(): void {
    this.controls.reset();
    this.cameraFitted = false;
    this.resize(this.width, this.height);
  }

  public statistics(): RenderStatistics {
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      qualityLevel: this.qualityLevel,
      pixelRatio: this.renderer.getPixelRatio(),
      renderCount: this.renderedFrames,
      cameraPosition: this.camera.position.toArray(),
      cameraTarget: this.controls.target.toArray(),
    };
  }

  public dispose(): void {
    this.controls.dispose();
    this.renderPass.dispose();
    this.compositePass.dispose();
    this.outputPass.dispose();
    this.normalDepthPass.dispose();
    this.composer.dispose();
    this.background.dispose();
    this.renderer.dispose();
    this.scene.clear();
  }
}