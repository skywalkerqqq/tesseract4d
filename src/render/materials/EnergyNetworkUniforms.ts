import * as THREE from 'three';
import { PALETTE } from '../../math/palette';

export interface EnergyNetworkUniforms {
  readonly uTime: { value: number };
  readonly uNear: { value: THREE.Color };
  readonly uFar: { value: THREE.Color };
  readonly uPulse: { value: THREE.Color };
}

export function createEnergyNetworkUniforms(): EnergyNetworkUniforms {
  return {
    uTime: { value: 0 },
    uNear: { value: new THREE.Color(PALETTE.cosmicGold) },
    uFar: { value: new THREE.Color('#6C63FF') },
    uPulse: { value: new THREE.Color(PALETTE.starlight) },
  };
}

/** A shared phase basis keeps adjoining filaments and node glows in one network. */
export function energyPhaseForVertex(vertex: number): number {
  return vertex / 16;
}