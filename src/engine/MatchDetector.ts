import type { Block, GameConfig, MatchGroup, MatchType, MatchDirection } from './types';

export class MatchDetector {
  private config: GameConfig;

  constructor(config: GameConfig) {
    this.config = config;
  }

  findMatches(grid: Block[][]): MatchGroup[] {
    const matches: MatchGroup[] = [];
    const visited = new Set<string>();

    for (let row = 0; row < grid.length; row++) {
      for (let col = 0; col < grid[row].length; col++) {
        const block = grid[row][col];
        if (!block || visited.has(block.id) || block.isMatched) continue;

        const horizontalMatch = this.findHorizontalMatch(grid, row, col, visited);
        const verticalMatch = this.findVerticalMatch(grid, row, col, visited);

        if (horizontalMatch.length >= this.config.minMatchLength) {
          matches.push({
            blocks: horizontalMatch,
            type: 'horizontal',
            direction: 'horizontal'
          });
          horizontalMatch.forEach(b => visited.add(b.id));
        }

        if (verticalMatch.length >= this.config.minMatchLength) {
          matches.push({
            blocks: verticalMatch,
            type: 'vertical',
            direction: 'vertical'
          });
          verticalMatch.forEach(b => visited.add(b.id));
        }
      }
    }

    return matches;
  }

  private findHorizontalMatch(grid: Block[][], row: number, startCol: number, visited: Set<string>): Block[] {
    const block = grid[row][startCol];
    if (!block || visited.has(block.id)) return [];

    const match: Block[] = [block];
    const color = block.color;

    for (let col = startCol + 1; col < grid[row].length; col++) {
      const nextBlock = grid[row][col];
      if (!nextBlock || nextBlock.color !== color || visited.has(nextBlock.id)) break;
      match.push(nextBlock);
    }

    for (let col = startCol - 1; col >= 0; col--) {
      const prevBlock = grid[row][col];
      if (!prevBlock || prevBlock.color !== color || visited.has(prevBlock.id)) break;
      match.unshift(prevBlock);
    }

    return match;
  }

  private findVerticalMatch(grid: Block[][], startRow: number, col: number, visited: Set<string>): Block[] {
    const block = grid[startRow][col];
    if (!block || visited.has(block.id)) return [];

    const match: Block[] = [block];
    const color = block.color;

    for (let row = startRow + 1; row < grid.length; row++) {
      const nextBlock = grid[row][col];
      if (!nextBlock || nextBlock.color !== color || visited.has(nextBlock.id)) break;
      match.push(nextBlock);
    }

    for (let row = startRow - 1; row >= 0; row--) {
      const prevBlock = grid[row][col];
      if (!prevBlock || prevBlock.color !== color || visited.has(prevBlock.id)) break;
      match.unshift(prevBlock);
    }

    return match;
  }

  findPotentialMatches(grid: Block[][]): { row: number; col: number }[] {
    const potentials: { row: number; col: number }[] = [];

    for (let row = 0; row < grid.length; row++) {
      for (let col = 0; col < grid[row].length; col++) {
        if (this.wouldCreateMatch(grid, row, col)) {
          potentials.push({ row, col });
        }
      }
    }

    return potentials;
  }

  private wouldCreateMatch(grid: Block[][], row: number, col: number): boolean {
    const block = grid[row][col];
    if (!block) return false;

    const directions = [
      [-1, 0], [1, 0], [0, -1], [0, 1]
    ];

    for (const [dr, dc] of directions) {
      const newRow = row + dr;
      const newCol = col + dc;
      
      if (this.isValidPosition(grid, newRow, newCol)) {
        const tempGrid = this.createTempGrid(grid);
        [tempGrid[row][col], tempGrid[newRow][newCol]] = [tempGrid[newRow][newCol], tempGrid[row][col]];
        
        if (tempGrid[row][col]) tempGrid[row][col].row = row;
        if (tempGrid[row][col]) tempGrid[row][col].col = col;
        if (tempGrid[newRow][newCol]) tempGrid[newRow][newCol].row = newRow;
        if (tempGrid[newRow][newCol]) tempGrid[newRow][newCol].col = newCol;

        const matches = this.findMatches(tempGrid);
        if (matches.length > 0) return true;
      }
    }

    return false;
  }

  private isValidPosition(grid: Block[][], row: number, col: number): boolean {
    return row >= 0 && row < grid.length && col >= 0 && col < grid[0].length;
  }

  private createTempGrid(grid: Block[][]): Block[][] {
    return grid.map(row => row.map(block => block ? { ...block } : null));
  }
}