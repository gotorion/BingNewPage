import type { GradientId } from './types';

export interface GradientPreset {
  id: GradientId;
  name: string;
  css: string;
  /** 文字颜色：light 为白字，dark 为深色字。 */
  ink: 'light' | 'dark';
}

export const GRADIENTS: GradientPreset[] = [
  {
    id: 'mist',
    name: '晨雾',
    css: 'linear-gradient(135deg, #dfe9f5 0%, #f8f6f3 48%, #f3e3ed 100%)',
    ink: 'dark',
  },
  {
    id: 'meadow',
    name: '薄荷',
    css: 'linear-gradient(135deg, #d6f5e3 0%, #bfe8f4 48%, #dcd5f8 100%)',
    ink: 'dark',
  },
  {
    id: 'peach',
    name: '蜜桃',
    css: 'linear-gradient(135deg, #ffe3d5 0%, #ffd2dd 50%, #e4d6ff 100%)',
    ink: 'dark',
  },
  {
    id: 'ocean',
    name: '潮汐',
    css: 'linear-gradient(135deg, #123e5e 0%, #1d6a8a 45%, #49a5c4 100%)',
    ink: 'light',
  },
  {
    id: 'dusk',
    name: '暮色',
    css: 'linear-gradient(135deg, #2a1b4d 0%, #693a76 45%, #c7618b 100%)',
    ink: 'light',
  },
  {
    id: 'forest',
    name: '深林',
    css: 'linear-gradient(135deg, #0c2b2b 0%, #1f5147 55%, #6a8f6b 100%)',
    ink: 'light',
  },
];

export const FALLBACK_IMAGE_BACKGROUND =
  'linear-gradient(135deg, #172436 0%, #274d6e 48%, #5e88a8 100%)';

export function getGradient(id: string | undefined): GradientPreset | undefined {
  return GRADIENTS.find((gradient) => gradient.id === id);
}

export function isGradientId(value: unknown): value is GradientId {
  return typeof value === 'string' && GRADIENTS.some((gradient) => gradient.id === value);
}
