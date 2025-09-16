import React from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
  runOnJS
} from 'react-native-reanimated';
import type { GameState, GameConfig } from '../../engine/types';

interface EffectsRendererProps {
  gameState: GameState;
  config: GameConfig;
  boardWidth: number;
  boardHeight: number;
}

export const EffectsRenderer: React.FC<EffectsRendererProps> = ({
  gameState,
  config,
  boardWidth,
  boardHeight
}) => {
  return (
    <View style={[styles.container, { width: boardWidth, height: boardHeight }]}>
      <PreviewRenderer gameState={gameState} config={config} />
      <ParticleEffects gameState={gameState} config={config} />
      <ComboEffects gameState={gameState} config={config} />
    </View>
  );
};

const PreviewRenderer: React.FC<{
  gameState: GameState;
  config: GameConfig;
}> = ({ gameState, config }) => {
  const { dragState } = gameState;

  if (!dragState.isDragging || dragState.previewDisplacements.length === 0) {
    return null;
  }

  return (
    <>
      {dragState.previewDisplacements.map((displacement, index) => (
        <PreviewBlock
          key={`preview-${displacement.blockId}-${index}`}
          displacement={displacement}
          config={config}
          gameState={gameState}
        />
      ))}
    </>
  );
};

const PreviewBlock: React.FC<{
  displacement: any;
  config: GameConfig;
  gameState: GameState;
}> = ({ displacement, config, gameState }) => {
  const opacity = useSharedValue(0.5);

  React.useEffect(() => {
    opacity.value = withSpring(0.7, { damping: 15 });
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    left: displacement.to.col * config.blockSize,
    top: displacement.to.row * config.blockSize,
    width: config.blockSize,
    height: config.blockSize,
    opacity: opacity.value,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.6)'
  }));

  return <Animated.View style={animatedStyle} />;
};

const ParticleEffects: React.FC<{
  gameState: GameState;
  config: GameConfig;
}> = ({ gameState, config }) => {
  const [particles, setParticles] = React.useState<Array<{
    id: string;
    x: number;
    y: number;
    color: string;
    type: 'match' | 'combo' | 'fall';
  }>>([]);

  React.useEffect(() => {
    if (gameState.matchedBlocks.size > 0) {
      const newParticles: typeof particles = [];
      
      for (const blockId of gameState.matchedBlocks) {
        const block = findBlockById(gameState.grid, blockId);
        if (block) {
          for (let i = 0; i < 3; i++) {
            newParticles.push({
              id: `${blockId}-${i}`,
              x: block.col * config.blockSize + Math.random() * config.blockSize,
              y: block.row * config.blockSize + Math.random() * config.blockSize,
              color: block.color,
              type: 'match'
            });
          }
        }
      }
      
      setParticles(prev => [...prev, ...newParticles]);

      setTimeout(() => {
        setParticles(prev => prev.filter(p => !newParticles.some(np => np.id === p.id)));
      }, 1000);
    }
  }, [gameState.matchedBlocks.size]);

  return (
    <>
      {particles.map(particle => (
        <ParticleComponent
          key={particle.id}
          particle={particle}
          config={config}
        />
      ))}
    </>
  );
};

const ParticleComponent: React.FC<{
  particle: any;
  config: GameConfig;
}> = ({ particle, config }) => {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(1);
  const translateY = useSharedValue(0);

  React.useEffect(() => {
    scale.value = withSequence(
      withSpring(1.2, { damping: 10 }),
      withSpring(0.8, { damping: 15 })
    );
    
    opacity.value = withTiming(0, { duration: 1000 });
    translateY.value = withTiming(-50, { duration: 1000 });
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    left: particle.x,
    top: particle.y,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: particle.color,
    transform: [
      { scale: scale.value },
      { translateY: translateY.value }
    ],
    opacity: opacity.value
  }));

  return <Animated.View style={animatedStyle} />;
};

const ComboEffects: React.FC<{
  gameState: GameState;
  config: GameConfig;
}> = ({ gameState, config }) => {
  const [showCombo, setShowCombo] = React.useState(false);
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  React.useEffect(() => {
    if (gameState.combo > 1) {
      setShowCombo(true);
      scale.value = withSequence(
        withSpring(1.5, { damping: 8 }),
        withSpring(1, { damping: 12 })
      );
      opacity.value = withSequence(
        withTiming(1, { duration: 100 }),
        withTiming(0, { duration: 800 })
      );

      setTimeout(() => setShowCombo(false), 1000);
    }
  }, [gameState.combo]);

  const animatedStyle = useAnimatedStyle(() => ({
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [
      { translateX: -50 },
      { translateY: -25 },
      { scale: scale.value }
    ],
    opacity: opacity.value,
    zIndex: 100
  }));

  if (!showCombo) return null;

  return (
    <Animated.View style={animatedStyle}>
      <View style={styles.comboText}>
        {/* Combo text would go here */}
      </View>
    </Animated.View>
  );
};

function findBlockById(grid: any[][], blockId: string) {
  for (const row of grid) {
    for (const block of row) {
      if (block && block.id === blockId) {
        return block;
      }
    }
  }
  return null;
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    pointerEvents: 'none'
  },
  comboText: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    padding: 8,
    borderRadius: 8,
    alignItems: 'center'
  }
});