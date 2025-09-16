import type { GameState, GameConfig, Block, BlockColor, DragState } from './types';
import { BLOCK_COLORS } from '../utils/constants';

export class GameStateManager {
  createInitialState(config: GameConfig): GameState {
    const grid = this.generateInitialGrid(config);
    
    return {
      grid,
      score: 0,
      combo: 0,
      level: 1,
      gameStatus: 'playing',
      dragState: this.createEmptyDragState(),
      animations: new Map(),
      matchedBlocks: new Set(),
      fallingBlocks: new Set()
    };
  }

  private generateInitialGrid(config: GameConfig): Block[][] {
    const grid: Block[][] = [];
    
    for (let row = 0; row < config.gridHeight; row++) {
      const gridRow: Block[] = [];
      
      for (let col = 0; col < config.gridWidth; col++) {
        let color: BlockColor;
        let attempts = 0;
        const maxAttempts = 50;
        
        do {
          color = this.getRandomColor();
          attempts++;
        } while (
          attempts < maxAttempts && 
          this.wouldCreateInitialMatch(gridRow, grid, color, row, col)
        );

        const block: Block = {
          id: this.generateBlockId(row, col),
          color,
          row,
          col,
          metadata: {
            createdAt: Date.now()
          }
        };

        gridRow.push(block);
      }
      
      grid.push(gridRow);
    }
    
    return grid;
  }

  private wouldCreateInitialMatch(
    currentRow: Block[],
    grid: Block[][],
    color: BlockColor,
    row: number,
    col: number
  ): boolean {
    if (col >= 2) {
      const prev1 = currentRow[col - 1];
      const prev2 = currentRow[col - 2];
      if (prev1?.color === color && prev2?.color === color) {
        return true;
      }
    }

    if (row >= 2) {
      const prev1 = grid[row - 1]?.[col];
      const prev2 = grid[row - 2]?.[col];
      if (prev1?.color === color && prev2?.color === color) {
        return true;
      }
    }

    return false;
  }

  private getRandomColor(): BlockColor {
    return BLOCK_COLORS[Math.floor(Math.random() * BLOCK_COLORS.length)];
  }

  private generateBlockId(row: number, col: number): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 7);
    return `block_${row}_${col}_${timestamp}_${random}`;
  }

  private createEmptyDragState(): DragState {
    return {
      isDragging: false,
      draggedBlock: null,
      startPosition: { x: 0, y: 0 },
      currentPosition: { x: 0, y: 0 },
      startGridPosition: null,
      targetGridPosition: null,
      previewDisplacements: []
    };
  }

  cloneGameState(state: GameState): GameState {
    return {
      grid: this.cloneGrid(state.grid),
      score: state.score,
      combo: state.combo,
      level: state.level,
      gameStatus: state.gameStatus,
      dragState: this.cloneDragState(state.dragState),
      animations: new Map(state.animations),
      matchedBlocks: new Set(state.matchedBlocks),
      fallingBlocks: new Set(state.fallingBlocks)
    };
  }

  private cloneGrid(grid: Block[][]): Block[][] {
    return grid.map(row => 
      row.map(block => block ? { ...block } : null)
    );
  }

  private cloneDragState(dragState: DragState): DragState {
    return {
      isDragging: dragState.isDragging,
      draggedBlock: dragState.draggedBlock ? { ...dragState.draggedBlock } : null,
      startPosition: { ...dragState.startPosition },
      currentPosition: { ...dragState.currentPosition },
      startGridPosition: dragState.startGridPosition ? { ...dragState.startGridPosition } : null,
      targetGridPosition: dragState.targetGridPosition ? { ...dragState.targetGridPosition } : null,
      previewDisplacements: dragState.previewDisplacements.map(d => ({ ...d }))
    };
  }

  validateGameState(state: GameState): boolean {
    if (!state.grid || !Array.isArray(state.grid)) return false;
    
    for (const row of state.grid) {
      if (!Array.isArray(row)) return false;
      
      for (const block of row) {
        if (block && !this.isValidBlock(block)) return false;
      }
    }

    return true;
  }

  private isValidBlock(block: Block): boolean {
    return (
      typeof block.id === 'string' &&
      typeof block.color === 'string' &&
      typeof block.row === 'number' &&
      typeof block.col === 'number' &&
      BLOCK_COLORS.includes(block.color as BlockColor)
    );
  }

  serializeGameState(state: GameState): string {
    const serializable = {
      grid: state.grid,
      score: state.score,
      combo: state.combo,
      level: state.level,
      gameStatus: state.gameStatus
    };
    
    return JSON.stringify(serializable);
  }

  deserializeGameState(serialized: string, config: GameConfig): GameState | null {
    try {
      const data = JSON.parse(serialized);
      
      const state: GameState = {
        grid: data.grid || this.generateInitialGrid(config),
        score: data.score || 0,
        combo: data.combo || 0,
        level: data.level || 1,
        gameStatus: data.gameStatus || 'playing',
        dragState: this.createEmptyDragState(),
        animations: new Map(),
        matchedBlocks: new Set(),
        fallingBlocks: new Set()
      };

      return this.validateGameState(state) ? state : null;
    } catch (error) {
      console.error('Failed to deserialize game state:', error);
      return null;
    }
  }
}