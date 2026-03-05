import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { GameWorld } from '../../core/ecs/world';
import { JobCandidate, CharacterTrait, Executive, Company, DepartmentBudget } from '../../core/ecs/components';
import { defineQuery, addEntity, addComponent, removeEntity } from 'bitecs';
import './HQDashboard.css';

interface RecruitmentDashboardProps {
  world: GameWorld;
  roleData: any; // e.g. the specific ROLES[x] object from HQDashboard
  onClose: () => void;
  onHire: () => void;
}

// 3 Interview Questions that map to detecting specific traits
const getInterviewQuestions = (t: any) => [
  { id: 'q1', text: t('hq.recruitment.questions.q1'), detects: 'greed' },
  { id: 'q2', text: t('hq.recruitment.questions.q2'), detects: 'loyalty' },
  { id: 'q3', text: t('hq.recruitment.questions.q3'), detects: 'workEthic' },
];

export function RecruitmentDashboard({ world, roleData, onClose, onHire }: RecruitmentDashboardProps) {
  const { t } = useTranslation();
  const INTERVIEW_QUESTIONS = getInterviewQuestions(t);
  
  // 1) Query all available candidates for this specific role
  const candidateQuery = defineQuery([JobCandidate, CharacterTrait]);
  
  const candidates = useMemo(() => {
    const all = candidateQuery(world.ecsWorld);
    return all.filter(id => JobCandidate.roleAppliedFor[id] === roleData.roleNum).map(id => {
      
      const pName = world.hiringSystem?.jobCandidateNames[JobCandidate.firstNameIdx[id]];
      const univ = world.hiringSystem?.jobCandidateUniversities[JobCandidate.universityIdx[id]];
      const pastComp = world.hiringSystem?.jobCandidateCompanies[JobCandidate.pastCompanyIdx[id]];
      
      return {
        id,
        name: pName || t('common.applicant', 'Applicant'),
        university: univ || t('common.state_univ', 'State University'),
        pastCompany: pastComp || t('common.unknown_corp', 'Unknown Corp'),
        salaryExpectation: JobCandidate.expectedSalary[id],
        mfg: JobCandidate.expertiseManufacturing[id],
        ret: JobCandidate.expertiseRetailing[id],
        rnd: JobCandidate.expertiseRD[id],
        mkt: JobCandidate.expertiseMarketing[id],
        // Hidden Traits
        ambition: CharacterTrait.ambition[id],
        loyalty: CharacterTrait.loyalty[id],
        greed: CharacterTrait.greed[id],
        workEthic: CharacterTrait.workEthic[id],
      };
    });
  }, [world, roleData.roleNum]);

  const [selectedCandidate, setSelectedCandidate] = useState<any>(candidates.length > 0 ? candidates[0] : null);
  const [questionsRemaining, setQuestionsRemaining] = useState(3);
  
  // Track which hidden traits have been revealed for the specific candidate
  const [revealedTraits, setRevealedTraits] = useState<Record<string, Record<string, boolean>>>({});

  const handleAskQuestion = (traitKey: string) => {
    if (questionsRemaining <= 0 || !selectedCandidate) return;
    
    setQuestionsRemaining(prev => prev - 1);
    
    // Reveal the trait for this specific candidate
    setRevealedTraits(prev => ({
      ...prev,
      [selectedCandidate.id]: {
        ...(prev[selectedCandidate.id] || {}),
        [traitKey]: true,
      }
    }));
  };

  const offerJob = () => {
    if (!selectedCandidate) return;
    
    // Deduct hiring bonus (cash cost)
    if (world.cash < selectedCandidate.salaryExpectation * 10) {
       window.dispatchEvent(new CustomEvent('notification', { detail: { message: t('finance.insufficient_funds'), type: 'error' } }));
       return;
    }
    
    world.cash -= selectedCandidate.salaryExpectation * 10;
    
    // Create the Executive Entity
    const execId = addEntity(world.ecsWorld);
    addComponent(world.ecsWorld, Executive, execId);
    addComponent(world.ecsWorld, Company, execId);
    Company.companyId[execId] = world.playerEntityId;
    Executive.role[execId] = roleData.roleNum;
    Executive.expertiseManufacturing[execId] = selectedCandidate.mfg;
    Executive.expertiseRetailing[execId] = selectedCandidate.ret;
    Executive.expertiseRD[execId] = selectedCandidate.rnd;
    Executive.expertiseMarketing[execId] = selectedCandidate.mkt;
    Executive.salary[execId] = selectedCandidate.salaryExpectation * 100; // Monthly
    Executive.loyalty[execId] = selectedCandidate.loyalty; // Seed starting loyalty!
    
    // Also attach their traits so they persist!
    addComponent(world.ecsWorld, CharacterTrait, execId);
    CharacterTrait.ambition[execId] = selectedCandidate.ambition;
    CharacterTrait.loyalty[execId] = selectedCandidate.loyalty;
    CharacterTrait.greed[execId] = selectedCandidate.greed;
    CharacterTrait.workEthic[execId] = selectedCandidate.workEthic;
    
    // Provide budget allocation component
    addComponent(world.ecsWorld, DepartmentBudget, execId);
    DepartmentBudget.role[execId] = roleData.roleNum;
    DepartmentBudget.companyId[execId] = world.playerEntityId;
    DepartmentBudget.status[execId] = 1; 
    DepartmentBudget.requestedBudget[execId] = selectedCandidate.salaryExpectation * 500;
    DepartmentBudget.approvedBudget[execId] = 0;
    DepartmentBudget.spentBudget[execId] = 0;
    DepartmentBudget.performanceKpi[execId] = selectedCandidate.workEthic; 
    
    // Remove the candidate from the pool
    removeEntity(world.ecsWorld, selectedCandidate.id);
    
    window.dispatchEvent(new CustomEvent('notification', { detail: { message: t('hq.hired_success', { title: roleData.title }), type: 'success' } }));
    onHire(); // Trigger refresh in parent
    onClose();
  };

  return (
    <div className="hq-dashboard-overlay" onClick={onClose}>
      <div className="hq-dashboard recruitment-modal" onClick={e => e.stopPropagation()} style={{ height: '700px', width: '1000px', display: 'flex' }}>
        
        {/* LEFT PANE: Candidates List */}
        <div style={{ width: '300px', borderRight: '1px solid rgba(255,255,255,0.1)', background: 'rgba(15, 23, 42, 0.9)', display: 'flex', flexDirection: 'column' }}>
          <div className="hq-header-custom" style={{ padding: '20px' }}>
            <h3 style={{ margin: 0 }}>{t('hq.recruitment.applicants')}: {roleData.title}</h3>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
            {candidates.map(c => (
              <div 
                key={c.id} 
                className={`exec-mini-item ${selectedCandidate?.id === c.id ? 'hired' : ''}`}
                style={{ cursor: 'pointer', marginBottom: '8px', border: selectedCandidate?.id === c.id ? '1px solid #3b82f6' : '1px solid transparent' }}
                onClick={() => setSelectedCandidate(c)}
              >
                <div style={{ width: '36px', height: '36px', background: '#334155', borderRadius: '50%', textAlign: 'center', lineHeight: '36px', fontWeight: 'bold' }}>
                  {c.name.charAt(0)}
                </div>
                <div>
                  <div className="mini-role" style={{ fontSize: '0.9rem' }}>{c.name}</div>
                  <div className="mini-status">Ex-{c.pastCompany}</div>
                </div>
              </div>
            ))}
            {candidates.length === 0 && (
              <div style={{ padding: '20px', color: '#94a3b8', textAlign: 'center', fontSize: '0.85rem' }}>
                {t('hq.recruitment.no_applicants')}
              </div>
            )}
          </div>
        </div>
        
        {/* RIGHT PANE: Selected Candidate Details & Interview */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#0f172a' }}>
          
          <div style={{ padding: '20px', borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2>{t('hq.recruitment.candidate_dossier')}</h2>
            <button className="premium-icon-btn close-btn" onClick={onClose}>✕</button>
          </div>
          
          {selectedCandidate ? (
            <div style={{ padding: '30px', flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              <div className="ceo-main-card glass-card" style={{ padding: '20px', gap: '20px' }}>
                <div style={{ width: '80px', height: '80px', background: '#3b82f6', borderRadius: '50%', textAlign: 'center', lineHeight: '80px', fontSize: '2rem', fontWeight: 'bold' }}>
                   {selectedCandidate.name.charAt(0)}
                </div>
                <div>
                   <h2 className="ceo-name" style={{ fontSize: '1.8rem' }}>{selectedCandidate.name}</h2>
                   <div className="ceo-title" style={{ marginTop: '4px' }}>{t('hq.recruitment.expected_salary')}: ${selectedCandidate.salaryExpectation.toLocaleString()}/{t('finance.mo')}</div>
                   <div className="ceo-badge" style={{ marginTop: '8px', background: 'rgba(255,255,255,0.1)' }}>{selectedCandidate.university}</div>
                </div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <div className="glass-card" style={{ padding: '20px' }}>
                   <h4 className="label-dim">{t('hq.recruitment.expertise_public')}</h4>
                   <div className="dossier-stats-grid" style={{ paddingTop: '10px', borderTop: 'none', gridTemplateColumns: '1fr' }}>
                      <div className="skill-box">
                         <label>{t('hq.recruitment.skills.mfg')}</label>
                        <div className="skill-bar-bg"><div className="skill-bar-fill" style={{ width: `${selectedCandidate.mfg}%`, background: '#3b82f6' }}></div></div>
                      </div>
                      <div className="skill-box">
                         <label>{t('hq.recruitment.skills.ret')}</label>
                        <div className="skill-bar-bg"><div className="skill-bar-fill" style={{ width: `${selectedCandidate.ret}%`, background: '#10b981' }}></div></div>
                      </div>
                      <div className="skill-box">
                         <label>{t('hq.recruitment.skills.rnd')}</label>
                        <div className="skill-bar-bg"><div className="skill-bar-fill" style={{ width: `${selectedCandidate.rnd}%`, background: '#8b5cf6' }}></div></div>
                      </div>
                      <div className="skill-box">
                         <label>{t('hq.recruitment.skills.mkt')}</label>
                        <div className="skill-bar-bg"><div className="skill-bar-fill" style={{ width: `${selectedCandidate.mkt}%`, background: '#f59e0b' }}></div></div>
                      </div>
                   </div>
                </div>
                
                <div className="glass-card" style={{ padding: '20px', background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.1), rgba(15, 23, 42, 0.8))', border: '1px solid rgba(139, 92, 246, 0.3)' }}>
                   <h4 className="label-dim" style={{ color: '#c4b5fd' }}>{t('hq.recruitment.psychological_profile')}</h4>
                   <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '16px' }}>
                      {t('hq.recruitment.interview_intro', { count: questionsRemaining })}
                   </p>
                   
                   <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {['ambition', 'loyalty', 'greed', 'workEthic'].map((trait) => {
                         const isRevealed = revealedTraits[selectedCandidate.id]?.[trait];
                         const val = selectedCandidate[trait];
                         let color = '#94a3b8';
                         if (val > 80) color = trait === 'greed' ? '#ef4444' : '#10b981';
                         else if (val < 40) color = trait === 'greed' ? '#10b981' : '#ef4444';
                         
                         return (
                            <div key={trait} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.2)', padding: '8px 12px', borderRadius: '6px' }}>
                                <span style={{ textTransform: 'capitalize', fontSize: '0.85rem', fontWeight: 600 }}>{t(`hq.recruitment.traits.${trait}`)}</span>
                               <span style={{ fontWeight: 'bold', color: isRevealed ? color : '#475569', fontFamily: 'monospace' }}>
                                  {isRevealed ? val : '???'}
                               </span>
                            </div>
                         );
                      })}
                   </div>
                </div>
              </div>
              
              <div className="glass-card" style={{ padding: '20px' }}>
                  <h4 className="label-dim">{t('hq.recruitment.interview_questions')}</h4>
                 <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
                    {INTERVIEW_QUESTIONS.map(q => {
                       const alreadyAsked = revealedTraits[selectedCandidate.id]?.[q.detects];
                       return (
                          <button 
                            key={q.id}
                            disabled={alreadyAsked || questionsRemaining <= 0}
                            onClick={() => handleAskQuestion(q.detects)}
                            style={{ 
                               textAlign: 'left', 
                               padding: '12px', 
                               background: alreadyAsked ? 'rgba(16, 185, 129, 0.1)' : 'rgba(255,255,255,0.05)', 
                               border: alreadyAsked ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(255,255,255,0.1)',
                               borderRadius: '8px', 
                               color: alreadyAsked ? '#10b981' : (questionsRemaining <= 0 ? '#475569' : '#fff'),
                               cursor: (alreadyAsked || questionsRemaining <= 0) ? 'not-allowed' : 'pointer'
                            }}
                          >
                             <div style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '4px' }}>
                                "{q.text}"
                             </div>
                             <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: '#64748b' }}>
                                {alreadyAsked ? `${t('common.detection')}: ${t(`hq.recruitment.traits.${q.detects}`)} ${t('common.revealed')}` : `${t('common.reveals')}: ${t(`hq.recruitment.traits.${q.detects}`)}`}
                             </div>
                          </button>
                       )
                    })}
                 </div>
              </div>
              
              <div style={{ marginTop: 'auto', paddingTop: '20px', borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                 <div style={{ marginRight: 'auto', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                     <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{t('hq.recruitment.signing_bonus_req')}</span>
                     <span style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#ef4444' }}>${(selectedCandidate.salaryExpectation * 10).toLocaleString()}</span>
                 </div>
                  <button className="btn-reject" onClick={onClose} style={{ padding: '12px 24px' }}>{t('common.abort')}</button>
                  <button className="btn-approve" onClick={offerJob} style={{ padding: '12px 24px', fontSize: '1rem' }}>{t('hq.recruitment.extend_offer')}</button>
              </div>

            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: '#64748b' }}>
               {t('hq.recruitment.select_candidate')}
            </div>
          )}
          
        </div>
      </div>
    </div>
  );
}
