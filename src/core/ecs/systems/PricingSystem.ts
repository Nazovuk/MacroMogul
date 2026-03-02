import { defineQuery } from 'bitecs'
import {
  Building,
  RetailPlot,
  Inventory,
  Company,
  ProductBrand,
  Position,
  MarketData,
  AIController,
} from '../components'
import { GameWorld } from '../world'
import { BuildingType } from '../../data/types'

/**
 * PricingSystem — Dynamic Product Pricing & Strategy Engine
 *
 * This system runs weekly and handles:
 *   1. AI Auto-Pricing: Competitors dynamically adjust their prices
 *   2. Market Price Index: Tracks average prices per product per city
 *   3. Price War Detection: Identifies when competitors undercut aggressively
 *   4. Demand Elasticity Feedback: Tracks whether current prices are optimal
 *   5. Player Pricing Recommendations: Suggests optimal price points
 *
 * Pricing Strategies:
 *   - Premium:     Price 130-200% of base → Lower volume, higher margins
 *   - Competitive: Price 100-130% of base → Balanced volume & margins
 *   - Discount:    Price  70-100% of base → High volume, thin margins
 *   - Predatory:   Price  50- 70% of base → Unsustainably low to crush competitors
 *   - Dynamic:     AI adjusts based on real-time demand (auto-pilot)
 */

// ============================================================================
// PRICING STRATEGY TYPES
// ============================================================================

export type PricingStrategyType = 'premium' | 'competitive' | 'discount' | 'predatory' | 'dynamic';

export interface ProductPricingProfile {
  productId: number;
  companyId: number;
  strategy: PricingStrategyType;
  currentPrice: number;           // cents
  basePrice: number;              // Reference price from data
  optimalPrice: number;           // System-calculated optimal price
  marginPercent: number;          // Current margin %
  demandElasticity: number;       // How sensitive demand is to price (-3 to 0)
  priceVsMarket: number;          // % relative to market avg (100 = at market)
  lastSalesVolume: number;        // Last recorded daily sales
  recommendedAction: string;      // "raise" | "hold" | "lower"
  revenuePerUnit: number;         // Revenue per unit at current price
}

export interface CityMarketPrice {
  productId: number;
  cityId: number;
  avgPrice: number;               // Average price across all stores
  lowestPrice: number;
  highestPrice: number;
  totalSupply: number;            // Total inventory in city
  storeCount: number;
  priceWarActive: boolean;
}

export interface PriceWarEvent {
  id: string;
  instigatorCompanyId: number;
  instigatorName: string;
  productId: number;
  productName: string;
  cityId: number;
  priceDropPercent: number;
  startTick: number;
  active: boolean;
}

// ============================================================================
// CITY MARKET ANALYSIS
// ============================================================================

export function analyzeCityMarkets(world: GameWorld): CityMarketPrice[] {
  const retailQuery = defineQuery([Building, RetailPlot, Inventory, Company, Position]);
  const entities = retailQuery(world.ecsWorld);
  
  // Aggregate: Map<`${cityId}_${productId}`, data>
  const agg = new Map<string, {
    prices: number[];
    supply: number;
    storeCount: number;
    productId: number;
    cityId: number;
  }>();

  for (const id of entities) {
    const buildingTypeId = Building.buildingTypeId[id];
    const bd = world.dataStore.getBuilding(buildingTypeId);
    if (!bd || (bd.type !== BuildingType.RETAIL && bd.type !== BuildingType.SUPERMARKET)) continue;
    if (Building.isOperational[id] === 0) continue;

    const cityId = Position.cityId[id];
    const slots = [
      { prod: Inventory.input1ProductId[id], amt: Inventory.input1Amount[id], price: RetailPlot.price1[id] },
      { prod: Inventory.input2ProductId[id], amt: Inventory.input2Amount[id], price: RetailPlot.price2[id] },
      { prod: Inventory.input3ProductId[id], amt: Inventory.input3Amount[id], price: RetailPlot.price3[id] },
    ];

    for (const slot of slots) {
      if (slot.prod === 0) continue;
      const key = `${cityId}_${slot.prod}`;
      if (!agg.has(key)) {
        agg.set(key, { prices: [], supply: 0, storeCount: 0, productId: slot.prod, cityId });
      }
      const d = agg.get(key)!;
      if (slot.price > 0) d.prices.push(slot.price);
      d.supply += slot.amt;
      d.storeCount++;
    }
  }

  const results: CityMarketPrice[] = [];
  for (const [, data] of agg) {
    if (data.prices.length === 0) continue;
    const sorted = [...data.prices].sort((a, b) => a - b);
    const avg = Math.floor(data.prices.reduce((s, p) => s + p, 0) / data.prices.length);
    
    // Price war: if lowest price is >30% below average
    const priceWarActive = sorted[0] < avg * 0.70;

    results.push({
      productId: data.productId,
      cityId: data.cityId,
      avgPrice: avg,
      lowestPrice: sorted[0],
      highestPrice: sorted[sorted.length - 1],
      totalSupply: data.supply,
      storeCount: data.storeCount,
      priceWarActive,
    });
  }

  return results;
}

