import { defineQuery } from 'bitecs'
import { CityEconomicData, Building, Company } from '../components'
import { GameWorld } from '../world'
import { getEconomicCycle } from './MacroUtils'
import { getLegislationMultiplier } from './LegislationSystem'

/**
 * MacroEconomySystem — Macro-Economic Simulation Engine
 *
 * Simulates city-level and global economic dynamics:
 *   1. Population dynamics (growth, migration)
 *   2. Consumer sentiment & purchasing power (drives RetailSystem demand)
 *   3. Interest rate cycles (drives FinancialSystem loan costs)
 *   4. Inflation (drives wage costs, building costs)
 *   5. Tax policy (corporate tax on profits)
 *   6. Unemployment → labor pool → wage pressure
 *   7. GDP growth tracking
 *   8. Industry demand multiplier (sector booms/busts)
 *
 * Cadence:
 *   - Daily (30 ticks): Consumer sentiment, purchasing power micro-adjustments
 *   - Monthly (900 ticks): Interest rates, inflation, tax policy, GDP snapshot
 *
 * Data Flow:
 *   MacroEconomySystem → CityEconomicData.interestRate → FinancialSystem (loan costs)
 *   MacroEconomySystem → CityEconomicData.purchasingPower → RetailSystem (demand)
 *   MacroEconomySystem → CityEconomicData.unemployment → ManagementSystem (hiring costs)
 *   MacroEconomySystem → CityEconomicData.industryDemandMult → ProductionSystem (utilization)
 *
 * Energy Market:
 *   MacroEconomySystem.globalFuelPrice → LogisticsSystem (freight costs)
 */

export let globalFuelPrice = 8000 // Base $80.00 in cents

const TICKS_PER_DAY = 30
const TICKS_PER_MONTH = 900

