import { defineQuery } from 'bitecs'
import { Building, ProductionOutput, Inventory, Position, CityEconomicData } from '../components'
import { GameWorld } from '../world'
import { BuildingType } from '../../data/types'

/**
 * ResourceExtractionSystem handles production for Mines, Farms, and Oil Rigs.
 * These buildings do not require input materials; they extract from the terrain.
 */
export const resourceExtractionSystem = (world: GameWorld) => {
  const extractionQuery = defineQuery([Building, ProductionOutput, Inventory, Position])
  const entities = extractionQuery(world.ecsWorld)

  // Map of building types that are extractors
  const extractorTypes = [
    BuildingType.MINE,
    BuildingType.FARM
    // Add OIL_RIG if it exists in BuildingType
  ]

  for (const id of entities) {
    const buildingTypeId = Building.buildingTypeId[id]
    const buildingData = world.dataStore.getBuilding(buildingTypeId)
    
    if (!buildingData || !extractorTypes.includes(buildingData.type as BuildingType)) continue
    if (Building.isOperational[id] === 0) continue

    // 1. Calculate Base Yield
    let yieldAmount = (buildingData as any).baseOutput || 100
    
    // 2. Terrain Multiplier (Future expansion: Query terrain at Position.x, Position.y)
    // For now, use city-level economic multipliers as a proxy for regional fertility/richness
    const cityId = Position.cityId[id]
    const cityQuery = defineQuery([CityEconomicData, Position])
    const cities = cityQuery(world.ecsWorld)
    const cityEid = cities.find(ceid => Position.cityId[ceid] === cityId)
    
    let regionalMult = 1.0
    if (cityEid) {
      // In mountainous cities (proxy), mines are better. In plains, farms are better.
      // This is a placeholder for actual terrain-based yield.
      regionalMult = CityEconomicData.industryDemandMult[cityEid] || 1.0
    }

    // 3. Efficiency Multiplier
    const efficiency = ProductionOutput.utilization[id] || 100
    const finalYield = Math.floor(yieldAmount * (efficiency / 100) * regionalMult)

    // 4. Update ProductionOutput
    ProductionOutput.actualOutput[id] = finalYield

    // 5. Monthly Production (only produce items daily/monthly to avoid inventory bloat)
    // Most systems run daily (tick % 30)
    if (world.tick % 30 === 0) {
      const dailyYield = Math.floor(finalYield / 30)
      const current = Inventory.currentAmount[id] || 0
      const capacity = Inventory.capacity[id] || 50000
      
      Inventory.currentAmount[id] = Math.min(capacity, current + dailyYield)
    }
  }

  return world
}
