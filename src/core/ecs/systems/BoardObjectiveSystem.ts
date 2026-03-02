import { defineQuery } from 'bitecs'
import {
  Building,
  Company,
  Finances,
  Stock,
  HumanResources,
  Position,
} from '../components'
import { 
  GameWorld, 
  BoardObjective, 
  AnnualScorecard, 
  ObjectiveType, 
  ObjectiveDifficulty 
} from '../world'

/**
 * BoardObjectiveSystem — CEO Performance & Annual Target Engine
 *
 * Each January 1st, the Board of Directors sets 3-5 strategic objectives.
 * At year-end (December 31st), performance is evaluated:
 *   - Grade S/A/B/C/D/F assigned
 *   - Board trust changes based on grade
 *   - CEO bonus if objectives met
 *   - 3 consecutive failing years = Game Over (CEO dismissed)
 *
 * Objective types are contextually generated based on company state:
 *   - Struggling company gets easier, survival-focused objectives
 *   - Growing company gets expansion targets
 *   - Dominant company gets stretch goals
 */

const TICKS_PER_MONTH = 900 // 30 days * 30 ticks

// ============================================================================
// OBJECTIVE GENERATION
// ============================================================================

interface ObjectiveTemplate {
  type: ObjectiveType;
  titleTR: string;
  descTR: string;
  getTarget: (world: GameWorld, current: number) => number;
  getCurrent: (world: GameWorld) => number;
  difficulty: ObjectiveDifficulty;
  reward: string;
  condition: (world: GameWorld) => boolean; // When should this objective be offered?
}

