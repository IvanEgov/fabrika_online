import React from 'react';

export const GameUI: React.FC = () => {
  return (
    <div style={{
      position: 'absolute',
      top: 10,
      right: 10,
      background: 'rgba(0, 0, 0, 0.7)',
      color: 'white',
      padding: '10px',
      borderRadius: '8px',
      pointerEvents: 'auto' // Чтобы клики проходили сквозь UI, если нужно, или блокировали
    }}>
      <h3>🏭 Fabrika Online</h3>
      <p>Деньги: <span style={{color: '#ffd700'}}>1000</span> 💰</p>
      <p>Энергия: <span style={{color: '#00ff00'}}>10/10</span> ⚡</p>
    </div>
  );
};