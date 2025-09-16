// src/components/game/GameBoard.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Dimensions, Text } from 'react-native';
import { GestureHandlerRootView, Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, runOnJS } from 'react-native-reanimated';
import { DEFAULT_GAME_CONFIG as GAME_CONFIG, COLOR_MAP, BLOCK_COLORS } from '../../utils/constants';
import type { Block } from '../../engine/types';

const { width: screenWidth } = Dimensions.get('window');
const BOARD_PADDING = 20;
const BOARD_WIDTH = Math.min(screenWidth - BOARD_PADDING * 2, GAME_CONFIG.gridWidth * GAME_CONFIG.blockSize );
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
  const [grid, setGrid] = useState<Block[][]>(generateInitialGrid);
  const gridRef = useRef(grid);
  useEffect(() => { gridRef.current = grid; }, [grid]);

  // Drag state (simplified)
  const isDragging = useSharedValue(false);
  const [dragging, setDragging] = useState(false);
  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const dragRow = useRef<number>(-1);
  const dragCol = useRef<number>(-1);
  const fingerX = useSharedValue(0);
  const fingerY = useSharedValue(0);
  // Mirror drag indices in shared values for worklet-safe usage
  const dragRowSV = useSharedValue(-1);
  const dragColSV = useSharedValue(-1);

  // JS helpers that can be invoked from worklets using runOnJS
  const startDragJS = (row: number, col: number) => {
    const g = gridRef.current;
    if (!g[row] || !g[row][col]) return;
    const block = g[row][col];
    setDraggedKey(block.id);
    dragRow.current = row;
    dragCol.current = col;
    setDragging(true);
  };

  const swapCellsJS = (aRow: number, aCol: number, bRow: number, bCol: number) => {
    if (aRow === bRow && aCol === bCol) return;
    setGrid(prev => {
      const next = prev.map(r => r.slice());
      const temp = next[aRow][aCol];
      const other = next[bRow][bCol];
      next[aRow][aCol] = { ...other, row: aRow, col: aCol };
      next[bRow][bCol] = { ...temp, row: bRow, col: bCol };
      return next;
    });
    dragRow.current = bRow;
    dragCol.current = bCol;
  };

  const endDragJS = () => {
    setDragging(false);
    setDraggedKey(null);
    dragRow.current = -1;
    dragCol.current = -1;
  };

  // Precompute helpers
  const boardSize = useMemo(() => ({
    width: BOARD_WIDTH,
    height: GAME_CONFIG.gridHeight * ACTUAL_BLOCK_SIZE,
  }), []);

  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

  const getCellFromPoint = (x: number, y: number) => {
    const col = clamp(Math.floor(x / ACTUAL_BLOCK_SIZE), 0, GAME_CONFIG.gridWidth - 1);
    const row = clamp(Math.floor(y / ACTUAL_BLOCK_SIZE), 0, GAME_CONFIG.gridHeight - 1);
    return { row, col };
  };

  // Row-locked helper: convert an x coordinate to a cell using a fixed row
  const getCellFromXWithRow = (x: number, fixedRow: number) => {
    const col = clamp(Math.floor(x / ACTUAL_BLOCK_SIZE), 0, GAME_CONFIG.gridWidth - 1);
    const row = clamp(fixedRow, 0, GAME_CONFIG.gridHeight - 1);
    return { row, col };
  };

  const swapCells = (a: { row: number; col: number }, b: { row: number; col: number }) => {
    if (a.row === b.row && a.col === b.col) return;
    setGrid(prev => {
      const next = prev.map(r => r.slice());
      const temp = next[a.row][a.col];
      const other = next[b.row][b.col];
      // swap
      next[a.row][a.col] = { ...other, row: a.row, col: a.col };
      next[b.row][b.col] = { ...temp, row: b.row, col: b.col };
      return next;
    });
  };

  const pan = useMemo(() => Gesture.Pan()
    .onBegin((e) => {
      // Start drag from touched cell
      const { row, col } = getCellFromPoint(e.x, e.y);
      // Bounds check in worklet-friendly way using constants
      if (row < 0 || row >= GAME_CONFIG.gridHeight || col < 0 || col >= GAME_CONFIG.gridWidth) return;
      dragRowSV.value = row;
      dragColSV.value = col;
      isDragging.value = true;
      runOnJS(startDragJS)(row, col);
      fingerX.value = e.x;
      // lock vertical finger to row center
      fingerY.value = row * ACTUAL_BLOCK_SIZE + ACTUAL_BLOCK_SIZE / 2;
    })
    .onUpdate((e) => {
      fingerX.value = e.x;
      // keep vertical position locked to start row
      fingerY.value = dragRowSV.value * ACTUAL_BLOCK_SIZE + ACTUAL_BLOCK_SIZE / 2;
      // Determine which cell the finger is currently over (row-locked)
      const { row: targetRow, col: targetCol } = getCellFromXWithRow(e.x, dragRowSV.value);
      if (targetCol !== dragColSV.value) {
        // perform swap on JS thread and update shared indices
        runOnJS(swapCellsJS)(dragRowSV.value, dragColSV.value, targetRow, targetCol);
        dragRowSV.value = targetRow;
        dragColSV.value = targetCol;
      }
    })
    .onEnd(() => {
      isDragging.value = false;
      runOnJS(endDragJS)();
    })
    .onFinalize(() => {
      isDragging.value = false;
      runOnJS(endDragJS)();
    })
  , []);

  // Floating dragged block style
  const floatingStyle = useAnimatedStyle(() => {
    return {
      position: 'absolute',
      left: fingerX.value - ACTUAL_BLOCK_SIZE / 2,
      top: fingerY.value - ACTUAL_BLOCK_SIZE / 2,
      width: ACTUAL_BLOCK_SIZE,
      height: ACTUAL_BLOCK_SIZE,
      transform: [{ scale: withTiming(isDragging.value ? 1.06 : 1, { duration: 100 }) }],
      opacity: withTiming(isDragging.value ? 0.9 : 0, { duration: 80 }),
      zIndex: 50,
      pointerEvents: 'none',
    } as any;
  });

  // Helper: render a block at its cell unless it's the dragged block
  const renderBlock = (block: Block) => {
    const isDraggedBlock = dragging && draggedKey === block.id;
    const style = {
      position: 'absolute' as const,
      left: block.col * ACTUAL_BLOCK_SIZE,
      top: block.row * ACTUAL_BLOCK_SIZE,
      width: ACTUAL_BLOCK_SIZE,
      height: ACTUAL_BLOCK_SIZE,
    };
    if (isDraggedBlock) return null; // skip cell render; floating will show it
    return (
      <View key={block.id} style={style}>
        <View style={[styles.blockInner, { backgroundColor: COLOR_MAP[block.color] }]}>
          <Text style={styles.blockText}>{block.color[0].toUpperCase()}</Text>
        </View>
      </View>
    );
  };

  const draggedBlock = useMemo(() => {
    if (!draggedKey) return null;
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        const b = grid[r][c];
        if (b.id === draggedKey) return b;
      }
    }
    return null;
  }, [grid, draggedKey]);

  return (
    <GestureHandlerRootView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Tetris Attack Clone</Text>
        <Text style={styles.subtitle}>Drag to move a block and continuously swap across cells</Text>
      </View>

      <GestureDetector gesture={pan}>
        <View style={[styles.board, { width: boardSize.width, height: boardSize.height }]}>
          {grid.flat().map(renderBlock)}

          {/* Floating dragged block */}
          {draggedBlock && dragging && (
            <Animated.View style={floatingStyle}>
              <View style={[styles.blockInner, { backgroundColor: COLOR_MAP[draggedBlock.color] }]}>
                <Text style={styles.blockText}>{draggedBlock.color[0].toUpperCase()}</Text>
              </View>
            </Animated.View>
          )}
        </View>
      </GestureDetector>

      <View style={styles.instructions}>
        <Text style={styles.instructionText}>• Tap and drag a block anywhere on the board</Text>
        <Text style={styles.instructionText}>• As your finger crosses a cell boundary, blocks swap instantly</Text>
        <Text style={styles.instructionText}>• This keeps interaction ultra-responsive and simple</Text>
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
    fontSize: ACTUAL_BLOCK_SIZE * 0.25,
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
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