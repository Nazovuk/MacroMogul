import { defineQuery, removeEntity } from 'bitecs';
import { GameWorld } from '../world';
import { PlayerCharacter, LifestyleAsset } from '../components';

const assetQuery = defineQuery([LifestyleAsset]);

const TICKS_PER_MONTH = 30;

export function LifestyleSystem(world: GameWorld) {
    if (world.playerEntityId <= 0) return;
    const eid = world.playerEntityId;

    // 1. Monthly Maintenance & Prestige Bonus
    if (world.tick % TICKS_PER_MONTH === 0) {
        const assets = assetQuery(world.ecsWorld);
        let totalMaintenance = 0;
        let prestigeGained = 0;

        for (const aid of assets) {
            if (LifestyleAsset.ownerEntityId[aid] === eid) {
                totalMaintenance += LifestyleAsset.monthlyMaintenance[aid];
                prestigeGained += LifestyleAsset.prestigeBonus[aid];
            }
        }

        // Apply maintenance costs
        if (PlayerCharacter.personalCash[eid] >= totalMaintenance) {
            PlayerCharacter.personalCash[eid] -= totalMaintenance;
        } else {
            // Debt / Default logic: Repo the most expensive asset
            if (totalMaintenance > 0) {
                repoExpensiveAsset(world, eid);
                window.dispatchEvent(new CustomEvent('game-notification', {
                    detail: { message: `Repo Man: You couldn't afford maintenance! An asset was seized.`, type: 'error' }
                }));
            }
        }

        // Apply Prestige bonus to Networking & Board Approval (Subtle decay elsewhere)
        PlayerCharacter.networkingPoints[eid] += prestigeGained;
        if (prestigeGained > 50) {
            PlayerCharacter.boardApproval[eid] = Math.min(100, PlayerCharacter.boardApproval[eid] + 1);
        }

        // 2. Sanity Recovery / Burnout Simulation
        const isCLevel = PlayerCharacter.currentRoleLevel[eid] >= 4;
        let sanityDelta = isCLevel ? -2 : -1;
        
        if (prestigeGained > 100) sanityDelta += 2; // Mansion/Yacht keeps you sane
        else if (prestigeGained > 30) sanityDelta += 1;

        PlayerCharacter.sanity[eid] = Math.max(0, Math.min(100, PlayerCharacter.sanity[eid] + sanityDelta));

        // Burnout Effects
        if (PlayerCharacter.sanity[eid] < 20) {
            window.dispatchEvent(new CustomEvent('game-notification', {
                detail: { message: `BURNOUT WARNING: Your mental health is critical. Efficiency dropping.`, type: 'warning' }
            }));
        }
        
        // Family Decay Logic
        if (isCLevel && prestigeGained < 50) {
            PlayerCharacter.familyRelation[eid] = Math.max(0, PlayerCharacter.familyRelation[eid] - 3);
        } else if (prestigeGained > 200) {
             PlayerCharacter.familyRelation[eid] = Math.min(100, PlayerCharacter.familyRelation[eid] + 2);
        }
    }
}

function repoExpensiveAsset(world: GameWorld, ownerId: number) {
    const assets = assetQuery(world.ecsWorld);
    let mostExpensive = -1;
    let maxCost = -1;

    for (const aid of assets) {
        if (LifestyleAsset.ownerEntityId[aid] === ownerId) {
            if (LifestyleAsset.monthlyMaintenance[aid] > maxCost) {
                maxCost = LifestyleAsset.monthlyMaintenance[aid];
                mostExpensive = aid;
            }
        }
    }

    if (mostExpensive !== -1) {
        removeEntity(world.ecsWorld, mostExpensive);
    }
}
