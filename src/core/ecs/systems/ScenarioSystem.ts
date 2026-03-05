import { defineQuery } from 'bitecs'
import {
  CityEconomicData,
  Stock,
  Company,
  ProductionOutput,
  HumanResources,
  Factory,
  CompanyTechnology,
  Building
} from '../components'
import { GameWorld } from '../world'
import { pushEvent } from './EventSystem'

/**
 * ScenarioSystem — Dynamic World Events Engine
 *
 * Triggers and manages global economic / social scenarios with REAL world-state
 * mutations. Each scenario has a duration tracked via world.activeWorldEvents.
 *
 * Scenarios:
 *   1. Market Crash    — Stock prices -25..40%, sentiment -30, 3 months
 *   2. Industrial Strike — Production utilization 50%, morale -15, 1 month
 *   3. Tech Boom       — Factory efficiency +20, tech +5 on active R&D, 2 months
 *   4. Global Pandemic  — Sentiment -40, retail demand -50%, logistics +80%, 3 months
 *   5. Trade War        — Import tariff doubled, cross-city logistics 3x, 4 months
 *
 * Other systems check world.activeWorldEvents for temporary multipliers.
 */

const TICKS_PER_MONTH = 900

// Helper to check if a scenario is currently active
export function hasActiveEvent(world: GameWorld, eventType: string): boolean {
  if (!world.activeWorldEvents) return false
  return world.activeWorldEvents.some(e => e.type === eventType)
}

// Helper to get the effect value of an active event (returns 1.0 if not active)
export function getEventMultiplier(world: GameWorld, eventType: string): number {
  if (!world.activeWorldEvents) return 1.0
  const event = world.activeWorldEvents.find(e => e.type === eventType)
  return event ? event.effectValue : 1.0
}

export const scenarioSystem = (world: GameWorld) => {
  if (!world.activeWorldEvents) world.activeWorldEvents = []

  // ─── 1. Tick down active events and remove expired ones ───
  for (let i = world.activeWorldEvents.length - 1; i >= 0; i--) {
    world.activeWorldEvents[i].remainingTicks--
    if (world.activeWorldEvents[i].remainingTicks <= 0) {
      const expired = world.activeWorldEvents[i]
      world.activeWorldEvents.splice(i, 1)

      // Announce expiration
      pushEvent({
        id: `scenario_end_${expired.type}_${world.tick}`,
        title: `notifications.scenario_${expired.type}_ended_title`,
        message: `notifications.scenario_${expired.type}_ended`,
        type: 'success',
        timestamp: Date.now()
      })

      // Dispatch UI notification
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('game-notification', {
          detail: {
            message: `notifications.scenario_${expired.type}_ended`,
            type: 'success',
            timestamp: Date.now()
          }
        }))
      }
    }
  }

  // ─── 2. Trigger new scenarios periodically (~3 months) ───
  if (world.tick > 0 && world.tick % (TICKS_PER_MONTH * 3) === 0) {
    const rand = Math.random()

    if (rand < 0.15) {
      triggerMarketCrash(world)
    } else if (rand < 0.30) {
      triggerIndustrialStrike(world)
    } else if (rand < 0.45) {
      triggerTechBoom(world)
    } else if (rand < 0.55) {
      triggerPandemic(world)
    } else if (rand < 0.65) {
      triggerTradeWar(world)
    }
    // 35% chance: nothing happens (peaceful quarter)
  }

  return world
}

// ═══════════════════════════════════════════════════════════════════════════
//  SCENARIO TRIGGERS — each applies real world-state mutations
// ═══════════════════════════════════════════════════════════════════════════

function triggerMarketCrash(world: GameWorld) {
  if (hasActiveEvent(world, 'marketCrash')) return

  // 1. Slash stock prices 25-40%
  const stockQuery = defineQuery([Stock, Company])
  const stocks = stockQuery(world.ecsWorld)
  for (const sid of stocks) {
    const drop = 0.60 + Math.random() * 0.15 // Keep 60-75% (drop 25-40%)
    Stock.sharePrice[sid] = Math.floor(Stock.sharePrice[sid] * drop)
  }

  // 2. Slash consumer sentiment by 30
  const cityQuery = defineQuery([CityEconomicData])
  const cities = cityQuery(world.ecsWorld)
  for (const cid of cities) {
    CityEconomicData.consumerSentiment[cid] = Math.max(5,
      CityEconomicData.consumerSentiment[cid] - 30
    )
  }

  // 3. Track with duration (3 months)
  world.activeWorldEvents.push({
    type: 'marketCrash',
    remainingTicks: TICKS_PER_MONTH * 3,
    effectValue: 0.65 // Demand multiplier during crash
  })

  pushEvent({
    id: `crash-${world.tick}`,
    title: 'notifications.scenario_marketCrash_title',
    message: 'notifications.scenario_marketCrash',
    type: 'danger',
    timestamp: Date.now()
  })

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('game-notification', {
      detail: {
        message: 'notifications.scenario_marketCrash',
        type: 'danger',
        timestamp: Date.now()
      }
    }))
  }
}

