// src/components/game/GameBoard.tsx
import React, { useState, useCallback } from 'react';
import { View, StyleSheet, Dimensions, Text } from 'react-native';
import { GestureHandlerRootView, Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming
} from 'react-native-reanimated';
// import { scheduleOptimized } from 'react-native-worklets';
import { runOnJS } from 'react-native-worklets';
import { GAME_CONFIG, COLOR_MAP, ANIMATIONS, BLOCK_COLORS } from '../../utils/constants';
import type { Block, DragState, DisplacementPreview } from '../../engine/types';

const { width: screenWidth } = Dimensions.get('window');
const BOARD_PADDING = 20;
const BOARD_WIDTH = Math.min(screenWidth - BOARD_PADDING * 2, GAME_CONFIG.GRID_WIDTH * GAME_CONFIG.BLOCK_SIZE);
const ACTUAL_BLOCK_SIZE = BOARD_WIDTH / GAME_CONFIG.GRID_WIDTH;

// Generate initial grid
const generateInitialGrid = (): (Block | null)[][] => {
  const grid: (Block | null)[][] = [];
  for (let row = 0; row < GAME_CONFIG.GRID_HEIGHT; row++) {
    const gridRow: (Block | null)[] = [];
    for (let col = 0; col < GAME_CONFIG.GRID_WIDTH; col++) {
      if (row < 2) {
        gridRow.push(null); // Empty top rows
      } else {
        gridRow.push({
          id: `${row}-${col}`,
          color: BLOCK_COLORS[Math.floor(Math.random() * BLOCK_COLORS.length)],
          row,
          col,
        });
      }
    }
    grid.push(gridRow);
  }
  return grid;
};

interface BlockComponentProps {
  block: Block;
  onDragUpdate: (translationX: number, block: Block) => void;
  onDragEnd: (block: Block) => void;
  isDragged: boolean;
  displacementInfo?: DisplacementPreview;
}

const BlockComponent: React.FC<BlockComponentProps> = ({
  block,
  onDragUpdate,
  onDragEnd,
  isDragged,
  displacementInfo,
}) => {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const panGesture = Gesture.Pan()
    .onBegin(() => {
      scale.value = withSpring(ANIMATIONS.DRAG_SCALE);
      opacity.value = withTiming(ANIMATIONS.DRAG_OPACITY);
    })
    .onUpdate((event) => {
      // Only allow horizontal movement
      translateX.value = event.translationX;
      translateY.value = 0; // Lock vertical movement
      
      runOnJS(onDragUpdate)(event.translationX, block);
    })
    .onEnd(() => {
      runOnJS(onDragEnd)(block);
      
      // Snap back to grid position
      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
      scale.value = withSpring(1);
      opacity.value = withTiming(1);
    });

  const animatedStyle = useAnimatedStyle(() => {
    let displacementOffset = 0;
    if (displacementInfo) {
      displacementOffset = (displacementInfo.to - displacementInfo.from) * ACTUAL_BLOCK_SIZE;
    }

    return {
      transform: [
        { translateX: translateX.value + displacementOffset },
        { translateY: translateY.value },
        { scale: scale.value },
      ],
      opacity: opacity.value * (displacementInfo ? ANIMATIONS.DISPLACEMENT_OPACITY : 1),
    };
  });

  if (isDragged) {
    // Return invisible placeholder for dragged block
    return <View style={styles.block} />;
  }

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={[styles.block, animatedStyle]}>
        <View style={[styles.blockInner, { backgroundColor: COLOR_MAP[block.color] }]}>
          <Text style={styles.blockText}>{block.color[0].toUpperCase()}</Text>
        </View>
      </Animated.View>
    </GestureDetector>
  );
};

