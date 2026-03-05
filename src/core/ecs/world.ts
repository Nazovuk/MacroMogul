import { createWorld, addEntity, addComponent, IWorld, defineQuery } from 'bitecs'
import {
  Position,
  EntityType,
  EntityKind,
  Renderable,
  Isometric,
  Building,
  Maintenance,
  ProductionOutput,
  RetailPlot,
  RetailExpertise,
  TechAge,
  Executive,
  Company,
  Finances,
  AIController,
  CompanyTechnology,
  ResearchCenter,
  CityEconomicData,
  Inventory,
  LogisticSupply,
  Factory,
  MarketingOffice,
  HumanResources,
  Stock,
  ProductBrand,
  MarketData,
  Strike,
  Warehouse,
  PublicTrust,
  PlayerCharacter,
  PRCampaign,
  DepartmentBudget,
  DepartmentMission,
  JobCandidate,
  CharacterTrait,
  LifestyleAsset,
  OrbitalLogistics,
  SpaceElevator,
  PlanetState,
  MatterReplicator,
  DysonGrid
} from './components'
import { DataStore } from '../data'
import { BuildingType } from '../data/types'
import { macroEconomySystem, marketingSystem, productionSystem, financialSystem, retailSystem, researchSystem, logisticsSystem, warehouseSystem, boardObjectiveSystem, stockMarketSystem, economySystem, competitorSystem, managementSystem, techSystem, acquisitionSystem, geopoliticsSystem, espionageSystem, weatherSystem,  pricingSystem,
  legislationSystem,
  scenarioSystem,
  PRSystem, CareerSystem, resourceExtractionSystem, regionalVPSystem,
  galacticHarborSystem,
  replicatorSystem
} from './systems'
import { buildHiringSystem } from './systems/HiringSystem';
import { LifestyleSystem } from './systems/LifestyleSystem';
// ============================================================================

export type AcquisitionStatus = 'pending' | 'accepted' | 'rejected' | 'expired' | 'blocked_antitrust';
export type AcquisitionType = 'friendly' | 'hostile';

export interface AcquisitionOffer {
  id: string;
  buyerEntityId: number;
  targetEntityId: number;
  offerType: AcquisitionType;
  // Valuation
  targetValuation: number;      // Calculated fair value (cents)
  offerPrice: number;           // Actual offer price (cents) — can be above/below fair value
  premiumPercent: number;       // % over current market cap
  // Negotiation
  status: AcquisitionStatus;
  boardApprovalChance: number;  // 0-100: Probability that target board accepts
  antitrustRisk: number;        // 0-100: Probability of regulatory block
  // Timing
  offerTick: number;            // When the offer was made
  expirationTick: number;       // When the offer expires
  // Metadata
  buyerName: string;
  targetName: string;
}

export interface CompletedAcquisition {
  id: string;
  buyerEntityId: number;
  targetEntityId: number;
  price: number;
  completionTick: number;
  buildingsTransferred: number;
  employeesGained: number;
}

// ============================================================================
// CEO PERFORMANCE & ANNUAL OBJECTIVES
// ============================================================================

export type ObjectiveType = 
  | 'revenue_growth'      // Increase monthly revenue by X%
  | 'profit_margin'       // Achieve X% net profit margin
  | 'market_expansion'    // Operate in X cities
  | 'building_count'      // Own at least X buildings
  | 'employee_count'      // Employ at least X people
  | 'debt_reduction'      // Reduce debt ratio below X%
  | 'reputation'          // Achieve reputation >= X
  | 'stock_price'         // Stock price >= $X
  | 'acquisition'         // Complete X acquisitions
  | 'rd_leadership';      // Achieve tech leadership in X products

export type ObjectiveDifficulty = 'normal' | 'ambitious' | 'stretch';

export interface BoardObjective {
  id: string;
  type: ObjectiveType;
  title: string;
  description: string;
  targetValue: number;        // The number to achieve
  currentValue: number;       // Current progress
  startValue: number;         // Value at the start of the year
  difficulty: ObjectiveDifficulty;
  reward: string;             // Descriptive reward text
  completed: boolean;
  year: number;
}

