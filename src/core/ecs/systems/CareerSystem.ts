import { defineQuery, IWorld, addEntity, addComponent } from 'bitecs';
import { GameWorld } from '../world';
import { PlayerCharacter, DepartmentMission, Finances, DepartmentBudget } from '../components';

const missionQuery = defineQuery([DepartmentMission]);

const TICKS_PER_MONTH = 30; // Assuming 1 tick = 1 day

export function CareerSystem(world: GameWorld) {
  // Only process if player is an employee (not CEO of their own company)
  if (world.playerEntityId <= 0) return;
  const eid = world.playerEntityId;
  const employerId = PlayerCharacter.employerCompanyId[eid];
  
  if (!employerId || employerId <= 0) return; // Not an employee

  // 1. Monthly Processing (Salary & Mission Generation)
  if (world.tick % TICKS_PER_MONTH === 0) {
    // Pay out monthly salary
    const salary = PlayerCharacter.monthlySalary[eid];
    if (salary > 0) {
        // AI company pays the salary (if they have cash)
        if (Finances.cash[employerId] >= salary) {
             Finances.cash[employerId] -= salary;
             PlayerCharacter.personalCash[eid] += salary;
        } else {
             // Company is broke, player misses paycheck! Board approval drops.
             PlayerCharacter.boardApproval[eid] = Math.max(0, PlayerCharacter.boardApproval[eid] - 5);
             window.dispatchEvent(new CustomEvent('game-notification', {
                 detail: { message: `Your employer failed to pay your monthly salary of $${salary}!`, type: 'error' }
             }));
        }
    }

    // Generate New Mission if there are no active missions
    const activeMissions = missionQuery(world.ecsWorld).filter(mid => 
         DepartmentMission.playerEntityId[mid] === eid && DepartmentMission.isFailed[mid] === 0
    );

    if (activeMissions.length === 0) {
         generateMission(world.ecsWorld, eid, PlayerCharacter.departmentId[eid], world.tick);
         window.dispatchEvent(new CustomEvent('game-notification', {
             detail: { message: `New Career Mission: Check your Career Dashboard.`, type: 'info' }
         }));
    }

    // Phase 4: AI CEO Budget Allocation for C-Levels
    if (PlayerCharacter.currentRoleLevel[eid] >= 4) {
         const playerDept = PlayerCharacter.departmentId[eid];
         // Convert Department ID (1: MKT, 2: R&D, 3: FIN, 4: HR, 5: PRD) 
         // into ExecutiveRole ID (1: COO-PRD, 2: CTO-R&D, 3: CMO-MKT, 4: CFO-FIN, 5: CHRO-HR)
         const deptToRoleMap: Record<number, number> = { 1: 3, 2: 2, 3: 4, 4: 5, 5: 1 };
         const execRole = deptToRoleMap[playerDept] || 1;

         const budgetQuery = defineQuery([DepartmentBudget]);
         let budgetEntity = -1;
         for (const bId of budgetQuery(world.ecsWorld)) {
             if (DepartmentBudget.companyId[bId] === employerId && DepartmentBudget.role[bId] === execRole) {
                 budgetEntity = bId;
                 break;
             }
         }

         // Create the budget entity if it doesn't exist
         if (budgetEntity === -1) {
             budgetEntity = addEntity(world.ecsWorld);
             addComponent(world.ecsWorld, DepartmentBudget, budgetEntity);
             DepartmentBudget.companyId[budgetEntity] = employerId;
             DepartmentBudget.role[budgetEntity] = execRole;
             DepartmentBudget.approvedBudget[budgetEntity] = 0;
             DepartmentBudget.spentBudget[budgetEntity] = 0;
         }

         // AI deposits monthly budget (e.g. $500K base + bonus per Board Approval)
         // Assuming Finances.cash has enough
         const monthlyAllocation = 500000 + (PlayerCharacter.boardApproval[eid] * 10000); // Between $500k and $1.5M
         if (Finances.cash[employerId] >= monthlyAllocation) {
             Finances.cash[employerId] -= monthlyAllocation;
             DepartmentBudget.approvedBudget[budgetEntity] += monthlyAllocation;
         }
    }
  }

  // 2. Mission Progress Checking & Validation
  const allMissions = missionQuery(world.ecsWorld).filter(mid => DepartmentMission.playerEntityId[mid] === eid);
  
  for (const mid of allMissions) {
      if (DepartmentMission.isFailed[mid] !== 0) continue; // Skip completed or failed
      
      // MOCK PROGRESSION TRIGGER FOR UI TESTING - Automatically complete missions after a certain time
      if (world.tick >= DepartmentMission.deadlineMonth[mid]) {
           // Simulate 50% chance to pass or fail for now since we haven't hooked up deep department metrics yet
           const pass = Math.random() > 0.5;
           
           if (pass) {
               DepartmentMission.isFailed[mid] = 2; // Complete
               PlayerCharacter.personalCash[eid] += DepartmentMission.rewardCash[mid];
               PlayerCharacter.careerPoints[eid] += DepartmentMission.rewardKP[mid];
               PlayerCharacter.boardApproval[eid] = Math.min(100, PlayerCharacter.boardApproval[eid] + 5);
               
               window.dispatchEvent(new CustomEvent('game-notification', {
                   detail: { message: `Mission Accomplished! Earned $${DepartmentMission.rewardCash[mid]} and +${DepartmentMission.rewardKP[mid]} KP.`, type: 'success' }
               }));
           } else {
               DepartmentMission.isFailed[mid] = 1; // Failed
               PlayerCharacter.boardApproval[eid] = Math.max(0, PlayerCharacter.boardApproval[eid] - 10);
               
               window.dispatchEvent(new CustomEvent('game-notification', {
                   detail: { message: `Mission Failed. Board approval dropped.`, type: 'error' }
               }));
           }
      }
  }

  // 3. Promotion Logic
  const kp = PlayerCharacter.careerPoints[eid];
  const role = PlayerCharacter.currentRoleLevel[eid];
  
  let nextLevelReq = 999999;
  if (role === 1) nextLevelReq = 500;
  if (role === 2) nextLevelReq = 1500;
  if (role === 3) nextLevelReq = 3000;
  if (role === 4) nextLevelReq = 10000;

  if (kp >= nextLevelReq && role < 4) {
       // Promote!
       PlayerCharacter.currentRoleLevel[eid] += 1;
       PlayerCharacter.monthlySalary[eid] *= 2; // Double salary on promotion
       PlayerCharacter.careerPoints[eid] = 0; // Reset KP for next bracket
       
       const titles = ["", "Junior", "Manager", "Director", "C-Level Executive"];
       window.dispatchEvent(new CustomEvent('game-notification', {
           detail: { message: `PROMOTION! You are now a ${titles[role+1]}. Salary increased to $${PlayerCharacter.monthlySalary[eid]}.`, type: 'success' }
       }));
  }
}