// ============================================================================
// PLAYER PRICING ANALYSIS  
// ============================================================================

export function analyzePlayerPricing(world: GameWorld): ProductPricingProfile[] {
  const retailQuery = defineQuery([Building, RetailPlot, Inventory, Company, Position]);
  const entities = retailQuery(world.ecsWorld);
  const playerId = world.playerEntityId;

  // Collect market averages
  const cityMarkets = analyzeCityMarkets(world);
  const marketAvgByProduct = new Map<number, number>();
  for (const cm of cityMarkets) {
    if (!marketAvgByProduct.has(cm.productId)) {
      marketAvgByProduct.set(cm.productId, cm.avgPrice);
    } else {
      // Average across cities
      marketAvgByProduct.set(cm.productId, Math.floor((marketAvgByProduct.get(cm.productId)! + cm.avgPrice) / 2));
    }
  }

  // Deduplicate by product (aggregate across all player stores)
  const productAgg = new Map<number, {
    totalPrice: number;
    priceCount: number;
    totalInventory: number;
    storeCount: number;
  }>();

  for (const id of entities) {
    if (Company.companyId[id] !== playerId) continue;
    const bd = world.dataStore.getBuilding(Building.buildingTypeId[id]);
    if (!bd || (bd.type !== BuildingType.RETAIL && bd.type !== BuildingType.SUPERMARKET)) continue;
    if (Building.isOperational[id] === 0) continue;

    const slots = [
      { prod: Inventory.input1ProductId[id], amt: Inventory.input1Amount[id], price: RetailPlot.price1[id] },
      { prod: Inventory.input2ProductId[id], amt: Inventory.input2Amount[id], price: RetailPlot.price2[id] },
      { prod: Inventory.input3ProductId[id], amt: Inventory.input3Amount[id], price: RetailPlot.price3[id] },
    ];

    for (const slot of slots) {
      if (slot.prod === 0 || slot.price === 0) continue;
      if (!productAgg.has(slot.prod)) {
        productAgg.set(slot.prod, { totalPrice: 0, priceCount: 0, totalInventory: 0, storeCount: 0 });
      }
      const a = productAgg.get(slot.prod)!;
      a.totalPrice += slot.price;
      a.priceCount++;
      a.totalInventory += slot.amt;
      a.storeCount++;
    }
  }

  const profiles: ProductPricingProfile[] = [];

  for (const [productId, agg] of productAgg) {
    const productData = world.dataStore.getProduct(productId);
    if (!productData) continue;

    const avgPlayerPrice = Math.floor(agg.totalPrice / agg.priceCount);
    const basePrice = productData.basePrice;
    const marketAvg = marketAvgByProduct.get(productId) || basePrice;

    // Strategy detection
    const priceRatio = avgPlayerPrice / basePrice;
    let strategy: PricingStrategyType = 'competitive';
    if (priceRatio > 1.50) strategy = 'premium';
    else if (priceRatio > 1.15) strategy = 'competitive';
    else if (priceRatio > 0.85) strategy = 'discount';
    else strategy = 'predatory';

    // Margin
    const costPerUnit = basePrice * 0.60; // Rough guess: COGS = 60% of base price
    const marginPercent = Math.round(((avgPlayerPrice - costPerUnit) / avgPlayerPrice) * 100);

    // Price vs Market
    const priceVsMarket = marketAvg > 0 ? Math.round((avgPlayerPrice / marketAvg) * 100) : 100;

    // Demand elasticity (simplified) — higher price = lower demand
    const elasticity = priceRatio > 1.5 ? -2.5 : priceRatio > 1.2 ? -1.5 : priceRatio > 0.9 ? -1.0 : -0.5;

    // Optimal price calculation (maximize revenue = price × volume)
    // At optimal: MR = MC → simplified as market avg * 1.05 when brand is strong
    const brandQuery = defineQuery([ProductBrand]);
    const brands = brandQuery(world.ecsWorld);
    let brandStrength = 0;
    for (const bid of brands) {
      if (ProductBrand.companyId[bid] === playerId && ProductBrand.productId[bid] === productId) {
        brandStrength = ProductBrand.awareness[bid] * 0.6 + ProductBrand.loyalty[bid] * 0.4;
        break;
      }
    }
    const brandPremium = 1 + (brandStrength / 500); // Max +20% at brand=100
    const optimalPrice = Math.floor(marketAvg * brandPremium);

    // Recommendation
    let recommendedAction = 'hold';
    if (avgPlayerPrice > optimalPrice * 1.15) recommendedAction = 'lower';
    else if (avgPlayerPrice < optimalPrice * 0.85) recommendedAction = 'raise';

    profiles.push({
      productId,
      companyId: playerId,
      strategy,
      currentPrice: avgPlayerPrice,
      basePrice,
      optimalPrice,
      marginPercent,
      demandElasticity: elasticity,
      priceVsMarket,
      lastSalesVolume: agg.totalInventory, // rough proxy
      recommendedAction,
      revenuePerUnit: avgPlayerPrice,
    });
  }

  return profiles;
}