export interface AnnualScorecard {
  year: number;
  objectives: BoardObjective[];
  score: number;              // 0-100 overall grade
  grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
  trustChange: number;        // How much board trust changed
  bonusAwarded: number;       // CEO bonus in cents
  consecutiveFailures: number; // Track for Game Over
}

export enum WeatherType {
  Clear = 0,
  Rain = 1,
  Storm = 2,
  Snow = 3,
  Heatwave = 4
}

export interface WeatherState {
  type: WeatherType;
  remainingTicks: number;
  severity: number; // 1-3 intensity multiplier
}

export type LegislationEffect = 'minWage' | 'carbonTax' | 'corporateTax' | 'antitrust' | 'importTariff' | 'ubi';

export interface Legislation {
  id: string;
  name: string;
  description: string;
  effectType: LegislationEffect;
  effectValue: number;
  status: 'pending' | 'active' | 'defeated';
  supportPoints: number; // Player's lobby points
  totalPoints: number;   // Threshold to pass
  remainingTicks: number;
}

export interface MonthlySnapshot {
  timestamp: string; // ISO or "Year X Month Y"
  marketCap: number; // in cents
  revenue: number;   // in cents
  employeeCount: number;
  techLevel: number; // average tech level
}

export interface GameWorld {
  ecsWorld: IWorld
  tick: number
  cash: number
  day: number
  month: number
  year: number
  paused: boolean
  speed: number
  seed: number
  dataStore: DataStore
  playerEntityId: number
  // Efficient Lookups
  techLookup: Map<number, Map<number, number>> // CompanyID -> ProductID -> TechLevel
  globalProductTech: Map<number, number> // ProductID -> Highest tech level in world (for obsolescence)
  techAlerts: Map<number, Set<number>> // CompanyID -> Set of product IDs needing R&D
  
  weather: WeatherState
  activeCities: number[] // Entity IDs of active cities
  activeCityId: string   // Currently viewed city (e.g., 'city_san_francisco')
  registeredCompanies: number[]
  portfolio: { entityId: number; shares: number; avgCostBasis: number }[]
  newsFeed: { id: string, type: 'market' | 'finance' | 'tech' | 'expansion', title: string, content: string, timestamp: number }[]
  activeScenarios: string[]
  activeWorldEvents: { type: string; remainingTicks: number; effectValue: number }[]
  pendingBills: Legislation[]
  activeLegislation: Legislation[]
  // M&A Engine
  pendingAcquisitions: AcquisitionOffer[]
  completedAcquisitions: CompletedAcquisition[]
  // CEO Performance & Annual Objectives
  boardObjectives: BoardObjective[]
  annualScorecards: AnnualScorecard[]
  consecutiveFailures: number
  lastObjectiveYear: number
  historicalData: MonthlySnapshot[]
  hiringSystem?: any; // The instantiated hiring engine closure
  playerProfile?: {
    name: string;
    gender: string;
    background: string;
    avatar: string;
    mode: 'career' | 'ceo';
    level: number;
    kp: number;
  }
  components: {
    Position: typeof Position
    EntityType: typeof EntityType
    Renderable: typeof Renderable
    Isometric: typeof Isometric
    Building: typeof Building
    Maintenance: typeof Maintenance
    ProductionOutput: typeof ProductionOutput
    RetailPlot: typeof RetailPlot
    RetailExpertise: typeof RetailExpertise
    TechAge: typeof TechAge
    Executive: typeof Executive
    Company: typeof Company
    Finances: typeof Finances
    AIController: typeof AIController
    CompanyTechnology: typeof CompanyTechnology
    ResearchCenter: typeof ResearchCenter
    HumanResources: typeof HumanResources
    Stock: typeof Stock
    ProductBrand: typeof ProductBrand
    MarketingOffice: typeof MarketingOffice
    Inventory: typeof Inventory
    LogisticSupply: typeof LogisticSupply
    MarketData: typeof MarketData
    Strike: typeof Strike
    Warehouse: typeof Warehouse
    PublicTrust: typeof PublicTrust
    PlayerCharacter: typeof PlayerCharacter
    PRCampaign: typeof PRCampaign
    DepartmentBudget: typeof DepartmentBudget
    DepartmentMission: typeof DepartmentMission
    JobCandidate: typeof JobCandidate
    CharacterTrait: typeof CharacterTrait
    LifestyleAsset: typeof LifestyleAsset
    OrbitalLogistics: typeof OrbitalLogistics
    SpaceElevator: typeof SpaceElevator
    PlanetState: typeof PlanetState
    MatterReplicator: typeof MatterReplicator
    DysonGrid: typeof DysonGrid
  }
}