const OBJECTIVE_POOL: ObjectiveTemplate[] = [
  // Revenue Growth
  {
    type: 'revenue_growth',
    titleTR: 'Gelir Büyümesi',
    descTR: 'Aylık geliri hedef seviyeye çıkar',
    getTarget: (_world, current) => Math.floor(current * 1.25), // +25% growth
    getCurrent: (world) => Company.revenueLastMonth[world.playerEntityId] || 0,
    difficulty: 'normal',
    reward: 'Kurul Güveni +10, CEO Bonus $500K',
    condition: () => true, // Always applicable
  },
  {
    type: 'revenue_growth',
    titleTR: 'Agresif Gelir Hedefi',
    descTR: 'Aylık geliri %50 artır — yatırımcıları etkileyecek bir büyüme hikayesi yaz',
    getTarget: (_world, current) => Math.floor(current * 1.50), // +50% growth
    getCurrent: (world) => Company.revenueLastMonth[world.playerEntityId] || 0,
    difficulty: 'stretch',
    reward: 'Kurul Güveni +20, CEO Bonus $2M, Hisse Opsiyonu',
    condition: (world) => (Company.revenueLastMonth[world.playerEntityId] || 0) > 1_000_000_00,
  },
  // Profit Margin
  {
    type: 'profit_margin',
    titleTR: 'Karlılık Hedefi',
    descTR: 'Net kar marjını en az %15 seviyesine yükselt',
    getTarget: (_world, _current) => 15,
    getCurrent: (world) => {
      const rev = Company.revenueLastMonth[world.playerEntityId] || 1;
      const net = Company.netIncomeLastMonth[world.playerEntityId] || 0;
      return Math.round((net / rev) * 100);
    },
    difficulty: 'ambitious',
    reward: 'Kurul Güveni +15, CEO Bonus $1M',
    condition: (world) => (Company.revenueLastMonth[world.playerEntityId] || 0) > 500_000_00,
  },
  // Market Expansion
  {
    type: 'market_expansion',
    titleTR: 'Pazar Genişlemesi',
    descTR: 'En az belirli sayıda şehirde operasyon yürüt',
    getTarget: (_world, current) => Math.min(current + 2, 8), // +2 more cities
    getCurrent: (world) => {
      const buildingQuery = defineQuery([Building, Company, Position]);
      const buildings = buildingQuery(world.ecsWorld);
      const cities = new Set<number>();
      for (const bId of buildings) {
        if (Company.companyId[bId] === world.playerEntityId && Building.isOperational[bId] === 1) {
          cities.add(Position.cityId[bId]);
        }
      }
      return cities.size;
    },
    difficulty: 'ambitious',
    reward: 'Kurul Güveni +12, Pazar Payı Bonus',
    condition: () => true,
  },
  // Building Count
  {
    type: 'building_count',
    titleTR: 'Altyapı Genişletme',
    descTR: 'Toplam bina sayısını hedef seviyeye çıkar',
    getTarget: (_world, current) => current + 3,
    getCurrent: (world) => {
      const buildingQuery = defineQuery([Building, Company]);
      return buildingQuery(world.ecsWorld).filter(
        eid => Company.companyId[eid] === world.playerEntityId
      ).length;
    },
    difficulty: 'normal',
    reward: 'Kurul Güveni +8, Operasyonel Büyüme',
    condition: () => true,
  },
  // Employee Count
  {
    type: 'employee_count',
    titleTR: 'İstihdam Hedefi',
    descTR: 'Toplam çalışan sayısını artır — büyüyen şirkete yakışan kadro',
    getTarget: (_world, current) => Math.floor(current * 1.40),
    getCurrent: (world) => {
      const hrQuery = defineQuery([HumanResources, Building, Company]);
      const buildings = hrQuery(world.ecsWorld);
      let total = 0;
      for (const bId of buildings) {
        if (Company.companyId[bId] === world.playerEntityId) {
          total += HumanResources.headcount[bId] || 0;
        }
      }
      return total;
    },
    difficulty: 'normal',
    reward: 'Kurul Güveni +5, İK Başarısı',
    condition: () => true,
  },
  // Debt Reduction
  {
    type: 'debt_reduction',
    titleTR: 'Borç Azaltma',
    descTR: 'Borç/Varlık oranını %30 altına düşür',
    getTarget: (_world, _current) => 30,
    getCurrent: (world) => {
      const debt = Finances.debt[world.playerEntityId] || 0;
      const cash = Finances.cash[world.playerEntityId] || 1;
      const ratio = (debt / Math.max(1, cash + debt)) * 100;
      return Math.round(ratio);
    },
    difficulty: 'ambitious',
    reward: 'Kredi Notu İyileşmesi, Kurul Güveni +10',
    condition: (world) => (Finances.debt[world.playerEntityId] || 0) > 1_000_000_00,
  },
  // Reputation
  {
    type: 'reputation',
    titleTR: 'Kurumsal İtibar',
    descTR: 'Şirket itibarını hedef seviyeye yükselt',
    getTarget: (_world, current) => Math.min(95, current + 15),
    getCurrent: (world) => Company.reputation[world.playerEntityId] || 0,
    difficulty: 'ambitious',
    reward: 'Marka Değeri +%20, Kurul Güveni +15',
    condition: () => true,
  },
  // Stock Price
  {
    type: 'stock_price',
    titleTR: 'Hisse Değeri Artışı',
    descTR: 'Hisse fiyatını hedef seviyeye çıkar',
    getTarget: (_world, current) => Math.floor(current * 1.30),
    getCurrent: (world) => Math.floor(Stock.sharePrice[world.playerEntityId] || 0),
    difficulty: 'stretch',
    reward: 'Hissedar Güveni Makimum, CEO Bonus $3M',
    condition: (world) => (Stock.sharePrice[world.playerEntityId] || 0) > 100,
  },
  // Acquisition
  {
    type: 'acquisition',
    titleTR: 'Stratejik Satın Alma',
    descTR: 'En az 1 rakip firmayı satın al',
    getTarget: (_world, _current) => 1,
    getCurrent: (world) => world.completedAcquisitions.filter(
      a => a.buyerEntityId === world.playerEntityId
    ).length,
    difficulty: 'stretch',
    reward: 'Pazar Hakimiyeti Bonusu, Kurul Güveni +20',
    condition: (world) => (Finances.cash[world.playerEntityId] || 0) > 50_000_000_00,
  },
];

/**
 * Generate 3-5 objectives based on current company state
 */
