import { defineQuery } from 'bitecs'
import { 
  MatterReplicator, 
  DysonGrid, 
  Inventory, 
  Company, 
  Maintenance,
  Building
} from '../components'
import { GameWorld } from '../world'

/**
 * ReplicatorSystem — Post-Scarcity Economy Engine (Phase 7)
 * 
 * Manages:
 * 1. Dyson Grid energy production and stability.
 * 2. Matter Replicators which produce materials without raw inputs.
 * 3. Extreme energy-to-matter conversion costs.
 */
export const replicatorSystem = (world: GameWorld) => {
  const gridQuery = defineQuery([DysonGrid, Company]);
  const replicatorQuery = defineQuery([MatterReplicator, Building]);
  
  const grids = gridQuery(world.ecsWorld);
  const replicators = replicatorQuery(world.ecsWorld);

  for (const _id of replicators) {
    // Replicator logic currently handled per-building in components
  }

  // 1. Process Dyson Grids (Energy Production)
  let totalGlobalEnergy = 0;
  for (const gid of grids) {
    const power = DysonGrid.totalEnergyOutput[gid];
    const stability = DysonGrid.gridStability[gid];

    if (stability > 20) {
      totalGlobalEnergy += power * (stability / 100);
    }
  }

  // 2. Process Matter Replicators
  for (const rid of replicators) {
    // const _companyId = Company.companyId[rid]
    const energyReq = MatterReplicator.energyConsumption[rid]
    
    // Matter Replicators consume VAST amounts of energy
    // If global or company energy is sufficient (simplified global check for now)
    if (totalGlobalEnergy >= energyReq) {
      // const _prodId = MatterReplicator.productId[rid]
      const rate = MatterReplicator.outputRate[rid]
      
      // Zero-input production!
      Inventory.currentAmount[rid] = Math.min(
        Inventory.capacity[rid], 
        Inventory.currentAmount[rid] + rate
      )
      
      totalGlobalEnergy -= energyReq
      
      // Upkeep is purely electrical/maintenance
      if (world.tick % 30 === 0) {
        Maintenance.monthlyCost[rid] = energyReq * 0.1 // 10% of energy as cost
      }
    } else {
      // Brownout: Replicator stops
      if (world.tick % 100 === 0) {
        console.warn(`[Energy] Insufficient Dyson Grid output for Matter Replicator @ ${rid}`)
      }
    }
  }

  return world
}
