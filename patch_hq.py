import re

with open('src/ui/components/HQDashboard.tsx', 'r') as f:
    content = f.read()

# 1. Update imports
content = content.replace(
    'import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from \'recharts\';',
    'import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend, RadarChart, Radar, PolarGrid, PolarAngleAxis } from \'recharts\';'
)

# 2. Update MgmtTab
content = content.replace(
    "type MgmtTab = 'executives' | 'policies' | 'directives' | 'workforce';",
    "type MgmtTab = 'overview' | 'executives' | 'policies' | 'directives' | 'workforce';"
)
content = content.replace(
    "const [activeTab, setActiveTab] = useState<MgmtTab>('executives');",
    "const [activeTab, setActiveTab] = useState<MgmtTab>('overview');"
)

# 3. Add employee metrics computation
metrics_code = """
  // Workforce overview metrics
  const realEmployeeMetrics = useMemo(() => {
    if (!world) return { morale: 0, trainingLevel: 0, productivity: 0, turnoverRate: 0, satisfaction: 0, skillLevel: 0, headcount: 0 };
    const hrQuery = defineQuery([HumanResources, Building]);
    const entities = hrQuery(world.ecsWorld);
    let totalMorale = 0, totalTraining = 0, totalHeadcount = 0;
    entities.forEach(id => {
      if (Company.companyId[id] !== playerCompanyId) return;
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
  }, [world, world.tick, playerCompanyId]);

  const employeeRadarData = [
    { subject: t('stats.morale'), A: realEmployeeMetrics.morale },
    { subject: t('stats.training'), A: realEmployeeMetrics.trainingLevel },
    { subject: t('stats.productivity'), A: realEmployeeMetrics.productivity },
    { subject: t('stats.retention'), A: 100 - realEmployeeMetrics.turnoverRate },
    { subject: t('stats.happiness'), A: realEmployeeMetrics.satisfaction },
    { subject: t('stats.skills'), A: realEmployeeMetrics.skillLevel },
  ];

  const buildingsCount = Array.from(world.dataStore.buildings.values()).filter(b => b.ownerId === playerCompanyId).length;
  const productsCount = Array.from(world.dataStore.products.values()).filter(p => p.companyId === playerCompanyId).length;

"""

content = content.replace(
    "const [activePolicies, setActivePolicies] = useState<number>(() => {",
    metrics_code + "\n  const [activePolicies, setActivePolicies] = useState<number>(() => {"
)

# 4. Add the buttons to the UI
tabs_ui_old = """        <div className="hq-tabs-container">
          <button className={`hq-tab ${activeTab === 'executives' ? 'active' : ''}`} onClick={() => setActiveTab('executives')}>
            {t('hq.tabs.executives')}
          </button>"""

tabs_ui_new = """        <div className="hq-tabs-container">
          <button className={`hq-tab ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>
            {t('menu.overview')}
          </button>
          <button className={`hq-tab ${activeTab === 'executives' ? 'active' : ''}`} onClick={() => setActiveTab('executives')}>
            {t('hq.tabs.executives')}
          </button>"""

content = content.replace(tabs_ui_old, tabs_ui_new)

# 5. Add the overview tab pane
overview_pane = """
          {activeTab === 'overview' && (
            <div className="tab-pane animate-fadeIn overview-pane">
              <div className="quick-summary glass-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
                <div className="summary-item" style={{ padding: '20px', textAlign: 'center' }}>
                  <span className="label" style={{ display: 'block', color: 'var(--color-text-secondary)', marginBottom: '8px', textTransform: 'uppercase', fontSize: '0.85rem', letterSpacing: '0.1em' }}>{t('menu.buildings')}</span>
                  <span className="value" style={{ display: 'block', color: 'var(--color-primary)', fontSize: '2rem', fontFamily: 'var(--font-mono)' }}>{buildingsCount.toLocaleString()}</span>
                </div>
                <div className="summary-item" style={{ padding: '20px', textAlign: 'center' }}>
                  <span className="label" style={{ display: 'block', color: 'var(--color-text-secondary)', marginBottom: '8px', textTransform: 'uppercase', fontSize: '0.85rem', letterSpacing: '0.1em' }}>{t('menu.products')}</span>
                  <span className="value" style={{ display: 'block', color: 'var(--color-primary)', fontSize: '2rem', fontFamily: 'var(--font-mono)' }}>{productsCount.toLocaleString()}</span>
                </div>
                <div className="summary-item" style={{ padding: '20px', textAlign: 'center' }}>
                  <span className="label" style={{ display: 'block', color: 'var(--color-text-secondary)', marginBottom: '8px', textTransform: 'uppercase', fontSize: '0.85rem', letterSpacing: '0.1em' }}>{t('stats.employees')}</span>
                  <span className="value" style={{ display: 'block', color: 'var(--color-primary)', fontSize: '2rem', fontFamily: 'var(--font-mono)' }}>{realEmployeeMetrics.headcount.toLocaleString()}</span>
                </div>
              </div>
              
              <div className="radar-container glass-card" style={{ height: '320px', padding: '24px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                <ResponsiveContainer width={400} height="100%">
                  <RadarChart data={employeeRadarData} outerRadius={110}>
                    <PolarGrid stroke="rgba(255,255,255,0.15)" strokeWidth={1} />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#ffffff', fontSize: 13, fontFamily: 'var(--font-sans)', letterSpacing: '0.05em' }} />
                    <Radar name="Metrics" dataKey="A" stroke="#FF3366" strokeWidth={3} fill="#FF3366" fillOpacity={0.25} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
"""

content = content.replace(
    '<div className="hq-content">',
    '<div className="hq-content">' + overview_pane
)

with open('src/ui/components/HQDashboard.tsx', 'w') as f:
    f.write(content)

