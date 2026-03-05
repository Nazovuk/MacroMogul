import { defineQuery } from 'bitecs'
import {
  Building,
  Company,
  Finances,
  Stock,
  HumanResources,
  ProductBrand,
  Position,
  AIController,
} from '../components'
import { GameWorld, AcquisitionOffer, CompletedAcquisition, AcquisitionType } from '../world'

/**
 * AcquisitionSystem — Merger & Acquisition Engine
 *
 * Handles corporate acquisitions including:
 *   1. Company Valuation (DCF + Asset-based hybrid model)
 *   2. Offer Creation & Negotiation
 *   3. Antitrust Risk Assessment
 *   4. Asset Transfer on completion
 *   5. AI-initiated hostile takeovers
 *
 * Valuation Formula:
 *   FairValue = (MarketCap * 0.4) + (NetAssets * 0.3) + (DiscountedCashFlow * 0.3)
 *   where DCF = MonthlyNetIncome * 12 * PEMultiple
 */

const TICKS_PER_DAY = 30
const OFFER_EXPIRY_DAYS = 30 // Offers expire after 30 in-game days
const ANTITRUST_MARKET_SHARE_THRESHOLD = 60 // % combined market share triggers antitrust

// ============================================================================
// VALUATION ENGINE
// ============================================================================

export interface ValuationReport {
  fairValue: number;          // Calculated fair value in cents
  marketCap: number;          // Current stock market cap
  netAssets: number;          // Total building assets + cash - debt
  dcfValue: number;           // Discounted Cash Flow valuation
  buildingCount: number;      // Number of owned buildings
  totalEmployees: number;     // Total headcount
  monthlyRevenue: number;     // Last month revenue
  monthlyProfit: number;      // Last month net income
  brandValue: number;         // Sum of brand awareness/loyalty
  debtRatio: number;          // debt / total assets
  recommendation: 'strong_buy' | 'buy' | 'hold' | 'overvalued';
}

/**
 * Calculate a comprehensive valuation of a target company
 */
export function calculateValuation(world: GameWorld, targetEntityId: number): ValuationReport {
  // 1. Market Cap
  const marketCap = Company.marketCap[targetEntityId] || 0

  // 2. Net Assets: Cash + Building Value - Debt
  const cash = Finances.cash[targetEntityId] || 0
  const debt = Finances.debt[targetEntityId] || 0

  const buildingQuery = defineQuery([Building, Company])
  const allBuildings = buildingQuery(world.ecsWorld)
  const ownedBuildings = allBuildings.filter(eid => Company.companyId[eid] === targetEntityId)
  
  let totalBuildingValue = 0
  let totalEmployees = 0

  for (const bId of ownedBuildings) {
    const level = Building.level[bId] || 1
    const buildingData = world.dataStore.getBuilding(Building.buildingTypeId[bId])
    const baseCost = buildingData?.baseCost || 500_000_00 // $500k fallback
    // Building value depreciates but level increases value
    totalBuildingValue += baseCost * level * 0.7 // 70% of replacement cost

    // Count employees
    if (HumanResources.headcount[bId]) {
      totalEmployees += HumanResources.headcount[bId]
    }
  }

  const netAssets = cash + totalBuildingValue - debt

  // 3. DCF Valuation
  const monthlyRevenue = Company.revenueLastMonth[targetEntityId] || 0
  const monthlyExpenses = Company.expensesLastMonth[targetEntityId] || 0
  const monthlyProfit = Company.netIncomeLastMonth[targetEntityId] || (monthlyRevenue - monthlyExpenses)

  // PE Multiple based on growth trajectory
  let peMultiple = 12
  if (monthlyProfit > 0) {
    const profitabilityRatio = monthlyProfit / Math.max(1, monthlyRevenue)
    if (profitabilityRatio > 0.2) peMultiple = 18    // High margin = premium
    else if (profitabilityRatio > 0.1) peMultiple = 15
    else peMultiple = 10
  } else {
    peMultiple = 6 // Unprofitable company gets low multiple
  }

  const dcfValue = Math.max(0, monthlyProfit * 12 * peMultiple)

  // 4. Brand Value
  const brandQuery = defineQuery([ProductBrand])
  const brandEntities = brandQuery(world.ecsWorld).filter(eid => ProductBrand.companyId[eid] === targetEntityId)
  let brandValue = 0
  for (const bEid of brandEntities) {
    const awareness = ProductBrand.awareness[bEid] || 0
    const loyalty = ProductBrand.loyalty[bEid] || 0
    brandValue += (awareness + loyalty) * 500_000 // Each point of brand = $5k value
  }

  // 5. Weighted Fair Value
  // Blended model: 40% market, 30% assets, 30% DCF + brand premium
  const fairValue = Math.floor(
    (marketCap * 0.4) + 
    (netAssets * 0.3) + 
    ((dcfValue + brandValue) * 0.3)
  )

  // 6. Debt Ratio
  const totalAssets = cash + totalBuildingValue
  const debtRatio = totalAssets > 0 ? debt / totalAssets : 0

  // 7. Recommendation
  let recommendation: ValuationReport['recommendation'] = 'hold'
  if (fairValue > marketCap * 1.3) recommendation = 'strong_buy'
  else if (fairValue > marketCap * 1.1) recommendation = 'buy'
  else if (fairValue < marketCap * 0.8) recommendation = 'overvalued'

  return {
    fairValue,
    marketCap,
    netAssets,
    dcfValue,
    buildingCount: ownedBuildings.length,
    totalEmployees,
    monthlyRevenue,
    monthlyProfit,
    brandValue,
    debtRatio,
    recommendation
  }
}

