import * as THREE from 'three';
import { mulberry32 } from '../../math/rotor';


function hash3(x: number, y: number, z: number): number {
  let hash = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967295;
}

function fade(value: number): number {
  return value * value * (3 - 2 * value);
}

function noise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);
  const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
  const x00 = mix(hash3(ix, iy, iz), hash3(ix + 1, iy, iz), fx);
  const x10 = mix(hash3(ix, iy + 1, iz), hash3(ix + 1, iy + 1, iz), fx);
  const x01 = mix(hash3(ix, iy, iz + 1), hash3(ix + 1, iy, iz + 1), fx);
  const x11 = mix(hash3(ix, iy + 1, iz + 1), hash3(ix + 1, iy + 1, iz + 1), fx);
  return mix(mix(x00, x10, fy), mix(x01, x11, fy), fz);
}

function fbm(x: number, y: number, z: number, octaves: number): number {
  let value = 0;
  let amplitude = 0.5;
  let normalization = 0;
  let frequency = 1;
  for (let octave = 0; octave < octaves; octave += 1) {
    value += noise3(x * frequency, y * frequency, z * frequency) * amplitude;
    normalization += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return value / normalization;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Creates a seamless, deterministic equirectangular deep-space texture locally. */
export function createNebulaTexture(width = 1024, height = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('无法创建程序化星云画布');
  const image = context.createImageData(width, height);

  for (let y = 0; y < height; y += 1) {
    const latitude = (y / (height - 1) - 0.5) * Math.PI;
    const cosLatitude = Math.cos(latitude);
    for (let x = 0; x < width; x += 1) {
      const longitude = (x / width - 0.5) * Math.PI * 2;
      const dx = cosLatitude * Math.cos(longitude);
      const dy = Math.sin(latitude);
      const dz = cosLatitude * Math.sin(longitude);
      const warp = fbm(dx * 1.45 + 7.1, dy * 1.45 - 3.8, dz * 1.45 + 2.6, 4);
      const cloud = fbm(
        dx * 3.1 + (warp - 0.5) * 1.8,
        dy * 3.1 - (warp - 0.5) * 1.2,
        dz * 3.1 + (warp - 0.5) * 1.5,
        5,
      );
      const detail = fbm(dx * 14.5 + warp * 2.1, dy * 14.5, dz * 14.5 - warp, 3);
      const dustNoise = fbm(dx * 7.4 - warp * 2.2, dy * 7.4 + 5.3, dz * 7.4, 3);
      const warpedLatitude = dy + (warp - 0.5) * 0.5;
      const envelope = 0.25 + 0.75 * Math.exp(-warpedLatitude * warpedLatitude * 1.6);
      const density = smoothstep(0.36, 0.78, cloud) * envelope * 1.35;
      const dustLane = smoothstep(0.5, 0.7, dustNoise) * density * 0.65;
      const filamentMask = Math.pow(1 - Math.abs(detail * 2 - 1), 6);
      const structuredDensity = density * (0.28 + filamentMask * 0.72);
      const filaments = Math.pow(1 - Math.abs(detail * 2 - 1), 12) * structuredDensity;
      const tealMix = smoothstep(0.28, 0.74, warp);
      const violetMix = smoothstep(0.55, 0.82, cloud) * 0.35;
      const nebulaR = (42 * (1 - tealMix) + 10 * tealMix) * (1 - violetMix) + 68 * violetMix;
      const nebulaG = (22 * (1 - tealMix) + 52 * tealMix) * (1 - violetMix);
      const nebulaB = (78 * (1 - tealMix) + 92 * tealMix) * (1 - violetMix) + 54 * violetMix;
      const brightness = Math.pow(structuredDensity, 1.3) * 1.35 * (1 - dustLane);
      const offset = (y * width + x) * 4;
      image.data[offset] = 2 + nebulaR * brightness + filaments * 4;
      image.data[offset + 1] = 4 + nebulaG * brightness + filaments * 6;
      image.data[offset + 2] = 12 + nebulaB * brightness + filaments * 10;
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);

  const random = mulberry32(0x5a17f13d);
  for (let index = 0; index < 11000; index += 1) {
    const x = random() * width;
    const y = random() * height;
    const brightness = 0.04 + Math.pow(random(), 4) * 0.3;
    context.fillStyle = random() > 0.92
      ? `rgba(246,213,154,${brightness})`
      : `rgba(190,225,255,${brightness})`;
    context.beginPath();
    context.arc(x, y, 0.25 + random() * 0.35, 0, Math.PI * 2);
    context.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);

  texture.name = '程序化深空星云';
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  return texture;
}