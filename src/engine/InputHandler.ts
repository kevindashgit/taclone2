import type { 
  GameState, 
  GameConfig, 
  InputEvent, 
  Position, 
  GridPosition,
  DragState 
} from './types';

export class InputHandler {
  private config: GameConfig;
  private lastTapTime: number = 0;
  private doubleTapThreshold: number = 300;

  constructor(config: GameConfig) {
    this.config = config;
  }

  handleInput(inputEvent: InputEvent, gameState: GameState): void {
    switch (inputEvent.type) {
      case 'tap':
        this.handleTap(inputEvent, gameState);
        break;
      case 'dragStart':
        this.handleDragStart(inputEvent, gameState);
        break;
      case 'dragMove':
        this.handleDragMove(inputEvent, gameState);
        break;
      case 'dragEnd':
        this.handleDragEnd(inputEvent, gameState);
        break;
      case 'swipe':
        this.handleSwipe(inputEvent, gameState);
        break;
    }
  }

  private handleTap(inputEvent: InputEvent, gameState: GameState): void {
    const gridPos = this.screenToGrid(inputEvent.position);
    if (!this.isValidGridPosition(gridPos)) return;

    const block = gameState.grid[gridPos.row][gridPos.col];
    if (!block) return;

    const isDoubleTap = inputEvent.timestamp - this.lastTapTime < this.doubleTapThreshold;
    this.lastTapTime = inputEvent.timestamp;

    if (isDoubleTap) {
      this.handleDoubleTap(block, gameState);
    } else {
      this.handleSingleTap(block, gameState);
    }
  }

  private handleSingleTap(block: any, gameState: GameState): void {
  }

  private handleDoubleTap(block: any, gameState: GameState): void {
  }

  private handleDragStart(inputEvent: InputEvent, gameState: GameState): void {
    const gridPos = this.screenToGrid(inputEvent.position);
    if (!this.isValidGridPosition(gridPos)) return;

    const block = gameState.grid[gridPos.row][gridPos.col];
    if (!block || block.isMatched || block.isFalling) return;

    gameState.dragState = {
      isDragging: true,
      draggedBlock: block,
      startPosition: inputEvent.position,
      currentPosition: inputEvent.position,
      startGridPosition: gridPos,
      targetGridPosition: gridPos,
      previewDisplacements: []
    };
  }

  private handleDragMove(inputEvent: InputEvent, gameState: GameState): void {
    if (!gameState.dragState.isDragging) return;

    gameState.dragState.currentPosition = inputEvent.position;
    
    const targetGridPos = this.screenToGrid(inputEvent.position);
    if (!this.isValidGridPosition(targetGridPos)) return;

    if (this.isAdjacentToStart(targetGridPos, gameState.dragState.startGridPosition!)) {
      this.updateDragPreview(targetGridPos, gameState);
    }
  }

  private handleDragEnd(inputEvent: InputEvent, gameState: GameState): void {
    if (!gameState.dragState.isDragging) return;

    const targetGridPos = this.screenToGrid(inputEvent.position);
    
    if (this.isValidGridPosition(targetGridPos) && 
        this.isAdjacentToStart(targetGridPos, gameState.dragState.startGridPosition!)) {
      this.performSwap(gameState.dragState.startGridPosition!, targetGridPos, gameState);
    }

    this.resetDragState(gameState);
  }

  private handleSwipe(inputEvent: InputEvent, gameState: GameState): void {
  }

  private updateDragPreview(targetGridPos: GridPosition, gameState: GameState): void {
    const { startGridPosition } = gameState.dragState;
    if (!startGridPosition) return;

    if (this.gridPositionsEqual(targetGridPos, startGridPosition)) {
      gameState.dragState.previewDisplacements = [];
      return;
    }

    gameState.dragState.targetGridPosition = targetGridPos;
    
    const isHorizontalDrag = startGridPosition.row === targetGridPos.row;
    if (isHorizontalDrag) {
      this.calculateHorizontalDisplacements(startGridPosition, targetGridPos, gameState);
    }
  }

  private calculateHorizontalDisplacements(
    start: GridPosition,
    target: GridPosition,
    gameState: GameState
  ): void {
    const displacements = [];
    const direction = target.col > start.col ? 1 : -1;
    const steps = Math.abs(target.col - start.col);

    for (let i = 1; i <= steps; i++) {
      const currentCol = start.col + (direction * i);
      const block = gameState.grid[start.row][currentCol];
      
      if (block) {
        displacements.push({
          from: { row: start.row, col: currentCol },
          to: { row: start.row, col: currentCol - direction },
          blockId: block.id
        });
      }
    }

    gameState.dragState.previewDisplacements = displacements;
  }

  private performSwap(
    startPos: GridPosition, 
    targetPos: GridPosition, 
    gameState: GameState
  ): void {
    const { grid } = gameState;
    
    if (startPos.row !== targetPos.row) return;

    const direction = targetPos.col > startPos.col ? 1 : -1;
    const draggedBlock = grid[startPos.row][startPos.col];
    
    if (!draggedBlock) return;

    for (let col = startPos.col; col !== targetPos.col; col += direction) {
      const nextCol = col + direction;
      const currentBlock = grid[startPos.row][col];
      const nextBlock = grid[startPos.row][nextCol];
      
      if (currentBlock) currentBlock.col = nextCol;
      if (nextBlock) nextBlock.col = col;
      
      grid[startPos.row][col] = nextBlock;
      grid[startPos.row][nextCol] = currentBlock;
    }
  }

  private resetDragState(gameState: GameState): void {
    gameState.dragState = {
      isDragging: false,
      draggedBlock: null,
      startPosition: { x: 0, y: 0 },
      currentPosition: { x: 0, y: 0 },
      startGridPosition: null,
      targetGridPosition: null,
      previewDisplacements: []
    };
  }

  private screenToGrid(position: Position): GridPosition {
    const row = Math.floor(position.y / this.config.blockSize);
    const col = Math.floor(position.x / this.config.blockSize);
    return { row, col };
  }

  private gridToScreen(gridPos: GridPosition): Position {
    return {
      x: gridPos.col * this.config.blockSize,
      y: gridPos.row * this.config.blockSize
    };
  }

  private isValidGridPosition(pos: GridPosition): boolean {
    return pos.row >= 0 && 
           pos.row < this.config.gridHeight && 
           pos.col >= 0 && 
           pos.col < this.config.gridWidth;
  }

  private isAdjacentToStart(pos: GridPosition, start: GridPosition): boolean {
    const rowDiff = Math.abs(pos.row - start.row);
    const colDiff = Math.abs(pos.col - start.col);
    return (rowDiff === 0 && colDiff <= 3) || (rowDiff <= 1 && colDiff === 0);
  }

  private gridPositionsEqual(pos1: GridPosition, pos2: GridPosition): boolean {
    return pos1.row === pos2.row && pos1.col === pos2.col;
  }
}