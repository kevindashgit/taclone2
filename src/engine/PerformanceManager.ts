import { PERFORMANCE } from '../utils/constants';

export class PerformanceManager {
  private frameCount: number = 0;
  private lastFrameTime: number = 0;
  private fps: number = 60;
  private deltaTime: number = 16.67;
  private fpsHistory: number[] = [];
  private isLowEndDevice: boolean = false;
  private particlePool: any[] = [];
  private activeAnimations: Set<string> = new Set();

  constructor() {
    this.detectDeviceCapability();
    this.initializeParticlePool();
  }

  private detectDeviceCapability(): void {
    const performanceNow = performance.now();
    let testIterations = 0;
    const maxIterations = 100000;
    
    while (testIterations < maxIterations && (performance.now() - performanceNow) < 10) {
      testIterations++;
    }
    
    this.isLowEndDevice = testIterations < maxIterations * 0.3;
  }

  private initializeParticlePool(): void {
    for (let i = 0; i < PERFORMANCE.PARTICLE_POOL_SIZE; i++) {
      this.particlePool.push({
        id: `particle_${i}`,
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 1,
        maxLife: 1,
        color: '#FFFFFF',
        size: 4
      });
    }
  }

  updateFrame(): void {
    const now = performance.now();
    
    if (this.lastFrameTime > 0) {
      this.deltaTime = now - this.lastFrameTime;
      this.fps = 1000 / this.deltaTime;
      
      this.fpsHistory.push(this.fps);
      if (this.fpsHistory.length > 60) {
        this.fpsHistory.shift();
      }
    }
    
    this.lastFrameTime = now;
    this.frameCount++;
  }

  getFPS(): number {
    return Math.round(this.fps);
  }

  getAverageFPS(): number {
    if (this.fpsHistory.length === 0) return 60;
    
    const sum = this.fpsHistory.reduce((acc, fps) => acc + fps, 0);
    return Math.round(sum / this.fpsHistory.length);
  }

  getDeltaTime(): number {
    return this.deltaTime;
  }

  isPerformanceLow(): boolean {
    return this.getAverageFPS() < PERFORMANCE.TARGET_FPS * 0.8;
  }

  shouldReduceEffects(): boolean {
    return this.isLowEndDevice || this.isPerformanceLow();
  }

  canAddAnimation(animationId: string): boolean {
    if (this.activeAnimations.has(animationId)) return true;
    
    if (this.activeAnimations.size >= PERFORMANCE.MAX_CONCURRENT_ANIMATIONS) {
      return false;
    }
    
    return true;
  }

  addAnimation(animationId: string): void {
    this.activeAnimations.add(animationId);
  }

  removeAnimation(animationId: string): void {
    this.activeAnimations.delete(animationId);
  }

  getActiveAnimationCount(): number {
    return this.activeAnimations.size;
  }

  getParticleFromPool(): any | null {
    const particle = this.particlePool.find(p => !p.active);
    if (particle) {
      particle.active = true;
      return particle;
    }
    return null;
  }

  returnParticleToPool(particle: any): void {
    particle.active = false;
    particle.life = 1;
  }

  getActiveParticleCount(): number {
    return this.particlePool.filter(p => p.active).length;
  }

  shouldLimitParticles(): boolean {
    return this.getActiveParticleCount() >= PERFORMANCE.MAX_PARTICLES || this.shouldReduceEffects();
  }

  getOptimizedAnimationDuration(baseDuration: number): number {
    if (this.shouldReduceEffects()) {
      return baseDuration * 0.7;
    }
    return baseDuration;
  }

  getOptimizedParticleCount(baseCount: number): number {
    if (this.shouldReduceEffects()) {
      return Math.max(1, Math.floor(baseCount * 0.5));
    }
    return baseCount;
  }

  getBatchSize(): number {
    if (this.shouldReduceEffects()) {
      return Math.max(10, PERFORMANCE.RENDER_BATCH_SIZE * 0.6);
    }
    return PERFORMANCE.RENDER_BATCH_SIZE;
  }

  shouldSkipFrame(): boolean {
    return this.fps < 30;
  }

  optimizeForLowEnd(): {
    reducedAnimations: boolean;
    reducedParticles: boolean;
    reducedEffects: boolean;
    batchSize: number;
  } {
    return {
      reducedAnimations: this.shouldReduceEffects(),
      reducedParticles: this.shouldLimitParticles(),
      reducedEffects: this.shouldReduceEffects(),
      batchSize: this.getBatchSize()
    };
  }

  getPerformanceReport(): {
    currentFPS: number;
    averageFPS: number;
    deltaTime: number;
    isLowEndDevice: boolean;
    activeAnimations: number;
    activeParticles: number;
    frameCount: number;
  } {
    return {
      currentFPS: this.getFPS(),
      averageFPS: this.getAverageFPS(),
      deltaTime: this.getDeltaTime(),
      isLowEndDevice: this.isLowEndDevice,
      activeAnimations: this.getActiveAnimationCount(),
      activeParticles: this.getActiveParticleCount(),
      frameCount: this.frameCount
    };
  }

  reset(): void {
    this.frameCount = 0;
    this.lastFrameTime = 0;
    this.fpsHistory = [];
    this.activeAnimations.clear();
    
    this.particlePool.forEach(particle => {
      particle.active = false;
      particle.life = 1;
    });
  }
}