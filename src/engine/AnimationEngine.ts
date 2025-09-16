import type { 
  GameState, 
  Block, 
  GameConfig, 
  BlockAnimationState, 
  AnimationType,
  EaseFunction,
  Position 
} from './types';

export class AnimationEngine {
  private config: GameConfig;

  constructor(config: GameConfig) {
    this.config = config;
  }

  update(deltaTime: number, gameState: GameState): void {
    const completedAnimations: string[] = [];

    for (const [blockId, animState] of gameState.animations) {
      if (!animState.isAnimating) continue;

      const progress = this.updateAnimation(animState, deltaTime);
      
      if (progress >= 1.0) {
        this.completeAnimation(blockId, animState);
        completedAnimations.push(blockId);
      }
    }

    completedAnimations.forEach(id => {
      gameState.animations.delete(id);
    });
  }

  updateAnimation(animState: BlockAnimationState, deltaTime: number): number {
    if (!animState.startTime) {
      animState.startTime = performance.now();
    }

    const elapsed = performance.now() - animState.startTime;
    const progress = Math.min(elapsed / (animState.duration || this.config.animationDuration), 1.0);
    
    return progress;
  }

  startAnimation(
    block: Block,
    animationType: AnimationType,
    duration?: number,
    easeFunction?: EaseFunction,
    targetPosition?: Position
  ): void {
    const animState: BlockAnimationState = {
      isAnimating: true,
      animationType,
      startTime: performance.now(),
      duration: duration || this.config.animationDuration,
      easeFunction: easeFunction || 'easeOut',
      targetPosition
    };

    if (targetPosition) {
      animState.startPosition = {
        x: block.col * this.config.blockSize,
        y: block.row * this.config.blockSize
      };
    }

    block.animationState = animState;
  }

  startMatchAnimation(block: Block): void {
    this.startAnimation(block, 'match', 300, 'bounce');
  }

  startFallAnimation(block: Block, targetRow: number): void {
    const targetPosition: Position = {
      x: block.col * this.config.blockSize,
      y: targetRow * this.config.blockSize
    };
    
    this.startAnimation(block, 'fall', 200, 'easeIn', targetPosition);
  }

  startSwapAnimation(block: Block, targetCol: number): void {
    const targetPosition: Position = {
      x: targetCol * this.config.blockSize,
      y: block.row * this.config.blockSize
    };
    
    this.startAnimation(block, 'move', 150, 'easeInOut', targetPosition);
  }

  startSpawnAnimation(block: Block): void {
    this.startAnimation(block, 'spawn', 250, 'bounce');
  }

  startShakeAnimation(block: Block): void {
    this.startAnimation(block, 'shake', 400, 'elastic');
  }

  private completeAnimation(blockId: string, animState: BlockAnimationState): void {
    animState.isAnimating = false;
    
    switch (animState.animationType) {
      case 'fall':
      case 'move':
        break;
      case 'match':
        break;
      case 'spawn':
        break;
    }
  }

  interpolatePosition(animState: BlockAnimationState, progress: number): Position | null {
    if (!animState.startPosition || !animState.targetPosition) return null;

    const easedProgress = this.applyEasing(progress, animState.easeFunction || 'linear');
    
    return {
      x: this.lerp(animState.startPosition.x, animState.targetPosition.x, easedProgress),
      y: this.lerp(animState.startPosition.y, animState.targetPosition.y, easedProgress)
    };
  }

  private lerp(start: number, end: number, t: number): number {
    return start + (end - start) * t;
  }

  private applyEasing(t: number, easeFunction: EaseFunction): number {
    switch (easeFunction) {
      case 'linear':
        return t;
      case 'easeIn':
        return t * t;
      case 'easeOut':
        return 1 - (1 - t) * (1 - t);
      case 'easeInOut':
        return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      case 'bounce':
        return this.bounceOut(t);
      case 'elastic':
        return this.elasticOut(t);
      default:
        return t;
    }
  }

  private bounceOut(t: number): number {
    const n1 = 7.5625;
    const d1 = 2.75;

    if (t < 1 / d1) {
      return n1 * t * t;
    } else if (t < 2 / d1) {
      return n1 * (t -= 1.5 / d1) * t + 0.75;
    } else if (t < 2.5 / d1) {
      return n1 * (t -= 2.25 / d1) * t + 0.9375;
    } else {
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    }
  }

  private elasticOut(t: number): number {
    const c4 = (2 * Math.PI) / 3;
    return t === 0
      ? 0
      : t === 1
      ? 1
      : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  }

  getAnimatedScale(animState: BlockAnimationState, progress: number): number {
    switch (animState.animationType) {
      case 'match':
        return 1 + Math.sin(progress * Math.PI) * 0.3;
      case 'spawn':
        return this.applyEasing(progress, 'bounce');
      case 'shake':
        return 1 + Math.sin(progress * Math.PI * 8) * 0.1;
      default:
        return 1;
    }
  }

  getAnimatedRotation(animState: BlockAnimationState, progress: number): number {
    switch (animState.animationType) {
      case 'shake':
        return Math.sin(progress * Math.PI * 12) * 0.2;
      default:
        return 0;
    }
  }

  getAnimatedOpacity(animState: BlockAnimationState, progress: number): number {
    switch (animState.animationType) {
      case 'match':
        return 1 - progress * 0.7;
      case 'spawn':
        return progress;
      default:
        return 1;
    }
  }
}