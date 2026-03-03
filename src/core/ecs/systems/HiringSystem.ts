import { defineSystem, defineQuery, addEntity, addComponent, removeEntity } from 'bitecs';
import { GameWorld } from '../world';
import { JobCandidate, CharacterTrait, ExecutiveRole } from '../components';

// ============================================================================
// PROCEDURAL DATA VAULT
// ============================================================================

export const FIRST_NAMES = [
  "Alexander", "Sophia", "Wei", "Liam", "Olivia", "Hiroki", "Fatima", "Arjun",
  "Isabella", "Mateo", "Anna", "Yusuf", "Elena", "Carlos", "Chloe", "David",
  "Nadia", "Jin", "Emma", "Max", "Mia", "Tariq", "Zoe", "Viktor"
];

export const LAST_NAMES = [
  "Volkov", "Chen", "Smith", "Garcia", "Tanaka", "Patel", "Müller", "Silva",
  "Rossi", "Kim", "Okafor", "Ivanov", "Dubois", "Gonzalez", "Bauer", "Lee",
  "Yilmaz", "Santos", "Wang", "Novak", "Hansen", "Ali", "Cruz", "Singh"
];

export const UNIVERSITIES = [
  "Harvard Business School", "London School of Economics", "MIT Sloan", 
  "INSEAD", "Stanford GSB", "Bocconi University", "Tsinghua University", 
  "University of Tokyo", "HEC Paris", "Wharton School", "Oxford Said", 
  "Cambridge Judge", "National University of Singapore", "ETH Zurich"
];

export const PAST_COMPANIES = [
  "GlobalTech Industries", "Apex Retail Group", "Quantum Dynamics",
  "Horizon Financial", "Vanguard Logistics", "OmniCorp Manufacturing",
  "Starlight Media Group", "Nexus Heavy Industries", "AeroSpace Defense Systems",
  "Silverline Analytics", "GreenEarth Energy", "Summit Pharmaceuticals"
];

// Helper to get random array index
const getRandomIdx = (arr: any[]) => Math.floor(Math.random() * arr.length);
const getRandomStat = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

// ============================================================================
// HIRING SYSTEM BUILDER
// ============================================================================

export const buildHiringSystem = () => {
  const candidateQuery = defineQuery([JobCandidate, CharacterTrait]);

  // Clears the current candidate pool
  const clearCandidates = (world: GameWorld) => {
    const candidates = candidateQuery(world);
    for (const eid of candidates) {
      removeEntity(world, eid);
    }
  };

  // Generates a batch of procedural candidates for a specific role
  const generateCandidatesForRole = (world: GameWorld, role: ExecutiveRole, count: number = 8) => {
    // Before generating new ones, clear the old pool
    clearCandidates(world);

    for (let i = 0; i < count; i++) {
      const eid = addEntity(world);
      addComponent(world, JobCandidate, eid);
      addComponent(world, CharacterTrait, eid);

      // Core Biodata
      JobCandidate.roleAppliedFor[eid] = role;
      JobCandidate.firstNameIdx[eid] = getRandomIdx(FIRST_NAMES);
      JobCandidate.lastNameIdx[eid] = getRandomIdx(LAST_NAMES);
      JobCandidate.universityIdx[eid] = getRandomIdx(UNIVERSITIES);
      JobCandidate.pastCompanyIdx[eid] = getRandomIdx(PAST_COMPANIES);

      // Salary Expectations (Ranges vary by role)
      let baseSalary = 50000;
      switch(role) {
        case ExecutiveRole.COO: baseSalary = getRandomStat(120000, 250000); break;
        case ExecutiveRole.CFO: baseSalary = getRandomStat(150000, 300000); break;
        case ExecutiveRole.CMO: baseSalary = getRandomStat(100000, 200000); break;
        case ExecutiveRole.CTO: baseSalary = getRandomStat(140000, 280000); break;
        case ExecutiveRole.CHRO: baseSalary = getRandomStat(90000,  180000); break;
      }
      JobCandidate.expectedSalary[eid] = baseSalary;

      // Base Expertise Generation
      JobCandidate.expertiseManufacturing[eid] = getRandomStat(10, 50);
      JobCandidate.expertiseRetailing[eid] = getRandomStat(10, 50);
      JobCandidate.expertiseRD[eid] = getRandomStat(10, 50);
      JobCandidate.expertiseMarketing[eid] = getRandomStat(10, 50);
      JobCandidate.expertiseFinance[eid] = getRandomStat(10, 50);
      JobCandidate.expertiseHR[eid] = getRandomStat(10, 50);

      // Spike expertise based on the role applied for
      switch(role) {
        case ExecutiveRole.COO: JobCandidate.expertiseManufacturing[eid] = getRandomStat(70, 100); break;
        case ExecutiveRole.CTO: JobCandidate.expertiseRD[eid] = getRandomStat(70, 100); break;
        case ExecutiveRole.CMO: JobCandidate.expertiseMarketing[eid] = getRandomStat(70, 100); break;
        case ExecutiveRole.CFO: JobCandidate.expertiseFinance[eid] = getRandomStat(70, 100); break;
        case ExecutiveRole.CHRO: JobCandidate.expertiseHR[eid] = getRandomStat(70, 100); break;
      }

      // Hidden Character Traits (The meat of the simulation)
      /*
        Ambition: High = Demands raises, plots coups.
        Loyalty: High = Doesn't complain when budget cut, rejects poaches.
        Greed: High = Only cares about expectedSalary.
        WorkEthic: High = Multiplies actual department effectiveness by 1.2x etc.
      */
      
      // Let's create specific "Archetypes" 20% of the time to make things spicy
      const archetypeRoll = Math.random();
      
      if (archetypeRoll < 0.20) {
        // "The Shark" - Amazing stats, terrible personality. Highly ambitious, zero loyalty.
        CharacterTrait.ambition[eid] = getRandomStat(90, 100);
        CharacterTrait.loyalty[eid] = getRandomStat(0, 20);
        CharacterTrait.greed[eid] = getRandomStat(80, 100);
        CharacterTrait.workEthic[eid] = getRandomStat(90, 100);
      } else if (archetypeRoll > 0.80) {
        // "The Loyal Workhorse" - Mediocre stats, but will never betray you.
        CharacterTrait.ambition[eid] = getRandomStat(10, 30);
        CharacterTrait.loyalty[eid] = getRandomStat(80, 100);
        CharacterTrait.greed[eid] = getRandomStat(10, 40);
        CharacterTrait.workEthic[eid] = getRandomStat(70, 90);
      } else {
        // "Standard Corporate Drone"
        CharacterTrait.ambition[eid] = getRandomStat(40, 70);
        CharacterTrait.loyalty[eid] = getRandomStat(40, 70);
        CharacterTrait.greed[eid] = getRandomStat(40, 70);
        CharacterTrait.workEthic[eid] = getRandomStat(40, 70);
      }
    }
  };

  const systemTick = defineSystem((world: GameWorld) => {
    // Handling generation organically over time could go here later
    return world;
  });
  
  // Return the executable functions and the pipeline generator for hooking into World
  return Object.assign(systemTick, {
     jobCandidateNames: FIRST_NAMES,
     jobCandidateUniversities: UNIVERSITIES,
     jobCandidateCompanies: PAST_COMPANIES,
     generateCandidatesForRole,
     clearCandidates
  });
};