export function createGameWorld(seed: number = 12345): GameWorld {
  const ecsWorld = createWorld()

  return {
    ecsWorld,
    tick: 0,
    cash: 1000000,
    day: 1,
    month: 1,
    year: 2024,
    paused: true,
    speed: 1,
    seed,
    dataStore: new DataStore(),
    playerEntityId: 0,
    techLookup: new Map(),
    globalProductTech: new Map(),
    historicalData: [],
    techAlerts: new Map(),
    weather: { type: WeatherType.Clear, remainingTicks: 0, severity: 1 },
    activeCities: [],
    activeCityId: 'city_new_york', // Default starting city
    registeredCompanies: [],
    portfolio: [],
    newsFeed: [],
    activeScenarios: [],
    activeWorldEvents: [],
    pendingBills: [],
    activeLegislation: [],
    pendingAcquisitions: [],
    completedAcquisitions: [],
    boardObjectives: [],
    annualScorecards: [],
    consecutiveFailures: 0,
    lastObjectiveYear: 0,
    components: {
      Position,
      EntityType,
      Renderable,
      Isometric,
      Building,
      Maintenance,
      ProductionOutput,
      RetailPlot,
      RetailExpertise,
      TechAge,
      Executive,
      Company,
      Finances,
      AIController,
      CompanyTechnology,
      ResearchCenter,
      HumanResources,
      Stock,
      ProductBrand,
      MarketingOffice,
      Inventory,
      LogisticSupply,
      MarketData,
      Strike,
      Warehouse,
      PublicTrust,
      PlayerCharacter,
      PRCampaign,
      DepartmentBudget,
      DepartmentMission,
      JobCandidate,
      CharacterTrait,
      LifestyleAsset,
      OrbitalLogistics,
      SpaceElevator,
      PlanetState,
      MatterReplicator,
      DysonGrid
    },
  }
}

/**
 * Initialize the game world with data loading
 * Call this after createGameWorld to load products, buildings, etc.
 */
export async function initializeGameWorld(
  world: GameWorld,
  dataPath: string = '/data'
): Promise<boolean> {
  const success = await world.dataStore.initialize(dataPath)
  if (!success) {
    console.error('Failed to initialize game world data')
    return false
  }
  
  // Create the Hiring System once to persist alongside others
  world.hiringSystem = buildHiringSystem();
  
  return true
}

/**
 * Execute all logic systems for the world
 */
export function runSystems(world: GameWorld) {
  // 1. Global & Macro Systems (Iterate once, they query their own targets)
  macroEconomySystem(world)
  legislationSystem(world)
  scenarioSystem(world)
  weatherSystem(world)
  
  // 2. Production & Distribution
  productionSystem(world)
  resourceExtractionSystem(world) // Vertical Integration
  replicatorSystem(world) // Phase 7
  warehouseSystem(world)
  logisticsSystem(world)
  galacticHarborSystem(world) // Phase 7
  
  // 3. Economy & Markets
  economySystem(world)
  retailSystem(world)
  financialSystem(world)
  stockMarketSystem(world)
  pricingSystem(world)
  
  // 4. Competition & Tech
  competitorSystem(world)
  researchSystem(world)
  techSystem(world)
  
  // 5. Operations & PR
  if (world.hiringSystem) {
    world.hiringSystem(world);
  }
  managementSystem(world)
  regionalVPSystem(world) // HQ Level 2 Automation
  marketingSystem(world)
  PRSystem(world)
  
  // 6. Career & Acquisitions
  CareerSystem(world)
  LifestyleSystem(world)
  acquisitionSystem(world)
  geopoliticsSystem(world)
  espionageSystem(world)
  
  // 7. Performance (Monthly)
  boardObjectiveSystem(world)
}