// ============================================================================
// ANTITRUST RISK ENGINE
// ============================================================================

function calculateAntitrustRisk(world: GameWorld, buyerId: number, targetId: number): number {
  // Calculate combined market share across all product categories
  const brandQuery = defineQuery([ProductBrand])
  const allBrands = brandQuery(world.ecsWorld)

  let buyerTotalShare = 0
  let targetTotalShare = 0
  let brandCount = 0

  for (const bEid of allBrands) {
    const compId = ProductBrand.companyId[bEid]
    if (compId === buyerId) {
      buyerTotalShare += ProductBrand.marketShare[bEid] || 0
      brandCount++
    }
    if (compId === targetId) {
      targetTotalShare += ProductBrand.marketShare[bEid] || 0
      brandCount++
    }
  }

  const combinedShare = buyerTotalShare + targetTotalShare
  const avgShare = brandCount > 0 ? combinedShare / Math.max(1, brandCount / 2) : 0

  // Risk scales dramatically over threshold
  if (avgShare >= ANTITRUST_MARKET_SHARE_THRESHOLD) return 85
  if (avgShare >= 50) return 60
  if (avgShare >= 40) return 35
  if (avgShare >= 30) return 15
  return 5
}

// ============================================================================
// OFFER CREATION
// ============================================================================

/**
 * Create an acquisition offer from buyer to target
 */
