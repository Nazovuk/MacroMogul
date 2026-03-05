import { defineQuery, hasComponent } from 'bitecs'
import { Building, MarketData, Inventory, Company, CompanyTechnology, ProductBrand, CityEconomicData, Position, Finances } from '../components'
import { GameWorld } from '../world'
import { ProductCategory } from '../../data/types'

/**
 * EconomySystem manages high-level economic indicators:
 * 1. Updates product quality based on manufacturing and tech.
 * 2. Adjusts market share based on price vs. quality.
 * 3. Handles price inflation and macro trends.
 */
import { ProductionOutput } from '../components'

const TICKS_PER_MONTH = 900 // 30 days * 30 ticks

export const economySystem = (world: GameWorld) => {
  const isNewMonth = world.tick % TICKS_PER_MONTH === 0
  const buildingQuery = defineQuery([Building, MarketData, Inventory, ProductionOutput, Company])
  const entities = buildingQuery(world.ecsWorld)

  // Cache company tech levels for this tick
  const techQuery = defineQuery([CompanyTechnology])
  const techEntities = techQuery(world.ecsWorld)
  const techMap: Record<string, number> = {} // "compId-prodId" -> level
  
  for (const tid of techEntities) {
    const key = `${CompanyTechnology.companyId[tid]}-${CompanyTechnology.productId[tid]}`
    techMap[key] = CompanyTechnology.techLevel[tid]
  }

  // Cache city data
  const cityQuery = defineQuery([CityEconomicData, Position])
  const cityEntities = cityQuery(world.ecsWorld)
  const cityEconomy: Record<number, { pop: number, pp: number, demandMult: number }> = {}
  for (const cid of cityEntities) {
      cityEconomy[Position.cityId[cid]] = {
          pop: CityEconomicData.population[cid],
          pp: CityEconomicData.purchasingPower[cid],
          demandMult: CityEconomicData.industryDemandMult[cid] || 1.0,
      };
  }

  // Track total output per product
  const productTotals: Record<number, number> = {}
  
  // First pass: Calculate Price/Quality and Sum Totals
  for (const id of entities) {
    const prodId = Inventory.productId[id]
    const compId = Company.companyId[id]
    if (prodId === 0) continue

    // 1. Quality & Price Baseline
    // Quality is now tied to Company specific Product Technology level
    const techKey = `${compId}-${prodId}`
    const techLevel = techMap[techKey] || 40 // default starting quality if not researched
    
    MarketData.quality[id] = techLevel

    if (MarketData.price[id] === 0) {
        const prodData = world.dataStore.getProduct(prodId)
        if (prodData) {
            MarketData.price[id] = prodData.basePrice * 100
        }
    }

    // 4. Brand Integration
    // Get brand awareness for this product/company
    const brandQuery = defineQuery([ProductBrand])
    const brands = brandQuery(world.ecsWorld)
    const brandEntity = brands.find(bid => ProductBrand.companyId[bid] === compId && ProductBrand.productId[bid] === prodId)
    const awareness = brandEntity ? ProductBrand.awareness[brandEntity] : 10
    
    MarketData.brandPower[id] = awareness

    // Accumulate total "appeal"
    // Appeal = Output * (Quality / Price) * (1 + BrandPower/100)
    const output = ProductionOutput.actualOutput[id] || 10
    const brandMultiplier = 1 + (MarketData.brandPower[id] / 100)
    const appeal = output * (MarketData.quality[id] / (MarketData.price[id] / 100 || 1)) * brandMultiplier
    
    productTotals[prodId] = (productTotals[prodId] || 0) + appeal
  }

  // Second pass: Update individual Market Share and process true Sales
  for (const id of entities) {
    const prodId = Inventory.productId[id]
    if (prodId === 0 || !productTotals[prodId]) continue

    const output = ProductionOutput.actualOutput[id] || 10
    const brandMultiplier = 1 + (MarketData.brandPower[id] / 100)
    const appeal = output * (MarketData.quality[id] / (MarketData.price[id] / 100 || 1)) * brandMultiplier
    
    const share = Math.round((appeal / productTotals[prodId]) * 100)
    MarketData.marketShare[id] = share
    
    // True Demand Simulation
    const cityId = Position.cityId[id]
    const econ = cityEconomy[cityId] || { pop: 1000000, pp: 50, demandMult: 1.0 }
    const product = world.dataStore.getProduct(prodId)
    
    // Estimated TICK demand = (Monthly Demand) / TICKS_PER_MONTH
    const categoryFactor = product?.category === ProductCategory.RAW ? 0.3 : (product?.category === ProductCategory.CONSUMER ? 1.0 : 0.6)
    const monthlyCityDemand = econ.pop * (econ.pp / 100) * categoryFactor * econ.demandMult
    const tickCityDemand = monthlyCityDemand / TICKS_PER_MONTH
    
    // Total market penetration for this firm
    const firmTickDemand = tickCityDemand * (share / 100)
    
    // Inventory Depletion & Revenue
    const availableStock = Inventory.currentAmount[id] || 0
    const unitsSold = Math.min(availableStock, firmTickDemand)
    
    if (unitsSold > 0) {
      // Deplete stock
      Inventory.currentAmount[id] -= unitsSold
      
      // Calculate revenue (price is in cents)
      const revenue = Math.floor(unitsSold * MarketData.price[id])
      
      const compId = Company.companyId[id]
      if (hasComponent(world.ecsWorld, Finances, compId)) {
        Finances.cash[compId] += revenue
        // Track monthly revenue at the company level
        Company.currentMonthRevenue[compId] = (Company.currentMonthRevenue[compId] || 0) + revenue
        
        // Sync player cash if this is player's company
        if (compId === world.playerEntityId) {
          world.cash = Finances.cash[compId]
        }
      }
      
      // Dynamic Pricing Pressure (Weekly evaluations)
      if (world.tick % 7 === 0) {
        if (unitsSold >= availableStock * 0.95 && availableStock > 0) {
          // Selling out instantly! Upward pressure
          MarketData.price[id] = Math.floor(MarketData.price[id] * 1.01)
        } else if (unitsSold < firmTickDemand * 0.2) {
          // Negligible sales vs demand: Downward pressure (inventory stagnation)
          MarketData.price[id] = Math.floor(MarketData.price[id] * 0.99)
        }
      }
    }

    // Log saturation periodically for debugging
    if (world.tick % 100 === 0 && id === entities[0]) {
        const totalMarketAppeal = productTotals[prodId]
        console.log(`[Economy] Prod ${prodId} Sales: ${unitsSold.toFixed(1)} units | Revenue: $${((unitsSold * MarketData.price[id])/100).toFixed(2)} | DemandMult: ${econ.demandMult.toFixed(2)} | TotalMarketAppeal: ${totalMarketAppeal.toFixed(1)}`)
    }

    // Sync market share back to ProductBrand entity
    const compIdForBrand = Company.companyId[id]
    const brandQuerySync = defineQuery([ProductBrand])
    const allBrands = brandQuerySync(world.ecsWorld)
    for (const bid of allBrands) {
      if (ProductBrand.productId[bid] === prodId && ProductBrand.companyId[bid] === compIdForBrand) {
        if (share > (ProductBrand.marketShare[bid] || 0)) {
          ProductBrand.marketShare[bid] = share
        }
        break
      }
    }
  }

  // ─── 3. MACRO-ECONOMIC UPDATE (Monthly) ───
  if (isNewMonth) {
    updateCityMacroEconomy(cityEntities);
  }

  return world
}

