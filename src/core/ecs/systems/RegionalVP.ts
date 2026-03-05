import { defineQuery } from 'bitecs'
import { Building, Company, Finances, MarketData, Inventory, Position } from '../components'
import { GameWorld } from '../world'

/**
 * RegionalVP System — Advanced Management Automation
 * 
 * Regional VPs automate local operations for a specific city:
 * 1. Price Optimization: Dynamically adjusts prices based on regional demand.
 * 2. Supply Chain Orchestration: Automatically finds the cheapest/best suppliers within the region.
 * 3. Inventory Management: Adjusts local storage buffers.
 */
export const regionalVPSystem = (world: GameWorld) => {
  const companyQuery = defineQuery([Company, Finances])
  const activeCompanies = companyQuery(world.ecsWorld)

  for (const companyEntity of activeCompanies) {
    const companyId = Company.companyId[companyEntity]
    
    // Check if company has the "Regional Management" tech/directive
    // For now, we'll assume any company with a Regional VP executive can use this.
    // In a future update, we can add a specific component or HQ level check.
    
    // Find Regional VP executive for this company
    // (We'll use role 6 for Regional VP)
    // Note: Regional VPs are city-specific in the fantasy, but globally active in the MVP.
    
    const buildingsQuery = defineQuery([Building, Company, Position, MarketData, Inventory])
    const companyBuildings = buildingsQuery(world.ecsWorld).filter(
      id => Company.companyId[id] === companyId && Building.isOperational[id] === 1
    )

    if (companyBuildings.length === 0) continue

    // Process price adjustments weekly (tick % 7)
    if (world.tick % 7 === 0) {
      for (const bId of companyBuildings) {
        optimizePrice(world, bId)
      }
    }

    // Process supply chain optimization monthly (tick % 30)
    if (world.tick % 30 === 0) {
      for (const bId of companyBuildings) {
        optimizeSupplyChain(world, bId)
      }
    }
  }

  return world
}

/**
 * AI logic to adjust prices based on supply/demand signals
 */
function optimizePrice(_world: GameWorld, buildingId: number) {
  const currentPrice = MarketData.price[buildingId]
  const stock = Inventory.currentAmount[buildingId] || 0
  const capacity = Inventory.capacity[buildingId] || 50000
  
  const stockRatio = stock / capacity

  if (stockRatio > 0.8) {
    // Overstock! Drop price to move units
    MarketData.price[buildingId] = Math.max(1, Math.floor(currentPrice * 0.98))
  } else if (stockRatio < 0.1 && stock > 0) {
    // High demand! Increase price for margin
    MarketData.price[buildingId] = Math.floor(currentPrice * 1.02)
  }
}

/**
 * AI logic to find better suppliers (placeholder for complex routing)
 */
function optimizeSupplyChain(_world: GameWorld, _buildingId: number) {
  // Logic to automatically link source1Id, source2Id etc if they are empty
  // or if a significantly cheaper supplier is found in the same region.
  
  // For now, just a placeholder for the Regional VP's value proposition.
  // In a real implementation, this would call findOptimalSupplier from LogisticsSystem.
}