export function createAcquisitionOffer(
  world: GameWorld,
  buyerEntityId: number,
  targetEntityId: number,
  offerPrice: number,
  offerType: AcquisitionType = 'friendly'
): AcquisitionOffer | null {
  // Validation
  if (buyerEntityId === targetEntityId) return null
  if (buyerEntityId === 0 || targetEntityId === 0) return null

  // Check if already pending
  const existing = world.pendingAcquisitions.find(
    a => a.buyerEntityId === buyerEntityId && a.targetEntityId === targetEntityId && a.status === 'pending'
  )
  if (existing) return null

  // Can buyer afford it?
  const buyerCash = Finances.cash[buyerEntityId] || 0
  if (offerPrice > buyerCash * 2) return null // Need at least 50% cash, rest can be debt/stock swap

  const valuation = calculateValuation(world, targetEntityId)
  const premiumPercent = valuation.marketCap > 0 
    ? Math.round(((offerPrice - valuation.marketCap) / valuation.marketCap) * 100) 
    : 0

  // Board Approval Probability
  let boardApproval = 30 // Base 30% chance
  if (premiumPercent >= 50) boardApproval += 40        // Overpaying = board loves it
  else if (premiumPercent >= 20) boardApproval += 25
  else if (premiumPercent >= 0) boardApproval += 10
  else boardApproval -= 20                              // Lowball = hostile

  // Hostile Takeover Logic
  let isMajorityOwner = false;
  if (offerType === 'hostile') {
    if (buyerEntityId === world.playerEntityId) {
      const ownedShares = world.portfolio.find(p => p.entityId === targetEntityId)?.shares || 0;
      const totalShares = Stock.sharesOutstanding[targetEntityId] || 1;
      if (ownedShares / totalShares > 0.5) {
        isMajorityOwner = true;
      }
    }
    
    if (isMajorityOwner) {
      boardApproval = 100; // Forced takeover bypasses board
    } else {
      boardApproval -= 15; // Hostile offers are resisted without majority
    }
  }
  
  // Target financial health affects willingness
  if (!isMajorityOwner) {
    if (valuation.monthlyProfit < 0) boardApproval += 20  // Struggling company more willing
    if (valuation.debtRatio > 0.5) boardApproval += 15    // Heavily indebted = escape route
  }

  boardApproval = Math.max(0, Math.min(100, boardApproval))

  // Antitrust Risk
  let antitrustRisk = calculateAntitrustRisk(world, buyerEntityId, targetEntityId)
  if (isMajorityOwner) {
     // If you already own 50%, antitrust probably already looked at you, but we'll cap it
     antitrustRisk = Math.min(antitrustRisk, 30);
  }

  // Names
  const buyerData = world.dataStore.getCompany(buyerEntityId)
  const targetData = world.dataStore.getCompany(targetEntityId)
  const buyerName = buyerData?.name || `Company #${buyerEntityId}`
  const targetName = targetData?.name || `Company #${targetEntityId}`

  const offer: AcquisitionOffer = {
    id: `acq_${buyerEntityId}_${targetEntityId}_${world.tick}`,
    buyerEntityId,
    targetEntityId,
    offerType,
    targetValuation: valuation.fairValue,
    offerPrice,
    premiumPercent,
    status: 'pending',
    boardApprovalChance: boardApproval,
    antitrustRisk,
    offerTick: world.tick,
    expirationTick: world.tick + (OFFER_EXPIRY_DAYS * TICKS_PER_DAY),
    buyerName,
    targetName,
  }

  world.pendingAcquisitions.push(offer)

  // News Feed
  world.newsFeed.unshift({
    id: `news_acq_${offer.id}`,
    type: 'finance',
    title: `news.acquisition_offer_title|{"buyer":"${buyerName}","target":"${targetName}"}`,
    content: `news.acquisition_offer_content|{"price":"$${(offerPrice / 100_000_000).toFixed(1)}M","premium":"${premiumPercent}%"}`,
    timestamp: Date.now()
  })

  // Notification
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('game-notification', {
      detail: {
        title: '💼 M&A Alert',
        message: `${buyerName} has made a ${offerType} offer for ${targetName} at ${premiumPercent >= 0 ? '+' : ''}${premiumPercent}% premium!`,
        type: 'warning',
        timestamp: Date.now()
      }
    }))
  }

  return offer
}

// ============================================================================
// ASSET TRANSFER ENGINE
// ============================================================================