function triggerIndustrialStrike(world: GameWorld) {
  if (hasActiveEvent(world, 'industrialStrike')) return

  // 1. Halve production utilization on all player factories
  const prodQuery = defineQuery([Building, ProductionOutput, Company])
  const buildings = prodQuery(world.ecsWorld)
  for (const bid of buildings) {
    ProductionOutput.utilization[bid] = Math.floor(ProductionOutput.utilization[bid] * 0.5)
  }

  // 2. Drop morale by 15 across all buildings
  const hrQuery = defineQuery([HumanResources, Building])
  const hrBuildings = hrQuery(world.ecsWorld)
  for (const hid of hrBuildings) {
    HumanResources.morale[hid] = Math.max(0, HumanResources.morale[hid] - 15)
  }

  // 3. Track (1 month)
  world.activeWorldEvents.push({
    type: 'industrialStrike',
    remainingTicks: TICKS_PER_MONTH,
    effectValue: 0.50
  })

  pushEvent({
    id: `strike-${world.tick}`,
    title: 'notifications.scenario_industrialStrike_title',
    message: 'notifications.scenario_industrialStrike',
    type: 'warning',
    timestamp: Date.now()
  })

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('game-notification', {
      detail: {
        message: 'notifications.scenario_industrialStrike',
        type: 'warning',
        timestamp: Date.now()
      }
    }))
  }
}

function triggerTechBoom(world: GameWorld) {
  if (hasActiveEvent(world, 'techBoom')) return

  // 1. Boost factory efficiency by +20
  const factoryQuery = defineQuery([Factory, Building])
  const factories = factoryQuery(world.ecsWorld)
  for (const fid of factories) {
    Factory.efficiency[fid] = Math.min(100, Factory.efficiency[fid] + 20)
  }

  // 2. Accelerate all active R&D by +5 tech levels
  const techQuery = defineQuery([CompanyTechnology])
  const techEntities = techQuery(world.ecsWorld)
  for (const tid of techEntities) {
    CompanyTechnology.techLevel[tid] += 5
  }

  // 3. Track (2 months)
  world.activeWorldEvents.push({
    type: 'techBoom',
    remainingTicks: TICKS_PER_MONTH * 2,
    effectValue: 1.20
  })

  pushEvent({
    id: `techboom-${world.tick}`,
    title: 'notifications.scenario_techBoom_title',
    message: 'notifications.scenario_techBoom',
    type: 'success',
    timestamp: Date.now()
  })

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('game-notification', {
      detail: {
        message: 'notifications.scenario_techBoom',
        type: 'success',
        timestamp: Date.now()
      }
    }))
  }
}

function triggerPandemic(world: GameWorld) {
  if (hasActiveEvent(world, 'pandemic')) return

  // 1. Consumer sentiment -40
  const cityQuery = defineQuery([CityEconomicData])
  const cities = cityQuery(world.ecsWorld)
  for (const cid of cities) {
    CityEconomicData.consumerSentiment[cid] = Math.max(5,
      CityEconomicData.consumerSentiment[cid] - 40
    )
    // Halt population growth temporarily (set very low target)
    CityEconomicData.gdpGrowthRate[cid] = Math.max(-800, CityEconomicData.gdpGrowthRate[cid] - 500)
  }

  // 2. Track (3 months) — RetailSystem and LogisticsSystem check this
  world.activeWorldEvents.push({
    type: 'pandemic',
    remainingTicks: TICKS_PER_MONTH * 3,
    effectValue: 0.50 // 50% retail demand, 180% logistics cost
  })

  pushEvent({
    id: `pandemic-${world.tick}`,
    title: 'notifications.scenario_pandemic_title',
    message: 'notifications.scenario_pandemic',
    type: 'danger',
    timestamp: Date.now()
  })

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('game-notification', {
      detail: {
        message: 'notifications.scenario_pandemic',
        type: 'danger',
        timestamp: Date.now()
      }
    }))
  }
}

function triggerTradeWar(world: GameWorld) {
  if (hasActiveEvent(world, 'tradeWar')) return

  // Track (4 months) — LogisticsSystem checks this for cross-city cost multiplier
  world.activeWorldEvents.push({
    type: 'tradeWar',
    remainingTicks: TICKS_PER_MONTH * 4,
    effectValue: 3.0 // 3x cross-city logistics cost
  })

  pushEvent({
    id: `tradewar-${world.tick}`,
    title: 'notifications.scenario_tradeWar_title',
    message: 'notifications.scenario_tradeWar',
    type: 'warning',
    timestamp: Date.now()
  })

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('game-notification', {
      detail: {
        message: 'notifications.scenario_tradeWar',
        type: 'warning',
        timestamp: Date.now()
      }
    }))
  }
}
