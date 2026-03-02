// Advanced Multi-Factor Macro-Economic Simulator
// Incorporates Short-term Business Cycles (Juglar) and Long-term Debt Cycles (Kondratiev)
let activeBlackSwan: { type: 'boom' | 'crash', multiplier: number, endTick: number } | null = null;

export const getEconomicCycle = (tick: number) => {
  // 1 game day = 30 ticks; 1 year = 10,800 ticks
  
  // Short-term business cycle (approx 7 years = 75,600 ticks)
  const shortWave = Math.sin(tick / 12000); 
  
  // Long-term debt cycle (approx 30 years = 324,000 ticks)
  const longWave = Math.sin(tick / 51500) * 0.5; // Half amplitude effect
  
  // Black Swan Events (Very rare, very impactful)
  // 1 in 10,000 chance per day (30 ticks) to trigger a 3-year event
  if (tick % 30 === 0 && !activeBlackSwan && Math.random() < 0.0001) {
    const isCrash = Math.random() > 0.3; // Crashes are more common than random super-booms
    activeBlackSwan = {
        type: isCrash ? 'crash' : 'boom',
        multiplier: isCrash ? -0.8 : 0.8,
        endTick: tick + 32400 // Lasts exactly 3 years
    };
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('game-notification', {
            detail: {
                message: isCrash ? "BLACK SWAN: Global Market Collapse Detected!" : "GOLDEN ERA: Unprecedented Global Economic Boom!",
                type: isCrash ? 'danger' : 'success'
            }
        }));
    }
  }

  let swanEffect = 0;
  if (activeBlackSwan) {
      if (tick > activeBlackSwan.endTick) {
          activeBlackSwan = null;
      } else {
          swanEffect = activeBlackSwan.multiplier;
      }
  }

  // Composite Phase [-1.0 to 1.0 roughly]
  let compositePhase = (shortWave + longWave + swanEffect) / 1.5;
  compositePhase = Math.max(-1.5, Math.min(1.5, compositePhase));

  return {
    phase: compositePhase,
    isRecession: compositePhase < -0.6,
    isDepression: compositePhase < -1.1, // True economic collapse
    isBoom: compositePhase > 0.6,
    isHyperGrowth: compositePhase > 1.1, // Golden era
    valuationMultiple: Math.max(0.3, 1.0 + (compositePhase * 0.5)), // Valuations can crash 70% or jump 150%
    oilPriceBase: Math.max(20, 75 + (compositePhase * 40)) + (Math.random() * 10 - 5), // Energy fluctuates aggressively
  };
};