/**
 * Simulates Central Bank and Inflation logic.
 * Inflation rises if market saturation is low (excess demand).
 * Interest rates rise to combat high inflation.
 */
function updateCityMacroEconomy(cityEntities: number[]) {
  for (const cid of cityEntities) {
    // In a real system, we'd loop through city-specific demand. 
    // Here we use a global pressure metric.
    const inflationPressure = (Math.random() - 0.4) * 50; // -20 to +30 bps drift
    
    let currentInflation = CityEconomicData.inflationRate[cid];
    let currentInterest = CityEconomicData.interestRate[cid];
    
    // 1. Inflation Logic: Drifts towards pressure, plus a random walk
    currentInflation = Math.max(-200, Math.min(1500, currentInflation + inflationPressure)); 
    CityEconomicData.inflationRate[cid] = currentInflation;
    
    // 2. Central Bank Logic: Interest rates lag inflation
    // Target real rate = 2% (200 bps) + Inflation
    const targetInterest = currentInflation + 200;
    
    // Smooth adjustment: 10% towards target per month
    const adjustment = Math.floor((targetInterest - currentInterest) * 0.1);
    CityEconomicData.interestRate[cid] = Math.max(100, currentInterest + adjustment);
    
    if (Math.abs(adjustment) > 50) {
       console.log(`[Macro] City ${cid} Central Bank ${adjustment > 0 ? 'Hiked' : 'Cut'} rates by ${Math.abs(adjustment)}bps. Current: ${(CityEconomicData.interestRate[cid]/100).toFixed(2)}%`);
       
       if (cid === cityEntities[0]) {
         notifyUI(`Central Bank adjusted interest rates to ${(CityEconomicData.interestRate[cid]/100).toFixed(2)}%`, adjustment > 0 ? 'warning' : 'info');
       }
    }
  }
}

function notifyUI(message: string, type: 'info' | 'warning' | 'danger' = 'info') {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('game-notification', { 
            detail: { message, type, timestamp: Date.now() } 
        }));
    }
}
