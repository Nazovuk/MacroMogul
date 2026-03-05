import React from 'react';
import { GameWorld } from '../../core/ecs/world';
import './EndGameScreen.css';

interface EndGameScreenProps {
  world: GameWorld;
  onContinue: () => void;
}

export const EndGameScreen: React.FC<EndGameScreenProps> = ({ world, onContinue }) => {
  const history = world.historicalData || [];
  
  // Simple max for scaling
  const maxMarketCap = Math.max(...history.map(s => s.marketCap), 1);
  const maxRevenue = Math.max(...history.map(s => s.revenue), 1);

  return (
    <div className="victory-overlay">
      <div className="victory-container glass-panel">
        <div className="victory-header">
          <div className="victory-badge">🏆</div>
          <h1 className="victory-title">KÜRESEL HEGEMONYA</h1>
          <p className="victory-subtitle">Makro Ekonomi Tarihine Adınızı Altın Harflerle Yazdırdınız</p>
        </div>

        <div className="analytics-grid">
          <div className="analytics-chart-container">
            <h3>BÜYÜME GRAFİĞİ</h3>
            <div className="chart-area">
              <svg viewBox="0 0 500 200" preserveAspectRatio="none">
                {/* Market Cap Line */}
                <polyline
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="3"
                  points={history.map((s, i) => 
                    `${(i / (history.length - 1)) * 500},${200 - (s.marketCap / maxMarketCap) * 180}`
                  ).join(' ')}
                />
                {/* Revenue Line */}
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2"
                  strokeDasharray="4"
                  points={history.map((s, i) => 
                    `${(i / (history.length - 1)) * 500},${200 - (s.revenue / maxRevenue) * 180}`
                  ).join(' ')}
                />
              </svg>
              <div className="chart-legend">
                <span className="legend-item"><i style={{background: '#3b82f6'}}></i> Piyasa Değeri</span>
                <span className="legend-item"><i style={{background: '#10b981', border: '1px dashed #10b981'}}></i> Aylık Gelir</span>
              </div>
            </div>
          </div>

          <div className="stats-summary">
            <div className="stat-card">
              <label>Final Değerleme</label>
              <span>${(history[history.length-1]?.marketCap / 100000000).toLocaleString()}B</span>
            </div>
            <div className="stat-card">
              <label>Toplam İstihdam</label>
              <span>{history[history.length-1]?.employeeCount.toLocaleString()} Personel</span>
            </div>
            <div className="stat-card">
              <label>Teknoloji Seviyesi</label>
              <span>v{history[history.length-1]?.techLevel.toFixed(1)}</span>
            </div>
          </div>
        </div>

        <div className="victory-actions">
          <button className="premium-btn primary" onClick={onContinue}>SANDBOX MODUNA DEVAM ET</button>
          <button className="premium-btn secondary" onClick={() => window.location.reload()}>ANA MENÜ</button>
        </div>
      </div>
    </div>
  );
};
