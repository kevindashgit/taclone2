import type { BlockColor, GameConfig } from '../engine/types';

export const DEFAULT_GAME_CONFIG: GameConfig = {
  gridWidth: 6,
  gridHeight: 10,
  blockSize: 50,
  minMatchLength: 3,
  gravity: 1.0,
  animationDuration: 200,
  comboTimeout: 1000,
  fallDelay: 100
};

export const BLOCK_COLORS: BlockColor[] = [
  'red', 'blue', 'green', 'yellow', 'purple', 'orange'
];

export const COLOR_MAP = {
  red: '#E74C3C',
  blue: '#3498DB', 
  green: '#2ECC71',
  yellow: '#F1C40F',
  purple: '#9B59B6',
  orange: '#E67E22',
} as const;

export const THEME = {
  BACKGROUND: '#1A1A2E',
  BOARD_BACKGROUND: '#16213E',
  BORDER: '#0F3460',
  TEXT_PRIMARY: '#FFFFFF',
  TEXT_SECONDARY: '#BDC3C7',
  ACCENT: '#E74C3C'
} as const;

export const ANIMATIONS = {
  DRAG_SCALE: 1.1,
  DRAG_OPACITY: 0.8,
  PREVIEW_OPACITY: 0.3,
  DISPLACEMENT_OPACITY: 0.7,
  MATCH_SCALE: 1.3,
  FALL_DURATION: 200,
  MATCH_DURATION: 300,
  SPAWN_DURATION: 250,
  SHAKE_DURATION: 400
} as const;

export const PHYSICS = {
  GRAVITY: 0.8,
  TERMINAL_VELOCITY: 500,
  BOUNCE_DAMPING: 0.7,
  FRICTION: 0.95
} as const;

export const INPUT = {
  DOUBLE_TAP_THRESHOLD: 300,
  DRAG_THRESHOLD: 5,
  SWIPE_THRESHOLD: 50,
  SWIPE_VELOCITY_THRESHOLD: 200
} as const;

export const AUDIO = {
  MATCH_VOLUME: 0.7,
  FALL_VOLUME: 0.5,
  SWAP_VOLUME: 0.6,
  COMBO_VOLUME: 0.8,
  MASTER_VOLUME: 1.0
} as const;

export const PERFORMANCE = {
  MAX_PARTICLES: 100,
  PARTICLE_POOL_SIZE: 200,
  MAX_CONCURRENT_ANIMATIONS: 50,
  RENDER_BATCH_SIZE: 25,
  TARGET_FPS: 60
} as const;
