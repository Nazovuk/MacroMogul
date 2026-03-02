import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ProductData, BuildingData } from '../../core/data/types';
import { GameWorld } from '../../core/ecs/world';
import { defineQuery } from 'bitecs';
import { 
  Building, 
  HumanResources,
  CityEconomicData
} from '../../core/ecs/components';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer
} from 'recharts';

import './Dashboard.css';

interface DashboardProps {
  products: ProductData[];
  buildings: BuildingData[];
  gameTick: number;
  world?: GameWorld;
  activeOverlay?: string | null;
  onSetOverlay?: (overlay: string | null) => void;
}

export function Dashboard({ 
  products, 
  buildings, 
  gameTick, 
  world,
  activeOverlay: currentOverlay,
  onSetOverlay 
}: DashboardProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'management' | 'economy' | 'logistics'>('management');
  
  const formatCurrency = (n: number) => `$${(n / 100).toLocaleString()}`;

  const realEmployeeMetrics = useMemo(() => {
    if (!world) return { morale: 0, trainingLevel: 0, productivity: 0, turnoverRate: 0, satisfaction: 0, skillLevel: 0, headcount: 0 };
    const hrQuery = defineQuery([HumanResources, Building]);
    const entities = hrQuery(world.ecsWorld);
    let totalMorale = 0, totalTraining = 0, totalHeadcount = 0;
    entities.forEach(id => {
      const hc = HumanResources.headcount[id] || 0;
      totalMorale += (HumanResources.morale[id] || 0) * hc;
      totalTraining += (HumanResources.trainingLevel[id] || 0) * hc;
      totalHeadcount += hc;
    });
    const avgMorale = totalHeadcount > 0 ? totalMorale / totalHeadcount : 0;
    const avgTraining = totalHeadcount > 0 ? totalTraining / totalHeadcount : 0;
    return {
      morale: avgMorale, trainingLevel: avgTraining, productivity: (avgMorale * 0.4 + avgTraining * 0.6),
      turnoverRate: Math.max(2, 20 - (avgMorale / 5)), satisfaction: avgMorale, skillLevel: avgTraining, headcount: totalHeadcount
    };
  }, [world, gameTick]);

  const employeeRadarData = [
    { subject: t('stats.morale'), A: realEmployeeMetrics.morale },
    { subject: t('stats.training'), A: realEmployeeMetrics.trainingLevel },
    { subject: t('stats.productivity'), A: realEmployeeMetrics.productivity },
    { subject: t('stats.retention'), A: 100 - realEmployeeMetrics.turnoverRate },
    { subject: t('stats.happiness'), A: realEmployeeMetrics.satisfaction },
    { subject: t('stats.skills'), A: realEmployeeMetrics.skillLevel },
  ];

  const cityStats = useMemo(() => {
    if (!world) return { pop: 0, sentiment: 0, pp: 0, wage: 0 };
    const query = defineQuery([CityEconomicData]);
    const entities = query(world.ecsWorld);
    if (entities.length === 0) return { pop: 0, sentiment: 0, pp: 0, wage: 0 };
    const eid = entities[0];
    return {
      pop: CityEconomicData.population[eid],
      sentiment: CityEconomicData.consumerSentiment[eid],
      pp: CityEconomicData.purchasingPower[eid],
      wage: CityEconomicData.realWage[eid]
    };
  }, [world, gameTick]);

  return (
    <div className="dashboard-container">
      <div className="sidebar-tabs">
        <button className={`tab-btn ${activeTab === 'management' ? 'active' : ''}`} onClick={() => setActiveTab('management')}>
          {t('menu.management')}
        </button>
        <button className={`tab-btn ${activeTab === 'logistics' ? 'active' : ''}`} onClick={() => setActiveTab('logistics')}>
          {t('menu.logistics')}
        </button>
        <button className={`tab-btn ${activeTab === 'economy' ? 'active' : ''}`} onClick={() => setActiveTab('economy')}>
          {t('menu.economy')}
        </button>
      </div>

      <div className="dashboard-content">
        {activeTab === 'management' && (
          <ManagementPanel 
            metrics={realEmployeeMetrics}
            radarData={employeeRadarData}
            t={t}
            buildingsCount={buildings.length}
            productsCount={products.length}
          />
        )}

        {activeTab === 'logistics' && (
          <LogisticsPanel t={t} currentOverlay={currentOverlay} onSetOverlay={onSetOverlay} />
        )}

        {activeTab === 'economy' && (
          <EconomicPanel cityStats={cityStats} formatCurrency={formatCurrency} t={t} />
        )}
      </div>
    </div>
  );
}

