import type { GameState, Block, GameConfig, MatchGroup, InputEvent } from './types';
import { MatchDetector } from './MatchDetector';
import { PhysicsEngine } from './PhysicsEngine';
import { AnimationEngine } from './AnimationEngine';
import { InputHandler } from './InputHandler';
import { GameStateManager } from './GameStateManager';

export class GameEngine {
  private gameState: GameState;
  private config: GameConfig;
  private matchDetector: MatchDetector;
  private physicsEngine: PhysicsEngine;
  private animationEngine: AnimationEngine;
  private inputHandler: InputHandler;
  private stateManager: GameStateManager;
  private lastUpdateTime: number = 0;

  constructor(config: GameConfig, initialState: GameState) {
    this.config = config;
    this.gameState = initialState;
    this.matchDetector = new MatchDetector(config);
    this.physicsEngine = new PhysicsEngine(config);
    this.animationEngine = new AnimationEngine(config);
    this.inputHandler = new InputHandler(config);
    this.stateManager = new GameStateManager();
  }

  update(deltaTime: number): void {
    if (this.gameState.gameStatus !== 'playing') return;

    this.animationEngine.update(deltaTime, this.gameState);
    this.physicsEngine.update(deltaTime, this.gameState);
    this.processMatches();
    this.updateAnimations(deltaTime);
  }

  handleInput(inputEvent: InputEvent): void {
    if (this.gameState.gameStatus !== 'playing') return;
    this.inputHandler.handleInput(inputEvent, this.gameState);
  }

  private processMatches(): void {
    const matches = this.matchDetector.findMatches(this.gameState.grid);
    if (matches.length > 0) {
      this.processMatchedBlocks(matches);
    }
  }

  private processMatchedBlocks(matches: MatchGroup[]): void {
    for (const match of matches) {
      for (const block of match.blocks) {
        this.gameState.matchedBlocks.add(block.id);
        block.isMatched = true;
        this.animationEngine.startMatchAnimation(block);
      }
    }
    this.updateScore(matches);
    this.scheduleBlockRemoval(matches);
  }

  private updateScore(matches: MatchGroup[]): void {
    let baseScore = 0;
    for (const match of matches) {
      baseScore += match.blocks.length * 10;
    }
    const comboMultiplier = Math.max(1, this.gameState.combo);
    this.gameState.score += baseScore * comboMultiplier;
    this.gameState.combo++;
  }

  private scheduleBlockRemoval(matches: MatchGroup[]): void {
    setTimeout(() => {
      this.removeMatchedBlocks(matches);
      this.physicsEngine.applyGravity(this.gameState);
    }, this.config.animationDuration);
  }

  private removeMatchedBlocks(matches: MatchGroup[]): void {
    for (const match of matches) {
      for (const block of match.blocks) {
        const { row, col } = block;
        if (this.gameState.grid[row] && this.gameState.grid[row][col]) {
          this.gameState.grid[row][col] = null as any;
        }
        this.gameState.matchedBlocks.delete(block.id);
      }
    }
  }

  private updateAnimations(deltaTime: number): void {
    for (const [blockId, animState] of this.gameState.animations) {
      if (!animState.isAnimating) continue;
      
      const progress = this.animationEngine.updateAnimation(animState, deltaTime);
      if (progress >= 1.0) {
        this.gameState.animations.delete(blockId);
      }
    }
  }

  getGameState(): GameState {
    return this.gameState;
  }

  pause(): void {
    this.gameState.gameStatus = 'paused';
  }

  resume(): void {
    this.gameState.gameStatus = 'playing';
  }

  reset(): void {
    this.gameState = this.stateManager.createInitialState(this.config);
  }
}