// WarehouseSystem handles proactive distribution of goods from warehouses to retail stores.
// It complements the LogisticsSystem by acting as a distribution hub.

import { defineQuery } from 'bitecs';
import { Warehouse, Building, Position, RetailPlot, Inventory, Company } from '../components';
import { GameWorld } from '../world';

export const warehouseSystem = (world: GameWorld) => {
  // Query all operational warehouses with inventory
  const warehouseQuery = defineQuery([Warehouse, Building, Position, Inventory, Company]);
  const warehouses = warehouseQuery(world.ecsWorld);

  // Query all retail stores
  const retailQuery = defineQuery([RetailPlot, Building, Position, Inventory, Company]);
  const retailStores = retailQuery(world.ecsWorld);

  for (const wId of warehouses) {
    if (Building.isOperational[wId] === 0) continue;
    
    // Warehouse behaves as a high-capacity storage buffer
    // Move any overflow from factory production into buffer if this warehouse is a destination
    
    const ownerId = Company.companyId[wId];
    const productId = Inventory.productId[wId];
    const currentStock = Inventory.currentAmount[wId];
    const quality = Inventory.quality[wId];

    if (productId === 0 || currentStock <= 0) continue;

    const maxStores = Warehouse.maxStores[wId] || 8;
    const radius = Warehouse.distributionRadius[wId] || 50;

    // Find candidate retail stores:
    // 1. Same company
    // 2. Operational
    // 3. Within radius
    // 4. Selling the same product or has an empty slot for it
    // 5. Has inventory room
    
    const candidates = retailStores
      .filter(rId => {
        if (Company.companyId[rId] !== ownerId) return false;
        if (Building.isOperational[rId] === 0) return false;
        if (Position.cityId[rId] !== Position.cityId[wId]) return false; // Only local distribution
        
        const dist = Math.sqrt(
          Math.pow(Position.x[wId] - Position.x[rId], 2) + 
          Math.pow(Position.y[wId] - Position.y[rId], 2)
        );
        if (dist > radius) return false;

        // Check if store sells this product
        // Retail stores usually sell up to 3 products, but let's check current main inventory
        return (Inventory.productId[rId] === productId || Inventory.productId[rId] === 0);
      })
      .map(rId => {
        const room = Inventory.capacity[rId] - Inventory.currentAmount[rId];
        return { id: rId, room };
      })
      .filter(c => c.room > 0)
      .sort((a, b) => a.room - b.room) // Smallest room first? Or largest? Let's do a fair share.
      .slice(0, maxStores);

    if (candidates.length === 0) continue;

    // Distribute available stock proportionally or equally
    let totalStockToDistribute = Math.min(currentStock, 5000); // Max 5000 units per tick for balance
    const sharePerStore = Math.floor(totalStockToDistribute / candidates.length);
    
    if (sharePerStore <= 0) continue;

    for (const cand of candidates) {
      const amountToMove = Math.min(sharePerStore, cand.room);
      if (amountToMove <= 0) continue;

      // Update Retail Store
      if (Inventory.productId[cand.id] === 0) {
        Inventory.productId[cand.id] = productId;
        Inventory.quality[cand.id] = quality;
      } else {
        // Quality blending
        const oldTotal = Inventory.currentAmount[cand.id];
        const oldQual = Inventory.quality[cand.id];
        Inventory.quality[cand.id] = Math.floor(
          ((oldTotal * oldQual) + (amountToMove * quality)) / (oldTotal + amountToMove)
        );
      }
      Inventory.currentAmount[cand.id] += amountToMove;

      // Update Warehouse
      Inventory.currentAmount[wId] -= amountToMove;
      
      // Stop if warehouse is empty
      if (Inventory.currentAmount[wId] <= 0) break;
    }
  }

  return world;
};
