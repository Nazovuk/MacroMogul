import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { defineQuery } from 'bitecs';
import { GameWorld } from '../../core/ecs/world';
import { 
  Company, AIController, Finances, MarketData, 
  ProductBrand, HumanResources, Strike, Building, Position
} from '../../core/ecs/components';
import { attemptTechTheft, attemptPoaching } from '../../core/ecs/systems/EspionageSystem';
import './IntelligenceDashboard.css';

interface IntelligenceDashboardProps {
  world: GameWorld;
  onClose: () => void;
}

function CovertOpCard({ ai, world, playerCash }: { ai: any, world: GameWorld, playerCash: number }) {
  const [targetProduct, setTargetProduct] = useState<number>(1);
  const [targetRole, setTargetRole] = useState<number>(2); // Default CTO
  
  const products = Array.from(world.dataStore.products.values());
  
  return (
    <div className="op-card" style={{background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,0,0,0.2)', borderRadius: '8px', padding: '15px'}}>
      <h4>{ai.name} <span style={{fontSize: '0.8rem', color: '#9ca3af'}}>({ai.threatLevel})</span></h4>
      
      <div className="op-actions" style={{marginTop: '15px', display: 'flex', flexDirection: 'column', gap: '10px'}}>
        <div style={{display: 'flex', gap: '5px'}}>
          <select value={targetProduct} onChange={e => setTargetProduct(Number(e.target.value))} style={{flex: 1, background: '#1f2937', color: 'white', border: '1px solid #374151', borderRadius: '4px', fontSize: '0.8rem'}}>
            {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button 
            className="btn-danger" 
            disabled={playerCash < 10_000_000_00}
            onClick={() => attemptTechTheft(world, world.playerEntityId, ai.id, targetProduct)}
            style={{width: '50%', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid #ef4444', color: '#fca5a5', padding: '6px', borderRadius: '4px', cursor: playerCash >= 10_000_000_00 ? 'pointer' : 'not-allowed', opacity: playerCash >= 10_000_000_00 ? 1 : 0.5, fontSize: '0.8rem'}}
          >
            🧪 Steal R&D ($10M)
          </button>
        </div>

        <div style={{display: 'flex', gap: '5px', marginTop: '10px'}}>
          <select value={targetRole} onChange={e => setTargetRole(Number(e.target.value))} style={{flex: 1, background: '#1f2937', color: 'white', border: '1px solid #374151', borderRadius: '4px', fontSize: '0.8rem'}}>
            <option value={1}>COO</option>
            <option value={2}>CTO</option>
            <option value={3}>CMO</option>
            <option value={4}>CFO</option>
            <option value={5}>CHRO</option>
          </select>
          <button 
            className="btn-warning"
            disabled={playerCash < 5_000_000_00}
            onClick={() => attemptPoaching(world, world.playerEntityId, ai.id, targetRole, 2_000_000_00)}
            style={{width: '50%', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid #f59e0b', color: '#fcd34d', padding: '6px', borderRadius: '4px', cursor: playerCash >= 5_000_000_00 ? 'pointer' : 'not-allowed', opacity: playerCash >= 5_000_000_00 ? 1 : 0.5, fontSize: '0.8rem'}}
          >
            👥 Poach ($5M)
          </button>
        </div>
      </div>
    </div>
  );
}


export function IntelligenceDashboard({ world, onClose }: IntelligenceDashboardProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'ai_profiles' | 'market_intelligence' | 'management' | 'news' | 'covert_ops'>('ai_profiles');
  
  // 1. Gather AI Profiles
  const aiProfiles = useMemo(() => {
    const aiQuery = defineQuery([AIController, Company, Finances]);
    const entities = aiQuery(world.ecsWorld);
    
    return entities.map(eid => {
      const compId = Company.companyId[eid];
      const personality = AIController.personality[eid];
      
      // Calculate market dominance (sum of all shares)
      const brandQuery = defineQuery([ProductBrand]);
      const brands = brandQuery(world.ecsWorld).filter(bid => ProductBrand.companyId[bid] === compId);
      const totalShare = brands.reduce((sum, bid) => sum + (ProductBrand.marketShare[bid] || 0), 0);
      
      const compData = world.dataStore.getCompany(eid);
      const name = compData ? compData.name : t('intelligence.competitor_x', { id: eid });
      
      return {
        id: eid,
        name: name,
        personality: personality === 0 ? t('intelligence.personality_aggressive') : (personality === 1 ? t('intelligence.personality_balanced') : t('intelligence.personality_conservative')),
        cash: Finances.cash[eid],
        debt: Finances.debt[eid],
        netWorth: Company.marketCap[eid] || 0,
        dominantMarket: totalShare.toFixed(1) + '%',
        creditRating: Finances.creditRating[eid] || 0,
        threatLevel: personality === 0 ? t('intelligence.risk_high') : (personality === 1 ? t('intelligence.risk_medium') : t('intelligence.risk_low'))
      };
    });
  }, [world, world.tick]);

  // 2. Market Intelligence Alerts (Real-time checks)
  const alerts = useMemo(() => {
    const list: string[] = [];
    
    // Check for Tech Obsolescence across player products
    const playerCompId = Company.companyId[world.playerEntityId];
    const alertsSet = world.techAlerts.get(playerCompId);
    if (alertsSet && alertsSet.size > 0) {
      list.push(t('intelligence.tech_alert', { count: alertsSet.size }));
    }

    // Check for AI Price Wars
    // (We look for low prices relative to world average)
    const mktQuery = defineQuery([MarketData, ProductBrand]);
    const products = Array.from(world.dataStore.products.keys());
    
    products.forEach(pid => {
       const productBrands = mktQuery(world.ecsWorld).filter(bid => ProductBrand.productId[bid] === pid);
       const playerBrand = productBrands.find(bid => ProductBrand.companyId[bid] === playerCompId);
       
       if (playerBrand) {
          const rivals = productBrands.filter(bid => ProductBrand.companyId[bid] !== playerCompId);
          const priceWar = rivals.some(rb => MarketData.price[rb] < MarketData.price[playerBrand] * 0.85);
          if (priceWar) {
             const pData = world.dataStore.getProduct(pid);
             list.push(t('intelligence.price_war_alert', { product: pData?.name || '???' }));
          }
       }
    });

    return list;
  }, [world, world.tick]);

  // 3. Management & Morale Overview
  const managementData = useMemo(() => {
    const playerCompId = Company.companyId[world.playerEntityId];
    const hrQuery = defineQuery([HumanResources, Position, Building, Company]);
    const entities = hrQuery(world.ecsWorld).filter(eid => Company.companyId[eid] === playerCompId);
    
    const strikes: any[] = [];
    const risks: any[] = [];
    const cityMorale = new Map<number, { sum: number, count: number }>();
    
    entities.forEach(eid => {
      const cityId = Position.cityId[eid];
      const morale = HumanResources.morale[eid];
      
      // Track average morale per city
      if (!cityMorale.has(cityId)) cityMorale.set(cityId, { sum: 0, count: 0 });
      const stats = cityMorale.get(cityId)!;
      stats.sum += morale;
      stats.count++;
      
      // Check for Strike
      const strikeQuery = defineQuery([Strike]);
      const isStriking = strikeQuery(world.ecsWorld).includes(eid);
      const bType = Building.buildingTypeId[eid];
      const bName = world.dataStore.getBuilding(bType)?.name || 'Facility';
      
      if (isStriking) {
        strikes.push({ id: eid, name: bName, morale, cityId });
      } else if (morale < 35) {
        risks.push({ id: eid, name: bName, morale, cityId });
      }
    });
    
    return { strikes, risks, cityMorale };
  }, [world, world.tick]);

  // Handle news simulation (in a real app, this would come from an EventSystem)
  const news = useMemo(() => {
    return world.newsFeed || [];
  }, [world.tick]);

  return (
    <div className="intelligence-dashboard animate-fadeIn">
      <div className="intelligence-glass">
        {/* Header */}
        <div className="dashboard-header">
          <div className="header-title">
            <span className="title-icon">📡</span>
            <h2>{t('menu.intelligence_center')}</h2>
          </div>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        {/* Sidebar Navigation */}
        <div className="dashboard-body">
          <nav className="dashboard-sidebar">
            <button 
              className={`sidebar-link ${activeTab === 'ai_profiles' ? 'active' : ''}`}
              onClick={() => setActiveTab('ai_profiles')}
            >
              <span className="link-icon">🏢</span>
              {t('intelligence.rival_profiles')}
            </button>
            <button 
              className={`sidebar-link ${activeTab === 'market_intelligence' ? 'active' : ''}`}
              onClick={() => setActiveTab('market_intelligence')}
            >
              <span className="link-icon">👁️</span>
              {t('intelligence.market_watch')}
            </button>
            <button 
              className={`sidebar-link ${activeTab === 'news' ? 'active' : ''}`}
              onClick={() => setActiveTab('news')}
            >
              <span className="link-icon">🗞️</span>
              {t('intelligence.news_feed')}
            </button>
            <button 
              className={`sidebar-link ${activeTab === 'management' ? 'active' : ''}`}
              onClick={() => setActiveTab('management')}
            >
              <span className="link-icon">👥</span>
              {t('intelligence.management')}
            </button>
            <button 
              className={`sidebar-link ${activeTab === 'covert_ops' ? 'active' : ''}`}
              onClick={() => setActiveTab('covert_ops')}
              style={{marginTop: '20px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '10px'}}
            >
              <span className="link-icon">🕵️</span>
              Covert Ops
            </button>
          </nav>

          {/* Main Content Area */}
          <main className="dashboard-content scrollbar-custom">
            {activeTab === 'ai_profiles' && (
              <div className="profiles-grid">
                {aiProfiles.map(ai => (
                  <div key={ai.id} className="ai-card">
                    <div className="card-top">
                      <div className="ai-status-orb" data-threat={ai.threatLevel}></div>
                      <div className="ai-identity">
                        <h3>{ai.name}</h3>
                        <span className="ai-tag">{ai.personality}</span>
                      </div>
                    </div>
                    
                    <div className="card-stats">
                      <div className="stat-item">
                        <span className="stat-label">{t('intelligence.market_cap')}</span>
                        <span className="stat-value">${(ai.netWorth/100e6).toFixed(1)}B</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-label">{t('intelligence.debt_ratio')}</span>
                        <span className="stat-value">{((ai.debt / Math.max(1, ai.netWorth)) * 100).toFixed(1)}%</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-label">{t('intelligence.dominance')}</span>
                        <span className="stat-value">{ai.dominantMarket}</span>
                      </div>
                    </div>

                    <div className="card-footer">
                      <span className="credit-rating">{t('intelligence.rating')}: {ai.creditRating}</span>
                      <span className="threat-label">{t('intelligence.threat')}: <strong>{ai.threatLevel}</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'market_intelligence' && (
              <div className="intelligence-list">
                <div className="section-banner">
                  <h3>{t('intelligence.active_alerts')}</h3>
                  <p>{t('intelligence.active_alerts_desc')}</p>
                </div>
                {alerts.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-icon">✅</span>
                    <p>{t('intelligence.no_threats')}</p>
                  </div>
                ) : (
                  alerts.map((alert, i) => (
                    <div key={i} className="intelligence-alert animate-slideIn">
                      <div className="alert-icon">⚠️</div>
                      <div className="alert-text">{alert}</div>
                    </div>
                  ))
                )}
              </div>
            )}
            {activeTab === 'news' && (
              <div className="news-feed-tv">
                <div className="tv-header">
                  <div className="tv-logo">GLOBAL <span>MOGUL</span> NEWS</div>
                  <div className="tv-live-badge"><span className="pulse"></span> LIVE</div>
                </div>
                <div className="tv-main-story">
                  {news.length > 0 ? (
                    <>
                      <div className="tv-breaking-label">BREAKING NEWS</div>
                      <h2 className="tv-headline">{(() => {
                           const item = news[0];
                          if (item.title.includes('|')) {
                              const [key, paramsStr] = item.title.split('|');
                              try { return t(key, JSON.parse(paramsStr)) as string; } catch(e) { return t(key) as string; }
                          }
                          return t(item.title) as string;
                      })()}</h2>
                      <p className="tv-subheadline">{(() => {
                          const item = news[0];
                          if (item.content.includes('|')) {
                              const [key, paramsStr] = item.content.split('|');
                              try { return t(key, JSON.parse(paramsStr)) as string; } catch(e) { return t(key) as string; }
                          }
                          return t(item.content) as string;
                      })()}</p>
                      <div className="tv-time-ago">Just now • {news[0].type.toUpperCase()} Desk</div>
                    </>
                  ) : (
                    <div className="tv-no-news">Markets are currently quiet...</div>
                  )}
                </div>
                
                <div className="tv-ticker-wrapper">
                    <div className="tv-ticker-label">LATEST</div>
                    <div className="tv-ticker-tape">
                        <div className="tv-ticker-content">
                            {news.slice(1, 10).map((item) => (
                                <span key={item.id} className="ticker-item">
                                    <span style={{color: item.type === 'market' ? '#3b82f6' : '#ef4444'}}>■</span> {(() => {
                                        if (item.title.includes('|')) {
                                            const [key, paramsStr] = item.title.split('|');
                                            try { return t(key, JSON.parse(paramsStr)) as string; } catch(e) { return t(key) as string; }
                                        }
                                        return t(item.title) as string;
                                    })()} 
                                </span>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="tv-previous-news">
                    <h4 className="prev-news-header">Earlier Today</h4>
                    <div className="prev-news-list">
                        {news.slice(1).map(item => (
                            <div key={item.id} className="prev-news-row">
                                <div className="prev-time">{new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                                <div className="prev-title">{(() => {
                                        if (item.title.includes('|')) {
                                            const [key, paramsStr] = item.title.split('|');
                                            try { return t(key, JSON.parse(paramsStr)) as string; } catch(e) { return t(key) as string; }
                                        }
                                        return t(item.title) as string;
                                    })()}</div>
                            </div>
                        ))}
                    </div>
                </div>

              </div>
            )}

            {activeTab === 'management' && (
              <div className="management-overview">
                <div className="section-banner">
                  <h3>{t('intelligence.management_report')}</h3>
                </div>

                {/* Critical Issues */}
                <div className="mgmt-critical">
                  <h4>{t('intelligence.critical_issues')}</h4>
                  {managementData.strikes.length === 0 && managementData.risks.length === 0 ? (
                    <div className="empty-state">
                      <span className="empty-icon">✅</span>
                      <p>{t('intelligence.no_personnel_issues')}</p>
                    </div>
                  ) : (
                    <div className="issue-list">
                      {managementData.strikes.map(s => (
                        <div key={`strike-${s.id}`} className="issue-item strike">
                          <span className="issue-type">{t('intelligence.strike_label')}</span>
                          <span className="issue-desc">{t('intelligence.strike_desc', { name: s.name, cityId: s.cityId })}</span>
                          <span className="issue-stat">{t('intelligence.morale_label')}: {s.morale}%</span>
                        </div>
                      ))}
                      {managementData.risks.map(r => (
                        <div key={`risk-${r.id}`} className="issue-item risk">
                          <span className="issue-type">{t('intelligence.risk_label')}</span>
                          <span className="issue-desc">{t('intelligence.risk_desc', { name: r.name, cityId: r.cityId })}</span>
                          <span className="issue-stat">{t('intelligence.morale_label')}: {r.morale}%</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Regional Morale */}
                <div className="regional-morale">
                  <h4>{t('intelligence.regional_morale')}</h4>
                  <div className="morale-grid">
                    {Array.from(managementData.cityMorale.entries()).map(([cityId, stats]) => {
                      const avg = Math.round(stats.sum / stats.count);
                      return (
                        <div key={`city-morale-${cityId}`} className="morale-card">
                          <span className="city-label">{t('intelligence.region_x', { id: cityId })}</span>
                          <div className="morale-meter">
                            <div className="meter-fill" style={{ width: `${avg}%`, background: avg > 70 ? '#2ecc71' : (avg > 40 ? '#f1c40f' : '#e74c3c') }}></div>
                          </div>
                          <span className="morale-val">{avg}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'covert_ops' && (
              <div className="covert-ops-panel">
                <div className="section-banner" style={{background: 'linear-gradient(135deg, #111827 0%, #000000 100%)', borderLeft: '4px solid #ef4444'}}>
                  <h3>🕵️ {t('intelligence.covert_ops_title')}</h3>
                  <p>{t('intelligence.covert_ops_desc')}</p>
                </div>
                
                <div className="ops-grid" style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px', padding: '20px'}}>
                  {aiProfiles.map(ai => {
                    const playerCash = Finances.cash[world.playerEntityId] || 0;
                    return <CovertOpCard key={ai.id} ai={ai} world={world} playerCash={playerCash} />
                  })}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
