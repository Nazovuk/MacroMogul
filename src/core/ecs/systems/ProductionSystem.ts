import { defineQuery } from 'bitecs'
import { Building, ProductionOutput, Factory, Maintenance, Inventory, Company } from '../components'
import { GameWorld } from '../world'
import { BuildingType } from '../../data/types'
import { getLegislationMultiplier } from './LegislationSystem'

/**
 * ProductionSystem calculates the output and upkeep of all buildings.
 */
export const productionSystem = (world: GameWorld) => {
  const productionQuery = defineQuery([Building, ProductionOutput, Company])
  const entities = productionQuery(world.ecsWorld)

  const getTechLevel = (companyId: number, productId: number): number => {
    return world.techLookup.get(companyId)?.get(productId) || 40
  }
  
  for (const id of entities) {
    const level = Building.level[id] || 1
    const buildingTypeId = Building.buildingTypeId[id]
    const buildingData = world.dataStore.getBuilding(buildingTypeId)
    
    if (!buildingData) continue

    const baseCapacity = buildingData.baseCost ? Math.floor(buildingData.baseCost / 10000) : 100
    const capacityMultiplier = Math.pow(1.5, level - 1)
    const capacity = Math.floor(baseCapacity * capacityMultiplier)
    ProductionOutput.capacity[id] = capacity
    
    const isOperational = Building.isOperational[id] === 1
    let actualProduced = 0
    if (isOperational) {
      const utilization = ProductionOutput.utilization[id] || 100
      const companyId = Company.companyId[id]
      const directive = Company.strategicDirective[companyId] || 0
      const policies = Company.activePolicies[companyId] || 0
      const hasAutomation = (policies & 2) === 2

      // UBI-era production adjustments
      const ubiProductionMult = getLegislationMultiplier(world, 'ubi')
      const isUbiActive = ubiProductionMult > 1

      const efficiency = Factory.efficiency[id] || 100
      let efficiencyMultiplier = 1 + (efficiency - 100) / 200
      
      if (hasAutomation) {
         // Automation bonus amplified under UBI: 1.40x vs 1.20x
         efficiencyMultiplier *= isUbiActive ? 1.40 : 1.20
      } else if (isUbiActive) {
         // Non-automated penalty: workers with guaranteed income are less driven
         efficiencyMultiplier *= 0.90
      }
      
      const cooDir = Company.cooDirective[companyId] || 0;
      if (cooDir === 1) { 
         efficiencyMultiplier *= 1.40; 
      } else if (cooDir === 2) { 
         efficiencyMultiplier *= 0.80; 
      }

      let potentialOutput = Math.floor(capacity * (utilization / 100) * efficiencyMultiplier)
      
      if (directive === 1) { 
        potentialOutput = Math.floor(potentialOutput * 0.85) 
      }

      if (buildingData.type === BuildingType.FARM || buildingData.type === BuildingType.MINE) {
        actualProduced = potentialOutput
      } 
      else if (buildingData.type === BuildingType.FACTORY) {
        const recipeId = Factory.recipeId[id]
        const recipe = world.dataStore.getRecipe(recipeId)

        if (recipe) {
          let canProduceCount = potentialOutput
          const slots = [
            { prod: Inventory.input1ProductId[id], amt: Inventory.input1Amount[id], idx: 1 },
            { prod: Inventory.input2ProductId[id], amt: Inventory.input2Amount[id], idx: 2 },
            { prod: Inventory.input3ProductId[id], amt: Inventory.input3Amount[id], idx: 3 },
          ]

          for (const input of recipe.inputs) {
            const slot = slots.find(s => s.prod === input.productId)
            if (!slot) {
              canProduceCount = 0 
              break
            }
            const maxFromIngredient = Math.floor(slot.amt / input.quantity)
            canProduceCount = Math.min(canProduceCount, maxFromIngredient)
          }

          if (canProduceCount > 0) {
            let totalInputQuality = 0
            let totalInputQuantity = 0

            for (const input of recipe.inputs) {
               const slot = slots.find(s => s.prod === input.productId)
               if (slot) {
                 const consumed = input.quantity * canProduceCount
                 let q = 0
                 if (slot.idx === 1) { Inventory.input1Amount[id] -= consumed; q = Inventory.input1Quality[id]; }
                 else if (slot.idx === 2) { Inventory.input2Amount[id] -= consumed; q = Inventory.input2Quality[id]; }
                 else if (slot.idx === 3) { Inventory.input3Amount[id] -= consumed; q = Inventory.input3Quality[id]; }
                 totalInputQuality += q * consumed
                 totalInputQuantity += consumed
               }
            }

            const avgInputQuality = totalInputQuantity > 0 ? totalInputQuality / totalInputQuantity : 50
            const productTechLevel = getTechLevel(companyId, recipe.outputProductId)
            const normalizedTech = Math.min(100, productTechLevel / 10)
            let finalQuality = Math.floor((avgInputQuality * 0.6) + (normalizedTech * 0.4))

            if (directive === 1) finalQuality += 10 
            if (directive === 3) finalQuality -= 10 
            finalQuality = Math.min(100, Math.max(1, finalQuality))

            actualProduced = canProduceCount * recipe.outputQuantity
            const currentStock = Inventory.currentAmount[id]
            const currentQuality = Inventory.quality[id] || 0
            
            if (currentStock > 0) {
                const blendedQuality = Math.floor(((currentStock * currentQuality) + (actualProduced * finalQuality)) / (currentStock + actualProduced))
                Inventory.quality[id] = blendedQuality
            } else {
                Inventory.quality[id] = finalQuality
            }
            Inventory.productId[id] = recipe.outputProductId
          } else {
            actualProduced = 0 
          }
        }
      }
    }

    ProductionOutput.actualOutput[id] = actualProduced
    if (Inventory.capacity[id] > 0) {
      const current = Inventory.currentAmount[id]
      const space = Inventory.capacity[id] - current
      const toAdd = Math.min(actualProduced, space)
      Inventory.currentAmount[id] += toAdd
    }
  }

  const maintenanceQuery = defineQuery([Building, Maintenance])
  const mEntities = maintenanceQuery(world.ecsWorld)

  for (const id of mEntities) {
    const level = Building.level[id] || 1
    const buildingType = world.dataStore.getBuilding(Building.buildingTypeId[id])
    const baseUpkeep = buildingType?.powerConsumption || 1000
    const upkeepMultiplier = 1 + (level - 1) * 0.5 
    
    const isOperational = Building.isOperational[id] === 1
    const factor = isOperational ? 1.0 : 0.1
    
    const companyId = Company.companyId[id]
    const techLevel = getTechLevel(companyId, 1000) 
    const upkeepReduction = Math.min(0.20, (techLevel / 1000))
    const techFactor = 1.0 - upkeepReduction
    
    const cooDir = Company.cooDirective[companyId] || 0;
    let cooFactor = 1.0;
    if (cooDir === 1) cooFactor = 1.8; 
    if (cooDir === 2) cooFactor = 0.2; 

    // LEGISLATION: Carbon Tax
    const carbonTaxMult = getLegislationMultiplier(world, 'carbonTax')

    Maintenance.monthlyCost[id] = Math.floor(baseUpkeep * upkeepMultiplier * factor * techFactor * cooFactor * carbonTaxMult)
  }
  
  return world
}
