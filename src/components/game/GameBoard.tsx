// src/components/game/GameBoard.tsx
import React, { useEffect, useMemo, useRef, useState, useCallback, useReducer } from 'react';
import { View, StyleSheet, Dimensions, Text } from 'react-native';
import { GestureHandlerRootView, Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, runOnJS } from 'react-native-reanimated';
import { DEFAULT_GAME_CONFIG as GAME_CONFIG, COLOR_MAP, BLOCK_COLORS } from '../../utils/constants';
import type { Block } from '../../engine/types';

const { width: screenWidth } = Dimensions.get('window');
const BOARD_PADDING = 20;
const BOARD_WIDTH = Math.min(screenWidth - BOARD_PADDING * 2, GAME_CONFIG.gridWidth * GAME_CONFIG.blockSize);
const ACTUAL_BLOCK_SIZE = BOARD_WIDTH / GAME_CONFIG.gridWidth;

// Generate initial grid
const generateInitialGrid = (): Block[][] => {
  const grid: Block[][] = [];
  for (let row = 0; row < GAME_CONFIG.gridHeight; row++) {
    const gridRow: Block[] = [];
    for (let col = 0; col < GAME_CONFIG.gridWidth; col++) {
      gridRow.push({
        id: `${row}-${col}-${Math.random().toString(36).slice(2, 7)}`,
        color: BLOCK_COLORS[Math.floor(Math.random() * BLOCK_COLORS.length)],
        row,
        col,
      });
    }
    grid.push(gridRow);
  }
  return grid;
};

