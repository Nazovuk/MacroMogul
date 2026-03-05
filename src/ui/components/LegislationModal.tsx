import React, { useState } from 'react';
import { GameWorld, Legislation } from '../../core/ecs/world';
import { lobbyLegislation } from '../../core/ecs/systems/LegislationSystem';
import './LegislationModal.css';

interface LegislationModalProps {
  world: GameWorld;
  onClose: () => void;
}

export const LegislationModal: React.FC<LegislationModalProps> = ({ world, onClose }) => {
  const [selectedBillId, setSelectedBillId] = useState<string | null>(
    world.pendingBills.length > 0 ? world.pendingBills[0].id : null
  );

  const selectedBill = world.pendingBills.find((b: Legislation) => b.id === selectedBillId);

  const handleLobby = (amount: number) => {
    if (!selectedBillId) return;
    // Integration: Check player influence/cash
    if (world.cash >= amount * 1000) {
       lobbyLegislation(world, selectedBillId, amount);
       // world.cash -= amount * 1000; // Deduct cost
    }
  };

  return (
    <div className="legislation-modal-overlay">
      <div className="legislation-modal">
        <header>
          <h2>Federal Legislation</h2>
          <button onClick={onClose} className="close-btn">×</button>
        </header>

        <div className="legislation-content">
          <aside className="bill-list">
            <h3>Pending Bills</h3>
            {world.pendingBills.map((bill: Legislation) => (
              <div 
                key={bill.id} 
                className={`bill-item ${selectedBillId === bill.id ? 'active' : ''}`}
                onClick={() => setSelectedBillId(bill.id)}
              >
                <span>{bill.name}</span>
                <span className="deadline">{Math.ceil(bill.remainingTicks / 30)} days left</span>
              </div>
            ))}
          </aside>

          <main className="bill-details">
            {selectedBill ? (
              <>
                <h3>{selectedBill.name}</h3>
                <p>{selectedBill.description}</p>
                <div className="effect-info">
                  <strong>Impact:</strong> {selectedBill.effectType} ({(selectedBill.effectValue * 100).toFixed(0)}%)
                </div>
                
                <div className="polling-data">
                  <div className="support-bar">
                    <div 
                      className="support-fill" 
                      style={{ width: `${(selectedBill.supportPoints / selectedBill.totalPoints) * 100}%` }}
                    ></div>
                  </div>
                  <span>{(selectedBill.supportPoints / selectedBill.totalPoints * 100).toFixed(1)}% Support</span>
                </div>

                <div className="lobbying-actions">
                  <h4>Lobbying</h4>
                  <div className="action-buttons">
                    <button onClick={() => handleLobby(10)}>Soft Lobby ($10k)</button>
                    <button onClick={() => handleLobby(50)}>Strong Lobby ($50k)</button>
                    <button onClick={() => handleLobby(200)}>Aggressive Lobby ($200k)</button>
                  </div>
                </div>
              </>
            ) : (
              <p>No bills currently under review.</p>
            )}
          </main>
        </div>

        <section className="active-legislation">
          <h3>Active Legislation</h3>
          <div className="active-grid">
            {world.activeLegislation.map((l: Legislation) => (
              <div key={l.id} className="active-card">
                <strong>{l.name}</strong>
                <span>{l.effectType}: +{(l.effectValue * 100).toFixed(0)}%</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
