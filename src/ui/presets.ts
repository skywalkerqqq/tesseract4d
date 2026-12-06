import type { PresetName } from '../math/rotor';

export interface PresetDescriptor {
  readonly name: PresetName;
  readonly label: string;
  readonly shortcut: string;
  readonly detail: string;
}

export const PRESETS: readonly PresetDescriptor[] = [
  { name: 'simple', label: '单平面 XW', shortcut: '1', detail: 'XW 35° · 单平面旋转' },
  { name: 'double', label: '双平面 XW+YZ', shortcut: '2', detail: '主角度 30° / 18° · 双旋转' },
  { name: 'isoclinic', label: '等倾旋转', shortcut: '3', detail: '主角度均为 30°' },
  { name: 'random', label: '随机 SO(4)', shortcut: '4', detail: '哈尔均匀 · 固定种子 0x4d344e50' },
];