function generateObjectives(world: GameWorld): BoardObjective[] {
  const objectives: BoardObjective[] = [];
  const usedTypes = new Set<string>();

  // Filter eligible templates
  const eligible = OBJECTIVE_POOL.filter(t => t.condition(world));

  // Shuffle
  const shuffled = [...eligible].sort(() => Math.random() - 0.5);

  // Pick 3-5 objectives, ensuring variety
  const targetCount = 3 + Math.floor(Math.random() * 3); // 3-5 objectives

  for (const template of shuffled) {
    if (objectives.length >= targetCount) break;

    // Ensure type variety (max 1 per type unless we're short)
    if (usedTypes.has(template.type) && objectives.length < targetCount - 1) continue;
    usedTypes.add(template.type);

    const currentVal = template.getCurrent(world);
    const targetVal = template.getTarget(world, currentVal);

    // Skip if already achieved or target makes no sense
    if (template.type === 'debt_reduction') {
      // For debt reduction, current should be ABOVE target (lower is better)
      if (currentVal <= targetVal) continue;
    } else {
      if (currentVal >= targetVal) continue;
    }

    objectives.push({
      id: `obj_${world.year}_${template.type}_${Math.floor(Math.random() * 1000)}`,
      type: template.type,
      title: template.titleTR,
      description: template.descTR,
      targetValue: targetVal,
      currentValue: currentVal,
      startValue: currentVal,
      difficulty: template.difficulty,
      reward: template.reward,
      completed: false,
      year: world.year,
    });
  }

  // Ensure at least 3 objectives
  if (objectives.length < 3) {
    // Fallback: always add building count and employee count
    const fallbacks = OBJECTIVE_POOL.filter(t => 
      t.type === 'building_count' || t.type === 'employee_count' || t.type === 'reputation'
    );
    for (const fb of fallbacks) {
      if (objectives.length >= 3) break;
      if (objectives.find(o => o.type === fb.type)) continue;
      const curr = fb.getCurrent(world);
      const tgt = fb.getTarget(world, curr);
      if (curr >= tgt) continue;
      objectives.push({
        id: `obj_${world.year}_${fb.type}_fb`,
        type: fb.type,
        title: fb.titleTR,
        description: fb.descTR,
        targetValue: tgt,
        currentValue: curr,
        startValue: curr,
        difficulty: fb.difficulty,
        reward: fb.reward,
        completed: false,
        year: world.year,
      });
    }
  }

  return objectives;
}

// ============================================================================
// PROGRESS TRACKING
// ============================================================================

function updateObjectiveProgress(world: GameWorld): void {
  for (const obj of world.boardObjectives) {
    if (obj.completed) continue;
    if (obj.year !== world.year) continue;

    // Re-calculate current value
    const template = OBJECTIVE_POOL.find(t => t.type === obj.type);
    if (template) {
      obj.currentValue = template.getCurrent(world);
    }

    // Check completion
    if (obj.type === 'debt_reduction') {
      // Lower is better for debt
      obj.completed = obj.currentValue <= obj.targetValue;
    } else {
      obj.completed = obj.currentValue >= obj.targetValue;
    }
  }
}

// ============================================================================
// YEAR-END EVALUATION
// ============================================================================

