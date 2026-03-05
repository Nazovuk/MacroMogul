import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { GameWorld } from '../../core/ecs/world';
import { defineQuery } from 'bitecs';
import { PlayerCharacter, Company, DepartmentMission, DepartmentBudget, LifestyleAsset } from '../../core/ecs/components';
import { addEntity, addComponent, removeEntity } from 'bitecs';
import './CareerDashboard.css';

interface CareerDashboardProps {
  world: GameWorld;
  onClose: () => void;
  onStartupSpinoff?: () => void;
}

export function CareerDashboard({ world, onClose, onStartupSpinoff }: CareerDashboardProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'profile' | 'missions' | 'wealth' | 'lifestyle'>('profile');

  const playerEntityId = world.playerEntityId;

  // Ensure this entity actually has PlayerCharacter component
  const isEmployee = PlayerCharacter.employerCompanyId[playerEntityId] !== undefined && PlayerCharacter.employerCompanyId[playerEntityId] > 0;

  const careerData = useMemo(() => {
    if (!isEmployee) return null;

    const employerId = PlayerCharacter.employerCompanyId[playerEntityId];
    const roleLevel = PlayerCharacter.currentRoleLevel[playerEntityId];
    const deptId = PlayerCharacter.departmentId[playerEntityId];
    
    // Mission Query
    const missionQuery = defineQuery([DepartmentMission]);
    const missionEntities = missionQuery(world.ecsWorld).filter(id => DepartmentMission.playerEntityId[id] === playerEntityId);

    const missions = missionEntities.map(id => ({
      id,
      typeId: DepartmentMission.typeId[id],
      targetValue: DepartmentMission.targetValue[id],
      currentProgress: DepartmentMission.currentProgress[id],
      rewardCash: DepartmentMission.rewardCash[id],
      rewardKP: DepartmentMission.rewardKP[id],
      isFailed: DepartmentMission.isFailed[id]
    }));

    // Employer Details
    let employerName = "Unknown Corp";
    let companyMarketCap = 0;
    const companyQuery = defineQuery([Company]);
    const allCos = companyQuery(world.ecsWorld);
    for (const c of allCos) {
       if (Company.companyId[c] === employerId) {
           employerName = world.dataStore.getCompany(c)?.name || `Company #${employerId}`;
           companyMarketCap = Company.marketCap[c];
           break;
       }
    }

    // Role Titles
    const getRoleTitle = (role: number, dept: number) => {
       if (role === 5) return t('career.roles.ceo', 'Founder / CEO');
       const deptKeys = { 1: "marketing", 2: "rnd", 3: "finance", 4: "hr", 5: "production" };
       const dKey = deptKeys[dept as keyof typeof deptKeys] || "operations";
       const dName = t(`departments.${dKey}`, { defaultValue: 'Operations' });
       
       if (role === 1) return t('career.roles.junior', { defaultValue: 'Junior Associate, {{dept}}', dept: dName });
       if (role === 2) return t('career.roles.manager', { defaultValue: 'Manager, {{dept}}', dept: dName });
       if (role === 3) return t('career.roles.director', { defaultValue: 'Director of {{dept}}', dept: dName });
       if (role === 4) return t('career.roles.chief', { defaultValue: 'Chief {{dept}} Officer', dept: dName });
       return t('career.roles.employee', 'Employee');
    };

    // Department Budget for C-Levels
    let deptBudget = 0;
    let deptSpent = 0;
    if (roleLevel >= 4) {
      const execRole = deptId === 1 ? 3 : deptId === 2 ? 2 : deptId === 3 ? 4 : deptId === 4 ? 5 : 1;
      const budgetQuery = defineQuery([DepartmentBudget]);
      for (const bId of budgetQuery(world.ecsWorld)) {
         if (DepartmentBudget.companyId[bId] === employerId && DepartmentBudget.role[bId] === execRole) {
             deptBudget = DepartmentBudget.approvedBudget[bId];
             deptSpent = DepartmentBudget.spentBudget[bId];
             break;
         }
      }
    }

    // Lifestyle Assets
    const assetQuery = defineQuery([LifestyleAsset]);
    const ownedAssets = assetQuery(world.ecsWorld)
      .filter(aid => LifestyleAsset.ownerEntityId[aid] === playerEntityId)
      .map(aid => ({
        id: aid,
        typeId: LifestyleAsset.typeId[aid],
        luxuryLevel: LifestyleAsset.luxuryLevel[aid],
        monthlyMaintenance: LifestyleAsset.monthlyMaintenance[aid],
        prestigeBonus: LifestyleAsset.prestigeBonus[aid]
      }));

    return {
      personalCash: PlayerCharacter.personalCash[playerEntityId],
      careerPoints: PlayerCharacter.careerPoints[playerEntityId],
      monthlySalary: PlayerCharacter.monthlySalary[playerEntityId],
      sharesOwned: PlayerCharacter.sharesOwned[playerEntityId],
      boardApproval: PlayerCharacter.boardApproval[playerEntityId],
      sanity: PlayerCharacter.sanity[playerEntityId],
      networkingPoints: PlayerCharacter.networkingPoints[playerEntityId],
      familyRelation: PlayerCharacter.familyRelation[playerEntityId],
      roleLevel,
      roleTitle: getRoleTitle(roleLevel, deptId),
      employerName,
      companyMarketCap,
      missions,
      deptBudget,
      deptSpent,
      ownedAssets
    };
  }, [world, world.tick, playerEntityId, isEmployee]);

  if (!careerData) {
     return (
       <div className="career-dashboard-overlay">
         <div className="career-dashboard glass-panel">
            <h2>Error: Not an employee</h2>
            <button onClick={onClose} className="premium-btn primary">Close</button>
         </div>
       </div>
     );
  }

  const nextLevelKP = careerData.roleLevel === 1 ? 500 : careerData.roleLevel === 2 ? 1500 : careerData.roleLevel === 3 ? 3000 : 10000;
  const progressPct = Math.min(100, (careerData.careerPoints / nextLevelKP) * 100);

  const buyAsset = (type: string, cost: number, maintenance: number, prestige: number, typeId: number) => {
    if (careerData.personalCash >= cost) {
       PlayerCharacter.personalCash[playerEntityId] -= cost;
       const aid = addEntity(world.ecsWorld);
       addComponent(world.ecsWorld, LifestyleAsset, aid);
       LifestyleAsset.ownerEntityId[aid] = playerEntityId;
       LifestyleAsset.typeId[aid] = typeId;
       LifestyleAsset.luxuryLevel[aid] = type === 'Mansion' ? 8 : type === 'Penthouse' ? 6 : 2;
       LifestyleAsset.monthlyMaintenance[aid] = maintenance;
       LifestyleAsset.prestigeBonus[aid] = prestige;

       window.dispatchEvent(new CustomEvent('game-notification', {
           detail: { message: `Purchased ${type}! Prestige +${prestige}`, type: 'success' }
       }));
    }
  };

  const sellAsset = (aid: number) => {
     // Sell for 50% value (simplified)
     removeEntity(world.ecsWorld, aid);
     window.dispatchEvent(new CustomEvent('game-notification', {
        detail: { message: `Asset sold.`, type: 'info' }
    }));
  };

  return (
    <div className="career-dashboard-overlay">
      <div className="career-dashboard glass-panel">
        
        <div className="dashboard-header">
          <div className="header-left">
            <span className="premium-icon">👔</span>
            <h2>My Career: {world.playerProfile?.name || "Player"}</h2>
          </div>
          <button className="premium-icon-btn close-btn" onClick={onClose} style={{ '--btn-color': '#ef4444' } as React.CSSProperties}>
            ✕<div className="btn-glow"></div>
          </button>
        </div>

        <div className="career-kpi-bar">
          <div className="kpi-card">
            <span className="kpi-label">Personal Bank</span>
            <span className="kpi-value success">$${careerData.personalCash.toLocaleString()}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Current Role</span>
            <span className="kpi-value highlight" style={{ fontSize: '1rem' }}>{careerData.roleTitle}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Employer</span>
            <span className="kpi-value">{careerData.employerName}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Monthly Salary</span>
            <span className="kpi-value">$${careerData.monthlySalary.toLocaleString()}</span>
          </div>
        </div>
        
        <div className="dashboard-tabs">
          <button className={activeTab === 'profile' ? 'active' : ''} onClick={() => setActiveTab('profile')}>Performance</button>
          <button className={activeTab === 'missions' ? 'active' : ''} onClick={() => setActiveTab('missions')}>Missions</button>
          <button className={activeTab === 'wealth' ? 'active' : ''} onClick={() => setActiveTab('wealth')}>Wealth</button>
          <button className={activeTab === 'lifestyle' ? 'active' : ''} onClick={() => setActiveTab('lifestyle')}>Personal Life</button>
        </div>

        <div className="dashboard-content">
          {activeTab === 'profile' && (
            <div className="career-profile-section">
               <div className="glass-panel" style={{ padding: '20px', marginBottom: '20px' }}>
                  <h3 style={{ color: '#94a3b8', marginBottom: '15px' }}>Career Progression (KP)</h3>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                     <span>{careerData.careerPoints} / {nextLevelKP} KP</span>
                     <span style={{ fontWeight: 800 }}>{Math.floor(progressPct)}%</span>
                  </div>
                  <div className="progress-bar-bg" style={{ height: '12px' }}>
                     <div className="progress-bar-fill" style={{ width: `${progressPct}%`, background: '#3b82f6' }}></div>
                  </div>
               </div>

               <div className="glass-panel" style={{ padding: '20px' }}>
                  <h3 style={{ color: '#94a3b8', marginBottom: '15px' }}>Board Approval</h3>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                     <span className={careerData.boardApproval > 70 ? 'success' : 'warning'} style={{ fontWeight: 800 }}>{careerData.boardApproval}%</span>
                  </div>
                  <div className="progress-bar-bg" style={{ height: '12px' }}>
                     <div className="progress-bar-fill" style={{ width: `${careerData.boardApproval}%`, background: '#10b981' }}></div>
                  </div>
               </div>

               <div className="glass-panel" style={{ padding: '20px', marginTop: '20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <div>
                     <h3 style={{ color: '#94a3b8', marginBottom: '10px', fontSize: '0.9rem' }}>Mental Health (Sanity)</h3>
                     <div className="progress-bar-bg" style={{ height: '8px' }}>
                        <div className="progress-bar-fill" style={{ width: `${careerData.sanity}%`, background: careerData.sanity > 50 ? '#10b981' : '#ef4444' }}></div>
                     </div>
                     {careerData.sanity < 25 && <div className="error" style={{ fontSize: '0.7rem', marginTop: '5px' }}>⚠️ BURNOUT IMMINENT</div>}
                  </div>
                  <div>
                     <h3 style={{ color: '#94a3b8', marginBottom: '10px', fontSize: '0.9rem' }}>Family Ties</h3>
                     <div className="progress-bar-bg" style={{ height: '8px' }}>
                       <div className="progress-bar-fill" style={{ width: `${careerData.familyRelation}%`, background: '#3b82f6' }}></div>
                     </div>
                     {careerData.familyRelation < 25 && <div className="error" style={{ fontSize: '0.7rem', marginTop: '5px' }}>⚠️ FAMILY CRISIS</div>}
                  </div>
               </div>
            </div>
          )}

          {activeTab === 'missions' && (
            <div className="career-missions-section">
               {careerData.missions.length === 0 ? <p className="sub-detail">No active corporate assignments. High-level performance expected.</p> : (
                  <div className="mission-grid">
                     {careerData.missions.map(m => {
                        const missionNames: Record<number, string> = {
                           1: "Brand Expansion Initiative",
                           2: "R&D Prototype Development",
                           3: "Financial Stability Goal",
                           4: "Workforce Optimization",
                           5: "Supply Chain Overhaul"
                        };
                        const targetDesc: Record<number, string> = {
                           1: "Average Brand Loyalty",
                           3: "Net Profit / Cash Reserve",
                           5: "Production Capacity Units"
                        };
                        
                        return (
                          <div key={m.id} className="glass-panel" style={{ padding: '20px', marginBottom: '15px' }}>
                             <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                                <h4 style={{ margin: 0, color: '#3b82f6' }}>{missionNames[m.typeId] || "Operational Assignment"}</h4>
                                <span style={{ color: '#10b981', fontWeight: 700 }}>+${m.rewardCash.toLocaleString()}</span>
                             </div>
                             <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: '5px 0' }}>
                                Target: {m.targetValue.toLocaleString()} {targetDesc[m.typeId] || "Units"}
                             </p>
                             <div className="progress-bar-bg" style={{ height: '10px', marginTop: '10px' }}>
                                <div className="progress-bar-fill" style={{ width: `${Math.min(100, (m.currentProgress / m.targetValue) * 100)}%`, background: '#3b82f6' }}></div>
                             </div>
                             <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '5px' }}>
                                Progress: {m.currentProgress.toLocaleString()} / {m.targetValue.toLocaleString()}
                             </div>
                          </div>
                        );
                     })}
                  </div>
               )}
            </div>
          )}

          {activeTab === 'wealth' && (
             <div className="career-wealth-section">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                   <div className="glass-panel" style={{ padding: '20px', textAlign: 'center' }}>
                      <h3 style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Shares in {careerData.employerName}</h3>
                      <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#3b82f6', margin: '10px 0' }}>{careerData.sharesOwned.toFixed(2)}%</div>
                      <div className="sub-detail">Estimated Equity: <span className="success">${((careerData.sharesOwned / 100) * careerData.companyMarketCap).toLocaleString()}</span></div>
                   </div>
                   <div className="glass-panel" style={{ padding: '20px', textAlign: 'center' }}>
                      <h3 style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Total Personal Net Worth</h3>
                      <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#10b981', margin: '10px 0' }}>
                         ${(careerData.personalCash + (careerData.sharesOwned / 100) * careerData.companyMarketCap).toLocaleString()}
                      </div>
                      <div className="sub-detail">Includes bank balance + equity</div>
                   </div>
                </div>

                <div className="glass-panel" style={{ padding: '20px', marginTop: '20px', textAlign: 'center' }}>
                   <h3 style={{ marginBottom: '15px' }}>Strategic Ventures</h3>
                   <p className="sub-detail" style={{ marginBottom: '20px' }}>Once you have sufficient reputation and capital, you can launch your own empire.</p>
                   {onStartupSpinoff && (
                     <button className="premium-btn primary" onClick={onStartupSpinoff}>
                        <span className="premium-icon">🚀</span> Start Spin-off Company
                     </button>
                   )}
                </div>
             </div>
          )}

          {activeTab === 'lifestyle' && (
             <div className="career-lifestyle-section">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '15px' }}>
                   <div className="glass-panel" style={{ padding: '15px' }}>
                      <div className="label">Sanity</div>
                      <div className="value">{careerData.sanity}%</div>
                      <div className="sub-detail">Affects executive efficiency</div>
                   </div>
                   <div className="glass-panel" style={{ padding: '15px' }}>
                      <div className="label">Influence</div>
                      <div className="value">{careerData.networkingPoints}</div>
                      <div className="sub-detail">Used for Board negotiations</div>
                   </div>
                   <div className="glass-panel" style={{ padding: '15px' }}>
                      <div className="label">Family</div>
                      <div className="value">{careerData.familyRelation}%</div>
                      <div className="sub-detail">Risk of burnout/divorce</div>
                   </div>
                </div>

                <div className="lifestyle-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '20px' }}>
                  <div className="asset-shop">
                    <h3>Lifestyle Marketplace</h3>
                    <div className="asset-scroll">
                        {[
                          { name: 'Luxury Sedan', cost: 80000, maint: 500, prestige: 10, id: 2 },
                          { name: 'CEO Penthouse', cost: 450000, maint: 3500, prestige: 45, id: 1 },
                          { name: 'Modern Mansion', cost: 1500000, maint: 12000, prestige: 120, id: 1 },
                          { name: 'Private Jet', cost: 8500000, maint: 45000, prestige: 450, id: 3 },
                        ].map(asset => (
                          <div key={asset.name} className="asset-item glass-panel">
                             <div className="asset-info">
                                <strong>{asset.name}</strong>
                                <span>${asset.cost.toLocaleString()}</span>
                                <small>Prestige: +{asset.prestige} | Monthly: -${asset.maint}</small>
                             </div>
                             <button 
                                className="premium-btn primary" 
                                disabled={careerData.personalCash < asset.cost}
                                onClick={() => buyAsset(asset.name, asset.cost, asset.maint, asset.prestige, asset.id)}
                             >Buy</button>
                          </div>
                        ))}
                    </div>
                  </div>

                  <div className="owned-assets">
                    <h3>Your Collection</h3>
                    <div className="asset-scroll">
                      {careerData.ownedAssets.length === 0 ? (
                        <p className="sub-detail">No luxury assets owned.</p>
                      ) : (
                        careerData.ownedAssets.map(asset => (
                          <div key={asset.id} className="asset-item glass-panel owned">
                             <div className="asset-info">
                                <strong>{asset.typeId === 1 ? 'Real Estate' : asset.typeId === 2 ? 'Vehicle' : asset.typeId === 3 ? 'Aviation' : 'Luxury Asset'}</strong>
                                <small>Monthly maintenance: ${asset.monthlyMaintenance}</small>
                             </div>
                             <button className="text-btn danger" onClick={() => sellAsset(asset.id)}>Sell</button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
             </div>
          )}
        </div>
      </div>
    </div>
  );
}
