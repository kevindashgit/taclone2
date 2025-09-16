import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  Extrapolation
} from 'react-native-reanimated';
import type { 
  Block, 
  GameConfig, 
  DragState, 
  BlockAnimationState, 
  Position 
} from '../../engine/types';
import { COLOR_MAP, ANIMATIONS } from '../../utils/constants';

interface BlockRendererProps {
  block: Block;
  config: GameConfig;
  dragState: DragState;
  isAnimating: boolean;
  animationState?: BlockAnimationState;
}

export const BlockRenderer: React.FC<BlockRendererProps> = ({
  block,
  config,
  dragState,
  isAnimating,
  animationState
}) => {
  const isDragged = dragState.draggedBlock?.id === block.id;
  
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const rotation = useSharedValue(0);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  const basePosition = useMemo((): Position => ({
    x: block.col * config.blockSize,
    y: block.row * config.blockSize
  }), [block.col, block.row, config.blockSize]);

  React.useEffect(() => {
    if (isDragged) {
      scale.value = withSpring(ANIMATIONS.DRAG_SCALE, { damping: 15 });
      opacity.value = withTiming(ANIMATIONS.DRAG_OPACITY);
      
      const dragOffset = {
        x: dragState.currentPosition.x - dragState.startPosition.x,
        y: 0
      };
      
      translateX.value = withSpring(dragOffset.x, { damping: 20 });
    } else {
      scale.value = withSpring(1);
      opacity.value = withTiming(1);
      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
    }
  }, [isDragged, dragState.currentPosition, dragState.startPosition]);

  React.useEffect(() => {
    if (isAnimating && animationState) {
      switch (animationState.animationType) {
        case 'match':
          scale.value = withSpring(ANIMATIONS.MATCH_SCALE, { damping: 12 });
          opacity.value = withTiming(0.3, { duration: ANIMATIONS.MATCH_DURATION });
          rotation.value = withSpring(Math.PI / 6, { damping: 15 });
          break;
        case 'fall':
          scale.value = withSpring(0.9, { damping: 10 });
          break;
        case 'spawn':
          scale.value = withSpring(1, { damping: 8 });
          opacity.value = withTiming(1, { duration: ANIMATIONS.SPAWN_DURATION });
          break;
        case 'shake':
          const shakeAnimation = () => {
            rotation.value = withSpring(0.1, { damping: 5 }, (finished) => {
              if (finished) {
                rotation.value = withSpring(-0.1, { damping: 5 }, (finished) => {
                  if (finished && isAnimating) {
                    shakeAnimation();
                  }
                });
              }
            });
          };
          shakeAnimation();
          break;
      }
    } else {
      scale.value = withSpring(1);
      opacity.value = withTiming(1);
      rotation.value = withSpring(0);
    }
  }, [isAnimating, animationState?.animationType]);

  const animatedStyle = useAnimatedStyle(() => {
    const shadowOpacity = interpolate(
      scale.value,
      [1, ANIMATIONS.DRAG_SCALE],
      [0.3, 0.6],
      Extrapolation.CLAMP
    );

    const shadowRadius = interpolate(
      scale.value,
      [1, ANIMATIONS.DRAG_SCALE],
      [3, 8],
      Extrapolation.CLAMP
    );

    return {
      position: 'absolute',
      left: basePosition.x,
      top: basePosition.y,
      width: config.blockSize,
      height: config.blockSize,
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { scale: scale.value },
        { rotate: `${rotation.value}rad` }
      ],
      opacity: opacity.value,
      zIndex: isDragged ? 1000 : 1,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity,
      shadowRadius,
      elevation: isDragged ? 10 : 2
    };
  });

  const getBlockIcon = (color: string): string => {
    const icons = {
      red: '❤️',
      blue: '💙',
      green: '💚',
      yellow: '💛',
      purple: '💜',
      orange: '🧡'
    };
    return icons[color as keyof typeof icons] || color[0].toUpperCase();
  };

  return (
    <Animated.View style={animatedStyle}>
      <View style={[styles.blockContainer, { backgroundColor: COLOR_MAP[block.color] }]}>
        <Text style={[styles.blockIcon, { fontSize: config.blockSize * 0.3 }]}>
          {getBlockIcon(block.color)}
        </Text>
        
        {block.metadata?.special && (
          <View style={styles.specialIndicator}>
            <Text style={styles.specialText}>⭐</Text>
          </View>
        )}
        
        {block.isMatched && (
          <View style={styles.matchOverlay}>
            <Text style={styles.matchText}>✨</Text>
          </View>
        )}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  blockContainer: {
    flex: 1,
    margin: 2,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)'
  },
  blockIcon: {
    color: 'white',
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2
  },
  specialIndicator: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  specialText: {
    fontSize: 10,
    fontWeight: 'bold'
  },
  matchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6
  },
  matchText: {
    fontSize: 20,
    fontWeight: 'bold'
  }
});