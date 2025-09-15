import { StatusBar } from 'expo-status-bar';
import React from 'react';
import GameBoard from './src/components/game/GameBoard';

export default function App() {
  return (
    <>
      <StatusBar style="light" />
      <GameBoard />
    </>
  );
}