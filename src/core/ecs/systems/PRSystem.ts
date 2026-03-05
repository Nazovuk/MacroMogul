import { defineQuery, removeComponent } from 'bitecs';
import { GameWorld } from '../world';
import { Company, PublicTrust, PRCampaign } from '../components';

const prQuery = defineQuery([Company, PublicTrust]);
const campaignQuery = defineQuery([Company, PRCampaign]);

const PR_TICK_RATE = 10; // Process PR updates less frequently than main loop

// Define Crisis Types
export const CRISIS_TYPES = {
  1: { name: 'Labor Strike', penaltyAmount: 15, duration: 6, message: 'Labor unions are protesting working conditions.' },
  2: { name: 'Data Breach', penaltyAmount: 25, duration: 12, message: 'Customer data was compromised.' },
  3: { name: 'Defective Product', penaltyAmount: 20, duration: 8, message: 'A major product line was recalled.' },
  4: { name: 'Executive Scandal', penaltyAmount: 30, duration: 10, message: 'A C-level executive is embroiled in a scandal.' },
  5: { name: 'Cyber Attack', penaltyAmount: 40, duration: 15, message: 'Infrastructure hit by major ransomware.' },
  6: { name: 'Global Boycott', penaltyAmount: 35, duration: 20, message: 'Massive boycott organized on social media.' }
};

export const PRSystem = (world: GameWorld) => {
  if (world.tick % PR_TICK_RATE !== 0) return;

  const companies = prQuery(world.ecsWorld);
  const campaigns = campaignQuery(world.ecsWorld);

  // 1. Process active crises and normalize trust
  for (const entity of companies) {
    if (PublicTrust.activeCrisisId[entity] > 0) {
      if (PublicTrust.crisisDuration[entity] > 0) {
        PublicTrust.crisisDuration[entity]--;
        
        // Crises passively drag down controversy level and trust score over time if not handled
        if (PublicTrust.controversyLevel[entity] < 100) {
            PublicTrust.controversyLevel[entity] += 2;
        }
        if (PublicTrust.trustScore[entity] > 10) {
            PublicTrust.trustScore[entity] -= 0.5;
        }
      } else {
        // Crisis ended naturally
        PublicTrust.activeCrisisId[entity] = 0;
        PublicTrust.controversyLevel[entity] = Math.max(0, PublicTrust.controversyLevel[entity] - 50);
      }
    } else {
        // Natural trust decay back to neutral (50)
        const currentTrust = PublicTrust.trustScore[entity];
        if (currentTrust > 50) {
            PublicTrust.trustScore[entity] = Math.max(50, currentTrust - 0.2); // Slowly lose high trust
        } else if (currentTrust < 50 && PublicTrust.controversyLevel[entity] === 0) {
            PublicTrust.trustScore[entity] = Math.min(50, currentTrust + 0.5); // Recover normal trust if no controversy
        }
        
         // Random Crisis Generation (Low chance per tick)
         if (Math.random() < 0.001) {
             const crisisKeys = Object.keys(CRISIS_TYPES);
             const randomCrisisId = parseInt(crisisKeys[Math.floor(Math.random() * crisisKeys.length)]);
             const crisisParams = CRISIS_TYPES[randomCrisisId as keyof typeof CRISIS_TYPES];
             
             PublicTrust.activeCrisisId[entity] = randomCrisisId;
             PublicTrust.crisisDuration[entity] = crisisParams.duration;
             PublicTrust.controversyLevel[entity] = Math.min(100, PublicTrust.controversyLevel[entity] + crisisParams.penaltyAmount);
             PublicTrust.trustScore[entity] -= 10; // Initial trust hit
             
             if (Company.companyId[entity] === world.playerEntityId) {
                 window.dispatchEvent(new CustomEvent('notification', { 
                     detail: { message: `PR CRISIS: ${crisisParams.message}`, type: 'error' } 
                 }));
             }
         }
    }
  }

  // 2. Process active PR Campaigns
  for (const entity of campaigns) {
      if (PRCampaign.monthsRemaining[entity] > 0) {
          PRCampaign.monthsRemaining[entity]--;
          
          // Deduct budget (Assuming world cash logic handles the actual deduction elsewhere or we do it here)
          // For simplicity, budget is pre-allocated or monthly overhead.
          
          const effectiveness = PRCampaign.effectiveness[entity];
          
          // Campaign logic
          if (PRCampaign.campaignType[entity] === 2) { // 2 = Damage Control
              if (PublicTrust.controversyLevel[entity] > 0) {
                  PublicTrust.controversyLevel[entity] = Math.max(0, PublicTrust.controversyLevel[entity] - (effectiveness * 0.5));
              }
              // If we crushed the controversy, end the crisis early
              if (PublicTrust.controversyLevel[entity] === 0 && PublicTrust.activeCrisisId[entity] > 0) {
                   PublicTrust.activeCrisisId[entity] = 0;
                   PublicTrust.crisisDuration[entity] = 0;
              }
          } else if (PRCampaign.campaignType[entity] === 1 || PRCampaign.campaignType[entity] === 3) { // CSR / Philanthropy
              if (PublicTrust.trustScore[entity] < 100) {
                  PublicTrust.trustScore[entity] = Math.min(100, PublicTrust.trustScore[entity] + (effectiveness * 0.2));
              }
          }
      } else {
          // Campaign ended
          removeComponent(world.ecsWorld, PRCampaign, entity);
          if (Company.companyId[entity] === world.playerEntityId) {
            window.dispatchEvent(new CustomEvent('notification', { 
                detail: { message: `PR Campaign has concluded.`, type: 'info' } 
            }));
          }
      }
  }
};
