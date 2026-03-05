import { defineQuery } from 'bitecs'
import {
  Company,
  Finances,
  AIController,
  Executive
} from '../components'
import { GameWorld } from '../world'

const ESPIONAGE_TICK_RATE = 900 // Monthly checks for AI
const TECH_STEAL_COST = 10_000_000_00 // $10M

// ============================================================================
// PLAYER ACTIONS
// ============================================================================

export function attemptTechTheft(
  world: GameWorld, 
  buyerId: number, 
  targetId: number, 
  productId: number
): boolean {
  const cash = Finances.cash[buyerId] || 0
  if (cash < TECH_STEAL_COST) return false
  
  // Deduct cost
  Finances.cash[buyerId] -= TECH_STEAL_COST
  if (buyerId === world.playerEntityId) {
    world.cash -= TECH_STEAL_COST
  }

  // 1. Success Chance = Base 40% + (Random -15% to +15%)
  const roll = Math.random() * 100
  const successChance = 40
  
  const buyerName = world.dataStore.getCompany(buyerId)?.name || 'Buyer'
  const targetName = world.dataStore.getCompany(targetId)?.name || 'Target'

  // Caught Risk (Independent of success) = 25%
  const caughtRoll = Math.random() * 100
  if (caughtRoll < 25) {
    handleEspionageCaught(world, buyerId, targetId, buyerName, targetName)
  }

  if (roll < successChance) {
    // SUCCESS
    const targetTechLookup = world.techLookup.get(targetId)
    const targetLvl = targetTechLookup?.get(productId) || 0
    
    if (targetLvl > 0) {
      const buyerTechLookup = world.techLookup.get(buyerId) || new Map()
      const currentLvl = buyerTechLookup.get(productId) || 0
      
      // We steal up to 80% of their tech level
      const stolenLvl = Math.floor(targetLvl * 0.8)
      if (stolenLvl > currentLvl) {
        buyerTechLookup.set(productId, stolenLvl)
        world.techLookup.set(buyerId, buyerTechLookup)
      }
    }

    if (buyerId === world.playerEntityId && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('game-notification', {
        detail: {
          title: '🕵️ Covert Ops Success',
          message: `Your agents successfully extracted R&D data from ${targetName}.`,
          type: 'success',
          timestamp: Date.now()
        }
      }))
    }
    return true
  }

  // FAILURE
  if (buyerId === world.playerEntityId && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('game-notification', {
      detail: {
        title: '❌ Covert Ops Failed',
        message: `Your agents failed to breach ${targetName}'s security. The operation was aborted.`,
        type: 'warning',
        timestamp: Date.now()
      }
    }))
  }

  return false
}

export function attemptPoaching(
  world: GameWorld,
  buyerId: number,
  targetId: number,
  roleToPoach: number,
  offeredSalary: number
): boolean {
  const execQuery = defineQuery([Executive, Company])
  const execs = execQuery(world.ecsWorld).filter(eid => Company.companyId[eid] === targetId && Executive.role[eid] === roleToPoach)
  
  if (execs.length === 0) return false;
  const execId = execs[0];
  
  const currentSalary = Executive.salary[execId] || 0;
  const loyalty = Executive.loyalty[execId] || 50;
  
  const buyerName = world.dataStore.getCompany(buyerId)?.name || 'Buyer';
  const targetName = world.dataStore.getCompany(targetId)?.name || 'Target';

  // Cost to even make the attempt (Headhunter fees)
  const POACHREQ = 5_000_000_00; // $5M
  if ((Finances.cash[buyerId] || 0) < POACHREQ) return false;
  Finances.cash[buyerId] -= POACHREQ;
  if (buyerId === world.playerEntityId) world.cash -= POACHREQ;

  // They only accept if salary is higher AND loyalty check passes
  const salaryRatio = offeredSalary / Math.max(1, currentSalary);
  const requiredRatio = 1.1 + (loyalty / 100); // 50 loyalty requires 1.6x salary

  if (salaryRatio >= requiredRatio && loyalty < 85) { // Extremely loyal execs never bounce
    // Success
    // Fire existing buyer exec if any
    const buyerExecs = execQuery(world.ecsWorld).filter(eid => Company.companyId[eid] === buyerId && Executive.role[eid] === roleToPoach)
    if (buyerExecs.length > 0) {
      Company.companyId[buyerExecs[0]] = 0; // Send to void
    }

    Company.companyId[execId] = buyerId;
    Executive.salary[execId] = offeredSalary;
    Executive.loyalty[execId] = 40; // Loyalty resets lower
    
    // Notification
    world.newsFeed.unshift({
      id: `news_poach_${world.tick}`,
      type: 'expansion',
      title: `news.poach_success_title|{"company":"${buyerName}","target":"${targetName}"}`,
      content: `news.poach_success_content`,
      timestamp: Date.now()
    })

    if (buyerId === world.playerEntityId && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('game-notification', {
        detail: {
          title: '🤝 C-Suite Secured!',
          message: `You successfully headhunted an executive from ${targetName}.`,
          type: 'success',
          timestamp: Date.now()
        }
      }))
    } else if (targetId === world.playerEntityId && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('game-notification', {
        detail: {
          title: '🚪 EXECUTIVE DEFECTED',
          message: `${buyerName} poached your executive! You need to hire a replacement soon.`,
          type: 'error',
          timestamp: Date.now()
        }
      }))
    }
    return true;
  } else {
    // Failed - they report it to their boss if loyal
    if (loyalty > 60) {
      handleEspionageCaught(world, buyerId, targetId, buyerName, targetName);
    } else if (buyerId === world.playerEntityId && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('game-notification', {
        detail: {
          title: '❌ Offer Rejected',
          message: `The executive from ${targetName} rejected your offer of $${(offeredSalary/100).toLocaleString()}. They want more money or are too loyal.`,
          type: 'warning',
          timestamp: Date.now()
        }
      }))
    }
    return false;
  }
}