const GameBoard: React.FC = () => {
  const [grid, setGrid] = useState(generateInitialGrid);
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    draggedBlock: null,
    startPosition: { x: 0, y: 0 },
    currentPosition: { x: 0, y: 0 },
    previewPosition: null,
  });

  // Shared values for the floating dragged block
  const draggedBlockX = useSharedValue(0);
  const draggedBlockY = useSharedValue(0);

  const calculateTargetColumn = useCallback((translationX: number, sourceBlock: Block) => {
    // Calculate how many columns we've moved
    const columnsMovedFloat = translationX / ACTUAL_BLOCK_SIZE;
    const columnsMoved = Math.round(columnsMovedFloat);
    
    const targetCol = sourceBlock.col + columnsMoved;
    
    // Clamp to grid bounds
    const clampedTargetCol = Math.max(0, Math.min(GAME_CONFIG.GRID_WIDTH - 1, targetCol));
    
    return clampedTargetCol;
  }, []);

  const calculateDisplacement = useCallback((sourceCol: number, targetCol: number, row: number): DisplacementPreview[] => {
    if (sourceCol === targetCol) return [];
    
    const displacement: DisplacementPreview[] = [];
    
    if (targetCol < sourceCol) {
      // Moving left - shift blocks right
      for (let col = sourceCol - 1; col >= targetCol; col--) {
        displacement.push({ from: col, to: col + 1, row });
      }
    } else {
      // Moving right - shift blocks left
      for (let col = sourceCol + 1; col <= targetCol; col++) {
        displacement.push({ from: col, to: col - 1, row });
      }
    }
    
    return displacement;
  }, []);

  const handleDragUpdate = useCallback((translationX: number, block: Block) => {
    if (!dragState.isDragging) {
      // Start dragging
      setDragState({
        isDragging: true,
        draggedBlock: block,
        startPosition: { x: 0, y: 0 },
        currentPosition: { x: translationX, y: 0 },
        previewPosition: null,
      });
    }
    
    const targetCol = calculateTargetColumn(translationX, block);
    
    setDragState(prev => ({
      ...prev,
      currentPosition: { x: translationX, y: 0 },
      previewPosition: { row: block.row, col: targetCol },
    }));

    // Update the floating block position
    draggedBlockX.value = block.col * ACTUAL_BLOCK_SIZE + translationX;
    draggedBlockY.value = block.row * ACTUAL_BLOCK_SIZE;
  }, [dragState.isDragging, calculateTargetColumn]);

  const handleDragEnd = useCallback((block: Block) => {
    if (!dragState.previewPosition) {
      setDragState({
        isDragging: false,
        draggedBlock: null,
        startPosition: { x: 0, y: 0 },
        currentPosition: { x: 0, y: 0 },
        previewPosition: null,
      });
      return;
    }

    const { previewPosition } = dragState;
    
    if (block.col !== previewPosition.col) {
      // Execute the move
      setGrid(prevGrid => {
        const newGrid = prevGrid.map(row => [...row]);
        const rowIndex = block.row;
        
        // Remove the dragged block
        newGrid[rowIndex][block.col] = null;
        
        // Calculate and apply displacement
        const displacement = calculateDisplacement(block.col, previewPosition.col, rowIndex);
        displacement.forEach(({ from, to }) => {
          if (newGrid[rowIndex][from]) {
            const movedBlock = newGrid[rowIndex][from]!;
            newGrid[rowIndex][to] = { ...movedBlock, col: to };
            newGrid[rowIndex][from] = null;
          }
        });
        
        // Place the dragged block in new position
        newGrid[rowIndex][previewPosition.col] = {
          ...block,
          col: previewPosition.col,
        };
        
        return newGrid;
      });
    }

    setDragState({
      isDragging: false,
      draggedBlock: null,
      startPosition: { x: 0, y: 0 },
      currentPosition: { x: 0, y: 0 },
      previewPosition: null,
    });
  }, [dragState, calculateDisplacement]);

  const getDisplacementPreview = (): DisplacementPreview[] => {
    if (!dragState.isDragging || !dragState.previewPosition || !dragState.draggedBlock) {
      return [];
    }
    
    const { draggedBlock, previewPosition } = dragState;
    if (draggedBlock.row !== previewPosition.row || draggedBlock.col === previewPosition.col) {
      return [];
    }
    
    return calculateDisplacement(draggedBlock.col, previewPosition.col, draggedBlock.row);
  };

  const displacementPreview = getDisplacementPreview();

  // Animated style for the floating dragged block
  const draggedBlockStyle = useAnimatedStyle(() => {
    return {
      position: 'absolute',
      left: draggedBlockX.value,
      top: draggedBlockY.value,
      width: ACTUAL_BLOCK_SIZE,
      height: ACTUAL_BLOCK_SIZE,
      transform: [{ scale: ANIMATIONS.DRAG_SCALE }],
      opacity: ANIMATIONS.DRAG_OPACITY,
      zIndex: 1000,
    };
  });

  return (
    <GestureHandlerRootView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Tetris Attack Clone</Text>
        <Text style={styles.subtitle}>Drag blocks horizontally to swap positions</Text>
      </View>
      
      <View style={styles.board}>
        {grid.map((row, rowIndex) =>
          row.map((block, colIndex) => {
            const isDragged = dragState.draggedBlock?.id === block?.id;
            const displacementInfo = displacementPreview.find(
              d => d.from === colIndex && d.row === rowIndex
            );

            return (
              <View
                key={`cell-${rowIndex}-${colIndex}`}
                style={[
                  styles.cell,
                  {
                    left: colIndex * ACTUAL_BLOCK_SIZE,
                    top: rowIndex * ACTUAL_BLOCK_SIZE,
                    width: ACTUAL_BLOCK_SIZE,
                    height: ACTUAL_BLOCK_SIZE,
                  },
                ]}>
                
                {block && (
                  <BlockComponent
                    block={block}
                    onDragUpdate={handleDragUpdate}
                    onDragEnd={handleDragEnd}
                    isDragged={isDragged}
                    displacementInfo={displacementInfo}
                  />
                )}
              </View>
            );
          })
        )}

        {/* Preview drop zone */}
        {dragState.isDragging && dragState.previewPosition && (
          <View
            style={[
              styles.previewZone,
              {
                left: dragState.previewPosition.col * ACTUAL_BLOCK_SIZE + 2,
                top: dragState.previewPosition.row * ACTUAL_BLOCK_SIZE + 2,
                width: ACTUAL_BLOCK_SIZE - 4,
                height: ACTUAL_BLOCK_SIZE - 4,
              },
            ]}
          />
        )}

        {/* Floating dragged block */}
        {dragState.isDragging && dragState.draggedBlock && (
          <Animated.View style={draggedBlockStyle}>
            <View style={[styles.blockInner, { backgroundColor: COLOR_MAP[dragState.draggedBlock.color] }]}>
              <Text style={styles.blockText}>
                {dragState.draggedBlock.color[0].toUpperCase()}
              </Text>
            </View>
          </Animated.View>
        )}
      </View>

      <View style={styles.instructions}>
        <Text style={styles.instructionText}>
          • Drag any colored block horizontally within its row
        </Text>
        <Text style={styles.instructionText}>
          • Watch other blocks shift to make room
        </Text>
        <Text style={styles.instructionText}>
          • White dashed border shows drop zone
        </Text>
      </View>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    paddingVertical: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#aaa',
    textAlign: 'center',
  },
  board: {
    width: BOARD_WIDTH,
    height: GAME_CONFIG.GRID_HEIGHT * ACTUAL_BLOCK_SIZE,
    backgroundColor: '#2a2a4e',
    position: 'relative',
    borderWidth: 3,
    borderColor: '#666',
    borderRadius: 8,
    alignSelf: 'center',
  },
  cell: {
    position: 'absolute',
    borderWidth: 0.5,
    borderColor: '#444',
  },
  block: {
    width: '100%',
    height: '100%',
  },
  blockInner: {
    flex: 1,
    margin: 2,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
  },
  blockText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: ACTUAL_BLOCK_SIZE * 0.25,
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  previewZone: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'white',
    borderStyle: 'dashed',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 6,
  },
  instructions: {
    marginTop: 30,
    paddingHorizontal: 20,
  },
  instructionText: {
    color: '#ccc',
    fontSize: 14,
    marginBottom: 4,
    textAlign: 'center',
  },
});

export default GameBoard;