// ============================================================================
// AI AUTO-PRICING (Competitor dynamic pricing)
// ============================================================================

function aiAutoPrice(world: GameWorld): void {
  const retailQuery = defineQuery([Building, RetailPlot, Inventory, Company, Position]);
  const entities = retailQuery(world.ecsWorld);
  const cityMarkets = analyzeCityMarkets(world);

  // Build a lookup for market prices per product per city
  const marketLookup = new Map<string, CityMarketPrice>();
  for (const cm of cityMarkets) {
    marketLookup.set(`${cm.cityId}_${cm.productId}`, cm);
  }

  for (const id of entities) {
    const ownerId = Company.companyId[id];
    if (ownerId === world.playerEntityId) continue; // Don't touch player prices
    if (Building.isOperational[id] === 0) continue;

    const bd = world.dataStore.getBuilding(Building.buildingTypeId[id]);
    if (!bd || (bd.type !== BuildingType.RETAIL && bd.type !== BuildingType.SUPERMARKET)) continue;

    const cityId = Position.cityId[id];

    const slots = [
      { prod: Inventory.input1ProductId[id], price: RetailPlot.price1[id], idx: 1, amt: Inventory.input1Amount[id] },
      { prod: Inventory.input2ProductId[id], price: RetailPlot.price2[id], idx: 2, amt: Inventory.input2Amount[id] },
      { prod: Inventory.input3ProductId[id], price: RetailPlot.price3[id], idx: 3, amt: Inventory.input3Amount[id] },
    ];

    for (const slot of slots) {
      if (slot.prod === 0) continue;

      const productData = world.dataStore.getProduct(slot.prod);
      if (!productData) continue;

      const market = marketLookup.get(`${cityId}_${slot.prod}`);
      const marketAvg = market?.avgPrice || Math.floor(productData.basePrice * 1.5);

      let newPrice = slot.price;
      
      // AI Personality → Pricing Strategy
      const personality = AIController.personality[ownerId] || 1; // 0=aggressive, 1=balanced, 2=conservative

      if (personality === 0) {
        // Aggressive/Predatory: Undercut the market
        newPrice = Math.floor(marketAvg * (0.85 + Math.random() * 0.10)); // 85-95% of market
        
        // Check for excess inventory → fire sale
        if (slot.amt > 500) {
          newPrice = Math.floor(newPrice * 0.90); // Additional 10% cut
        }
      } else if (personality === 2) {
        // Conservative/Premium: Price above market
        newPrice = Math.floor(marketAvg * (1.05 + Math.random() * 0.20)); // 105-125% of market
      } else {
        // Balanced: Slight adjustment toward market average
        const diff = marketAvg - slot.price;
        newPrice = slot.price + Math.floor(diff * 0.3); // Gradually converge
      }

      // Floor: never go below 50% of base price
      const floorPrice = Math.floor(productData.basePrice * 0.50);
      // Ceiling: never go above 300% of base price
      const ceilPrice = Math.floor(productData.basePrice * 3.0);
      newPrice = Math.max(floorPrice, Math.min(ceilPrice, newPrice));

      // Apply
      if (slot.idx === 1) RetailPlot.price1[id] = newPrice;
      else if (slot.idx === 2) RetailPlot.price2[id] = newPrice;
      else if (slot.idx === 3) RetailPlot.price3[id] = newPrice;
    }
  }
}