function evaluateAnnualPerformance(world: GameWorld): AnnualScorecard {
  const yearObjectives = world.boardObjectives.filter(o => o.year === world.year);

  // Calculate score
  let totalWeight = 0;
  let achievedWeight = 0;

  for (const obj of yearObjectives) {
    const weight = obj.difficulty === 'stretch' ? 3 : obj.difficulty === 'ambitious' ? 2 : 1;
    totalWeight += weight;

    if (obj.completed) {
      achievedWeight += weight;
    } else {
      // Partial credit for progress
      let progress = 0;
      if (obj.type === 'debt_reduction') {
        // Reversed: less debt = better
        const totalNeeded = obj.startValue - obj.targetValue;
        const achieved = obj.startValue - obj.currentValue;
        progress = totalNeeded > 0 ? Math.max(0, achieved / totalNeeded) : 0;
      } else {
        const totalNeeded = obj.targetValue - obj.startValue;
        const achieved = obj.currentValue - obj.startValue;
        progress = totalNeeded > 0 ? Math.max(0, achieved / totalNeeded) : 0;
      }
      achievedWeight += weight * progress * 0.5; // 50% credit for partial
    }
  }

  const rawScore = totalWeight > 0 ? Math.round((achievedWeight / totalWeight) * 100) : 50;

  // Grade
  let grade: AnnualScorecard['grade'] = 'C';
  if (rawScore >= 95) grade = 'S';
  else if (rawScore >= 80) grade = 'A';
  else if (rawScore >= 65) grade = 'B';
  else if (rawScore >= 50) grade = 'C';
  else if (rawScore >= 30) grade = 'D';
  else grade = 'F';

  // Trust Change
  let trustChange = 0;
  if (grade === 'S') trustChange = 25;
  else if (grade === 'A') trustChange = 15;
  else if (grade === 'B') trustChange = 5;
  else if (grade === 'C') trustChange = -5;
  else if (grade === 'D') trustChange = -15;
  else trustChange = -25;

  // CEO Bonus
  let bonus = 0;
  if (grade === 'S') bonus = 5_000_000_00; // $5M
  else if (grade === 'A') bonus = 2_000_000_00; // $2M
  else if (grade === 'B') bonus = 500_000_00; // $500K

  // Consecutive failures
  const failed = grade === 'D' || grade === 'F';
  const consecutiveFailures = failed ? world.consecutiveFailures + 1 : 0;

  return {
    year: world.year,
    objectives: [...yearObjectives],
    score: rawScore,
    grade,
    trustChange,
    bonusAwarded: bonus,
    consecutiveFailures,
  };
}

// ============================================================================
// MAIN SYSTEM TICK
// ============================================================================

export const boardObjectiveSystem = (world: GameWorld) => {
  // Only run monthly
  if (world.tick % TICKS_PER_MONTH !== 0) return world;
  if (world.tick === 0) return world;

  // === JANUARY 1st: Generate new objectives ===
  if (world.month === 1 && world.lastObjectiveYear < world.year) {
    // First: evaluate previous year if we have objectives
    if (world.boardObjectives.length > 0 && world.annualScorecards.length === 0 || 
        (world.annualScorecards.length > 0 && world.annualScorecards[world.annualScorecards.length - 1].year < world.year - 1)) {
      // Skip first year evaluation
    } else if (world.boardObjectives.filter(o => o.year === world.year - 1).length > 0) {
      // Evaluate previous year
      // Update objectives one last time before grading
      for (const obj of world.boardObjectives) {
        if (obj.year === world.year - 1 && !obj.completed) {
          const template = OBJECTIVE_POOL.find(t => t.type === obj.type);
          if (template) {
            obj.currentValue = template.getCurrent(world);
            if (obj.type === 'debt_reduction') {
              obj.completed = obj.currentValue <= obj.targetValue;
            } else {
              obj.completed = obj.currentValue >= obj.targetValue;
            }
          }
        }
      }

      const scorecard = evaluateAnnualPerformance({ ...world, year: world.year - 1 });
      world.annualScorecards.push(scorecard);
      world.consecutiveFailures = scorecard.consecutiveFailures;

      // Apply trust change to board
      const currentReputation = Company.reputation[world.playerEntityId] || 50;
      Company.reputation[world.playerEntityId] = Math.max(0, Math.min(100, currentReputation + scorecard.trustChange));

      // CEO Bonus
      if (scorecard.bonusAwarded > 0) {
        Finances.cash[world.playerEntityId] += scorecard.bonusAwarded;
        world.cash += scorecard.bonusAwarded;
      }

      // News
      world.newsFeed.unshift({
        id: `annual_review_${world.year - 1}`,
        type: 'finance',
        title: `Yıllık CEO Performans Değerlendirmesi: Not ${scorecard.grade}`,
        content: `${world.year - 1} yılı değerlendirmesi tamamlandı. Skor: ${scorecard.score}/100. Kurul güveni ${scorecard.trustChange >= 0 ? '+' : ''}${scorecard.trustChange} puan değişti.`,
        timestamp: Date.now()
      });

      if (typeof window !== 'undefined') {
        const isGood = scorecard.grade === 'S' || scorecard.grade === 'A' || scorecard.grade === 'B';
        window.dispatchEvent(new CustomEvent('game-notification', {
          detail: {
            title: `📊 ${world.year - 1} Performans Karnesi: ${scorecard.grade}`,
            message: isGood 
              ? `Tebrikler! ${scorecard.score}/100 puan. ${scorecard.bonusAwarded > 0 ? `CEO Bonus: $${(scorecard.bonusAwarded / 100).toLocaleString()}` : ''}`
              : `Uyarı! ${scorecard.score}/100 puan. Kurul güveni ${scorecard.trustChange} puan düştü.${world.consecutiveFailures >= 2 ? ' SON ŞANS!' : ''}`,
            type: isGood ? 'success' : 'danger',
            timestamp: Date.now()
          }
        }));

        // GAME OVER CHECK
        if (world.consecutiveFailures >= 3) {
          window.dispatchEvent(new CustomEvent('game-notification', {
            detail: {
              title: '🚨 CEO GÖREVİNDEN ALINDI!',
              message: 'Üst üste 3 yıl başarısız performans sonrası Yönetim Kurulu sizi görevden aldı. Oyun bitti.',
              type: 'danger',
              timestamp: Date.now()
            }
          }));
          // Set game to pause state — actual Game Over UI would be triggered here
          world.paused = true;
        }
      }
    }

    // Generate new objectives for this year
    const newObjectives = generateObjectives(world);
    world.boardObjectives.push(...newObjectives);
    world.lastObjectiveYear = world.year;

    // Announce
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('game-notification', {
        detail: {
          title: `📋 ${world.year} Yıllık Hedefler Belirlendi`,
          message: `Yönetim Kurulu ${newObjectives.length} yeni stratejik hedef belirledi. Yönetim Merkezi'nden kontrol edin.`,
          type: 'info',
          timestamp: Date.now()
        }
      }));
    }

    world.newsFeed.unshift({
      id: `objectives_${world.year}`,
      type: 'market',
      title: `${world.year} Yıllık Stratejik Hedefler Açıklandı`,
      content: `Yönetim Kurulu ${newObjectives.length} yeni hedef belirledi: ${newObjectives.map(o => o.title).join(', ')}`,
      timestamp: Date.now()
    });
  }

  // === MONTHLY: Update progress ===
  updateObjectiveProgress(world);

  return world;
}