function ManagementPanel({ metrics, radarData, t, buildingsCount, productsCount }: any) {
  return (
    <div className="tab-panel management-panel">
      <div className="panel-header">
        <h2>{t('menu.management')}</h2>
        <p>{t('menu.hr_excellence')}</p>
      </div>
      
      <div className="quick-summary glass-card">
        <div className="summary-item">
          <span className="label">{t('menu.buildings')}</span>
          <span className="value">{buildingsCount}</span>
        </div>
        <div className="summary-item">
          <span className="label">{t('menu.products')}</span>
          <span className="value">{productsCount}</span>
        </div>
        <div className="summary-item">
          <span className="label">{t('stats.employees')}</span>
          <span className="value">{metrics.headcount.toLocaleString()}</span>
        </div>
      </div>

      <div className="metrics-grid">
        <MetricBox label={t('stats.morale')} value={metrics.morale} icon="😊" color="#00d9a5" desc={t('stats.morale_desc')} />
        <MetricBox label={t('stats.training')} value={metrics.trainingLevel} icon="🎓" color="#70a1ff" desc={t('stats.training_desc')} />
        <MetricBox label={t('stats.productivity')} value={metrics.productivity} icon="⚡" color="#ffa502" desc={t('stats.productivity_desc')} />
        <MetricBox label={t('stats.turnover')} value={metrics.turnoverRate} icon="🔄" color="#ff4757" desc={t('stats.turnover_desc')} lowerIsBetter />
      </div>

      <div className="radar-container glass-card">
        <ResponsiveContainer width="100%" height={260}>
          <RadarChart data={radarData}>
            <PolarGrid stroke="rgba(255,255,255,0.1)" />
            <PolarAngleAxis dataKey="subject" tick={{fill:'rgba(255,255,255,0.7)', fontSize:11}} />
            <Radar name="Metrics" dataKey="A" stroke="#e94560" fill="#e94560" fillOpacity={0.5} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function MetricBox({ label, value, icon, color, desc }: any) {
  return (
    <div className="metric-box glass-card" style={{ borderLeft: `4px solid ${color}` }}>
      <div className="metric-icon">{icon}</div>
      <div className="metric-info">
        <span className="label">{label}</span>
        <span className="value" style={{ color }}>{value.toFixed(1)}%</span>
        <span className="desc">{desc}</span>
      </div>
    </div>
  );
}

function LogisticsPanel({ t, currentOverlay, onSetOverlay }: any) {
  return (
    <div className="tab-panel logistics-panel">
       <div className="panel-header">
         <h2>{t('logistics.title')}</h2>
         <p>{t('logistics.subtitle')}</p>
       </div>
       <div className="action-card glass-card">
         <p>{t('logistics.flow_desc', { defaultValue: 'Tedarik ağınızı harita üzerinde görüntüleyin.' })}</p>
         <button 
           className={`glass-btn ${currentOverlay === 'logistics' ? 'active' : ''}`}
           onClick={() => onSetOverlay(currentOverlay === 'logistics' ? null : 'logistics')}
         >
           {currentOverlay === 'logistics' ? t('logistics.hide_flow') : t('logistics.show_flow')}
         </button>
       </div>
    </div>
  );
}

function EconomicPanel({ cityStats, t }: any) {
  return (
    <div className="tab-panel economy-panel">
      <div className="panel-header">
        <h2>{t('economy.city_macro')}</h2>
        <p>{t('economy.city_subtitle')}</p>
      </div>
      <div className="kpi-grid">
         <div className="kpi-card glass-card">
           <span className="label">{t('stats.city_population')}</span>
           <span className="value">{cityStats.pop?.toLocaleString()}</span>
         </div>
         <div className="kpi-card glass-card">
           <span className="label">{t('stats.purchasing_power')}</span>
           <span className="value">{cityStats.pp}%</span>
         </div>
         <div className="kpi-card glass-card">
           <span className="label">{t('stats.consumer_sentiment')}</span>
           <span className="value">{cityStats.sentiment}%</span>
         </div>
      </div>
    </div>
  );
}
