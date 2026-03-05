import { defineQuery } from 'bitecs'
import { 
  OrbitalLogistics, 
  SpaceElevator, 
  Inventory, 
  Company, 
  Finances, 
  Position 
} from '../components'
import { GameWorld } from '../world'

/**
 * GalacticHarborSystem — Interstellar Logistics Engine (Phase 7)
 * 
 * Manages:
 * 1. Surface-to-Orbit transit via Space Elevators.
 * 2. Inter-planetary cargo freighters.
 * 3. Transit time calculations based on astronomical distance.
 */
export const galacticHarborSystem = (world: GameWorld) => {
  const elevatorQuery = defineQuery([SpaceElevator, Inventory, Company, Position])
  const logisticsQuery = defineQuery([OrbitalLogistics, Company])
  
  const elevators = elevatorQuery(world.ecsWorld)
  const shipments = logisticsQuery(world.ecsWorld)

  // 1. Process Space Elevators (Surface/Orbit link)
  for (const eid of elevators) {
    if (SpaceElevator.efficiency[eid] === 0) continue

    const companyId = Company.companyId[eid]
    const throughput = SpaceElevator.throughput[eid]
    const prodId = Inventory.productId[eid]
    const amount = Inventory.currentAmount[eid]

    if (amount > 0 && prodId !== 0) {
      // Transfer to orbital buffer (abstracted for now as immediate consumption of surface stock)
      // In a real implementation, this would feed an 'OrbitalHub' entity
      const transferAmount = Math.min(amount, throughput)
      Inventory.currentAmount[eid] -= transferAmount
      
      // Charge upkeep
      const cost = SpaceElevator.baseUpkeep[eid]
      Finances.cash[companyId] -= cost
    }
  }

  // 2. Process Inter-planetary Shipments
  for (const sid of shipments) {
    const status = OrbitalLogistics.status[sid]
    
    if (status === 1) { // In Transit
      OrbitalLogistics.transitTimeRemaining[sid]--
      
      if (OrbitalLogistics.transitTimeRemaining[sid] <= 0) {
        OrbitalLogistics.status[sid] = 2 // Docked
        
        const companyId = Company.companyId[sid]
        const compName = world.dataStore.getCompany(companyId)?.name || "Unknown Corp"
        const targetLabel = getPlanetLabel(OrbitalLogistics.targetPlanetId[sid])
        
        console.log(`[Galactic] Freighter has arrived at ${targetLabel} for ${compName}`)
        
        // Notify UI
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('game-notification', { 
            detail: { 
              message: `notifications.galactic_arrival|{"company":"${compName}","target":"${targetLabel}"}`,
              type: 'info',
              timestamp: Date.now()
            } 
          }));
        }
      }
    }
  }

  return world
}

function getPlanetLabel(planetId: number): string {
  switch (planetId) {
    case 0: return 'Earth'
    case 1: return 'Moon'
    case 2: return 'Mars'
    default: return 'Unknown Space'
  }
}