export function createCity(world: GameWorld, x: number, y: number, cityId: number, population: number = 1000000): number {
  const entity = addEntity(world.ecsWorld)
  addComponent(world.ecsWorld, Position, entity)
  addComponent(world.ecsWorld, Renderable, entity)
  addComponent(world.ecsWorld, Isometric, entity)
  addComponent(world.ecsWorld, EntityType, entity)
  
  Position.x[entity] = x
  Position.y[entity] = y
  Position.cityId[entity] = cityId
  EntityType.kind[entity] = EntityKind.City
  
  Renderable.spriteId[entity] = 0 
  Renderable.visible[entity] = 1
  Renderable.alpha[entity] = 1.0
  Isometric.depth[entity] = x + y
  
  addComponent(world.ecsWorld, CityEconomicData, entity)
  CityEconomicData.population[entity] = population
  CityEconomicData.purchasingPower[entity] = 60
  CityEconomicData.consumerSentiment[entity] = 70
  CityEconomicData.unemployment[entity] = 6         // 6% baseline
  CityEconomicData.realWage[entity] = 4500000        // $45,000/year
  CityEconomicData.interestRate[entity] = 500         // 5.0% central bank rate
  CityEconomicData.inflationRate[entity] = 250        // 2.5% annual inflation
  CityEconomicData.taxRate[entity] = 25               // 25% corporate tax
  CityEconomicData.industryDemandMult[entity] = 1.0   // Normal demand
  CityEconomicData.gdpGrowthRate[entity] = 200        // 2.0% annual GDP growth
  
  return entity
}

export function createBuilding(
  world: GameWorld, 
  x: number, 
  y: number, 
  _buildingType: number,
  cityId: number,
  ownerId: number = 1
): number | undefined {
  // Check for overlap considering the building's footprint
  const buildingData = world.dataStore.getBuilding(_buildingType);
  if (!buildingData) {
     console.error(`[world] Failed to create building: missing data for type ${_buildingType}`);
     return undefined;
  }
  
  // Approximate footprint logic based on category
  const getFootprintSize = () => {
    const cat = (buildingData.type || '').toUpperCase()
    if (cat === 'FARM') return 3.0
    if (cat === 'FACTORY') return 4.0
    if (cat === 'MINE') return 3.0
    if (cat === 'WAREHOUSE') return 2.0
    return 1.2
  }
  const size = Math.ceil(getFootprintSize());

  const query = defineQuery([Position, Building])
  const existing = query(world.ecsWorld)
  
  for (const id of existing) {
    const ex = Position.x[id]
    const ey = Position.y[id]
    const eSize = Building.size[id] || 1
    
    // AABB intersection test
    if (x < ex + eSize && x + size > ex &&
        y < ey + eSize && y + size > ey) {
      console.warn(`[world] Cannot create building at ${x},${y}: bounds overlap with entity ${id}`)
      return undefined
    }
  }

  const entity = addEntity(world.ecsWorld)
  addComponent(world.ecsWorld, Position, entity)
  addComponent(world.ecsWorld, Renderable, entity)
  addComponent(world.ecsWorld, Isometric, entity)
  addComponent(world.ecsWorld, EntityType, entity)
  
  Position.x[entity] = x
  Position.y[entity] = y
  Position.cityId[entity] = cityId
  EntityType.kind[entity] = EntityKind.Building
  
  Renderable.spriteId[entity] = _buildingType
  Renderable.layer[entity] = 1
  Renderable.visible[entity] = 1
  Renderable.alpha[entity] = 1.0
  
  Isometric.depth[entity] = x + y
  
  // Initialize Building Stats
  addComponent(world.ecsWorld, Building, entity)
  addComponent(world.ecsWorld, Maintenance, entity)
  addComponent(world.ecsWorld, ProductionOutput, entity)
  addComponent(world.ecsWorld, Inventory, entity)
  addComponent(world.ecsWorld, LogisticSupply, entity)
  addComponent(world.ecsWorld, HumanResources, entity) // Add HR Component
  addComponent(world.ecsWorld, Company, entity)
  Company.companyId[entity] = ownerId
  
  Building.buildingTypeId[entity] = _buildingType
  Building.level[entity] = 1
  
  Building.size[entity] = size;

  Building.isOperational[entity] = 1
  
  Inventory.capacity[entity] = 50000 // Default capacity
  
  ProductionOutput.utilization[entity] = 100 // Default to full utilization
  ProductionOutput.capacity[entity] = 5000 
  
  // Initialize HR defaults
  HumanResources.headcount[entity] = 10 
  HumanResources.salary[entity] = 300000 // $3000/mo default (Market Wage)
  HumanResources.benefits[entity] = 30000 // $300/mo default (10% of salary)
  HumanResources.morale[entity] = 50
  HumanResources.trainingLevel[entity] = 10
  HumanResources.trainingBudget[entity] = 10000 // $100/mo default (Low training)

  // Add specific components based on type
  if (buildingData?.type === BuildingType.FACTORY) {
      addComponent(world.ecsWorld, Factory, entity)
      // Factory.productionRate[entity] = 100
  } else if (buildingData?.type === BuildingType.RETAIL || buildingData?.type === BuildingType.SUPERMARKET) {
      addComponent(world.ecsWorld, RetailPlot, entity)
      addComponent(world.ecsWorld, RetailExpertise, entity)
      RetailExpertise.general[entity] = 50
  } else if (buildingData?.name.includes('R&D') || buildingData?.id === 33) {
      addComponent(world.ecsWorld, ResearchCenter, entity)
  } else if (buildingData?.type === BuildingType.WAREHOUSE) {
      addComponent(world.ecsWorld, Warehouse, entity)
      Warehouse.maxStores[entity] = 8
      Warehouse.distributionRadius[entity] = 50
      Warehouse.bufferLevel[entity] = 0
  } else if (buildingData?.name.includes('Marketing') || buildingData?.id === 34) {
      addComponent(world.ecsWorld, MarketingOffice, entity)
  }
  
  return entity
}

