import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { GameWorld } from '../../core/ecs/world';
import { defineQuery } from 'bitecs';
import {
  Building,
  Company,
  MarketingOffice,
  ProductBrand,
  PublicTrust,
  PRCampaign,
  PlayerCharacter,
  DepartmentBudget
} from '../../core/ecs/components';
import { addComponent, addEntity } from 'bitecs';
import { CRISIS_TYPES } from '../../core/ecs/systems/PRSystem';
import './MarketingDashboard.css';

interface MarketingDashboardProps {
  world: GameWorld;
  onClose: () => void;
}

interface BrandMetric {
  productId: number;
  productName: string;
  awareness: number;
  loyalty: number;
  marketShare: number;
  reputationBonus: number;
  adSpend: number;
}

interface Campaign {
  id: number;
  productId: number;
  productName: string;
  spending: number;
  efficiency: number;
  campaignType: number;
  reach: number;
  isOperational: boolean;
}

export function MarketingDashboard({ world, onClose }: MarketingDashboardProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'overview' | 'brands' | 'campaigns' | 'pr' | 'intelligence'>('overview');

  const playerCompanyId = useMemo(() => Company.companyId[world.playerEntityId], [world.playerEntityId]);

  const marketingData = useMemo(() => {
    if (!playerCompanyId) return { brands: [], campaigns: [], prCampaigns: [], publicTrust: null, globalRep: 0, totalSpend: 0, totalReach: 0 };

    // 1. Get Brands
    const brandQuery = defineQuery([ProductBrand]);
    const brandEntities = brandQuery(world.ecsWorld).filter(id => ProductBrand.companyId[id] === playerCompanyId);
    
    const brands: BrandMetric[] = brandEntities.map(id => {
      const pId = ProductBrand.productId[id];
      const pData = world.dataStore.getProduct(pId);
      return {
        productId: pId,
        productName: pData?.name || 'Unknown',
        awareness: ProductBrand.awareness[id],
        loyalty: ProductBrand.loyalty[id],
        marketShare: ProductBrand.marketShare[id],
        reputationBonus: ProductBrand.reputationBonus[id],
        adSpend: ProductBrand.adSpendThisMonth[id]
      };
    });

    // 2. Get Campaigns (Marketing Offices)
    const officeQuery = defineQuery([Building, MarketingOffice, Company]);
    const officeEntities = officeQuery(world.ecsWorld).filter(id => Company.companyId[id] === playerCompanyId);

    const campaigns: Campaign[] = officeEntities.map(id => {
      const pId = MarketingOffice.productId[id];
      const pData = world.dataStore.getProduct(pId);
      return {
        id,
        productId: pId,
        productName: pData?.name || 'None',
        spending: MarketingOffice.spending[id],
        efficiency: MarketingOffice.efficiency[id],
        campaignType: MarketingOffice.campaignType[id],
        reach: MarketingOffice.reach[id],
        isOperational: Building.isOperational[id] === 1
      };
    });

    // 3. Get Public Trust & PR info
    const trustQuery = defineQuery([Company, PublicTrust]);
    const trustEntity = trustQuery(world.ecsWorld).find(id => Company.companyId[id] === playerCompanyId);
    let publicTrust = null;
    if (trustEntity !== undefined) {
       publicTrust = {
          score: PublicTrust.trustScore[trustEntity],
          controversy: PublicTrust.controversyLevel[trustEntity],
          crisisId: PublicTrust.activeCrisisId[trustEntity],
          crisisDuration: PublicTrust.crisisDuration[trustEntity]
       };
    }

    const prCampaignQuery = defineQuery([Company, PRCampaign]);
    const prCampaignEntities = prCampaignQuery(world.ecsWorld).filter(id => Company.companyId[id] === playerCompanyId);
    
    const prCampaigns = prCampaignEntities.map(id => ({
        id,
        type: PRCampaign.campaignType[id],
        budget: PRCampaign.monthlyBudget[id],
        monthsRemaining: PRCampaign.monthsRemaining[id],
        effectiveness: PRCampaign.effectiveness[id]
    }));

    const globalRep = Company.reputation[world.playerEntityId] || 50;
    const totalSpend = campaigns.reduce((sum, c) => sum + c.spending, 0);
    const totalReach = campaigns.reduce((sum, c) => sum + c.reach, 0);
    const prSpend = prCampaigns.reduce((sum, c) => sum + c.budget, 0);

    return { brands, campaigns, prCampaigns, publicTrust, globalRep, totalSpend: totalSpend + prSpend, totalReach };
  }, [world, world.tick, playerCompanyId]);

  const pricingPower = useMemo(() => {
    if (marketingData.brands.length === 0) return 100;
    const avgLoyalty = marketingData.brands.reduce((sum, b) => sum + b.loyalty, 0) / marketingData.brands.length;
    // Loyalty 0-100 maps to 100-150% pricing power
    return Math.floor(100 + (avgLoyalty / 2));
  }, [marketingData.brands]);

  // Phase 4: Department Budget Logic
  const roleLevel = useMemo(() => {
    return PlayerCharacter.employerCompanyId[world.playerEntityId] > 0 
           ? PlayerCharacter.currentRoleLevel[world.playerEntityId] 
           : 5;
  }, [world.playerEntityId]);

  const availableFunds = useMemo(() => {
     if (roleLevel < 5 && playerCompanyId) {
        // Find the DepartmentBudget for CMO (Role 3)
        const execQuery = defineQuery([DepartmentBudget]);
        const execEntities = execQuery(world.ecsWorld);
        for (const eid of execEntities) {
          if (DepartmentBudget.companyId[eid] === playerCompanyId && DepartmentBudget.role[eid] === 3) {
            // Funds available to spend is approvedBudget - spentBudget
            const approved = DepartmentBudget.approvedBudget[eid] || 0;
            const spent = DepartmentBudget.spentBudget[eid] || 0;
            return Math.max(0, approved - spent);
          }
        }
        return 0; // No budget found
     }
     return world.cash; // CEO or Founder
  }, [roleLevel, playerCompanyId, world.cash, world.tick]);

  const handleSpend = (amount: number) => {
     if (availableFunds < amount) return false;
     
     if (roleLevel < 5 && playerCompanyId) {
        // Record spending on the DepartmentBudget entity
        const execQuery = defineQuery([DepartmentBudget]);
        const execEntities = execQuery(world.ecsWorld);
        for (const eid of execEntities) {
          if (DepartmentBudget.companyId[eid] === playerCompanyId && DepartmentBudget.role[eid] === 3) {
            DepartmentBudget.spentBudget[eid] += amount;
            return true;
          }
        }
        return false;
     } else {
        world.cash -= amount;
        return true;
     }
  };

  return (
    <div className="marketing-dashboard-overlay">
      <div className="marketing-dashboard glass-panel">
        
        {/* Header */}
        <div className="dashboard-header">
          <div className="header-left">
            <span className="premium-icon">📣</span>
            <h2>{t('pazarlama.dashboard_title')}</h2>
          </div>
          <button className="premium-icon-btn close-btn" onClick={onClose} style={{ '--btn-color': '#ef4444' } as React.CSSProperties}>
            ✕<div className="btn-glow"></div>
          </button>
        </div>

        {/* Global KPIs */}
        <div className="marketing-kpi-bar">
          <div className="kpi-card">
            <span className="kpi-label">{t('pazarlama.halkin_guveni')}</span>
            {marketingData.publicTrust ? (
              <span className={`kpi-value ${marketingData.publicTrust.score > 70 ? 'success' : marketingData.publicTrust.score < 40 ? 'danger' : 'highlight'}`}>
                {Math.floor(marketingData.publicTrust.score)}%
              </span>
            ) : (
              <span className="kpi-value highlight">50%</span>
            )}
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t('pazarlama.global_itibar')}</span>
            <span className="kpi-value highlight">{Math.floor(marketingData.globalRep)}%</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t('pazarlama.pricing_power')}</span>
            <span className="kpi-value highlight">{pricingPower}%</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t('pazarlama.total_reach')}</span>
            <span className="kpi-value">{(marketingData.totalReach / 1000).toFixed(1)}M</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t('pazarlama.monthly_budget')}</span>
            <span className="kpi-value">${(marketingData.totalSpend / 100000).toLocaleString()}K</span>
          </div>
          <div className="kpi-card" style={{ borderLeft: '1px solid rgba(255,255,255,0.1)', paddingLeft: '15px' }}>
            <span className="kpi-label">{roleLevel < 5 ? t('hq.org.department_budget') : t('management.company_vault')}</span>
            <span className="kpi-value" style={{ color: '#10b981' }}>${(availableFunds / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
          </div>
        </div>
        
        {/* Tabs */}
        <div className="dashboard-tabs">
          <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => setActiveTab('overview')}>
            {t('pazarlama.ozet')}
          </button>
          <button className={activeTab === 'brands' ? 'active' : ''} onClick={() => setActiveTab('brands')}>
            {t('pazarlama.portfoy')} ({marketingData.brands.length})
          </button>
          <button className={activeTab === 'campaigns' ? 'active' : ''} onClick={() => setActiveTab('campaigns')}>
            {t('pazarlama.kampanyalar')} ({marketingData.campaigns.length})
          </button>
          <button className={activeTab === 'pr' ? 'active' : ''} onClick={() => setActiveTab('pr')} style={{ color: marketingData.publicTrust?.crisisId ? '#ef4444' : ''}}>
            {t('pazarlama.pr_kriz')} {marketingData.publicTrust?.crisisId ? '⚠️' : ''}
          </button>
          <button className={activeTab === 'intelligence' ? 'active' : ''} onClick={() => setActiveTab('intelligence')}>
            {t('pazarlama.intelligence')}
          </button>
        </div>

        {/* Content Area */}
        <div className="dashboard-content">
          {activeTab === 'overview' && (
            <div className="brand-health-grid">
               {marketingData.brands.length > 0 ? marketingData.brands.map(brand => (
                 <div key={brand.productId} className="brand-card">
                   <div className="brand-header">
                     <div className="brand-title">
                       <span className="brand-icon">🏷️</span>
                       <div>
                         <div style={{ fontWeight: 700 }}>{t(`products.${brand.productName}`)}</div>
                          <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{t('pazarlama.market_payi')}: {brand.marketShare}%</div>
                       </div>
                     </div>
                     <div className={`brand-status-icon ${brand.awareness > 60 ? 'success' : 'warning'}`}>●</div>
                   </div>
                   
                   <div className="brand-stats-rows">
                     <div className="brand-stat-row">
                       <div className="stat-label-line">
                          <span>{t('pazarlama.bilinirlik')}</span>
                         <span>{Math.floor(brand.awareness)}%</span>
                       </div>
                       <div className="progress-bar-bg">
                         <div className="progress-bar-fill" style={{ width: `${brand.awareness}%`, background: '#3b82f6' }}></div>
                       </div>
                     </div>
                     
                     <div className="brand-stat-row">
                       <div className="stat-label-line">
                          <span>{t('pazarlama.sadakat')}</span>
                         <span>{Math.floor(brand.loyalty)}%</span>
                       </div>
                       <div className="progress-bar-bg">
                         <div className="progress-bar-fill" style={{ width: `${brand.loyalty}%`, background: '#ec4899' }}></div>
                       </div>
                     </div>
                   </div>
                 </div>
               )) : (
                 <div className="premium-empty-state">
                   <span className="empty-icon">📢</span>
                    <p>{t('pazarlama.aktif_marka_yok')}</p>
                 </div>
               )}
            </div>
          )}

          {activeTab === 'campaigns' && (
            <div className="campaign-grid">
              <div className="campaign-row" style={{ background: 'transparent', fontWeight: 600, fontSize: '0.8rem', color: '#94a3b8' }}>
                <div>{t('pazarlama.urun_ofis')}</div>
                <div>{t('pazarlama.kampanya_turu')}</div>
                <div>{t('pazarlama.verimlilik')}</div>
                <div>{t('pazarlama.aylik_butce')}</div>
                <div>{t('pazarlama.erisim')}</div>
              </div>
              {marketingData.campaigns.map(c => (
                <div key={c.id} className="campaign-row">
                  <div style={{ fontWeight: 600 }}>#{c.id} {t(`products.${c.productName}`)}</div>
                  <div>
                    <span className={`campaign-type-badge ${c.isOperational ? 'status-active' : ''}`}>
                      {c.campaignType === 0 ? t('pazarlama.kitle_iletisim') : 
                       c.campaignType === 1 ? t('pazarlama.dijital') :
                       c.campaignType === 2 ? t('pazarlama.premium') :
                       c.campaignType === 3 ? t('pazarlama.gerilla') : t('pazarlama.pr_itibar')}
                    </span>
                  </div>
                  <div className={c.efficiency > 70 ? 'success' : 'warning'}>{c.efficiency}%</div>
                  <div>${(c.spending / 100000).toLocaleString()}K</div>
                  <div style={{ fontFamily: 'JetBrains Mono' }}>{(c.reach / 1000).toFixed(1)}k</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'intelligence' && (
            <div className="intelligence-feed">
               <div className="intelligence-section">
                  <h4 style={{ color: '#e94560', marginBottom: '15px', borderBottom: '1px solid rgba(233,69,96,0.3)', paddingBottom: '5px' }}>
                    {t('pazarlama.rekabet_analizi')}
                  </h4>
                  {world.newsFeed.filter(n => n.type === 'market' || n.type === 'tech').slice(0, 10).map((news, idx) => (
                    <div key={news.id || idx} className="intelligence-item">
                      <span className="intel-time">{new Date(news.timestamp).toLocaleTimeString()}</span>
                      <span className="intel-content">{news.title}</span>
                      <p className="intel-desc" style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '4px' }}>{news.content}</p>
                    </div>
                  ))}
                  {world.newsFeed.filter(n => n.type === 'market').length === 0 && (
                     <div className="premium-empty-state">
                        <p>{t('pazarlama.pazar_sakin')}</p>
                     </div>
                  )}
               </div>
            </div>
          )}

          {activeTab === 'pr' && (
             <div className="pr-dashboard">
                <div className="pr-header" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                   {/* Trust Health */}
                   <div className="glass-panel" style={{ padding: '20px' }}>
                      <h3 style={{ color: '#94a3b8', marginBottom: '15px' }}>{t('pazarlama.marka_sagligi')}</h3>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                         <span>{t('pazarlama.halkin_guveni')}</span>
                         <span className={marketingData.publicTrust?.score && marketingData.publicTrust.score > 60 ? 'success' : 'danger'} style={{ fontSize: '1.5rem', fontWeight: 800 }}>
                            {Math.floor(marketingData.publicTrust?.score || 50)}%
                         </span>
                      </div>
                      <div className="progress-bar-bg" style={{ height: '10px', marginBottom: '20px' }}>
                         <div className="progress-bar-fill" style={{ width: `${marketingData.publicTrust?.score || 50}%`, background: (marketingData.publicTrust?.score || 50) > 60 ? '#10b981' : '#ef4444' }}></div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                         <span>{t('pazarlama.kontroversiyel_durum')}</span>
                         <span className={marketingData.publicTrust?.controversy && marketingData.publicTrust.controversy > 20 ? 'danger' : 'success'} style={{ fontSize: '1.2rem', fontWeight: 800 }}>
                            {Math.floor(marketingData.publicTrust?.controversy || 0)}%
                         </span>
                      </div>
                      <div className="progress-bar-bg" style={{ height: '10px' }}>
                         <div className="progress-bar-fill" style={{ width: `${marketingData.publicTrust?.controversy || 0}%`, background: '#f59e0b' }}></div>
                      </div>
                   </div>

                   {/* Active Crisis Alert */}
                   <div className="glass-panel" style={{ padding: '20px', border: marketingData.publicTrust?.crisisId ? '1px solid #ef4444' : '1px solid rgba(255,255,255,0.05)' }}>
                      <h3 style={{ color: marketingData.publicTrust?.crisisId ? '#ef4444' : '#94a3b8', marginBottom: '15px' }}>
                         {marketingData.publicTrust?.crisisId ? t('pazarlama.aktif_kriz') : t('pazarlama.kriz_durumu')}
                      </h3>
                      {marketingData.publicTrust?.crisisId && marketingData.publicTrust.crisisId > 0 ? (
                         <div>
                            <div style={{ fontWeight: 800, fontSize: '1.2rem', marginBottom: '10px' }}>
                               {CRISIS_TYPES[marketingData.publicTrust.crisisId as keyof typeof CRISIS_TYPES]?.name}
                            </div>
                            <p style={{ color: '#cbd5e1', fontSize: '0.9rem', marginBottom: '15px' }}>
                               {CRISIS_TYPES[marketingData.publicTrust.crisisId as keyof typeof CRISIS_TYPES]?.message}
                            </p>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#94a3b8' }}>
                               <span>{t('pazarlama.kalan_sure')}: {marketingData.publicTrust.crisisDuration} {t('pazarlama.ay')}</span>
                               <span>{t('pazarlama.etki')}: {t('pazarlama.etki_yuksek')}</span>
                            </div>
                         </div>
                      ) : (
                         <div className="premium-empty-state" style={{ padding: '20px 0' }}>
                            <span className="empty-icon">🛡️</span>
                            <p>{t('pazarlama.kriz_yok')}</p>
                         </div>
                      )}
                   </div>
                </div>

                {/* Response Actions */}
                <h3 style={{ color: '#cbd5e1', marginBottom: '15px' }}>{t('pazarlama.pr_kampanyalari')}</h3>
                <div className="pr-actions-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '15px' }}>
                   
                   {/* Campaign 1 */}
                   <div className="glass-panel" style={{ padding: '15px' }}>
                      <h4 style={{ color: '#3b82f6', marginBottom: '10px' }}>{t('pazarlama.csr_title')}</h4>
                      <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '15px', height: '40px' }}>{t('pazarlama.csr_desc')}</p>
                       <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                         <span style={{ fontWeight: 700 }}>$500K / Ay</span>
                          <button className="premium-btn primary" onClick={() => {
                             if (!playerCompanyId || !handleSpend(500000)) return;
                             const cId = addEntity(world.ecsWorld);
                             addComponent(world.ecsWorld, Company, cId);
                             addComponent(world.ecsWorld, PRCampaign, cId);
                             Company.companyId[cId] = playerCompanyId;
                             PRCampaign.companyId[cId] = playerCompanyId;
                             PRCampaign.campaignType[cId] = 1; // CSR
                             PRCampaign.monthlyBudget[cId] = 500000;
                             PRCampaign.monthsRemaining[cId] = 6;
                             PRCampaign.effectiveness[cId] = 10;
                             window.dispatchEvent(new CustomEvent('notification', { detail: { message: t('notifications.csr_started'), type: 'success' } }));
                         }}>{t('pazarlama.kampanya_baslat')}</button>
                      </div>
                   </div>

                   {/* Campaign 2 */}
                   <div className="glass-panel" style={{ padding: '15px', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                      <h4 style={{ color: '#ef4444', marginBottom: '10px' }}>{t('pazarlama.damage_control_title')}</h4>
                      <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '15px', height: '40px' }}>{t('pazarlama.damage_control_desc')}</p>
                       <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                         <span style={{ fontWeight: 700 }}>$1.5M / Ay</span>
                          <button className="premium-btn" style={{ background: 'rgba(239, 68, 68, 0.2)', border: '1px solid #ef4444', color: '#fff' }} onClick={() => {
                             if (!playerCompanyId || !handleSpend(1500000)) return;
                             const cId = addEntity(world.ecsWorld);
                             addComponent(world.ecsWorld, Company, cId);
                             addComponent(world.ecsWorld, PRCampaign, cId);
                             Company.companyId[cId] = playerCompanyId;
                             PRCampaign.companyId[cId] = playerCompanyId;
                             PRCampaign.campaignType[cId] = 2; // Damage Control
                             PRCampaign.monthlyBudget[cId] = 1500000;
                             PRCampaign.monthsRemaining[cId] = 3;
                             PRCampaign.effectiveness[cId] = 30; // High controversy reduction
                             window.dispatchEvent(new CustomEvent('notification', { detail: { message: t('notifications.damage_control_started'), type: 'warning' } }));
                         }}>{t('pazarlama.krize_mudahale')}</button>
                      </div>
                   </div>

                </div>

                {/* Active PR Campaigns Feed */}
                {marketingData.prCampaigns.length > 0 && (
                   <div style={{ marginTop: '20px' }}>
                       <h4 style={{ color: '#cbd5e1', marginBottom: '10px' }}>{t('pazarlama.devam_eden_pr')}</h4>
                      {marketingData.prCampaigns.map(c => (
                         <div key={c.id} className="glass-panel" style={{ padding: '10px 15px', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <span className="status-active" style={{ fontSize: '0.75rem', padding: '2px 6px', borderRadius: '4px', marginRight: '10px' }}>{t('pazarlama.aktif')}</span>
                               <span style={{ fontWeight: 600 }}>{c.type === 1 ? t('pazarlama.sosyal_sorumluluk') : c.type === 2 ? t('pazarlama.hasar_kontrolu_full') : t('pazarlama.pr_calismasi')}</span>
                            </div>
                            <div style={{ display: 'flex', gap: '20px', fontSize: '0.85rem', color: '#94a3b8' }}>
                               <span>{t('pazarlama.kalan_sure')}: {c.monthsRemaining} {t('pazarlama.ay')}</span>
                               <span>{t('pazarlama.aylik_butce')}: ${(c.budget / 1000).toFixed(0)}K</span>
                            </div>
                         </div>
                      ))}
                   </div>
                )}
             </div>
          )}

        </div>
      </div>
    </div>
  );
}