function handleEspionageCaught(world: GameWorld, buyerId: number, targetId: number, buyerName: string, targetName: string) {
  // Massive Reputation hit
  const currentRep = Company.reputation[buyerId] || 50
  Company.reputation[buyerId] = Math.max(0, currentRep - 40)
  
  // Fired CFO/Board penalty could be added, but simple fine for now
  const fine = 25_000_000_00 // $25M fine
  Finances.cash[buyerId] -= fine
  if (buyerId === world.playerEntityId) {
    world.cash -= fine
  }

  // Public News
  world.newsFeed.unshift({
    id: `news_espionage_${world.tick}`,
    type: 'market',
    title: `news.espionage_caught_title|{"company":"${buyerName}","target":"${targetName}"}`,
    content: `news.espionage_caught_content|{"fine":"$25M"}`,
    timestamp: Date.now()
  })

  // Notification for player
  if (buyerId === world.playerEntityId && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('game-notification', {
      detail: {
        title: '🚨 CAUGHT RED-HANDED!',
        message: `Your corporate espionage against ${targetName} was exposed! You lost 40 Reputation and were fined $25M.`,
        type: 'error',
        timestamp: Date.now()
      }
    }))
  } else if (targetId === world.playerEntityId && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('game-notification', {
      detail: {
        title: '🛡️ SPY CAUGHT!',
        message: `${buyerName} was caught trying to steal your technology! Their reputation is ruined.`,
        type: 'success',
        timestamp: Date.now()
      }
    }))
  }
}

// ============================================================================
// MAIN SYSTEM TICK (AI BEHAVIOR)
// ============================================================================

export const espionageSystem = (world: GameWorld) => {
  // Only process monthly
  if (world.tick % ESPIONAGE_TICK_RATE !== 0 || world.tick === 0) return world

  const aiQuery = defineQuery([AIController, Company, Finances])
  const aiEntities = aiQuery(world.ecsWorld)

  for (const aiId of aiEntities) {
    const personality = AIController.personality[aiId] || 0
    const cash = Finances.cash[aiId] || 0

    // Only aggressive AIs (personality 0) engage in espionage
    if (personality !== 0) continue
    // Need cash buffer
    if (cash < TECH_STEAL_COST * 5) continue 

    // Find a valid target (any other company, including player)
    const companyQuery = defineQuery([Company, Finances])
    const allCompanies = companyQuery(world.ecsWorld).filter(eid => eid !== aiId && Company.companyId[eid] > 0)
    
    if (allCompanies.length === 0) continue
    const targetId = allCompanies[Math.floor(Math.random() * allCompanies.length)]

    if (Math.random() < 0.05) {
      const pTech = world.techLookup.get(targetId)
      if (pTech) {
        // Pick random product
        const products = Array.from(pTech.keys())
        if (products.length > 0) {
          const randomProduct = products[Math.floor(Math.random() * products.length)]
          attemptTechTheft(world, aiId, targetId, randomProduct)
        }
      }
    } else if (Math.random() < 0.05 && cash > 50_000_000_00) {
      // Attempt poaching
      const execQuery = defineQuery([Executive, Company])
      const targetExecs = execQuery(world.ecsWorld).filter(eid => Company.companyId[eid] === targetId)
      if (targetExecs.length > 0) {
        const randomExec = targetExecs[Math.floor(Math.random() * targetExecs.length)]
        const role = Executive.role[randomExec]
        const currentSalary = Executive.salary[randomExec] || 0
        const offeredSalary = currentSalary > 0 ? Math.floor(currentSalary * 1.8) : 500_000_00 // 80% bump
        attemptPoaching(world, aiId, targetId, role, offeredSalary)
      }
    }
  }

  return world
}
