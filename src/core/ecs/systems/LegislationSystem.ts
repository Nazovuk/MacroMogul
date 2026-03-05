import { GameWorld, Legislation, LegislationEffect } from '../world'
import { pushEvent } from './EventSystem'

// Actually, let's use a more concrete "Daily" tick (Tick 0 to 30 = Day 1)
const TICKS_PER_DAY = 30;
const TICKS_PER_MONTH = TICKS_PER_DAY * 30;

const SAMPLE_BILLS: Omit<Legislation, 'id' | 'status' | 'supportPoints' | 'totalPoints' | 'remainingTicks'>[] = [
  {
    name: "Federal Minimum Wage Hike",
    description: "A bill to increase the federal minimum wage by 15%. This will increase labor costs across all your facilities.",
    effectType: 'minWage',
    effectValue: 0.15,
  },
  {
    name: "Carbon Emissions Tax",
    description: "Establish a tax on carbon output. Heavy manufacturing will face higher overhead costs.",
    effectType: 'carbonTax',
    effectValue: 0.10,
  },
  {
    name: "Corporate Tax Surcharge",
    description: "Introduce a 5% surcharge on corporate profits to fund infrastructure.",
    effectType: 'corporateTax',
    effectValue: 0.05,
  },
  {
    name: "Antitrust Regulation Expansion",
    description: "Stricter monitoring of market dominance. Monopolies will face heavier fines.",
    effectType: 'antitrust',
    effectValue: 0.20,
  },
  {
    name: "Import Tariff Increase",
    description: "Tariffs on raw materials increase by 12%, protecting domestic producers but raising costs for manufacturers.",
    effectType: 'importTariff',
    effectValue: 0.12,
  },
  {
    name: "Universal Basic Income Act",
    description: "Guarantees a high living wage to all citizens regardless of employment. Skyrockets consumer demand but triples baseline labor costs, making automation vital.",
    effectType: 'ubi',
    effectValue: 2.0,
  }
];

export const legislationSystem = (world: GameWorld) => {
  if (!world.pendingBills) world.pendingBills = [];
  if (!world.activeLegislation) world.activeLegislation = [];

  // 1. Generate new bills periodically (e.g., every 4 months)
  if (world.tick % (TICKS_PER_MONTH * 4) === 0 && world.tick > 0) {
    generateNewBill(world);
  }

  // 2. Process pending bills
  const billIndexToRemove: number[] = [];
  world.pendingBills.forEach((bill, index) => {
    bill.remainingTicks -= 1;

    if (bill.remainingTicks <= 0) {
      finalizeBill(world, bill);
      billIndexToRemove.push(index);
    }
  });

  // Remove processed bills from pending
  for (let i = billIndexToRemove.length - 1; i >= 0; i--) {
    world.pendingBills.splice(billIndexToRemove[i], 1);
  }

  return world;
}

function generateNewBill(world: GameWorld) {
  const base = SAMPLE_BILLS[Math.floor(Math.random() * SAMPLE_BILLS.length)];
  
  const newBill: Legislation = {
    ...base,
    id: `bill-${world.tick}-${Math.floor(Math.random() * 1000)}`,
    status: 'pending',
    supportPoints: 0,
    totalPoints: 100 + Math.floor(Math.random() * 50), // Random threshold 100-150
    remainingTicks: TICKS_PER_MONTH * 1.5, // 1.5 months to vote
  };

  world.pendingBills.push(newBill);

  // Notify player
  pushEvent({
    id: newBill.id,
    title: "New Legislation Introduced!",
    message: `The government is debating "${newBill.name}". Review the bill in the Parliament panel and cast your vote or lobby against it.`,
    type: 'warning',
    timestamp: Date.now()
  });

  // Dispatch event for UI modal
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('legislation-introduced', { detail: newBill }));
  }
}

function finalizeBill(world: GameWorld, bill: Legislation) {
  // Pass calculation: if supportPoints >= target, bill passes (wait, maybe player supports it?)
  // Actually, usually these bills are "Bad" for corporations in this game logic.
  // So supportPoints = LOBBYING AGAINST it.
  // If supportPoints >= totalPoints, the bill is DEFEATED.
  
  const isDefeated = bill.supportPoints >= bill.totalPoints;

  if (!isDefeated) {
    bill.status = 'active';
    world.activeLegislation.push(bill);
    
    // Apply immediate world effects if any, or systems will check activeLegislation array
    pushEvent({
      id: `${bill.id}-pass`,
      title: `${bill.name} Passed!`,
      message: `The bill has been enacted. ${bill.description}`,
      type: 'danger',
      timestamp: Date.now()
    });
  } else {
    bill.status = 'defeated';
    pushEvent({
      id: `${bill.id}-fail`,
      title: `${bill.name} Defeated!`,
      message: `Thanks to your lobbying efforts, "${bill.name}" has failed to pass.`,
      type: 'success',
      timestamp: Date.now()
    });
  }
}

export function lobbyLegislation(world: GameWorld, billId: string, influenceAmount: number) {
  const bill = world.pendingBills.find(b => b.id === billId);
  if (bill) {
    bill.supportPoints += influenceAmount;
  }
}

/**
 * Returns a multiplier for a specific legislation effect type.
 * e.g. if 'minWage' has a 10% active bill, returns 1.10.
 */
export function getLegislationMultiplier(world: GameWorld, effectType: LegislationEffect): number {
  if (!world.activeLegislation) return 1.0;
  
  return world.activeLegislation
    .filter(l => l.effectType === effectType)
    .reduce((acc, l) => acc * (1 + l.effectValue), 1.0);
}