// ============================================================================
// PRICE WAR DETECTION
// ============================================================================

function detectPriceWars(world: GameWorld): void {
  const cityMarkets = analyzeCityMarkets(world);
  
  for (const market of cityMarkets) {
    if (!market.priceWarActive) continue;
    
    // Find who's driving the low price
    const retailQuery = defineQuery([Building, RetailPlot, Inventory, Company, Position]);
    const entities = retailQuery(world.ecsWorld);
    
    for (const id of entities) {
      if (Building.isOperational[id] === 0) continue;
      if (Position.cityId[id] !== market.cityId) continue;
      
      const slots = [
        { prod: Inventory.input1ProductId[id], price: RetailPlot.price1[id] },
        { prod: Inventory.input2ProductId[id], price: RetailPlot.price2[id] },
        { prod: Inventory.input3ProductId[id], price: RetailPlot.price3[id] },
      ];

      for (const slot of slots) {
        if (slot.prod !== market.productId) continue;
        if (slot.price <= market.lowestPrice * 1.05) {
          // This company is the price war instigator
          const ownerId = Company.companyId[id];
          const compData = world.dataStore.getCompany(ownerId);
          const productData = world.dataStore.getProduct(market.productId);
          
          // Only notify player if they're affected
          if (ownerId !== world.playerEntityId) {
            const dropPercent = Math.round(((market.avgPrice - market.lowestPrice) / market.avgPrice) * 100);
            
            if (dropPercent >= 25 && Math.random() < 0.1) { // Don't spam
              world.newsFeed.unshift({
                id: `price_war_${world.tick}_${market.cityId}_${market.productId}`,
                type: 'market',
                title: `⚡ Fiyat Savaşı: ${productData?.name || 'Ürün'}`,
                content: `${compData?.name || 'Rakip'} tarafından fiyatlar %${dropPercent} düşürüldü. Pazar ortalaması ${(market.avgPrice / 100).toFixed(0)} TL.`,
                timestamp: Date.now(),
              });
            }
          }
          break;
        }
      }
    }
  }
}

// ============================================================================
// UPDATE MARKET DATA ENTITIES
// ============================================================================