export function createAICompany(world: GameWorld, name: string, cash: number): number {
  const symbol = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 4);
  const entity = createCompany(world, cash, name, symbol, true); // isAI = true
  
  addComponent(world.ecsWorld, AIController, entity);
  AIController.personality[entity] = Math.floor(Math.random() * 3);
  // Start with a threshold lower than initial cash so they bootstrap immediately
  AIController.expansionThreshold[entity] = cash * 0.2; 
  AIController.lastActionTick[entity] = 0;
  
  console.log(`AI Company created: ${name} (ID: ${Company.companyId[entity]})`);
  return entity;
}

/**
 * Unified company creation logic for both player and AI.
 */
export function createCompany(world: GameWorld, cashCents: number, name: string = "Player Corp", symbol: string = "PLR", isAI: boolean = false): number {
  const entity = addEntity(world.ecsWorld);
  
  addComponent(world.ecsWorld, Company, entity);
  Company.companyId[entity] = entity;
  
  addComponent(world.ecsWorld, Finances, entity);
  Finances.cash[entity] = cashCents;
  Finances.creditLimit[entity] = cashCents * 0.5; // Initial credit
  
  addComponent(world.ecsWorld, Stock, entity);
  Stock.sharesOutstanding[entity] = 1000000; // 1 Million shares
  // Initial price (cents): (Total Cash Cents / Shares) * 1.5 multiplier
  Stock.sharePrice[entity] = (cashCents / Stock.sharesOutstanding[entity]) * 1.5;
  Stock.prevSharePrice[entity] = Stock.sharePrice[entity]; // Start with 0% change
  Stock.sector[entity] = 0; // Default sector (General)
  Company.marketCap[entity] = Stock.sharePrice[entity] * Stock.sharesOutstanding[entity];
  
  // Initialize Public Trust (PR / Media)
  addComponent(world.ecsWorld, PublicTrust, entity);
  PublicTrust.companyId[entity] = entity;
  PublicTrust.trustScore[entity] = 50; // Neutral baseline
  PublicTrust.controversyLevel[entity] = 0; // No crisis
  PublicTrust.activeCrisisId[entity] = 0;
  PublicTrust.crisisDuration[entity] = 0;
  
  // Register in dataStore for name/symbol lookup
  world.dataStore.companies.set(entity, {
    id: entity,
    name,
    symbol,
    color: entity === world.playerEntityId ? '#00d9a5' : '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0')
  });
  
  world.registeredCompanies.push(entity);
  world.techLookup.set(entity, new Map());

  // Initialize tech for all products
  initializeCompanyTech(world, entity, isAI);
  
  return entity;
}

