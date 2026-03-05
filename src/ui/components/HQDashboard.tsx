import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { defineQuery, removeEntity } from 'bitecs';
import { GameWorld } from '../../core/ecs/world';
import { Company, Executive, ExecutiveRole, HumanResources, Building, Position, DepartmentBudget, Stock } from '../../core/ecs/components';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { FinancialDashboard } from './FinancialDashboard';
import { MarketingDashboard } from './MarketingDashboard';
import { RecruitmentDashboard } from './RecruitmentDashboard';
import './HQDashboard.css';

interface HQDashboardProps {
  world: GameWorld;
  onClose: () => void;
  onUpdate?: () => void;
}

type MgmtTab = 'overview' | 'board' | 'executives' | 'workforce' | 'policies' | 'directives' | 'finance_market';

export function HQDashboard({ world, onClose, onUpdate }: HQDashboardProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<MgmtTab>('overview');
  const [showFinanceChild, setShowFinanceChild] = useState(false);
  const [showMarketingChild, setShowMarketingChild] = useState(false);
  const [recruitmentRole, setRecruitmentRole] = useState<any>(null);
  
  const playerCompanyId = useMemo(() => {
    return world.playerEntityId;
  }, [world]);

  const [activeDirective, setActiveDirective] = useState<string | null>(() => {
     if (!playerCompanyId) return null;
     const current = Company.strategicDirective[playerCompanyId];
     if (current === 1) return 'quality';
     if (current === 2) return 'aggression';
     if (current === 3) return 'efficiency';
     return null;
  });

  const [activePolicies, setActivePolicies] = useState<number>(() => {
    if (!playerCompanyId) return 0;
    return Company.activePolicies[playerCompanyId] || 0;
  });

  const execQuery = defineQuery([Executive]);
  const allExecs = execQuery(world.ecsWorld);

  const hiredExecs = useMemo(() => {
    const map = new Map<number, number>();
    if (!playerCompanyId) return map;

    for (const id of allExecs) {
      if (Company.companyId[id] === playerCompanyId) {
        map.set(Executive.role[id], id);
      }
    }
    return map;
  }, [world, allExecs, playerCompanyId]);

  const boardData = useMemo(() => {
    if (!playerCompanyId) return { trust: 85, status: t('hq.executives.status_stable'), message: t('hq.executives.board_message'), sharePrice: 100, marketCap: 1000000, eps: 0, peRatio: 0, dividendBps: 0 };
    
    // Fallback if trust system not fully populated
    const trust = Company.reputation[playerCompanyId] || 85;
    const sp = Stock.sharePrice[playerCompanyId] || 12450;
    const shares = Stock.sharesOutstanding[playerCompanyId] || 100000;
    const mc = Company.marketCap[playerCompanyId] || (sp * shares);
    
    return {
      trust: trust,
      status: trust > 70 ? t('hq.executives.status_stable') : trust > 40 ? t('hq.executives.status_cautious', 'Cautious') : t('hq.executives.status_critical', 'Critical'),
      message: trust > 70 ? t('hq.executives.board_message') : t('hq.executives.board_warning', 'The board demands immediate corrective action.'),
      sharePrice: sp / 100, // cents to dollars
      marketCap: mc / 100,
      eps: (Stock.earningsPerShare[playerCompanyId] || 420) / 100,
      peRatio: Stock.peRatio[playerCompanyId] || 29.6,
      dividendBps: Stock.dividend[playerCompanyId] || 250,
    };
  }, [t, world.tick, playerCompanyId]);

  const ROLES = [
    {
      roleNum: 0, // CEO
      title: 'CEO',
      desc: t('hq.executives.ceo_desc', 'Chief Executive Officer'),
      perk: t('hq.executives.ceo_perk', 'Strategic Multiplier: +10% to all corporate growth stats'),
      cost: 0,
      skills: { mfg: 80, ret: 80, randD: 80, mktg: 80 },
      avatar: world.playerProfile?.avatar || '/assets/executives/ceo.png',
      bio: {
        birth: world.playerProfile?.gender === 'female' ? t('character.born_female_placeholder', '1985, Berlin, Germany') : t('character.born_male_placeholder', '1978, Zurich, Switzerland'),
        edu: world.playerProfile?.background === 'mba' ? t('character.edu_mba_placeholder', 'MBA INSEAD, PhD in Economics') : t('character.edu_tech_placeholder', 'BSc Mechanical Engineering Stanford, PhD in AI'),
        exp: world.playerProfile?.background === 'hacker' ? t('character.exp_hacker_placeholder', 'Self-taught engineering prodigy. 10 years lead developer at tech startups.') : t('character.exp_exec_placeholder', '20+ years of global leadership. Former Managing Director at Vanguard Apex.'),
        membership: t('character.membership_placeholder', 'Corporate Governance Council, World Economic Forum.'),
        career: [
          t('character.career_step_1', 'Founding Partner, Mogul Ventures (5 years)'),
          t('character.career_step_2', 'SVP Operations, Global Dynamics (4 years)'),
          t('character.career_step_3', 'Director of Strategy, Apex Corp (3 years)')
        ]
      }
    },
    {
      roleNum: ExecutiveRole.COO,
      title: 'COO',
      name: 'Marcus Vance',
      desc: 'Chief Operating Officer',
      perk: t('hq.perk_coo'),
      cost: 450000,
      skills: { mfg: 90, ret: 60, randD: 30, mktg: 40 },
      avatar: '/assets/executives/coo.png',
      bio: {
        birth: '1982, Detroit, USA',
        edu: 'BSc Mechanical Engineering Stanford, MSc Supply Chain MIT',
        exp: 'Ex-VP of Operations at Tesla, focus on lean manufacturing and automation.',
        membership: 'Society of Manufacturing Engineers, Council of Supply Chain Management.',
        career: [
          'VP Manufacturing, Ford Motor Co. (6 years)',
          'Operations Manager, Boeing (4 years)',
          'Logistics Consultant, McKinsey (3 years)'
        ]
      }
    },
    {
      roleNum: ExecutiveRole.CTO,
      title: 'CTO',
      name: 'Dr. Kenji Sato',
      desc: 'Chief Technical Officer',
      perk: t('hq.perk_cto'),
      cost: 550000,
      skills: { mfg: 50, ret: 20, randD: 95, mktg: 30 },
      avatar: '/assets/executives/cto.png',
      bio: {
        birth: '1985, Bangalore, India',
        edu: 'MSc Computer Science IIT, PhD in Distributed Systems CMU',
        exp: 'Pioneer in predictive supply chain algorithms. 12 patents in robotics and automation.',
        membership: 'IEEE Senior Fellow, Silicon Valley Tech Circle, ACM Member.',
        career: [
          'Principal Architect, Google Cloud (5 years)',
          'Lead Robotics Engineer, Boston Dynamics (4 years)',
          'Data Scientist, Palantir (2 years)'
        ]
      }
    },
    {
      roleNum: ExecutiveRole.CMO,
      title: 'CMO',
      name: 'Elena Rostova',
      desc: 'Chief Marketing Officer',
      perk: t('hq.perk_cmo'),
      cost: 400000,
      skills: { mfg: 20, ret: 70, randD: 20, mktg: 90 },
      avatar: '/assets/executives/cmo.png',
      bio: {
        birth: '1983, London, UK',
        edu: 'MA Marketing & Communications LSE, MBA Harvard',
        exp: 'Crafted global rebranding for Apple & Nike. Specialist in consumer behavior and digital trends.',
        membership: 'Global Marketing Federation President, American Marketing Association.',
        career: [
          'Global Brand Director, Unilever (6 years)',
          'Marketing Head EMEIA, Netflix (4 years)',
          'Creative Director, Ogilvy (3 years)'
        ]
      }
    },
    {
      roleNum: ExecutiveRole.CFO,
      title: 'CFO',
      name: 'Julian Thorne',
      desc: 'Chief Financial Officer',
      perk: t('hq.perk_cfo'),
      cost: 500000,
      skills: { mfg: 40, ret: 40, randD: 40, mktg: 40 },
      avatar: '/assets/executives/cfo.png',
      bio: {
        birth: '1979, Singapore',
        edu: 'BCom University of Sydney, CFA Charterholder, MFE Oxford',
        exp: 'Led IPOs for 3 unicorn startups. Expert in aggressive tax optimization and capital structure.',
        membership: 'Financial Executives International, G20 Financial Stability Board Advisor.',
        career: [
          'MD Investment Banking, Goldman Sachs (7 years)',
          'Treasury Director, Shell (4 years)',
          'Senior Auditor, Deloitte (3 years)'
        ]
      }
    },
    {
      roleNum: ExecutiveRole.CHRO,
      title: 'CHRO',
      name: 'Sophia Chen',
      desc: 'Chief Human Resources Officer',
      perk: t('hq.perk_chro'),
      cost: 350000,
      skills: { mfg: 40, ret: 60, randD: 40, mktg: 50 },
      avatar: '/assets/executives/chro.png',
      bio: {
        birth: '1981, Berlin, Germany',
        edu: 'MSc Industrial Psychology Humboldt University, PhD Organizational Behavior',
        exp: 'Innovated the "Infinite Talent" retention model. Specialist in executive coaching and M&A integration.',
        membership: 'SHRM Executive Fellow, International HR Excellence Council.',
        career: [
          'VP People, SAP (5 years)',
          'Chief Diversity Officer, Siemens (3 years)',
          'HR Director, Lufthansa (4 years)'
        ]
      }
    }
  ];

  const workforceMetrics = useMemo(() => {
    if (!world) return { pieData: [], barData: [], totals: { employees: 0, salary: 0, benefits: 0, training: 0 }, activeNodes: 0 };
    const hrQuery = defineQuery([HumanResources, Building]);
    const entities = hrQuery(world.ecsWorld);
    
    let totals = { employees: 0, salary: 0, benefits: 0, training: 0 };
    let splitting = { mfg: 0, ret: 0, rAndD: 0, office: 0 };
    let moraleSum = { mfg: 0, ret: 0, rAndD: 0, office: 0 };
    const myCities = new Set<number>();

    entities.forEach(id => {
      if (Company.companyId[id] !== playerCompanyId) return;

      const hc = HumanResources.headcount[id] || 0;
      totals.employees += hc;
      totals.salary += (HumanResources.salary[id] || 0) * hc;
      totals.benefits += (HumanResources.benefits[id] || 0) * hc;
      totals.training += HumanResources.trainingBudget[id] || 0;

      const type = Building.buildingTypeId[id];
      const m = HumanResources.morale[id] || 0;
      const cityId = Position.cityId[id];
      if (cityId > 0 && Building.isOperational[id] === 1) {
         myCities.add(cityId);
      }

      if (type < 10) { splitting.mfg += hc; moraleSum.mfg += m * hc; }
      else if (type < 20) { splitting.ret += hc; moraleSum.ret += m * hc; }
      else { splitting.office += hc; moraleSum.office += m * hc; }
    });

    const pieData = [
      { name: t('hq.workforce.mfg'), value: splitting.mfg, color: '#e94560' },
      { name: t('hq.workforce.ret'), value: splitting.ret, color: '#70a1ff' },
      { name: t('hq.workforce.office'), value: Math.max(0, splitting.office), color: '#ffa502' }
    ].filter(d => d.value > 0);

    const barData = [
      { name: t('hq.workforce.mfg'), morale: splitting.mfg > 0 ? moraleSum.mfg / splitting.mfg : 0 },
      { name: t('hq.workforce.ret'), morale: splitting.ret > 0 ? moraleSum.ret / splitting.ret : 0 },
      { name: t('hq.workforce.office'), morale: splitting.office > 0 ? moraleSum.office / splitting.office : 0 }
    ].filter(d => d.morale > 0);

    return { pieData, barData, totals, activeNodes: myCities.size };
  }, [world, world.tick, playerCompanyId, t]);

  const handleDirectiveSelect = (id: string) => {
    setActiveDirective(id);
    if (!playerCompanyId) return;
    const directiveMap: Record<string, number> = { 'quality': 1, 'aggression': 2, 'efficiency': 3 };
    Company.strategicDirective[playerCompanyId] = directiveMap[id] || 0;
    if (onUpdate) onUpdate();
    window.dispatchEvent(new CustomEvent('notification', { detail: { message: t('hq.directives.updated'), type: 'success' } }));
  };

  const handlePolicyToggle = (bitmask: number) => {
    if (!playerCompanyId) return;
    const currentFlags = Company.activePolicies[playerCompanyId] || 0;
    const newFlags = currentFlags ^ bitmask;
    Company.activePolicies[playerCompanyId] = newFlags;
    setActivePolicies(newFlags);
    if (onUpdate) onUpdate();
    window.dispatchEvent(new CustomEvent('notification', { detail: { message: t('hq.policies.updated'), type: 'info' } }));
  };

  const handleHire = (roleInfo: typeof ROLES[0]) => {
    if (world.hiringSystem) {
      world.hiringSystem.generateCandidatesForRole(world, roleInfo.roleNum, 8);
    }
    setRecruitmentRole(roleInfo);
  };

  const handleFire = (roleNum: number) => {
    const execId = hiredExecs.get(roleNum);
    if (execId) {
        removeEntity(world.ecsWorld, execId);
        if (onUpdate) onUpdate();
        window.dispatchEvent(new CustomEvent('notification', { detail: { message: t('hq.executive_let_go'), type: 'info' } }));
    }
  };

  const handleApproveBudget = (execId: number, reqAmount: number, title: string) => {
    if (world.cash < reqAmount) {
      window.dispatchEvent(new CustomEvent('notification', { detail: { message: t('finance.insufficient_funds'), type: 'error' } }));
      return;
    }
    world.cash -= reqAmount;
    DepartmentBudget.status[execId] = 2; // Approved
    DepartmentBudget.approvedBudget[execId] = reqAmount;
    if (onUpdate) onUpdate();
    window.dispatchEvent(new CustomEvent('notification', { detail: { message: `${t('hq.notifications.budget_approved')} ${title}`, type: 'success' } }));
  };

  const handleRejectBudget = (execId: number, title: string) => {
    DepartmentBudget.status[execId] = 3; // Rejected
    if (onUpdate) onUpdate();
    window.dispatchEvent(new CustomEvent('notification', { detail: { message: `${t('hq.notifications.budget_rejected')} ${title}`, type: 'warning' } }));
  };

  const [selectedExec, setSelectedExec] = useState<typeof ROLES[0] | null>(null);

  const handleSetDividend = (bps: number) => {
    if (!playerCompanyId) return;
    Stock.dividend[playerCompanyId] = bps;
    if (onUpdate) onUpdate();
    window.dispatchEvent(new CustomEvent('notification', { 
        detail: { message: `${t('hq.notifications.dividend_set')} ${(bps / 100).toFixed(1)}%`, type: 'success' } 
    }));
  };

  const switchTab = (tab: MgmtTab) => {
    setActiveTab(tab);
    setSelectedExec(null);
    setShowFinanceChild(false);
    setShowMarketingChild(false);
    setRecruitmentRole(null);
  };

  return (
    <div className="hq-dashboard-overlay">
      <div className="hq-dashboard">
        <div className="dashboard-header hq-header-custom">
          <div className="hq-title-group">
            <span className="hq-icon">🏢</span>
            <div>
              <h2>{t('menu.internal_management')}</h2>
              <div className="hq-subtitle">{t('hq.org.global_hq')} • {t('hq.org.hq_level')} 1</div>
            </div>
          </div>
          <button className="premium-icon-btn close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="hq-tabs-container">
          <button className={`hq-tab ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => switchTab('overview')}>{t('hq.tabs.overview')}</button>
          <button className={`hq-tab ${activeTab === 'board' ? 'active' : ''}`} onClick={() => switchTab('board')}>{t('hq.tabs.board')}</button>
          <button className={`hq-tab ${activeTab === 'executives' ? 'active' : ''}`} onClick={() => switchTab('executives')}>{t('hq.tabs.executives')}</button>
          <button className={`hq-tab ${activeTab === 'workforce' ? 'active' : ''}`} onClick={() => switchTab('workforce')}>{t('hq.tabs.workforce')}</button>
          <button className={`hq-tab ${activeTab === 'finance_market' ? 'active' : ''}`} onClick={() => switchTab('finance_market')}>{t('hq.tabs.investor_relations')}</button>
          <button className={`hq-tab ${activeTab === 'policies' ? 'active' : ''}`} onClick={() => switchTab('policies')}>{t('hq.tabs.policies')}</button>
          <button className={`hq-tab ${activeTab === 'directives' ? 'active' : ''}`} onClick={() => switchTab('directives')}>{t('hq.tabs.directives')}</button>
        </div>

        <div className="hq-content">
          {activeTab === 'overview' && (
            <div className="tab-pane animate-fadeIn">
              <div className="overview-stats-row">
                 <div className="glass-card stat-card highlight-green">
                    <label>{t('hq.executives.trust_index')}</label>
                    <div className="value">{boardData.trust}%</div>
                    <div className="stat-footer">{boardData.status}</div>
                 </div>
                 <div className="glass-card stat-card highlight-blue">
                    <label>{t('hq.org.total_employees')}</label>
                    <div className="value">{workforceMetrics.totals.employees.toLocaleString()}</div>
                    <div className="stat-footer">{t('hq.org.across_regions', { count: workforceMetrics.activeNodes })}</div>
                 </div>
                 <div className="glass-card stat-card highlight-gold">
                    <label>{t('hq.org.market_cap')}</label>
                    <div className="value">${(boardData.marketCap / 1000000).toFixed(1)}M</div>
                    <div className="stat-footer">{t('hq.org.global_ranking')}</div>
                 </div>
              </div>
              
              <div className="overview-mid-section">
                <div className="glass-card exec-summary-card">
                  <h3 className="section-title-premium">{t('hq.tabs.executives')} <span className="count-tag">{hiredExecs.size}/5</span></h3>
                  <div className="exec-mini-list">
                    {ROLES.map(role => {
                      const isHired = hiredExecs.has(role.roleNum);
                      return (
                        <div 
                          key={role.roleNum} 
                          className={`exec-mini-item ${isHired || (role.title === 'CEO' && !!world.playerProfile) ? 'hired' : 'vacant'}`}
                          style={{ cursor: 'pointer' }}
                          onClick={() => setSelectedExec({
                             ...role,
                             avatar: role.roleNum === 0 ? (world.playerProfile?.avatar || role.avatar) : role.avatar
                          })}
                        >
                          <img src={role.avatar === '/assets/executives/ceo.png' ? (world.playerProfile?.avatar || role.avatar) : role.avatar} className="mini-avatar" alt="" />
                          <div className="mini-info">
                            <div className="mini-role">{role.title}</div>
                            <div className="mini-status">{(isHired || (role.title === 'CEO' && !!world.playerProfile)) ? t('common.active') : t('common.vacant')}</div>
                          </div>
                          {isHired && <div className="mini-perk-icon">⚡</div>}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="glass-card charts-summary-card">
                  <h3 className="section-title-premium">{t('hq.org.department_split')}</h3>
                  <div style={{ height: '220px' }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie 
                          data={workforceMetrics.pieData} 
                          innerRadius={60} 
                          outerRadius={80} 
                          paddingAngle={5} 
                          dataKey="value"
                          stroke="none"
                        >
                          {workforceMetrics.pieData.map((entry, index) => (
                            <Cell key={index} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} />
                        <Legend verticalAlign="bottom" height={36} iconType="circle" />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="overview-bottom-strip glass-card">
                 <div className="directive-banner">
                    <span className="banner-icon">🎯</span>
                     <div className="banner-text">
                        <label>{t('hq.directives.active_label')}</label>
                        <strong>{activeDirective ? t(`hq.directives.${activeDirective}_focus`) : t('hq.directives.no_calibration')}</strong>
                     </div>
                     <button className="banner-action-btn" onClick={() => setActiveTab('directives')}>{t('common.change')}</button>
                 </div>
              </div>
            </div>
          )}

          {activeTab === 'board' && (
            <div className="tab-pane animate-fadeIn">
              <div className="board-governance-layout">
                <div className="board-main-panel-stack">
                  <div className="glass-card trust-overview-panel">
                    <div className="board-header-premium">
                       <h3>{t('hq.executives.trust_index')}</h3>
                       <div className={`trust-badge ${boardData.trust > 70 ? 'trust-high' : 'trust-med'}`}>{boardData.status}</div>
                    </div>
                    
                    <div className="trust-gauge-container">
                      <div className="trust-value">{boardData.trust}%</div>
                      <div className="trust-track">
                        <div className="trust-fill" style={{ width: `${boardData.trust}%` }}></div>
                      </div>
                      <p className="board-quote">"{boardData.message}"</p>
                    </div>

                    <div className="board-metrics-grid">
                      <div className="board-metric-box">
                        <label>{t('stats.stock_price')}</label>
                        <div className="val">${boardData.sharePrice.toFixed(2)}</div>
                      </div>
                      <div className="board-metric-box">
                        <label>{t('stats.market_cap')}</label>
                        <div className="val">${(boardData.marketCap / 1000000).toFixed(1)}M</div>
                      </div>
                      <div className="board-metric-box">
                        <label>{t('hq.org.eps')}</label>
                        <div className="val">${boardData.eps.toFixed(2)}</div>
                      </div>
                      <div className="board-metric-box">
                        <label>{t('hq.org.pe_ratio')}</label>
                        <div className="val">{boardData.peRatio.toFixed(1)}x</div>
                      </div>
                    </div>
                  </div>

                   <div className="glass-card board-members-panel">
                    <h3 className="section-title-premium">{t('hq.executives.board_members')} <span className="count-tag">7 {t('hq.executives.members').toLowerCase()}</span></h3>
                    <div className="board-avatars-grid">
                      <div className="board-member-item chair">
                        <div className="avatar-wrap"><img src={world.playerProfile?.avatar || "/assets/executives/ceo.png"} alt="Chair" /></div>
                        <div className="member-info">
                          <span className="name">{world.playerProfile?.name || "Sarah Janssen"}</span>
                          <span className="role">Board Chair & CEO</span>
                        </div>
                      </div>
                      <div className="board-member-item">
                        <div className="avatar-wrap"><img src="/assets/executives/board1.png" alt="Director" /></div>
                        <div className="member-info">
                          <span className="name">Robert Sterling</span>
                          <span className="role">Lead Independent Director</span>
                        </div>
                      </div>
                      <div className="board-member-item">
                        <div className="avatar-wrap"><img src="/assets/executives/board2.png" alt="Director" /></div>
                        <div className="member-info">
                          <span className="name">Elena Volova</span>
                          <span className="role">Audit Committee Chair</span>
                        </div>
                      </div>
                      <div className="board-member-item placeholder">
                        <div className="avatar-wrap"><span>+4</span></div>
                        <div className="member-info">
                           <span className="name">{t('hq.executives.others')}</span>
                           <span className="role">{t('hq.executives.institutional_reps')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="board-sidebar-actions">
                  <div className="glass-card dividend-panel">
                     <h3 className="section-title-premium">{t('hq.executives.dividend_policy')}</h3>
                    <p className="panel-desc">{t('hq.executives.dividend_desc')}</p>
                    
                    <div className="dividend-current-yield">
                       <div className="yield-label">{t('hq.executives.current_yield')}</div>
                      <div className="yield-value">2.5%</div>
                    </div>

                    <div className="dividend-options-stack">
                      {[0, 250, 500, 1000].map(val => (
                         <button key={val} className={`div-opt-btn ${boardData.dividendBps === val ? 'active' : ''}`} onClick={() => handleSetDividend(val)}>
                          <span className="opt-title">{t('hq.executives.target')}: {(val/100).toFixed(1)}%</span>
                        </button>
                      ))}
                    </div>
                  </div>

                   <div className="glass-card activity-log">
                    <h3 className="section-title-premium">{t('hq.executives.recent_decisions')}</h3>
                    <div className="decision-stack">
                      <div className="decision-item">
                        <span className="date">Feb 24</span>
                        <span className="desc">{t('hq.board.decisions.vertical_integration')}</span>
                      </div>
                      <div className="decision-item">
                        <span className="date">Feb 15</span>
                        <span className="desc">{t('hq.board.decisions.audit_europe')}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'executives' && (
            <div className="tab-pane animate-fadeIn">
              <div className="executives-layout-summary">
                 <div className="ceo-main-card glass-card">
                    <div className="ceo-avatar-large" onClick={() => setSelectedExec({
                          ...ROLES[0],
                          title: world.playerProfile?.name || ROLES[0].title
                       })} style={{ cursor: 'pointer' }}>
                         <img src={world.playerProfile?.avatar || ROLES[0].avatar} alt="CEO" />
                        <div className="view-more-hint">{t('common.view_profile')}</div>
                     </div>
                     <div className="ceo-details">
                         <h2 className="ceo-name">{world.playerProfile?.name || "Sarah Janssen"}</h2>
                         <div className="ceo-title">{t('hq.executives.ceo_full')}</div>
                         <button className="btn-cv-view" onClick={() => setSelectedExec({
                           ...ROLES[0],
                           title: world.playerProfile?.name || ROLES[0].title
                        })}>{t('common.view_profile')}</button>
                      </div>
                     <div className="ceo-stats-mini">
                        <div className="mini-stat">{t('hq.executives.vision')}: 95</div>
                        <div className="mini-stat">{t('hq.executives.strategy')}: 88</div>
                        <div className="mini-stat">{t('hq.executives.influence')}: 92</div>
                     </div>
                 </div>
              </div>

              <div className="executive-grid">
                {ROLES.slice(1).map(role => {
                  const entityId = hiredExecs.get(role.roleNum);
                  const isHired = entityId !== undefined;
                  const loyalty = isHired ? Executive.loyalty[entityId] : 0;
                  
                  return (
                    <div key={role.roleNum} className={`executive-card ${isHired ? 'hired' : ''}`} onClick={() => setSelectedExec({
                      ...role,
                      name: isHired ? role.name : role.title 
                    })}>
                      <div className="exec-avatar-container">
                        <div className="exec-avatar-frame">
                           <img src={role.avatar} alt={role.title} className="exec-avatar-image" style={{ filter: isHired ? 'none' : 'grayscale(100%)', opacity: isHired ? 1 : 0.4 }} />
                          {isHired && <div className="hired-indicator-badge">{t('common.active')}</div>}
                        </div>
                        <div className="exec-id-strip">
                          <h3 className="exec-role" style={{ color: isHired ? '#fff' : '#64748b' }}>
                            {isHired ? role.name : t('hq.executives.vacant', 'Vacant Position')}
                          </h3>
                          <div className="exec-title">{role.title} - {role.desc}</div>
                        </div>
                      </div>
                      
                      <div className="exec-perks">
                        <span className="perk-icon">⚡</span>
                        {role.perk}
                      </div>

                      {isHired && (
                        <>
                          <div className="exec-meta-stats">
                            <div className="meta-stat">
                              <div className="meta-info">
                                <label>{t('hq.workforce.loyalty')}</label>
                                <span>{loyalty}%</span>
                              </div>
                              <div className="meta-bar-bg"><div className="meta-bar-fill loyalty" style={{ width: `${loyalty}%` }}></div></div>
                            </div>
                            <div className="meta-stat">
                                  <div className="meta-info">
                                     <label>{t('hq.executives.budget_kpi')}</label>
                                     <span>{DepartmentBudget.performanceKpi[entityId] || 0}%</span>
                                  </div>
                                 <div className="meta-bar-bg"><div className="meta-bar-fill performance" style={{ width: `${DepartmentBudget.performanceKpi[entityId] || 0}%` }}></div></div>
                            </div>
                          </div>

                          {(() => {
                            const bReq = DepartmentBudget.requestedBudget[entityId] || 0;
                            const bApp = DepartmentBudget.approvedBudget[entityId] || 0;
                            const bStat = DepartmentBudget.status[entityId] || 0;
                             let statusClass = 'pending';
                             let statusText = t('common.pending');
                             if (bStat === 2) { statusClass = 'approved'; statusText = t('common.approved'); }
                             else if (bStat === 3) { statusClass = 'rejected'; statusText = t('common.rejected'); }
                             
                             return (
                               <div className="department-budget-panel" onClick={(e) => e.stopPropagation()}>
                                 <div className="budget-header">
                                   <span className="label">{t('hq.executives.quarter_budget')}</span>
                                   <span className={`status ${statusClass}`}>{statusText}</span>
                                 </div>
                                 <div className="budget-amounts">
                                   <span className="req-amt">${Math.floor((bStat === 2 ? bApp : bReq) / 100).toLocaleString()}</span>
                                   <span className="prev-amt">{t('hq.executives.last_q')}: ${(role.cost * 3.8).toLocaleString()}</span>
                                 </div>
                                 {bStat === 1 && (
                                   <div className="budget-actions">
                                     <button className="btn-approve" onClick={(e) => { e.stopPropagation(); handleApproveBudget(entityId, bReq, role.title); }}>{t('common.approve')}</button>
                                     <button className="btn-reject" onClick={(e) => { e.stopPropagation(); handleRejectBudget(entityId, role.title); }}>{t('common.reject')}</button>
                                   </div>
                                 )}
                               </div>
                            );
                          })()}

                          {/* Role Specific Actions */}
                           {role.roleNum === ExecutiveRole.CFO && (
                            <button className="premium-btn primary" style={{ width: '100%', marginTop: '10px' }} onClick={(e) => { e.stopPropagation(); setShowFinanceChild(true); }}>
                              {t('hq.executives.manage_debt')}
                            </button>
                          )}
                          {role.roleNum === ExecutiveRole.CMO && (
                            <button className="premium-btn primary" style={{ width: '100%', marginTop: '10px' }} onClick={(e) => { e.stopPropagation(); setShowMarketingChild(true); }}>
                              {t('hq.executives.launch_pr')}
                            </button>
                          )}
                        </>
                      )}

                      {!isHired && (
                        <div className="exec-stats">
                          <div className="exec-stat-row">
                            <span className="label">{t('hq.signing_bonus')}</span>
                            <span className="value">${(role.cost).toLocaleString()}</span>
                          </div>
                        </div>
                      )}

                      <div className="exec-action" onClick={(e) => e.stopPropagation()}>
                        {isHired ? (
                          <button className="btn-fire" onClick={() => handleFire(role.roleNum)}>{t('hq.fire_executive')}</button>
                        ) : (
                          <button className="btn-hire" onClick={() => handleHire(role)}>{t('hq.hire_candidate')}</button>
                        )}
                       </div>
                      <div className="view-more-hint" onClick={() => setSelectedExec(role)}>{t('common.view_profile')}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'directives' && (
            <div className="tab-pane animate-fadeIn">
              <p className="section-desc">{t('hq.directives.desc')}</p>
              <div className="directives-grid">
                <DirectiveCard id="quality" title={t('hq.directives.quality_focus')} desc={t('hq.directives.quality_desc')} icon="💎" active={activeDirective === 'quality'} onSelect={() => handleDirectiveSelect('quality')} t={t} />
                <DirectiveCard id="aggression" title={t('hq.directives.aggression_focus')} desc={t('hq.directives.aggression_desc')} icon="🔥" active={activeDirective === 'aggression'} onSelect={() => handleDirectiveSelect('aggression')} t={t} />
                <DirectiveCard id="efficiency" title={t('hq.directives.efficiency_focus')} desc={t('hq.directives.efficiency_desc')} icon="⚙️" active={activeDirective === 'efficiency'} onSelect={() => handleDirectiveSelect('efficiency')} t={t} />
              </div>
            </div>
          )}

          {activeTab === 'policies' && (
            <div className="tab-pane animate-fadeIn">
              <div className="policies-grid">
                <PolicyCard title={t('hq.policies.training_program')} desc={t('hq.policies.training_desc')} cost="$1.0M" icon="🎓" active={(activePolicies & 1) === 1} onToggle={() => handlePolicyToggle(1)} t={t} />
                <PolicyCard title={t('hq.policies.automation')} desc={t('hq.policies.automation_desc')} cost="$2.5M" icon="🤖" active={(activePolicies & 2) === 2} onToggle={() => handlePolicyToggle(2)} t={t} />
                <PolicyCard title={t('hq.policies.benefits')} desc={t('hq.policies.benefits_desc')} cost="$0.5M" icon="🏖️" active={(activePolicies & 4) === 4} onToggle={() => handlePolicyToggle(4)} t={t} />
              </div>
            </div>
          )}

          {activeTab === 'workforce' && (
            <div className="tab-pane animate-fadeIn">
              {/* Existing Workforce Code */}
              <div className="workforce-governance-layout">
                <div className="workforce-metrics-sidebar">
                   <div className="glass-card stat-panel highlight-blue">
                    <label>{t('hq.org.total_employees')}</label>
                    <div className="val">{workforceMetrics.totals.employees.toLocaleString()}</div>
                    <div className="stat-footer">{t('hq.workforce.active_workforce')}</div>
                  </div>
                   <div className="glass-card stat-panel highlight-red">
                    <label>{t('hq.workforce.salary_expense')}</label>
                    <div className="val">-${(workforceMetrics.totals.salary / 100).toLocaleString()}</div>
                    <div className="stat-footer">{t('hq.workforce.monthly_payroll')}</div>
                  </div>
                   <div className="glass-card stat-panel highlight-green">
                    <label>{t('hq.workforce.global_reach')}</label>
                    <div className="val">{workforceMetrics.activeNodes} {t('hq.org.cities').toLowerCase()}</div>
                    <div className="stat-footer">{t('hq.org.across_regions', { count: workforceMetrics.activeNodes })}</div>
                  </div>
                </div>

                <div className="workforce-main-content">
                  <div className="glass-card charts-grid-premium">
                    <div className="chart-item">
                      <h3 className="section-title-premium">{t('hq.org.department_split')}</h3>
                      <div style={{ height: '240px' }}>
                        <ResponsiveContainer>
                          <PieChart>
                            <Pie 
                              data={workforceMetrics.pieData} 
                              innerRadius={60} 
                              outerRadius={80} 
                              paddingAngle={5} 
                              dataKey="value"
                              stroke="none"
                            >
                              {workforceMetrics.pieData.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                            </Pie>
                            <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} />
                            <Legend verticalAlign="bottom" height={36} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="chart-item">
                      <h3 className="section-title-premium">{t('hq.workforce.morale_breakdown')}</h3>
                      <div style={{ height: '240px' }}>
                        <ResponsiveContainer>
                          <BarChart data={workforceMetrics.barData} margin={{ top: 20, right: 30, left: -20, bottom: 0 }}>
                            <defs>
                              <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                                <stop offset="95%" stopColor="#34d399" stopOpacity={0.2}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                            <XAxis dataKey="name" fontSize={10} stroke="#94a3b8" axisLine={false} tickLine={false} />
                            <YAxis domain={[0, 100]} fontSize={10} stroke="#94a3b8" axisLine={false} tickLine={false} />
                            <Tooltip cursor={{fill: 'rgba(255,255,255,0.05)'}} contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} />
                            <Bar dataKey="morale" fill="url(#barGrad)" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}


          {activeTab === 'finance_market' && (
            <div className="tab-pane animate-fadeIn">
              <div className="finance-market-layout">
                <div className="glass-card stock-ticker-card">
                   <div className="ticker-header">
                      <div className="symbol">MMGL <span className="exchange">NYSE</span></div>
                      <div className="price">$124.50 <span className="change positive">+2.4%</span></div>
                   </div>
                   <div className="mini-chart-placeholder">
                      {/* Placeholder for market cap history chart */}
                      <div className="chart-mockup"></div>
                   </div>
                </div>

                <div className="market-meta-grid">
                   <div className="glass-card meta-box">
                      <label>Market Cap</label>
                      <div className="val">${(boardData.marketCap / 1000000).toFixed(1)}M</div>
                   </div>
                   <div className="glass-card meta-box">
                      <label>P/E Ratio</label>
                      <div className="val">{boardData.peRatio.toFixed(1)}x</div>
                   </div>
                   <div className="glass-card meta-box">
                      <label>Div. Yield</label>
                      <div className="val">{(boardData.dividendBps / 100).toFixed(1)}%</div>
                   </div>
                   <div className="glass-card meta-box">
                      <label>Volatility</label>
                      <div className="val">Medium</div>
                   </div>
                </div>

                 <div className="investor-actions glass-card">
                    <h3 className="section-title-premium">{t('hq.tabs.investor_relations')}</h3>
                    <div className="action-row">
                       <button className="btn-action-premium" onClick={() => setShowFinanceChild(true)}>{t('hq.executives.issue_bonds')}</button>
                       <button className="btn-action-premium" onClick={() => window.dispatchEvent(new CustomEvent('notification', { detail: { message: t('notifications.earnings_scheduled'), type: 'info' } }))}>{t('hq.executives.schedule_earnings')}</button>
                       <button className="btn-action-premium" onClick={() => window.dispatchEvent(new CustomEvent('notification', { detail: { message: t('notifications.buyback_approval_req'), type: 'warning' } }))}>{t('hq.executives.stock_buyback')}</button>
                    </div>
                 </div>
              </div>
            </div>
          )}

        </div>
        
        {selectedExec && (
          <div className="exec-dossier-overlay animate-fadeIn" onClick={() => setSelectedExec(null)}>
            <div className="exec-dossier-modal glass-card" onClick={(e) => e.stopPropagation()}>
              <div className="dossier-header-compact">
                 <button className="close-dossier" onClick={() => setSelectedExec(null)}>✕</button>
              </div>
              
              <div className="dossier-body">
                <div className="dossier-layout-split">
                  <div className="dossier-left-sidebar">
                    <div className="dossier-photo-frame">
                      <img src={selectedExec.avatar} alt="Profile" />
                    </div>
                    <div className="dossier-primary-id">
                        <h2 className="dossier-name-text">
                          {selectedExec.roleNum === 0 
                            ? (world.playerProfile?.name || "Sarah Janssen") 
                            : ((selectedExec as any).name || (selectedExec as any).title)}
                        </h2>
                      <h3 className="dossier-role-text">{selectedExec.desc}</h3>
                    </div>
                                        <div className="dossier-info-block">
                       <h4 className="block-label">{t('hq.executives.focus')}</h4>
                       <p>{selectedExec.bio.exp}</p>
                     </div>

                     <div className="dossier-info-block">
                       <h4 className="block-label">{t('hq.executives.personal')}</h4>
                       <p><strong>{t('hq.executives.born')}:</strong> {selectedExec.bio.birth}</p>
                       <p><strong>{t('hq.executives.edu')}:</strong> {selectedExec.bio.edu}</p>
                     </div>
                  </div>

                  <div className="dossier-right-content">
                     <div className="dossier-content-section">
                       <h4 className="block-label">{t('hq.executives.career_history')}</h4>
                      <div className="career-history-list">
                        {selectedExec.bio.career?.map((item: string, i: number) => (
                          <div key={i} className="history-item">
                            <span className="history-dot"></span>
                            <span className="history-text">{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                     <div className="dossier-content-section">
                       <h4 className="block-label">{t('hq.executives.professional_index')}</h4>
                      <div className="professional-stats-grid">
                         <div className="index-box">
                           <label>{t('hq.executives.leadership')}</label>
                           <div className="index-track"><div className="index-fill" style={{ width: '88%', background: 'linear-gradient(90deg, #3b82f6, #60a5fa)' }}></div></div>
                         </div>
                         <div className="index-box">
                           <label>{t('hq.executives.strategy_profile')}</label>
                           <div className="index-track"><div className="index-fill" style={{ width: '92%', background: 'linear-gradient(90deg, #10b981, #34d399)' }}></div></div>
                         </div>
                      </div>
                    </div>
                                        <div className="dossier-content-section">
                       <h4 className="block-label">{t('hq.executives.memberships')}</h4>
                       <p className="membership-text">{selectedExec.bio.membership}</p>
                     </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Sub-Panel Overlay System */}
      {(showFinanceChild || showMarketingChild || recruitmentRole) && (
        <div className="hq-subpanel-overlay animate-fadeIn">
          {showFinanceChild && (
             <FinancialDashboard world={world} onClose={() => setShowFinanceChild(false)} />
          )}
          {showMarketingChild && (
             <MarketingDashboard world={world} onClose={() => setShowMarketingChild(false)} />
          )}
          {recruitmentRole && (
             <RecruitmentDashboard 
                world={world} 
                roleData={recruitmentRole} 
                onClose={() => setRecruitmentRole(null)} 
                onHire={() => {
                   setRecruitmentRole(null);
                   if (onUpdate) onUpdate();
                }} 
             />
          )}
        </div>
      )}
    </div>
  );
}

function DirectiveCard({ title, desc, icon, active, onSelect, t }: any) {
  return (
    <div className={`directive-card ${active ? 'active' : ''}`} style={{ cursor: 'pointer' }} onClick={onSelect}>
      <div className="directive-icon" style={{ fontSize: '2rem', marginBottom: '12px' }}>{icon}</div>
      <div className="directive-info">
        <h3 style={{ margin: '0 0 8px 0' }}>{title}</h3>
        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-secondary)', lineHeight: '1.4' }}>{desc}</p>
      </div>
      {active && <div className="active-badge" style={{ marginTop: '12px', color: '#10b981', fontWeight: 'bold', fontSize: '0.8rem' }}>● {t('hq.directives.active')}</div>}
    </div>
  );
}

function PolicyCard({ title, desc, cost, icon, active, onToggle, t }: any) {
  return (
    <div className={`policy-card ${active ? 'active' : ''}`} style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontSize: '2rem', marginBottom: '16px' }}>{icon}</div>
      <h3 style={{ margin: '0 0 8px 0' }}>{title}</h3>
      <p style={{ margin: '0 0 16px 0', fontSize: '0.85rem', color: 'var(--color-text-secondary)', flex: 1 }}>{desc}</p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
        <span style={{ fontSize: '0.9rem', fontWeight: 'bold' }}>{cost}</span>
        <button className={`btn-policy ${active ? 'active' : ''}`} onClick={onToggle}>
          {active ? t('hq.policies.active') : t('hq.policies.activate')}
        </button>
      </div>
    </div>
  );
}
