export interface Block {
  id: string;
  color: BlockColor;
  row: number;
  col: number;
  isMatched?: boolean;
  isFalling?: boolean;
  animationState?: BlockAnimationState;
  metadata?: BlockMetadata;
}

export type BlockColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';

export interface BlockMetadata {
  createdAt?: number;
  comboMultiplier?: number;
  special?: BlockSpecialType;
}

export type BlockSpecialType = 'bomb' | 'lightning' | 'rainbow' | 'skull';

export interface BlockAnimationState {
  isAnimating: boolean;
  animationType?: AnimationType;
  startTime?: number;
  duration?: number;
  startPosition?: Position;
  targetPosition?: Position;
  easeFunction?: EaseFunction;
}

export type AnimationType = 'move' | 'fall' | 'match' | 'clear' | 'spawn' | 'shake' | 'scale' | 'rotate';
export type EaseFunction = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'bounce' | 'elastic';

export interface Position {
  x: number;
  y: number;
}

export interface GridPosition {
  row: number;
  col: number;
}

export interface DragState {
  isDragging: boolean;
  draggedBlock: Block | null;
  startPosition: Position;
  currentPosition: Position;
  startGridPosition: GridPosition | null;
  targetGridPosition: GridPosition | null;
  previewDisplacements: DisplacementPreview[];
}

export interface DisplacementPreview {
  from: GridPosition;
  to: GridPosition;
  blockId: string;
}

export interface GameState {
  grid: Block[][];
  score: number;
  combo: number;
  level: number;
  gameStatus: GameStatus;
  dragState: DragState;
  animations: Map<string, BlockAnimationState>;
  matchedBlocks: Set<string>;
  fallingBlocks: Set<string>;
}

export type GameStatus = 'playing' | 'paused' | 'gameOver' | 'loading';

export interface MatchGroup {
  blocks: Block[];
  type: MatchType;
  direction: MatchDirection;
}

export type MatchType = 'horizontal' | 'vertical' | 'L-shape' | 'T-shape' | 'cross';
export type MatchDirection = 'horizontal' | 'vertical' | 'both';

export interface GameConfig {
  gridWidth: number;
  gridHeight: number;
  blockSize: number;
  minMatchLength: number;
  gravity: number;
  animationDuration: number;
  comboTimeout: number;
  fallDelay: number;
}

export interface InputEvent {
  type: InputEventType;
  position: Position;
  timestamp: number;
  blockId?: string;
}

export type InputEventType = 'tap' | 'dragStart' | 'dragMove' | 'dragEnd' | 'swipe';
  