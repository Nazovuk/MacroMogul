import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GameWorld } from '../../../core/ecs/world';
import { ScenarioDef } from '../../../core/data/scenarios';
import { resolveScenario } from '../../../core/ecs/systems/EventSystem';

interface ScenarioModalProps {
  world: GameWorld;
}

export const ScenarioModal: React.FC<ScenarioModalProps> = ({ world }) => {
  const { t } = useTranslation();
  const [activeScenario, setActiveScenario] = useState<ScenarioDef | null>(null);

  useEffect(() => {
    const handleScenarioTrigger = (e: Event) => {
      const customEvent = e as CustomEvent<ScenarioDef>;
      setActiveScenario(customEvent.detail);
    };

    window.addEventListener('scenario-triggered', handleScenarioTrigger);
    return () => {
      window.removeEventListener('scenario-triggered', handleScenarioTrigger);
    };
  }, []);

  if (!activeScenario) return null;

  const handleChoice = (choiceId: string) => {
    // Resolve in ECS
    resolveScenario(world, activeScenario.id, choiceId);
    // Dismiss modal
    setActiveScenario(null);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-md transition-opacity">
      <div className="w-[600px] max-w-full bg-slate-900 border border-slate-700/50 rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
        
        {/* Header */}
        <div className={`px-6 py-4 border-b ${activeScenario.isGlobal ? 'bg-blue-900/40 border-blue-700/30' : 'bg-red-900/40 border-red-700/30'}`}>
          <div className="flex items-center gap-3">
            <span className="text-2xl">{activeScenario.isGlobal ? '🌍' : '⚠️'}</span>
            <h2 className="text-xl font-bold tracking-tight text-slate-100">
              {t(activeScenario.titleKey, activeScenario.titleKey)}
            </h2>
          </div>
        </div>

        {/* Body */}
        <div className="p-6">
          <p className="text-slate-300 text-lg leading-relaxed mb-8">
            {t(activeScenario.textKey, activeScenario.textKey)}
          </p>

          {/* Choices */}
          <div className="space-y-4">
            {activeScenario.choices.map(choice => (
              <button
                key={choice.id}
                onClick={() => handleChoice(choice.id)}
                className="w-full relative group overflow-hidden bg-slate-800 hover:bg-slate-700 border border-slate-600 hover:border-blue-500 rounded-lg p-4 text-left transition-all"
              >
                <div className="flex justify-between items-center relative z-10">
                  <span className="font-semibold text-slate-200 group-hover:text-white transition-colors">
                    {t(choice.labelKey, choice.labelKey)}
                  </span>
                  {choice.cashCost ? (
                     <span className="text-red-400 font-mono text-sm bg-red-900/30 px-2 py-1 rounded">
                       -${(choice.cashCost).toLocaleString()}
                     </span>
                  ) : null}
                </div>
                <div className="mt-2 text-sm text-slate-400 group-hover:text-slate-300 relative z-10 transition-colors">
                  {t(choice.tooltipKey, choice.tooltipKey)}
                </div>
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500/0 via-blue-500/0 to-blue-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            ))}
          </div>
        </div>
        
      </div>
    </div>
  );
};
