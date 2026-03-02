import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import './CharacterCreation.css';

interface CharacterCreationProps {
  onComplete: (data: PlayerProfile) => void;
  onCancel: () => void;
}

export interface PlayerProfile {
  name: string;
  gender: 'male' | 'female' | 'non-binary';
  background: string;
  avatar: string;
  mode: 'career' | 'ceo';
}

const PORTRAITS = {
  male: ['/assets/executives/ceo_m_1.png', '/assets/executives/board1.png', '/assets/executives/coo.png'],
  female: ['/assets/executives/ceo_f_1.png', '/assets/executives/board2.png', '/assets/executives/cmo.png'],
  'non-binary': ['/assets/executives/ceo_m_1.png', '/assets/executives/ceo_f_1.png', '/assets/executives/chro.png'],
};

const BACKGROUNDS = [
  { id: 'mba', title: 'MBA Graduate', desc: 'Starting capital +20%. Strong financial networking.', icon: '🎓' },
  { id: 'hacker', title: 'Self-Taught Coder', desc: 'R&D speed +15%. Can solve IT crises faster.', icon: '💻' },
  { id: 'heir', title: 'Industrial Heir', desc: 'Starts with 1 small factory. High initial trust.', icon: '🏛️' },
  { id: 'sales', title: 'Ex-Sales Director', desc: 'Marketing ROI +25%. Retail expansion cost -10%.', icon: '📈' }
];

export function CharacterCreation({ onComplete, onCancel }: CharacterCreationProps) {
  useTranslation();
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'non-binary'>('male');
  const [background, setBackground] = useState(BACKGROUNDS[0].id);
  const [mode, setMode] = useState<'career' | 'ceo'>('career');
  const [avatar, setAvatar] = useState(PORTRAITS[gender][0]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onComplete({ name, gender, background, avatar, mode });
  };

  return (
    <div className="char-creation-overlay animate-fadeIn">
      <div className="char-creation-modal glass-card">
        <div className="modal-header">
          <h2 className="animate-glow">DOSSIER CREATION</h2>
          <p>Define your identity and starting trajectory.</p>
        </div>

        <form onSubmit={handleSubmit} className="char-form">
          <div className="form-section">
            <label className="label-premium">IDENTIFICATION</label>
            <input 
              type="text" 
              className="input-premium" 
              placeholder="Enter full name..." 
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-section">
            <label className="label-premium">GENDER AFFILIATION</label>
            <div className="gender-toggle">
              <button 
                type="button" 
                className={gender === 'male' ? 'active' : ''} 
                onClick={() => setGender('male')}
              >
                MALE
              </button>
              <button 
                type="button" 
                className={gender === 'female' ? 'active' : ''} 
                onClick={() => setGender('female')}
              >
                FEMALE
              </button>
              <button 
                type="button" 
                className={gender === 'non-binary' ? 'active' : ''} 
                onClick={() => setGender('non-binary')}
              >
                NB
              </button>
            </div>
          </div>

          <div className="form-section">
            <label className="label-premium">BACKGROUND / PREVIOUS EXPERIENCE</label>
            <div className="background-grid">
              {BACKGROUNDS.map(bg => (
                <div 
                  key={bg.id} 
                  className={`background-card ${background === bg.id ? 'active' : ''}`}
                  onClick={() => setBackground(bg.id)}
                >
                  <span className="bg-icon">{bg.icon}</span>
                  <div className="bg-info">
                    <span className="bg-title">{bg.title}</span>
                    <span className="bg-desc">{bg.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="form-section">
            <label className="label-premium">STARTING PROTOCOL</label>
            <div className="mode-selection">
              <div 
                className={`mode-card ${mode === 'career' ? 'active' : ''}`}
                onClick={() => setMode('career')}
              >
                <h3>CAREER LADDER</h3>
                <p>Start as a Junior Manager. Earn your seat at the table.</p>
                <div className="mode-difficulty">HARD PROGRESION</div>
              </div>
              <div 
                className={`mode-card ${mode === 'ceo' ? 'active' : ''}`}
                onClick={() => setMode('ceo')}
              >
                <h3>DIRECT APPOINTMENT</h3>
                <p>Found your company or take over as MacroMogul CEO.</p>
                <div className="mode-difficulty">IMMEDIATE IMPACT</div>
              </div>
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn-cancel" onClick={onCancel}>ABORT</button>
            <button type="submit" className="btn-start-game">INITIALIZE SEQUENCE</button>
          </div>
        </form>
      </div>
    </div>
  );
}
