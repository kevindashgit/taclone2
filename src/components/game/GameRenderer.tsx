import React from 'react';
import { View, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import type { GameState, GameConfig } from '../../engine/types';
import { BlockRenderer } from './BlockRenderer';
import { EffectsRenderer } from './EffectsRenderer';
import { THEME } from '../../utils/constants';

interface GameRendererProps {
  gameState: GameState;
  config: GameConfig;
  boardWidth: number;
  boardHeight: number;
}

export const GameRenderer: React.FC<GameRendererProps> = ({
  gameState,
  config,
  boardWidth,
  boardHeight
}) => {
  return (
    <View style={[styles.container, { width: boardWidth, height: boardHeight }]}>
      <View style={styles.grid}>
        {gameState.grid.flat().map((block) => 
          block && (
            <BlockRenderer
              key={block.id}
              block={block}
              config={config}
              dragState={gameState.dragState}
              isAnimating={gameState.animations.has(block.id)}
              animationState={gameState.animations.get(block.id)}
            />
          )
        )}
      </View>
      
      <EffectsRenderer
        gameState={gameState}
        config={config}
        boardWidth={boardWidth}
        boardHeight={boardHeight}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: THEME.BOARD_BACKGROUND,
    position: 'relative',
    borderWidth: 3,
    borderColor: THEME.BORDER,
    borderRadius: 12,
    overflow: 'hidden'
  },
  grid: {
    position: 'relative',
    flex: 1
  }
});