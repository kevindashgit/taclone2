// src/engine/types.ts
export interface Block {
    id: string;
    color: BlockColor;
    row: number;
    col: number;
    isMatched?: boolean;
    isFalling?: boolean;
  }
  
  export type BlockColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';
  
  export interface DragState {
    isDragging: boolean;
    draggedBlock: Block | null;
    startPosition: { x: number; y: number };
    currentPosition: { x: number; y: number };
    previewPosition: { row: number; col: number } | null;
  }
  
  export interface DisplacementPreview {
    from: number;
    to: number;
    row: number;
  }
  