// ============================================================================
// HELPER EXPORTS (for UI)
// ============================================================================

export function getActiveObjectives(world: GameWorld): BoardObjective[] {
  return world.boardObjectives.filter(o => o.year === world.year);
}

export function getObjectiveProgress(obj: BoardObjective): number {
  if (obj.completed) return 100;
  if (obj.type === 'debt_reduction') {
    const totalNeeded = obj.startValue - obj.targetValue;
    if (totalNeeded <= 0) return 100;
    const achieved = obj.startValue - obj.currentValue;
    return Math.max(0, Math.min(100, Math.round((achieved / totalNeeded) * 100)));
  } else {
    const totalNeeded = obj.targetValue - obj.startValue;
    if (totalNeeded <= 0) return 100;
    const achieved = obj.currentValue - obj.startValue;
    return Math.max(0, Math.min(100, Math.round((achieved / totalNeeded) * 100)));
  }
}

export function formatObjectiveValue(obj: BoardObjective): { current: string; target: string } {
  const fmt = (v: number, type: ObjectiveType): string => {
    if (type === 'revenue_growth' || type === 'stock_price') {
      const dollars = v / 100;
      if (Math.abs(dollars) >= 1e6) return `$${(dollars / 1e6).toFixed(1)}M`;
      if (Math.abs(dollars) >= 1e3) return `$${(dollars / 1e3).toFixed(0)}K`;
      return `$${dollars.toFixed(0)}`;
    }
    if (type === 'profit_margin' || type === 'debt_reduction') return `${v}%`;
    return v.toString();
  };
  return {
    current: fmt(obj.currentValue, obj.type),
    target: fmt(obj.targetValue, obj.type),
  };
}
