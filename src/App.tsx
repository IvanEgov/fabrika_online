import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { HexGridScene } from './game/scenes/HexGridScene';
import { GameUI } from './components/GameUI';

const App: React.FC = () => {
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    // Конфигурация Phaser
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: window.innerWidth,
      height: window.innerHeight,
      parent: 'game-container',
      backgroundColor: '#1a1a2e', // Темно-синий фон (космос/ночь)
      scene: [HexGridScene],
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH
      }
    };

    // Создаем игру
    gameRef.current = new Phaser.Game(config);

    // Очистка при размонтировании компонента
    return () => {
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, []);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <div id="game-container" style={{ width: '100%', height: '100%' }} />
      <GameUI />
    </div>
  );
};

export default App;