function updateMarketData(world: GameWorld): void {
  const cityMarkets = analyzeCityMarkets(world);
  const marketQuery = defineQuery([MarketData]);
  const marketEntities = marketQuery(world.ecsWorld);

  // Average market price across cities per product
  const globalAvg = new Map<number, { totalPrice: number; count: number; totalQuality: number }>();
  
  for (const cm of cityMarkets) {
    if (!globalAvg.has(cm.productId)) {
      globalAvg.set(cm.productId, { totalPrice: 0, count: 0, totalQuality: 0 });
    }
    const g = globalAvg.get(cm.productId)!;
    g.totalPrice += cm.avgPrice;
    g.count++;
  }

  // Update MarketData entities
  for (const meid of marketEntities) {
    const pid = MarketData.productId[meid];
    const avg = globalAvg.get(pid);
    if (avg && avg.count > 0) {
      MarketData.price[meid] = Math.floor(avg.totalPrice / avg.count);
    }
  }
}

// ============================================================================
// MAIN SYSTEM TICK
// ============================================================================

export const pricingSystem = (world: GameWorld) => {
  // Run weekly (every 7 * 30 = 210 ticks)
  if (world.tick % 210 !== 0) return world;
  if (world.tick === 0) return world;

  // 1. AI competitors adjust their prices
  aiAutoPrice(world);

  // 2. Detect price wars and generate alerts
  detectPriceWars(world);

  // 3. Update global market data
  updateMarketData(world);

  return world;
}

// ============================================================================
// HELPER: Apply pricing strategy to all player stores
// ============================================================================

export function applyPricingStrategy(
  world: GameWorld,
  productId: number,
  strategy: PricingStrategyType,
  customPrice?: number
): number {
  const retailQuery = defineQuery([Building, RetailPlot, Inventory, Company, Position]);
  const entities = retailQuery(world.ecsWorld);
  const playerId = world.playerEntityId;
  const productData = world.dataStore.getProduct(productId);
  if (!productData) return 0;

  const basePrice = productData.basePrice;
  let targetPrice = customPrice || 0;

  if (!customPrice) {
    switch (strategy) {
      case 'premium':
        targetPrice = Math.floor(basePrice * 1.60);
        break;
      case 'competitive':
        targetPrice = Math.floor(basePrice * 1.20);
        break;
      case 'discount':
        targetPrice = Math.floor(basePrice * 0.90);
        break;
      case 'predatory':
        targetPrice = Math.floor(basePrice * 0.60);
        break;
      case 'dynamic':
        // Use optimal price from analysis
        const profiles = analyzePlayerPricing(world);
        const profile = profiles.find(p => p.productId === productId);
        targetPrice = profile?.optimalPrice || Math.floor(basePrice * 1.20);
        break;
    }
  }

  let updatedCount = 0;

  for (const id of entities) {
    if (Company.companyId[id] !== playerId) continue;
    if (Building.isOperational[id] === 0) continue;

    const slots = [
      { prod: Inventory.input1ProductId[id], idx: 1 },
      { prod: Inventory.input2ProductId[id], idx: 2 },
      { prod: Inventory.input3ProductId[id], idx: 3 },
    ];

    for (const slot of slots) {
      if (slot.prod !== productId) continue;

      if (slot.idx === 1) RetailPlot.price1[id] = targetPrice;
      else if (slot.idx === 2) RetailPlot.price2[id] = targetPrice;
      else if (slot.idx === 3) RetailPlot.price3[id] = targetPrice;
      updatedCount++;
    }
  }

  // News
  if (updatedCount > 0) {
    const strategyNames: Record<PricingStrategyType, string> = {
      premium: 'Premium',
      competitive: 'Rekabetçi',
      discount: 'İndirimli',
      predatory: 'Yıkıcı',
      dynamic: 'Dinamik (AI)',
    };

    world.newsFeed.unshift({
      id: `pricing_${world.tick}_${productId}`,
      type: 'market',
      title: `💰 Fiyat Stratejisi Değişikliği`,
      content: `${productData.name}: ${strategyNames[strategy]} strateji → ${(targetPrice / 100).toFixed(2)} TL (${updatedCount} mağazada güncellendi)`,
      timestamp: Date.now(),
    });
  }

  return updatedCount;
}