export function initializeCompanyTech(world: GameWorld, companyId: number, isAI: boolean = false) {
  const products = Array.from(world.dataStore.products.values());
  const baseLevel = isAI ? 70 : 40; // AI starts with higher tech for competition
  
  for (const p of products) {
    const techEntity = addEntity(world.ecsWorld);
    addComponent(world.ecsWorld, CompanyTechnology, techEntity);
    CompanyTechnology.companyId[techEntity] = companyId;
    CompanyTechnology.productId[techEntity] = p.id;
    CompanyTechnology.techLevel[techEntity] = baseLevel;
    
    // Update company lookup
    const companyMap = world.techLookup.get(companyId);
    if (companyMap) {
      companyMap.set(p.id, baseLevel);
    }
    
    // Update global tech (world's highest)
    const currentGlobal = world.globalProductTech.get(p.id) || 0;
    if (baseLevel > currentGlobal) {
      world.globalProductTech.set(p.id, baseLevel);
    }
  }
}

/**
 * Update techLookup and globalProductTech after R&D breakthrough
 */
export function updateTechLookup(world: GameWorld, companyId: number, productId: number, newLevel: number) {
  const companyMap = world.techLookup.get(companyId);
  if (companyMap) {
    companyMap.set(productId, newLevel);
  }
  
  const currentGlobal = world.globalProductTech.get(productId) || 0;
  if (newLevel > currentGlobal) {
    world.globalProductTech.set(productId, newLevel);
  }
}

/**
 * Get tech level for a company/product (uses cached lookup)
 */
export function getCompanyTechLevel(world: GameWorld, companyId: number, productId: number): number {
  return world.techLookup.get(companyId)?.get(productId) || 40;
}

/**
 * Get global highest tech level for a product
 */
export function getGlobalTechLevel(world: GameWorld, productId: number): number {
  return world.globalProductTech.get(productId) || 40;
}

/**
 * Get competitor average tech level for a product (excluding specified company)
 */
export function getCompetitorAvgTechLevel(world: GameWorld, productId: number, excludeCompanyId: number): number {
  let total = 0;
  let count = 0;
  for (const [companyId, productMap] of world.techLookup) {
    if (companyId !== excludeCompanyId) {
      const level = productMap.get(productId);
      if (level !== undefined) {
        total += level;
        count++;
      }
    }
  }
  return count > 0 ? Math.floor(total / count) : 40;
}
export function spawnExecutive(
  world: GameWorld, 
  companyId: number, 
  role: number, 
  salary: number = 2500000 // $25k/mo baseline
): number {
  const entity = addEntity(world.ecsWorld)
  addComponent(world.ecsWorld, Executive, entity)
  addComponent(world.ecsWorld, Company, entity)
  
  Executive.role[entity] = role
  Executive.salary[entity] = salary
  Executive.loyalty[entity] = 70 + Math.floor(Math.random() * 30)
  
  // Random expertise based on role
  Executive.expertiseManufacturing[entity] = role === 1 ? 80 : 20 + Math.floor(Math.random() * 40)
  Executive.expertiseRD[entity] = role === 2 ? 80 : 20 + Math.floor(Math.random() * 40)
  Executive.expertiseMarketing[entity] = role === 3 ? 80 : 20 + Math.floor(Math.random() * 40)
  Executive.expertiseRetailing[entity] = role === 3 ? 60 : 20 + Math.floor(Math.random() * 40)
  
  Company.companyId[entity] = companyId
  
  return entity
}
export function hireRandomExecutive(world: GameWorld, companyId: number): number | undefined {
  const query = defineQuery([Executive, Company])
  const existing = query(world.ecsWorld).filter(id => Company.companyId[id] === companyId)
  const filledRoles = existing.map(id => Executive.role[id])
  
  const allRoles = [1, 2, 3, 4, 5] // COO, CTO, CMO, CFO, CHRO
  const availableRoles = allRoles.filter(r => !filledRoles.includes(r))
  
  if (availableRoles.length === 0) return undefined
  
  const selectedRole = availableRoles[Math.floor(Math.random() * availableRoles.length)]
  return spawnExecutive(world, companyId, selectedRole)
}
