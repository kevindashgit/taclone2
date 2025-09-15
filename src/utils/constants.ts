// src/utils/constants.ts
import type { BlockColor } from '../engine/types';

export const GAME_CONFIG = {
  GRID_WIDTH: 6,
  GRID_HEIGHT: 10,
  BLOCK_SIZE: 50,
  ANIMATION_DURATION: 200,
} as const;

export const BLOCK_COLORS: BlockColor[] = [
  'red', 'blue', 'green', 'yellow', 'purple', 'orange'
];

export const COLOR_MAP = {
  red: '#FF4444',
  blue: '#4444FF', 
  green: '#44FF44',
  yellow: '#FFFF44',
  purple: '#FF44FF',
  orange: '#FF8844',
} as const;

export const ANIMATIONS = {
  DRAG_SCALE: 1.1,
  DRAG_OPACITY: 0.8,
  PREVIEW_OPACITY: 0.3,
  DISPLACEMENT_OPACITY: 0.7,
} as const;