const GameBoard: React.FC = () => {
  // Separate visual state from logical state
  const stableGridRef = useRef<Block[][]>(generateInitialGrid());
  const [visualGrid, setVisualGrid] = useState<Block[][]>(() => 
    stableGridRef.current.map(row => row.map(block => ({ ...block })))
  );
  
  const dragStateRef = useRef({
    isDragging: false,
    draggedKey: null as string | null,
    dragRow: -1,
    dragCol: -1,
  });

  // UI state for rendering
  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Shared values for gesture tracking
  const dragRowSV = useSharedValue(-1);
  const dragColSV = useSharedValue(-1);
  const lastSwapColSV = useSharedValue(-1);
  const fingerX = useSharedValue(0);
  const fingerY = useSharedValue(0);
  const isDragging = useSharedValue(false);

  // Queue for visual updates to apply after gesture ends
  const visualUpdateQueue = useRef<(() => void)[]>([]);

  // Stable callback that swaps in logical grid but queues visual updates
  const swapCellsJS = useCallback((fromRow: number, fromCol: number, toRow: number, toCol: number) => {
    console.log('🔄 LOGICAL SWAP:', fromRow, fromCol, '→', toRow, toCol);
    
    if (fromRow === toRow && fromCol === toCol) {
      console.log('⚠️ Same position, skipping swap');
      return;
    }
    
    if (fromRow !== toRow) {
      console.log('⚠️ Row mismatch, skipping swap');
      return;
    }

    const grid = stableGridRef.current;
    
    // Bounds check
    if (!grid[fromRow] || !grid[toRow] || 
        fromCol < 0 || fromCol >= grid[fromRow].length ||
        toCol < 0 || toCol >= grid[toRow].length) {
      console.log('❌ Invalid bounds for swap');
      return;
    }

    // Get the blocks
    const temp = grid[fromRow][fromCol];
    const other = grid[toRow][toCol];
    
    console.log('🔀 Swapping in logical grid:', temp?.color, 'with', other?.color);
    
    // Update block positions in logical grid
    if (temp) {
      temp.row = toRow;
      temp.col = toCol;
    }
    if (other) {
      other.row = fromRow;
      other.col = fromCol;
    }
    
    // Perform the swap in logical grid
    grid[fromRow][fromCol] = other;
    grid[toRow][toCol] = temp;
    
    // Update drag tracking
    dragStateRef.current.dragCol = toCol;
    
    // 🔑 QUEUE visual update instead of applying immediately
    const visualUpdate = () => {
      console.log('📺 Applying queued visual update');
      setVisualGrid(grid.map(row => row.map(block => ({ ...block }))));
    };
    
    visualUpdateQueue.current.push(visualUpdate);
    
    console.log('✅ Logical swap completed (visual queued)');
  }, []);

  // Apply all queued visual updates when drag ends
  const applyQueuedVisualUpdates = useCallback(() => {
    console.log('🎬 Applying', visualUpdateQueue.current.length, 'queued visual updates');
    visualUpdateQueue.current.forEach(update => update());
    visualUpdateQueue.current = [];
  }, []);

  const startDragJS = useCallback((row: number, col: number) => {
    console.log('🎯 Starting drag at:', row, col);
    
    if (row < 0 || row >= GAME_CONFIG.gridHeight || col < 0 || col >= GAME_CONFIG.gridWidth) {
      console.log('❌ Invalid drag position');
      return;
    }
    
    const grid = stableGridRef.current;
    const block = grid[row]?.[col];
    if (!block) {
      console.log('❌ No block found at', row, col);
      return;
    }
    
    console.log('✅ Dragging block:', block.id, block.color);
    
    // Clear any queued updates from previous drag
    visualUpdateQueue.current = [];
    
    // Update stable refs
    dragStateRef.current = {
      isDragging: true,
      draggedKey: block.id,
      dragRow: row,
      dragCol: col,
    };
    
    // Update UI state
    setDraggedKey(block.id);
    setDragging(true);
  }, []);

  const endDragJS = useCallback(() => {
    console.log('🏁 Ending drag - applying queued updates');
    
    // Apply all queued visual updates now that gesture is done
    applyQueuedVisualUpdates();
    
    // Update stable refs
    dragStateRef.current = {
      isDragging: false,
      draggedKey: null,
      dragRow: -1,
      dragCol: -1,
    };
    
    // Update UI state
    setDragging(false);
    setDraggedKey(null);
  }, [applyQueuedVisualUpdates]);

  // Create the pan gesture with comprehensive debugging
  const pan = useMemo(() => Gesture.Pan()
    .onBegin((e) => {
      'worklet';
      console.log('🟢 === GESTURE BEGIN ===', {
        timestamp: Date.now(),
        x: e.x,
        y: e.y,
        isDragging: isDragging.value
      });
      
      // Calculate which cell was touched
      const col = Math.floor(e.x / ACTUAL_BLOCK_SIZE);
      const row = Math.floor(e.y / ACTUAL_BLOCK_SIZE);
      
      // Clamp to bounds
      const clampedRow = Math.max(0, Math.min(GAME_CONFIG.gridHeight - 1, row));
      const clampedCol = Math.max(0, Math.min(GAME_CONFIG.gridWidth - 1, col));
      
      console.log('📍 Cell:', { row: clampedRow, col: clampedCol });
      
      // Store in shared values for worklet access
      dragRowSV.value = clampedRow;
      dragColSV.value = clampedCol;
      lastSwapColSV.value = clampedCol;
      
      isDragging.value = true;
      fingerX.value = e.x;
      fingerY.value = clampedRow * ACTUAL_BLOCK_SIZE + ACTUAL_BLOCK_SIZE / 2;
      
      runOnJS(startDragJS)(clampedRow, clampedCol);
    })
    .onUpdate((e) => {
      'worklet';
      console.log('🔄 UPDATE:', {
        timestamp: Date.now(),
        x: e.x,
        y: e.y,
        isDragging: isDragging.value,
        dragRowSV: dragRowSV.value,
        lastSwapCol: lastSwapColSV.value
      });
      
      if (!isDragging.value || dragRowSV.value < 0) {
        console.log('⚠️ SKIPPING UPDATE - not dragging or invalid row');
        return;
      }
      
      fingerX.value = e.x;
      fingerY.value = dragRowSV.value * ACTUAL_BLOCK_SIZE + ACTUAL_BLOCK_SIZE / 2;
      
      // Calculate target column
      const targetCol = Math.floor(e.x / ACTUAL_BLOCK_SIZE);
      const clampedTargetCol = Math.max(0, Math.min(GAME_CONFIG.gridWidth - 1, targetCol));
      
      console.log('📐 Target column calc:', { 
        rawX: e.x, 
        blockSize: ACTUAL_BLOCK_SIZE,
        targetCol, 
        clampedTargetCol,
        lastSwapCol: lastSwapColSV.value
      });
      
      // Only swap if we've moved to a different column
      if (clampedTargetCol !== lastSwapColSV.value) {
        console.log('🔀 SWAPPING:', lastSwapColSV.value, '→', clampedTargetCol);
        
        runOnJS(swapCellsJS)(
          dragRowSV.value, 
          lastSwapColSV.value, 
          dragRowSV.value, 
          clampedTargetCol
        );
        
        // Update tracking
        dragColSV.value = clampedTargetCol;
        lastSwapColSV.value = clampedTargetCol;
      }
    })
    .onEnd((e) => {
      'worklet';
      console.log('🔴 === GESTURE END ===', {
        timestamp: Date.now(),
        x: e.x,
        y: e.y,
        isDragging: isDragging.value,
        reason: 'User lifted finger or gesture cancelled'
      });
      isDragging.value = false;
      dragRowSV.value = -1;
      dragColSV.value = -1;
      lastSwapColSV.value = -1;
      runOnJS(endDragJS)();
    })
    .onFinalize((e) => {
      'worklet';
      console.log('🟡 === GESTURE FINALIZE ===', {
        timestamp: Date.now(),
        isDragging: isDragging.value,
        reason: 'Gesture system cleanup'
      });
      isDragging.value = false;
      dragRowSV.value = -1;
      dragColSV.value = -1;
      lastSwapColSV.value = -1;
      runOnJS(endDragJS)();
    })
    .onTouchesDown((e) => {
      'worklet';
      console.log('👇 TOUCHES DOWN:', e.numberOfTouches);
    })
    .onTouchesUp((e) => {
      'worklet';
      console.log('👆 TOUCHES UP:', e.numberOfTouches);
    })
    .onTouchesCancelled((e) => {
      'worklet';
      console.log('❌ TOUCHES CANCELLED:', e.numberOfTouches);
    })
  , [startDragJS, swapCellsJS, endDragJS]);

  // Floating dragged block style
  const floatingStyle = useAnimatedStyle(() => {
    return {
      position: 'absolute',
      left: fingerX.value - ACTUAL_BLOCK_SIZE / 2,
      top: fingerY.value - ACTUAL_BLOCK_SIZE / 2,
      width: ACTUAL_BLOCK_SIZE,
      height: ACTUAL_BLOCK_SIZE,
      transform: [{ scale: withTiming(isDragging.value ? 1.1 : 1, { duration: 150 }) }],
      opacity: withTiming(isDragging.value ? 0.9 : 0, { duration: 100 }),
      zIndex: 1000,
      pointerEvents: 'none' as const,
    };
  });

  // Board size calculation
  const boardSize = useMemo(() => ({
    width: BOARD_WIDTH,
    height: GAME_CONFIG.gridHeight * ACTUAL_BLOCK_SIZE,
  }), []);

  // Render a single block using the VISUAL grid (not logical grid during drag)
  const renderBlock = useCallback((block: Block) => {
    const isDraggedBlock = dragging && draggedKey === block.id;
    
    return (
      <View
        key={block.id}
        style={{
          position: 'absolute',
          left: block.col * ACTUAL_BLOCK_SIZE,
          top: block.row * ACTUAL_BLOCK_SIZE,
          width: ACTUAL_BLOCK_SIZE,
          height: ACTUAL_BLOCK_SIZE,
          opacity: isDraggedBlock ? 0.3 : 1,
        }}
      >
        <View style={[styles.blockInner, { backgroundColor: COLOR_MAP[block.color] }]}>
          <Text style={[styles.blockText, { fontSize: ACTUAL_BLOCK_SIZE * 0.25 }]}>
            {block.color[0].toUpperCase()}
          </Text>
          {/* Debug coordinates */}
          <Text style={styles.debugText}>
            {block.row},{block.col}
          </Text>
        </View>
      </View>
    );
  }, [dragging, draggedKey]);

  // Find the currently dragged block from LOGICAL grid (for floating block)
  const draggedBlock = useMemo(() => {
    if (!draggedKey) return null;
    const grid = stableGridRef.current; // Use logical grid for floating block
    for (const row of grid) {
      for (const block of row) {
        if (block.id === draggedKey) return block;
      }
    }
    return null;
  }, [draggedKey]); // Only depend on draggedKey, not grid changes

  return (
    <GestureHandlerRootView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Tetris Attack Clone</Text>
        <Text style={styles.subtitle}>Drag horizontally to swap blocks continuously</Text>
        
        {/* Debug info */}
        <Text style={styles.debugInfo}>
          Status: {dragging ? `Dragging ${draggedBlock?.color || 'unknown'}` : 'Ready'}
        </Text>
      </View>

      <GestureDetector gesture={pan}>
        <View style={[styles.board, boardSize]}>
          {/* Render blocks from VISUAL grid - no changes during drag */}
          {visualGrid.flat().map(renderBlock)}

          {/* Floating dragged block uses LOGICAL position */}
          {draggedBlock && (
            <Animated.View style={floatingStyle}>
              <View style={[styles.blockInner, { backgroundColor: COLOR_MAP[draggedBlock.color] }]}>
                <Text style={[styles.blockText, { fontSize: ACTUAL_BLOCK_SIZE * 0.25 }]}>
                  {draggedBlock.color[0].toUpperCase()}
                </Text>
              </View>
            </Animated.View>
          )}
        </View>
      </GestureDetector>

      <View style={styles.instructions}>
        <Text style={styles.instructionText}>• Tap and drag any block horizontally</Text>
        <Text style={styles.instructionText}>• Blocks swap continuously as you move</Text>
        <Text style={styles.instructionText}>• Check console for debug logs</Text>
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
    marginBottom: 8,
  },
  debugInfo: {
    fontSize: 14,
    color: '#4CAF50',
    textAlign: 'center',
  },
  board: {
    backgroundColor: '#2a2a4e',
    position: 'relative',
    borderWidth: 3,
    borderColor: '#666',
    borderRadius: 8,
    alignSelf: 'center',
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
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  debugText: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    fontSize: 8,
    color: 'rgba(255,255,255,0.5)',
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