import { defineQuery } from 'bitecs'
import {
  Company,
  Finances,
  ProductBrand,
  CityEconomicData
} from '../components'
import { GameWorld } from '../world'

const TICKS_PER_MONTH = 900 // 30 days * 30 ticks

export const geopoliticsSystem = (world: GameWorld) => {
  // Only run geopolitics constraints monthly
  if (world.tick % TICKS_PER_MONTH !== 0 || world.tick === 0) return world

  const companyQuery = defineQuery([Company, Finances])
  const activeCompanies = companyQuery(world.ecsWorld)

  const brandQuery = defineQuery([ProductBrand])
  const allBrands = brandQuery(world.ecsWorld)

  // Calculate market share per company
  const companyMarketShareMap = new Map<number, { totalShare: number; brandCount: number }>()

  for (const bEid of allBrands) {
    const compId = ProductBrand.companyId[bEid]
    if (compId === 0) continue

    const share = ProductBrand.marketShare[bEid] || 0
    const entry = companyMarketShareMap.get(compId) || { totalShare: 0, brandCount: 0 }
    entry.totalShare += share
    entry.brandCount += 1
    companyMarketShareMap.set(compId, entry)
  }

  // Evaluate each company
  for (const compId of activeCompanies) {
    const shareData = companyMarketShareMap.get(compId)
    if (!shareData || shareData.brandCount === 0) continue

    const avgMarketShare = shareData.totalShare / shareData.brandCount

    // ANTITRUST MONOPOLY CHECK: > 70% average market share
    if (avgMarketShare > 70) {
      const isPlayer = compId === world.playerEntityId
      
      // Fine is 15% of total revenue from last month, or at least $50M
      const revenue = Company.revenueLastMonth[compId] || 0
      const fineAmount = Math.max(50_000_000_00, Math.floor(revenue * 0.15)) // 15% or min 50M
      
      Finances.cash[compId] -= fineAmount
      if (isPlayer) {
        world.cash -= fineAmount
      }

      // Massive reputation hit
      const currentRep = Company.reputation[compId] || 50
      Company.reputation[compId] = Math.max(0, currentRep - 25)

      // Notify
      const compName = world.dataStore.getCompany(compId)?.name || `Company #${compId}`
      
      world.newsFeed.unshift({
        id: `news_antitrust_${compId}_${world.tick}`,
        type: 'market',
        title: `news.antitrust_action_title|{"company":"${compName}"}`,
        content: `news.antitrust_action_content|{"fine":"$${(fineAmount/100000000).toFixed(1)}M"}`,
        timestamp: Date.now()
      })

      if (isPlayer && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('game-notification', {
          detail: {
            title: '⚖️ ANTITRUST FINE',
            message: `Global regulators have deemed your ${avgMarketShare.toFixed(1)}% market share anti-competitive. You have been fined $${(fineAmount/100).toLocaleString()}.`,
            type: 'error',
            timestamp: Date.now()
          }
        }))
      }
    }

    // ECONOMIC BAILOUT: If company is failing during a deep recession
    const cityQuery = defineQuery([CityEconomicData])
    const cities = cityQuery(world.ecsWorld)
    const gdpGrowth = cities.length > 0 ? (CityEconomicData.gdpGrowthRate[cities[0]] || 0) : 0

    if (gdpGrowth < -100) { // Deep recession (-1.0% growth)
      const cash = Finances.cash[compId] || 0
      if (cash < 0 && avgMarketShare > 5) {
        // "Too big to fail" bailout
        const bailoutAmount = Math.abs(cash) + 10_000_000_00 // Cover debt + give $10M buffer
        Finances.cash[compId] += bailoutAmount
        if (compId === world.playerEntityId) {
          world.cash += bailoutAmount
        }

        const compName = world.dataStore.getCompany(compId)?.name || `Company #${compId}`
        world.newsFeed.unshift({
          id: `news_bailout_${compId}_${world.tick}`,
          type: 'finance',
          title: `news.bailout_title|{"company":"${compName}"}`,
          content: `news.bailout_content|{"amount":"$${(bailoutAmount/100000000).toFixed(1)}M"}`,
          timestamp: Date.now()
        })
      }
    }
  }

  return world
}