function executeAcquisition(world: GameWorld, offer: AcquisitionOffer): CompletedAcquisition {
  const buyer = offer.buyerEntityId
  const target = offer.targetEntityId

  // 1. Financial Transaction
  let finalPrice = offer.offerPrice;
  if (buyer === world.playerEntityId) {
    const portfolioItem = world.portfolio.find(p => p.entityId === target);
    if (portfolioItem) {
      const ownedFraction = portfolioItem.shares / Math.max(1, Stock.sharesOutstanding[target] || 1);
      finalPrice = Math.floor(finalPrice * Math.max(0, 1 - ownedFraction));
    }
  }

  Finances.cash[buyer] -= finalPrice
  if (buyer === world.playerEntityId) {
    world.cash -= finalPrice
    // Clean up portfolio as the company is now fully owned/absorbed
    world.portfolio = world.portfolio.filter(p => p.entityId !== target);
  }

  // 2. Transfer all buildings
  const buildingQuery = defineQuery([Building, Company, Position])
  const allBuildings = buildingQuery(world.ecsWorld)
  let buildingsTransferred = 0
  let employeesGained = 0

  for (const bId of allBuildings) {
    if (Company.companyId[bId] === target) {
      Company.companyId[bId] = buyer
      buildingsTransferred++
      employeesGained += HumanResources.headcount[bId] || 0
      
      // Morale hit from acquisition uncertainty
      const currentMorale = HumanResources.morale[bId] || 50
      HumanResources.morale[bId] = Math.max(10, currentMorale - 15)
    }
  }

  // 3. Transfer remaining cash
  const targetCash = Finances.cash[target] || 0
  Finances.cash[buyer] += targetCash
  Finances.cash[target] = 0
  if (buyer === world.playerEntityId) {
    world.cash += targetCash
  }

  // 4. Transfer brand ownership
  const brandQuery = defineQuery([ProductBrand])
  const allBrands = brandQuery(world.ecsWorld)
  for (const bEid of allBrands) {
    if (ProductBrand.companyId[bEid] === target) {
      ProductBrand.companyId[bEid] = buyer
    }
  }

  // 5. Transfer tech
  const targetTech = world.techLookup.get(target)
  if (targetTech) {
    const buyerTech = world.techLookup.get(buyer) || new Map()
    for (const [productId, level] of targetTech) {
      const currentBuyerLevel = buyerTech.get(productId) || 0
      if (level > currentBuyerLevel) {
        buyerTech.set(productId, level) // Take the higher tech
      }
    }
    world.techLookup.set(buyer, buyerTech)
  }

  // 6. Mark target as dissolved
  Company.reputation[target] = 0
  Stock.sharesOutstanding[target] = 0
  Stock.sharePrice[target] = 0
  Company.marketCap[target] = 0

  // 7. Remove from registered companies
  world.registeredCompanies = world.registeredCompanies.filter(id => id !== target)

  // 8. Record completion
  const completed: CompletedAcquisition = {
    id: offer.id,
    buyerEntityId: buyer,
    targetEntityId: target,
    price: offer.offerPrice,
    completionTick: world.tick,
    buildingsTransferred,
    employeesGained
  }
  world.completedAcquisitions.push(completed)

  // 9. News
  const buyerData = world.dataStore.getCompany(buyer)
  const targetData = world.dataStore.getCompany(target)
  world.newsFeed.unshift({
    id: `news_acq_complete_${offer.id}`,
    type: 'expansion',
    title: `news.acquisition_complete_title|{"buyer":"${buyerData?.name || ''}","target":"${targetData?.name || ''}"}`,
    content: `news.acquisition_complete_content|{"buildings":"${buildingsTransferred}","employees":"${employeesGained}"}`,
    timestamp: Date.now()
  })

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('game-notification', {
      detail: {
        title: '🏛️ Acquisition Complete!',
        message: `${targetData?.name || 'Target'} has been fully acquired! ${buildingsTransferred} buildings and ${employeesGained} employees transferred.`,
        type: 'success',
        timestamp: Date.now()
      }
    }))
  }

  return completed
}

// ============================================================================
// MAIN SYSTEM TICK
// ============================================================================