function generateMission(ecsWorld: IWorld, playerEntityId: number, departmentId: number, currentTick: number) {
   const mid = addEntity(ecsWorld);
   addComponent(ecsWorld, DepartmentMission, mid);
   
   DepartmentMission.playerEntityId[mid] = playerEntityId;
   DepartmentMission.typeId[mid] = departmentId; // Link mission type to department
   
   // Phase 4: Department-Specific Target Values
   // 1: Marketing, 2: R&D, 3: Finance, 4: HR, 5: Production
   if (departmentId === 1) { // Marketing: Target brand awareness/loyalty (e.g., Reach 40% Average Loyalty)
     DepartmentMission.targetValue[mid] = 40 + Math.floor(Math.random() * 20); 
   } else if (departmentId === 3) { // Finance: Target Profit Margin or Cash Reserve (e.g. $50M)
     DepartmentMission.targetValue[mid] = 10000000 + Math.floor(Math.random() * 40000000); 
   } else if (departmentId === 5) { // Production: Target Output Capacity
     DepartmentMission.targetValue[mid] = 5000 + Math.floor(Math.random() * 5000);
   } else {
     DepartmentMission.targetValue[mid] = 100 * departmentId; // Fallback mock
   }

   DepartmentMission.currentProgress[mid] = 0;
   DepartmentMission.rewardCash[mid] = 5000 + (Math.random() * 5000);
   DepartmentMission.rewardKP[mid] = 100 + Math.floor(Math.random() * 100);
   DepartmentMission.deadlineMonth[mid] = currentTick + (TICKS_PER_MONTH * 3); // 3 months to complete
   DepartmentMission.isFailed[mid] = 0;
}
