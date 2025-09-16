import type { GameState, Block, GameConfig, Position, GridPosition } from './types';

export class PhysicsEngine {
  private config: GameConfig;
  private gravityAccumulator: number = 0;

  constructor(config: GameConfig) {
    this.config = config;
  }

  update(deltaTime: number, gameState: GameState): void {
    this.gravityAccumulator += deltaTime;
    
    if (this.gravityAccumulator >= this.config.fallDelay) {
      this.applyGravity(gameState);
      this.gravityAccumulator = 0;
    }

    this.updateFallingBlocks(deltaTime, gameState);
  }

  applyGravity(gameState: GameState): void {
    const { grid } = gameState;
    let hasChanges = false;

    for (let col = 0; col < this.config.gridWidth; col++) {
      const column = this.extractColumn(grid, col);
      const compactedColumn = this.compactColumn(column);
      
      if (this.columnChanged(column, compactedColumn)) {
        this.updateColumn(grid, col, compactedColumn, gameState);
        hasChanges = true;
      }
    }

    if (hasChanges) {
      this.resetComboIfNoMatches(gameState);
    }
  }

  private extractColumn(grid: Block[][], col: number): (Block | null)[] {
    const column: (Block | null)[] = [];
    for (let row = grid.length - 1; row >= 0; row--) {
      column.push(grid[row][col]);
    }
    return column;
  }

  private compactColumn(column: (Block | null)[]): (Block | null)[] {
    const nonNullBlocks = column.filter(block => block !== null);
    const nullCount = column.length - nonNullBlocks.length;
    const nulls = new Array(nullCount).fill(null);
    return [...nonNullBlocks, ...nulls];
  }

  private columnChanged(original: (Block | null)[], compacted: (Block | null)[]): boolean {
    for (let i = 0; i < original.length; i++) {
      const origId = original[i]?.id;
      const compId = compacted[i]?.id;
      if (origId !== compId) return true;
    }
    return false;
  }

  private updateColumn(
    grid: Block[][],
    col: number,
    compactedColumn: (Block | null)[],
    gameState: GameState
  ): void {
    for (let i = 0; i < compactedColumn.length; i++) {
      const row = grid.length - 1 - i;
      const block = compactedColumn[i];
      
      if (block) {
        const wasAtDifferentPosition = block.row !== row;
        block.row = row;
        block.col = col;
        
        if (wasAtDifferentPosition) {
          block.isFalling = true;
          gameState.fallingBlocks.add(block.id);
        }
      }
      
      grid[row][col] = block;
    }
  }

  private updateFallingBlocks(deltaTime: number, gameState: GameState): void {
    const completedFalls = new Set<string>();

    for (const blockId of gameState.fallingBlocks) {
      const block = this.findBlockById(gameState.grid, blockId);
      if (!block) {
        completedFalls.add(blockId);
        continue;
      }

      const animState = gameState.animations.get(blockId);
      if (!animState) {
        block.isFalling = false;
        completedFalls.add(blockId);
      }
    }

    completedFalls.forEach(id => {
      gameState.fallingBlocks.delete(id);
    });
  }

  private findBlockById(grid: Block[][], blockId: string): Block | null {
    for (let row = 0; row < grid.length; row++) {
      for (let col = 0; col < grid[row].length; col++) {
        const block = grid[row][col];
        if (block && block.id === blockId) {
          return block;
        }
      }
    }
    return null;
  }

  private resetComboIfNoMatches(gameState: GameState): void {
    setTimeout(() => {
      if (gameState.matchedBlocks.size === 0) {
        gameState.combo = 0;
      }
    }, this.config.comboTimeout);
  }

  swapBlocks(
    gameState: GameState,
    pos1: GridPosition,
    pos2: GridPosition
  ): boolean {
    const { grid } = gameState;
    
    if (!this.isValidSwap(grid, pos1, pos2)) {
      return false;
    }

    const block1 = grid[pos1.row][pos1.col];
    const block2 = grid[pos2.row][pos2.col];

    if (block1) {
      block1.row = pos2.row;
      block1.col = pos2.col;
    }
    if (block2) {
      block2.row = pos1.row;
      block2.col = pos1.col;
    }

    grid[pos1.row][pos1.col] = block2;
    grid[pos2.row][pos2.col] = block1;

    return true;
  }

  private isValidSwap(
    grid: Block[][],
    pos1: GridPosition,
    pos2: GridPosition
  ): boolean {
    const isPos1Valid = this.isValidPosition(grid, pos1);
    const isPos2Valid = this.isValidPosition(grid, pos2);
    const isAdjacent = this.areAdjacent(pos1, pos2);
    
    return isPos1Valid && isPos2Valid && isAdjacent;
  }

  private isValidPosition(grid: Block[][], pos: GridPosition): boolean {
    return pos.row >= 0 && 
           pos.row < grid.length && 
           pos.col >= 0 && 
           pos.col < grid[0].length;
  }

  private areAdjacent(pos1: GridPosition, pos2: GridPosition): boolean {
    const rowDiff = Math.abs(pos1.row - pos2.row);
    const colDiff = Math.abs(pos1.col - pos2.col);
    return (rowDiff === 1 && colDiff === 0) || (rowDiff === 0 && colDiff === 1);
  }
}