export const acquisitionSystem = (world: GameWorld) => {
  // Only process weekly (every 7 days)
  if (world.tick % (TICKS_PER_DAY * 7) !== 0) return world

  // 1. Process pending offers
  for (const offer of world.pendingAcquisitions) {
    if (offer.status !== 'pending') continue

    // Check expiration
    if (world.tick >= offer.expirationTick) {
      offer.status = 'expired'
      continue
    }

    // Negotiate: Each week there's a chance the board decides
    const roll = Math.random() * 100

    // Antitrust check first
    if (roll < offer.antitrustRisk * 0.3) {
      // Regulator investigation — small weekly chance
      if (Math.random() < 0.2) {
        offer.status = 'blocked_antitrust'
        
        world.newsFeed.unshift({
          id: `news_acq_blocked_${offer.id}`,
          type: 'finance',
          title: `news.acquisition_blocked_title|{"target":"${offer.targetName}"}`,
          content: 'news.acquisition_blocked_content',
          timestamp: Date.now()
        })
        continue
      }
    }

    // Board decision
    const decisionRoll = Math.random() * 100
    if (decisionRoll < offer.boardApprovalChance * 0.25) {
      // Accepted this week!
      offer.status = 'accepted'
      executeAcquisition(world, offer)
    } else if (decisionRoll > 90 && offer.premiumPercent < 10) {
      // Rejected — only if offer is weak
      offer.status = 'rejected'
      
      world.newsFeed.unshift({
        id: `news_acq_rejected_${offer.id}`,
        type: 'finance',
        title: `news.acquisition_rejected_title|{"target":"${offer.targetName}"}`,
        content: `news.acquisition_rejected_content|{"buyer":"${offer.buyerName}"}`,
        timestamp: Date.now()
      })
    }
  }

  // 2. AI-initiated acquisitions (Aggressive AI with enough cash)
  if (world.tick % (TICKS_PER_DAY * 30) === 0) {
    processAIAcquisitions(world)
  }

  // 3. Clean up old offers (keep last 20)
  world.pendingAcquisitions = world.pendingAcquisitions
    .filter(a => a.status === 'pending' || world.tick - a.offerTick < TICKS_PER_DAY * 90)
    .slice(-20)

  return world
}

// ============================================================================
// AI ACQUISITION LOGIC
// ============================================================================

function processAIAcquisitions(world: GameWorld) {
  const aiQuery = defineQuery([AIController, Company, Finances])
  const aiEntities = aiQuery(world.ecsWorld)

  for (const aiId of aiEntities) {
    const personality = AIController.personality[aiId] || 0
    const cash = Finances.cash[aiId] || 0

    // Only aggressive AIs (personality 0) attempt acquisitions
    if (personality !== 0) continue
    // Need substantial cash reserves
    if (cash < 100_000_000_00) continue // Need at least $1B

    // Find weakest non-AI company (excluding player for now — hostile AI targeting player is a later feature)
    let weakestTarget: number | null = null
    let lowestValue = Infinity

    for (const compId of world.registeredCompanies) {
      if (compId === aiId) continue
      if (compId === world.playerEntityId) continue // Don't auto-target player
      
      // Check it's not already an AI
      const isAI = AIController.personality[compId] !== undefined && 
                   defineQuery([AIController])(world.ecsWorld).includes(compId)
      if (isAI) continue

      const marketCap = Company.marketCap[compId] || 0
      if (marketCap > 0 && marketCap < lowestValue && marketCap < cash * 0.6) {
        lowestValue = marketCap
        weakestTarget = compId
      }
    }

    if (weakestTarget !== null) {
      const valuation = calculateValuation(world, weakestTarget)
      // AI offers 25% premium for hostile takeover
      const aiOfferPrice = Math.floor(valuation.fairValue * 1.25)
      createAcquisitionOffer(world, aiId, weakestTarget, aiOfferPrice, 'hostile')
    }
  }
}
