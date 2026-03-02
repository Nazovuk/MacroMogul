import { useTranslation } from 'react-i18next';
import { defineQuery } from 'bitecs';
import { GameWorld } from '../../core/ecs/world';
import { CityEconomicData, Position, Company, Building, LogisticSupply } from '../../core/ecs/components';
import { CITIES } from '../../core/data/cities';
import './WorldMap.css';

interface WorldMapProps {
  onClose: () => void;
  onSelectCity: (cityId: string) => void;
  currentCityId: string | null;
  world: GameWorld;
}

export function WorldMap({ onClose, onSelectCity, currentCityId, world }: WorldMapProps) {
  const { t } = useTranslation();

  // Query ECS for city data
  const cityQuery = defineQuery([CityEconomicData, Position]);
  const cityEntities = cityQuery(world.ecsWorld);
  
  // Find player company buildings to simulate "presence"
  const buildingQuery = defineQuery([Building, Position, Company]);
  const buildingEntities = buildingQuery(world.ecsWorld);
  
  const cityPresence = new Map<number, { bCount: number }>();
  for (const bid of buildingEntities) {
    if (Company.companyId[bid] === Company.companyId[world.playerEntityId]) {
      const cityId = Position.cityId[bid];
      if (!cityId) continue;
      if (!cityPresence.has(cityId)) cityPresence.set(cityId, { bCount: 0 });
      cityPresence.get(cityId)!.bCount++;
    }
  }

  // Create a map of ECS data for easy lookup by index/id
  const cityDataMap = new Map<number, { pop: number, pp: number, sentiment: number }>();
  for (const eid of cityEntities) {
    const cid = Position.cityId[eid];
    cityDataMap.set(cid, {
        pop: CityEconomicData.population[eid],
        pp: CityEconomicData.purchasingPower[eid],
        sentiment: CityEconomicData.consumerSentiment[eid]
    });
  }
  
  // Find active inter-city trade routes
  const logisticsQuery = defineQuery([LogisticSupply, Position]);
  const logisticsEntities = logisticsQuery(world.ecsWorld);
  
  const activeRoutes = new Set<string>(); // "cityA-cityB"
  
  for (const destId of logisticsEntities) {
    const destCityId = Position.cityId[destId];
    if (destCityId === 0) continue;
    
    // Check all 3 slots
    const sources = [
      LogisticSupply.source1Id[destId],
      LogisticSupply.source2Id[destId],
      LogisticSupply.source3Id[destId]
    ].filter(sId => sId > 0);
    
    for (const sId of sources) {
      const sourceCityId = Position.cityId[sId];
      if (sourceCityId > 0 && sourceCityId !== destCityId) {
        // Sort IDs to avoid duplicate lines for bi-directional trade (though in CapLab it's usually uni-directional)
        const routeKey = [sourceCityId, destCityId].sort().join('-');
        activeRoutes.add(routeKey);
      }
    }
  }

  // Calculate Global Stats
  let totalPop = 0;
  let avgPP = 0;
  let avgSentiment = 0;
  if (cityEntities.length > 0) {
      cityEntities.forEach(eid => {
          totalPop += CityEconomicData.population[eid];
          avgPP += CityEconomicData.purchasingPower[eid];
          avgSentiment += CityEconomicData.consumerSentiment[eid];
      });
      avgPP /= cityEntities.length;
      avgSentiment /= cityEntities.length;
  } else {
      totalPop = 7800000000;
      avgPP = 60;
      avgSentiment = 50;
  }

  const currentCityData = CITIES.find(c => c.id === currentCityId) || CITIES[0];

  return (
    <div className="world-map-overlay animate-fadeIn">
      {/* Background Holographic Effects */}
      <div className="holo-grid"></div>
      <div className="scan-line"></div>
      
      <div className="world-map-container glass-panel">
        
        {/* Header */}
        <div className="world-map-header">
          <div className="header-left">
            <span className="premium-icon">🌐</span>
            <h2>{t('world_map.title') || 'GLOBAL OPERATIONS'}</h2>
          </div>
          <button className="premium-icon-btn close-btn" onClick={onClose} style={{ '--btn-color': '#ef4444' } as React.CSSProperties}>
            ✕<div className="btn-glow"></div>
          </button>
        </div>
        
        {/* Main Map Visual Area */}
        <div className="world-map-visual">
          <div className="world-bg-svg"></div>
          
          {/* Animated Trade Routes (Lines connecting cities) */}
          <svg className="trade-routes-layer">
            <defs>
              <linearGradient id="potential-route-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(255, 255, 255, 0.05)" />
                <stop offset="50%" stopColor="rgba(255, 255, 255, 0.15)" />
                <stop offset="100%" stopColor="rgba(255, 255, 255, 0.05)" />
              </linearGradient>
              <linearGradient id="active-route-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(0, 217, 165, 0.1)" />
                <stop offset="50%" stopColor="rgba(0, 217, 165, 0.8)" />
                <stop offset="100%" stopColor="rgba(0, 217, 165, 0.1)" />
              </linearGradient>
            </defs>
            
            {/* Draw Potential/Inactive Routes (Only from current city to others) */}
            {CITIES.map((city) => {
              if (city.id === currentCityData.id) return null;
              
              // Map CITIES index to ECS cityId (index + 1)
              const cityAId = parseInt(currentCityData.id);
              const cityBId = parseInt(city.id);
              const routeKey = [cityAId, cityBId].sort().join('-');
              
              if (activeRoutes.has(routeKey)) return null; // Draw active ones separately
              
              return (
                <path 
                  key={`potential-${city.id}`}
                  className="route-path potential"
                  d={`M ${currentCityData.x}% ${currentCityData.y}% Q 50% 20% ${city.x}% ${city.y}%`}
                  stroke="url(#potential-route-gradient)"
                  strokeWidth="1"
                  fill="none"
                  strokeDasharray="4 8"
                />
              )
            })}

            {/* Draw Active Trade Routes (All pairs that have active logistics) */}
            {Array.from(activeRoutes).map((routeKey) => {
              const [idA, idB] = routeKey.split('-').map(Number);
              const cityA = CITIES[idA - 1];
              const cityB = CITIES[idB - 1];
              if (!cityA || !cityB) return null;

              return (
                <g key={`active-group-${routeKey}`}>
                  <path 
                    className="route-path active"
                    d={`M ${cityA.x}% ${cityA.y}% Q 50% 50% ${cityB.x}% ${cityB.y}%`}
                    stroke="url(#active-route-gradient)"
                    strokeWidth="2.5"
                    fill="none"
                  />
                  {/* Decorative pulse point moving along path */}
                  <circle r="3" fill="#00d9a5" className="route-particle">
                    <animateMotion 
                      dur="3s" 
                      repeatCount="indefinite" 
                      path={`M ${cityA.x}% ${cityA.y}% Q 50% 50% ${cityB.x}% ${cityB.y}%`}
                    />
                  </circle>
                </g>
              )
            })}
          </svg>

          {/* City Markers */}
          {CITIES.map((city, index) => {
            const ecsData = cityDataMap.get(index + 1);
            const popDisplay = ecsData ? `${(ecsData.pop / 1000000).toFixed(1)}M` : city.population;
            const presence = cityPresence.get(index + 1)?.bCount || 0;
            const isCurrent = currentCityId === city.id;
            
            return (
              <div 
                key={city.id}
                className={`city-node ${isCurrent ? 'current' : ''} ${presence > 0 ? 'active-market' : ''}`}
                style={{ left: `${city.x}%`, top: `${city.y}%` }}
                onClick={() => onSelectCity(city.id)}
              >
                <div className="node-core"></div>
                <div className="node-ring"></div>
                {isCurrent && <div className="node-pulse"></div>}
                
                <div className="city-tooltip-premium">
                  <div className="tooltip-header">
                    <span className="city-name">{city.name}</span>
                    {presence > 0 && <span className="presence-badge">{t('world_map.market_presence')}</span>}
                  </div>
                  <div className="tooltip-body">
                    <div className="stat-item">
                      <span className="label">{t('world_map.population')}</span>
                      <span className="value">{popDisplay}</span>
                    </div>
                    <div className="stat-item">
                      <span className="label">{t('world_map.gdp')}</span>
                      <span className="value">{city.gdp}</span>
                    </div>
                    <div className="stat-item">
                      <span className="label">{t('world_map.purchasing_power')}</span>
                      <span className="value">{ecsData?.pp || 60}</span>
                    </div>
                    {presence > 0 && (
                      <div className="stat-item highlight">
                        <span className="label">{t('world_map.your_buildings')}</span>
                        <span className="value">{presence}</span>
                      </div>
                    )}
                  </div>
                  <div className="tooltip-footer">{t('world_map.click_expand')}</div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Global Analytics Panel (Left/Right overlayed panels) */}
        <div className="analytics-panel global-stats">
           <h3><span className="panel-icon">📊</span> {t('world_map.global_economy')}</h3>
           
           <div className="analytics-card">
             <div className="stat-row">
               <span className="stat-label">{t('world_map.world_population')}</span>
               <span className="stat-val primary">{(totalPop / 1000000000).toFixed(2)}B</span>
             </div>
             <div className="stat-bar"><div className="fill" style={{width: '75%', background: '#00d9a5'}}></div></div>
           </div>

           <div className="analytics-card">
             <div className="stat-row">
               <span className="stat-label">{t('world_map.avg_purchasing_power')}</span>
               <span className="stat-val">{avgPP.toFixed(1)}</span>
             </div>
             <div className="stat-bar"><div className="fill" style={{width: `${(avgPP / 100) * 100}%`, background: '#3b82f6'}}></div></div>
           </div>

           <div className="analytics-card">
             <div className="stat-row">
               <span className="stat-label">{t('world_map.consumer_sentiment')}</span>
               <span className="stat-val">{avgSentiment.toFixed(1)}</span>
             </div>
             <div className="stat-bar"><div className="fill" style={{width: `${(avgSentiment / 100) * 100}%`, background: '#a55eea'}}></div></div>
           </div>
        </div>
        
        {/* Territory Control Panel */}
        <div className="analytics-panel territory-stats">
           <h3><span className="panel-icon">🏢</span> {t('world_map.market_dominance')}</h3>
           <div className="territory-list">
             {CITIES.map((city, idx) => {
               const presence = cityPresence.get(idx + 1)?.bCount || 0;
               if (presence === 0) return null;
               return (
                 <div key={'t-'+city.id} className="territory-row">
                   <span className="city-label">{city.name}</span>
                   <span className="presence-val">{presence} {t('world_map.operations')}</span>
                 </div>
               )
             })}
             {cityPresence.size === 0 && (
               <div className="no-presence">{t('world_map.no_presence')}</div>
             )}
           </div>
        </div>

      </div>
    </div>
  );
}
