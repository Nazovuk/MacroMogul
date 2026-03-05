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

const getBackgrounds = (t: any) => [
  { id: 'mba', title: t('character.backgrounds.mba.title'), desc: t('character.backgrounds.mba.desc'), icon: '🎓' },
  { id: 'hacker', title: t('character.backgrounds.hacker.title'), desc: t('character.backgrounds.hacker.desc'), icon: '💻' },
  { id: 'heir', title: t('character.backgrounds.heir.title'), desc: t('character.backgrounds.heir.desc'), icon: '🏛️' },
  { id: 'sales', title: t('character.backgrounds.sales.title'), desc: t('character.backgrounds.sales.desc'), icon: '📈' }
];

export function CharacterCreation({ onComplete, onCancel }: CharacterCreationProps) {
  const { t } = useTranslation();
  const BACKGROUNDS = getBackgrounds(t);
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'non-binary'>('male');
  const [background, setBackground] = useState(BACKGROUNDS[0].id);
  const [mode, setMode] = useState<'career' | 'ceo'>('career');
  const avatar = PORTRAITS[gender][0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onComplete({ name, gender, background, avatar, mode });
  };

  return (
    <div className="char-creation-overlay animate-fadeIn">
      <div className="char-creation-modal glass-card">
        <div className="modal-header">
          <h2 className="animate-glow">{t('character.dossier_creation')}</h2>
          <p>{t('character.dossier_desc')}</p>
        </div>

        <form onSubmit={handleSubmit} className="char-form">
          <div className="form-section">
            <label className="label-premium">{t('character.identification')}</label>
            <input 
              type="text" 
              className="input-premium" 
              placeholder={t('character.name_placeholder')} 
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-section">
            <label className="label-premium">{t('character.gender_affiliation')}</label>
            <div className="gender-toggle">
              <button 
                type="button" 
                className={gender === 'male' ? 'active' : ''} 
                onClick={() => setGender('male')}
              >
                {t('character.male')}
              </button>
              <button 
                type="button" 
                className={gender === 'female' ? 'active' : ''} 
                onClick={() => setGender('female')}
              >
                {t('character.female')}
              </button>
              <button 
                type="button" 
                className={gender === 'non-binary' ? 'active' : ''} 
                onClick={() => setGender('non-binary')}
              >
                {t('character.nb')}
              </button>
            </div>
          </div>

          <div className="form-section">
            <label className="label-premium">{t('character.background_exp')}</label>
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
            <label className="label-premium">{t('character.starting_protocol')}</label>
            <div className="mode-selection">
              <div 
                className={`mode-card ${mode === 'career' ? 'active' : ''}`}
                onClick={() => setMode('career')}
              >
                <h3>{t('character.career_ladder')}</h3>
                <p>{t('character.career_desc')}</p>
                <div className="mode-difficulty">{t('character.hard_progression')}</div>
              </div>
              <div 
                className={`mode-card ${mode === 'ceo' ? 'active' : ''}`}
                onClick={() => setMode('ceo')}
              >
                <h3>{t('character.direct_appointment')}</h3>
                <p>{t('character.ceo_desc')}</p>
                <div className="mode-difficulty">{t('character.immediate_impact')}</div>
              </div>
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn-cancel" onClick={onCancel}>{t('character.abort')}</button>
            <button type="submit" className="btn-start-game">{t('character.initialize')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
