import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import "./SettingsModal.css";

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

export function SettingsModal({ isOpen, onClose }: Props) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="mm-modal-backdrop" onMouseDown={onClose}>
      <div className="mm-modal animate-scaleIn" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
           <h2><span className="premium-icon">⚙️</span> {t('settings.title')}</h2>
           <button className="close-btn-minimal" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
            <div className="settings-group">
                <h3>{t('settings.graphics')}</h3>
                <div className="settings-row disabled">
                    <span className="label">{t('settings.resolution')}</span>
                    <span className="value">1920x1080 (Auto)</span>
                </div>
            </div>

            <div className="settings-group">
                <h3>{t('settings.audio')}</h3>
                <div className="settings-row disabled">
                    <span className="label">{t('settings.volume')}</span>
                    <div className="mini-slider-placeholder"></div>
                </div>
            </div>


        </div>

        <div className="modal-footer">
           <button className="premium-btn primary" onClick={onClose}>{t('settings.close')}</button>
        </div>
      </div>
    </div>
  );
}