export const macroEconomySystem = (world: GameWorld) => {
  const cityQuery = defineQuery([CityEconomicData])
  const cities = cityQuery(world.ecsWorld)

  if (cities.length === 0) return world

  const isNewDay = world.tick % TICKS_PER_DAY === 0
  const isNewMonth = world.tick % TICKS_PER_MONTH === 0

  if (!isNewDay) return world

  // Global Economic Cycle (shared across all cities)
  const { phase: cyclePhase, isRecession, isBoom, oilPriceBase, isHyperGrowth, isDepression } = getEconomicCycle(world.tick)

  // 1. Daily Energy Market Micro-fluctuations
  if (isNewDay) {
    const volatility = isBoom ? 150 : (isRecession ? 300 : 50)
    const targetFuel = (oilPriceBase * 100) + (Math.random() * 500 - 250) // $ per barrel in cents
    globalFuelPrice = Math.floor(globalFuelPrice + (targetFuel - globalFuelPrice) * 0.05 + (Math.random() * volatility - volatility / 2))
    globalFuelPrice = Math.max(3000, Math.min(18000, globalFuelPrice)) // Cap $30 - $180
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  MONTHLY: Structural Economic Updates
  // ═══════════════════════════════════════════════════════════════════════
  if (isNewMonth && world.tick > 0) {
    // Count total businesses across all companies (proxy for economic health)
    const buildingQuery = defineQuery([Building, Company])
    const totalBuildings = buildingQuery(world.ecsWorld).length

    for (const cityId of cities) {
      // ─── 1. Interest Rate Policy ───
      const currentRate = CityEconomicData.interestRate[cityId] || 500 // Default 5.0%
      let targetRate: number

      if (isHyperGrowth) {
        targetRate = 900 + Math.floor(Math.random() * 300) // 9.0-12.0% (Hyperinflation defense)
      } else if (isBoom) {
        targetRate = 600 + Math.floor(Math.random() * 200) // 6.0-8.0%
      } else if (isDepression) {
        targetRate = Math.floor(Math.random() * 50) // 0.0-0.5% (ZIRP)
      } else if (isRecession) {
        targetRate = 150 + Math.floor(Math.random() * 100) // 1.5-2.5%
      } else {
        targetRate = 350 + Math.floor(Math.random() * 150) // 3.5-5.0%
      }

      // Gradual adjustment (central banks don't move fast, except in crisis)
      const rateSpeed = isDepression ? 0.35 : 0.15; 
      const rateDelta = (targetRate - currentRate) * rateSpeed
      CityEconomicData.interestRate[cityId] = Math.max(0, Math.min(1800,
        Math.floor(currentRate + rateDelta)
      ))

      // ─── 2. Inflation Dynamics ───
      const unemployment = CityEconomicData.unemployment[cityId] || 6
      const employmentFactor = Math.max(0, (100 - unemployment) / 100)

      let baseInflation = 200 // 2.0% baseline
      if (isHyperGrowth) baseInflation += 400 // Massive demand-pull
      else if (isBoom) baseInflation += 150
      if (unemployment < 4) baseInflation += 150 // Wage-push
      if (isDepression) baseInflation -= 300 // Massive deflation
      else if (isRecession) baseInflation -= 100

      // UBI injects massive cash into the economy → inflation spike
      const ubiInflationMult = getLegislationMultiplier(world, 'ubi')
      if (ubiInflationMult > 1) baseInflation += 300 // +3.0% from UBI cash injection

      const activityInflation = Math.floor(totalBuildings * 0.5)
      baseInflation += Math.min(activityInflation, 150)

      const currentInflation = CityEconomicData.inflationRate[cityId] || 200
      CityEconomicData.inflationRate[cityId] = Math.max(-500, Math.min(2500,
        Math.floor(currentInflation + (baseInflation - currentInflation) * 0.1)
      ))

      // ─── 3. Tax Policy ───
      const currentTax = CityEconomicData.taxRate[cityId] || 20
      if (Math.random() < 0.05) { 
        const taxChange = isDepression ? -5 : (Math.floor(Math.random() * 5) - 2)
        CityEconomicData.taxRate[cityId] = Math.max(5, Math.min(60,
          currentTax + taxChange
        ))
      }

      // ─── 4. GDP Growth Rate ───
      const sentiment = CityEconomicData.consumerSentiment[cityId] || 50
      const sentimentFactor = (sentiment - 50) / 50 

      const gdpGrowth = Math.floor(
        200 + // Base 2%
        (cyclePhase * 350) + // Wave effect ±3.5%
        (sentimentFactor * 150) + // Sentiment ±1.5%
        (employmentFactor * 50) + 
        (Math.random() * 60 - 30) // Noise ±0.3%
      )

      CityEconomicData.gdpGrowthRate[cityId] = Math.max(-1200, Math.min(1200, gdpGrowth))

      // ─── 5. Industry Demand Multiplier ───
      const demandBase = 1.0
      // Severe cycle factors mapped directly
      const cycleFactor = cyclePhase * 0.35 // ±35%
      const sentimentBoost = (sentiment - 50) / 150 // ±33% from extreme sentiment
      const popFactor = CityEconomicData.population[cityId] > 500000 ? 0.05 : -0.05
      
      const ubiMult = getLegislationMultiplier(world, 'ubi')
      const finalDemandMult = (demandBase + cycleFactor + sentimentBoost + popFactor) * ubiMult

      CityEconomicData.industryDemandMult[cityId] =
        Math.max(0.2, Math.min(2.5 * ubiMult, finalDemandMult))
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  //  DAILY: Micro-Adjustments
  // ═══════════════════════════════════════════════════════════════════════
  for (const cityId of cities) {
    // ─── Population Dynamics ───
    const currentPop = CityEconomicData.population[cityId]
    if (currentPop === 0) continue

    // Natural growth: 0.01-0.04% daily depending on conditions
    let growthRate: number
    if (isRecession) {
      growthRate = 0.9998 // Slight decline/emigration
    } else if (isBoom) {
      growthRate = 1.0004 // Immigration attracts people
    } else {
      growthRate = 1.0001 // Normal natural growth
    }

    // Large cities grow slower (diminishing returns)
    if (currentPop > 1000000) growthRate *= 0.999

    CityEconomicData.population[cityId] = Math.floor(currentPop * growthRate)

    // ─── Consumer Sentiment ───
    // Follows economic cycle with city-specific noise
    const sentiment = CityEconomicData.consumerSentiment[cityId] || 50
    let targetSentiment = 50 + (cyclePhase * 30) + (Math.random() * 10 - 5)

    const ubiMult = getLegislationMultiplier(world, 'ubi')
    if (ubiMult > 1) targetSentiment = 100 // UBI makes consumers ecstatic

    // Sentiment also influenced by unemployment (negative) and wage growth (positive)
    const unemployment = CityEconomicData.unemployment[cityId] || 6
    const unemploymentPenalty = unemployment > 8 ? -(unemployment - 8) * 0.5 : 0
    const adjustedTarget = Math.max(5, Math.min(100, targetSentiment + unemploymentPenalty))

    CityEconomicData.consumerSentiment[cityId] = Math.max(1, Math.min(100,
      Math.floor(sentiment + (adjustedTarget - sentiment) * 0.05)
    ))

    // ─── Purchasing Power ───
    // Follows sentiment with a lag, adjusted by inflation erosion
    const pp = CityEconomicData.purchasingPower[cityId] || 50
    const inflationErosion = (CityEconomicData.inflationRate[cityId] || 200) / 10000 // Small daily erosion
    let basePP = 40 + (CityEconomicData.consumerSentiment[cityId] / 2)
    
    if (ubiMult > 1) basePP = 100 // UBI gives max purchasing power unconditionally
    
    const adjustedPP = basePP * (1 - inflationErosion)

    CityEconomicData.purchasingPower[cityId] = Math.max(5, Math.min(100,
      Math.floor(pp + (adjustedPP - pp) * 0.02)
    ))

    // ─── Wages ───
    const wage = CityEconomicData.realWage[cityId]
    if (wage > 0) {
      // Wage growth = inflation + productivity premium - unemployment drag
      const inflationMult = 1 + (CityEconomicData.inflationRate[cityId] || 200) / (365 * 10000)
      const laborTightness = unemployment < 5 ? 1.0002 : 1.0 // Tight labor market pushes wages up
      const recessionDrag = isRecession ? 0.9999 : 1.0

      // UBI wage surge: guaranteed income means workers demand much higher pay
      const ubiWageSurge = ubiMult > 1 ? 2.5 : 1.0

      CityEconomicData.realWage[cityId] = Math.floor(wage * inflationMult * laborTightness * recessionDrag * ubiWageSurge)
    }

    // ─── Unemployment ───
    // Structural rate influenced by cycle, drifts toward target
    // UBI: workers voluntarily exit low-paid jobs → target drops to 2%
    const baseTargetUnemployment = isRecession ? 12 : (isBoom ? 3 : 6)
    const targetUnemployment = ubiMult > 1 ? 2 : baseTargetUnemployment
    const u = CityEconomicData.unemployment[cityId] || 6
    const newU = u + (targetUnemployment - u) * 0.01

    // Add small random shocks
    const shock = (Math.random() - 0.5) * 0.3
    CityEconomicData.unemployment[cityId] = Math.max(1, Math.min(30,
      Math.round((newU + shock) * 10) / 10
    ))
  }

  return world
}
