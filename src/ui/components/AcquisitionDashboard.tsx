import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { defineQuery } from 'bitecs';
import { GameWorld } from '../../core/ecs/world';
import { Company, Finances, AIController, Stock, Building } from '../../core/ecs/components';
import { calculateValuation, ValuationReport, createAcquisitionOffer } from '../../core/ecs/systems/AcquisitionSystem';
import './AcquisitionDashboard.css';

interface AcquisitionDashboardProps {
  world: GameWorld;
  onClose: () => void;
}

type AcqTab = 'targets' | 'valuation' | 'pending' | 'history';

export function AcquisitionDashboard({ world, onClose }: AcquisitionDashboardProps) {
  useTranslation();
  const [activeTab, setActiveTab] = useState<AcqTab>('targets');
  const [selectedTarget, setSelectedTarget] = useState<number | null>(null);
  const [offerPremium, setOfferPremium] = useState<number>(20); // % above fair value
  const [offerType, setOfferType] = useState<'friendly' | 'hostile'>('friendly');

  const playerCompanyId = world.playerEntityId;

  // Gather all acquirable companies
  const targets = useMemo(() => {
    const compQuery = defineQuery([Company, Finances, Stock]);
    const entities = compQuery(world.ecsWorld);

    return entities
      .filter(eid => {
        if (eid === playerCompanyId) return false;
        if (Company.companyId[eid] !== eid) return false; // Only root entities
        if (Stock.sharesOutstanding[eid] <= 0) return false; // Already dissolved
        return true;
      })
      .map(eid => {
        const compData = world.dataStore.getCompany(eid);
        const isAI = defineQuery([AIController])(world.ecsWorld).includes(eid);
        
        // Quick valuation
        const marketCap = Company.marketCap[eid] || 0;
        const cash = Finances.cash[eid] || 0;
        const debt = Finances.debt[eid] || 0;
        const revenue = Company.revenueLastMonth[eid] || 0;
        const profit = Company.netIncomeLastMonth[eid] || 0;
        const reputation = Company.reputation[eid] || 0;
        const sharePrice = Stock.sharePrice[eid] || 0;

        // Count buildings
        const buildingQuery = defineQuery([Building, Company]);
        const buildingCount = buildingQuery(world.ecsWorld)
          .filter(bid => Company.companyId[bid] === eid).length;

        return {
          entityId: eid,
          name: compData?.name || `Company #${eid}`,
          symbol: compData?.symbol || '???',
          isAI,
          marketCap,
          cash,
          debt,
          revenue,
          profit,
          reputation,
          sharePrice,
          buildingCount,
          color: compData?.color || '#6366f1',
        };
      })
      .sort((a, b) => b.marketCap - a.marketCap);
  }, [world, world.tick]);

  // Detailed valuation for selected target
  const valuation: ValuationReport | null = useMemo(() => {
    if (selectedTarget === null) return null;
    return calculateValuation(world, selectedTarget);
  }, [selectedTarget, world.tick]);

  const offerPrice = valuation 
    ? Math.floor(valuation.fairValue * (1 + offerPremium / 100)) 
    : 0;

  // Calculate ownership
  const ownedShares = useMemo(() => {
    if (!selectedTarget) return 0;
    const portfolioItem = world.portfolio.find(p => p.entityId === selectedTarget);
    return portfolioItem ? portfolioItem.shares : 0;
  }, [world, selectedTarget, world.tick]);

  const ownershipPercentage = useMemo(() => {
    if (!selectedTarget) return 0;
    const totalShares = Stock.sharesOutstanding[selectedTarget] || 1;
    return (ownedShares / totalShares) * 100;
  }, [ownedShares, selectedTarget, world.tick]);
  
  const isMajorityOwner = ownershipPercentage > 50;
  
  // Adjust cost if they already own shares
  const finalCostToPlayer = isMajorityOwner ? Math.floor(offerPrice * (1 - (ownershipPercentage / 100))) : offerPrice;

  const playerCash = Finances.cash[playerCompanyId] || 0;
  const canAfford = finalCostToPlayer <= playerCash * 2; // Allow leveraged buyout

  const handleMakeOffer = () => {
    if (!selectedTarget || !canAfford) return;
    const result = createAcquisitionOffer(world, playerCompanyId, selectedTarget, offerPrice, offerType);
    if (result) {
      setActiveTab('pending');
      setSelectedTarget(null);
    }
  };

  const formatMoney = (cents: number) => {
    const dollars = cents / 100;
    if (Math.abs(dollars) >= 1e9) return `$${(dollars / 1e9).toFixed(2)}B`;
    if (Math.abs(dollars) >= 1e6) return `$${(dollars / 1e6).toFixed(2)}M`;
    if (Math.abs(dollars) >= 1e3) return `$${(dollars / 1e3).toFixed(0)}K`;
    return `$${dollars.toFixed(0)}`;
  };

  return (
    <div className="acq-overlay">
      <div className="acq-dashboard">
        {/* Header */}
        <header className="acq-header">
          <div className="acq-header-left">
            <div className="acq-logo">
              <span className="acq-logo-icon">🏛️</span>
              <div>
                <h1>Mergers & Acquisitions</h1>
                <p>Corporate Development Division</p>
              </div>
            </div>
          </div>
          <div className="acq-header-right">
            <div className="acq-war-chest">
              <span className="wc-label">War Chest</span>
              <span className="wc-value">{formatMoney(playerCash)}</span>
            </div>
            <button className="acq-close-btn" onClick={onClose}>×</button>
          </div>
        </header>

        {/* Tab Bar */}
        <nav className="acq-tabs">
          <button className={`acq-tab ${activeTab === 'targets' ? 'active' : ''}`} onClick={() => setActiveTab('targets')}>
            <span>🎯</span> Hedef Şirketler
          </button>
          <button className={`acq-tab ${activeTab === 'valuation' ? 'active' : ''}`} onClick={() => setActiveTab('valuation')} disabled={!selectedTarget}>
            <span>📊</span> Değerleme Raporu
          </button>
          <button className={`acq-tab ${activeTab === 'pending' ? 'active' : ''}`} onClick={() => setActiveTab('pending')}>
            <span>⏳</span> Bekleyen Teklifler
            {world.pendingAcquisitions.filter(a => a.status === 'pending').length > 0 && (
              <span className="tab-badge">{world.pendingAcquisitions.filter(a => a.status === 'pending').length}</span>
            )}
          </button>
          <button className={`acq-tab ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>
            <span>📋</span> Geçmiş İşlemler
          </button>
        </nav>

        {/* Content */}
        <main className="acq-content">
          {/* TARGETS TAB */}
          {activeTab === 'targets' && (
            <div className="targets-grid">
              {targets.length === 0 ? (
                <div className="empty-state">
                  <span style={{fontSize: '3rem'}}>🏢</span>
                  <p>Piyasada satın alınabilecek şirket bulunamadı.</p>
                </div>
              ) : (
                targets.map(target => (
                  <div 
                    key={target.entityId} 
                    className={`target-card ${selectedTarget === target.entityId ? 'selected' : ''}`}
                    onClick={() => {
                      setSelectedTarget(target.entityId);
                      setActiveTab('valuation');
                    }}
                  >
                    <div className="target-header">
                      <div className="target-avatar" style={{background: target.color}}>
                        {target.symbol.slice(0, 2)}
                      </div>
                      <div className="target-identity">
                        <h3>{target.name}</h3>
                        <span className="target-ticker">{target.symbol}</span>
                        {target.isAI && <span className="ai-badge">AI</span>}
                      </div>
                    </div>

                    <div className="target-metrics">
                      <div className="t-metric">
                        <span className="t-label">Piyasa Değeri</span>
                        <span className="t-value">{formatMoney(target.marketCap)}</span>
                      </div>
                      <div className="t-metric">
                        <span className="t-label">Aylık Gelir</span>
                        <span className="t-value">{formatMoney(target.revenue)}</span>
                      </div>
                      <div className="t-metric">
                        <span className="t-label">Net Kar</span>
                        <span className="t-value" style={{color: target.profit >= 0 ? '#10b981' : '#ef4444'}}>
                          {formatMoney(target.profit)}
                        </span>
                      </div>
                      <div className="t-metric">
                        <span className="t-label">Binalar</span>
                        <span className="t-value">{target.buildingCount}</span>
                      </div>
                    </div>

                    <div className="target-footer">
                      <div className="reputation-bar">
                        <div className="rep-fill" style={{width: `${target.reputation}%`, background: target.reputation > 60 ? '#10b981' : target.reputation > 30 ? '#f59e0b' : '#ef4444'}}></div>
                      </div>
                      <span className="rep-label">İtibar: {target.reputation}/100</span>
                    </div>

                    <button className="analyze-btn">Değerle →</button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* VALUATION TAB */}
          {activeTab === 'valuation' && valuation && selectedTarget && (
            <div className="valuation-panel">
              <div className="val-summary">
                <div className="val-card fair-value">
                  <span className="val-label">Adil Değer (Fair Value)</span>
                  <span className="val-amount">{formatMoney(valuation.fairValue)}</span>
                  <span className={`val-rec rec-${valuation.recommendation}`}>
                    {valuation.recommendation === 'strong_buy' ? '🟢 GÜÇLÜ AL' :
                     valuation.recommendation === 'buy' ? '🔵 AL' :
                     valuation.recommendation === 'hold' ? '🟡 TUT' : '🔴 PAHAL'}
                  </span>
                </div>
                <div className="val-card market-cap">
                  <span className="val-label">Piyasa Değeri</span>
                  <span className="val-amount">{formatMoney(valuation.marketCap)}</span>
                  <span className="val-sub">{valuation.marketCap > valuation.fairValue ? '📈 Overvalued' : '📉 Undervalued'}</span>
                </div>
                <div className="val-card net-assets">
                  <span className="val-label">Net Varlıklar</span>
                  <span className="val-amount">{formatMoney(valuation.netAssets)}</span>
                  <span className="val-sub">Borç Oranı: {(valuation.debtRatio * 100).toFixed(1)}%</span>
                </div>
                <div className="val-card dcf">
                  <span className="val-label">DCF Değeri</span>
                  <span className="val-amount">{formatMoney(valuation.dcfValue)}</span>
                  <span className="val-sub">Marka: {formatMoney(valuation.brandValue)}</span>
                </div>
              </div>

              <div className="val-details-grid">
                <div className="val-detail-card">
                  <h4>🏭 Operasyonel Bilgiler</h4>
                  <div className="detail-rows">
                    <div className="detail-row"><span>Toplam Bina</span><span>{valuation.buildingCount}</span></div>
                    <div className="detail-row"><span>Toplam Personel</span><span>{valuation.totalEmployees.toLocaleString()}</span></div>
                    <div className="detail-row"><span>Aylık Gelir</span><span>{formatMoney(valuation.monthlyRevenue)}</span></div>
                    <div className="detail-row"><span>Aylık Kar</span><span style={{color: valuation.monthlyProfit >= 0 ? '#10b981' : '#ef4444'}}>{formatMoney(valuation.monthlyProfit)}</span></div>
                  </div>
                </div>

                <div className="val-detail-card offer-builder">
                  <h4>💰 Teklif Oluştur</h4>
                  
                  <div className="offer-type-selector">
                    <button 
                      className={`type-btn ${offerType === 'friendly' ? 'active' : ''}`}
                      onClick={() => setOfferType('friendly')}
                    >
                      🤝 Dostane
                    </button>
                    <button 
                      className={`type-btn hostile ${offerType === 'hostile' ? 'active' : ''}`}
                      onClick={() => setOfferType('hostile')}
                    >
                      {isMajorityOwner ? '⚡ Zorunlu Devralma (>%50)' : '⚔️ Düşmanca'}
                    </button>
                  </div>

                  <div className="ownership-status" style={{fontSize: '0.85rem', marginBottom: '15px', padding: '10px', background: isMajorityOwner ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.05)', borderRadius: '6px', borderLeft: isMajorityOwner ? '3px solid #10b981' : '3px solid #64748b'}}>
                    <span>Sizin Payınız: <strong>{ownershipPercentage.toFixed(1)}%</strong></span>
                    {isMajorityOwner && <span style={{display: 'block', color: '#10b981', marginTop: '4px'}}>Düşmanca teklif ile hisselerin çoğunluk gücünü kullanarak Kurul Onayını baypas edebilirsiniz.</span>}
                  </div>

                  <div className="premium-slider">
                    <label>
                      Prim Oranı: <strong style={{color: offerPremium >= 30 ? '#10b981' : offerPremium >= 0 ? '#f59e0b' : '#ef4444'}}>
                        {offerPremium >= 0 ? '+' : ''}{offerPremium}%
                      </strong>
                    </label>
                    <input 
                      type="range" 
                      min={-20} 
                      max={80} 
                      value={offerPremium} 
                      onChange={e => setOfferPremium(Number(e.target.value))}
                      className="slider"
                    />
                    <div className="slider-labels">
                      <span>Düşük Teklif</span>
                      <span>Piyasa</span>
                      <span>Yüksek Prim</span>
                    </div>
                  </div>

                  <div className="offer-summary">
                    <div className="offer-row">
                      <span>Teklif Fiyatı (100%)</span>
                      <span className="offer-price">{formatMoney(offerPrice)}</span>
                    </div>
                    {ownershipPercentage > 0 && (
                      <div className="offer-row" style={{color: '#10b981'}}>
                        <span>Sahip Olunan Pay {ownershipPercentage.toFixed(1)}%</span>
                        <span>-{formatMoney(offerPrice - finalCostToPlayer)}</span>
                      </div>
                    )}
                    <div className="offer-row" style={{fontWeight: 'bold', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '5px', marginTop: '5px'}}>
                      <span>Net Ödenecek</span>
                      <span className="offer-price">{formatMoney(finalCostToPlayer)}</span>
                    </div>
                    <div className="offer-row">
                      <span>Mevcut Nakit</span>
                      <span>{formatMoney(playerCash)}</span>
                    </div>
                    <div className="offer-row">
                      <span>Kalan Nakit (Sonrası)</span>
                      <span style={{color: playerCash - finalCostToPlayer >= 0 ? '#10b981' : '#ef4444'}}>
                        {formatMoney(playerCash - finalCostToPlayer)}
                      </span>
                    </div>
                  </div>

                  <button 
                    className={`make-offer-btn ${!canAfford ? 'disabled' : ''}`}
                    onClick={handleMakeOffer}
                    disabled={!canAfford}
                  >
                    {!canAfford ? '❌ Yetersiz Bütçe' : offerType === 'hostile' && isMajorityOwner ? '⚡ Zorunlu Devralmayı Başlat' : offerType === 'hostile' ? '⚔️ Düşmanca Teklif Gönder' : '🤝 Dostane Teklif Gönder'}
                  </button>

                  {!canAfford && (
                    <p className="afford-warning">Teklif fiyatı, mevcut nakdinizin 2 katını aşıyor. Önce nakit toplamanız veya kredi çekmeniz gerekiyor.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* PENDING TAB */}
          {activeTab === 'pending' && (
            <div className="pending-list">
              <h3 className="section-title">Aktif Teklifler</h3>
              {world.pendingAcquisitions.filter(a => a.status === 'pending').length === 0 ? (
                <div className="empty-state">
                  <span style={{fontSize: '3rem'}}>📭</span>
                  <p>Bekleyen teklif bulunmuyor.</p>
                </div>
              ) : (
                world.pendingAcquisitions.filter(a => a.status === 'pending').map(offer => {
                  const daysLeft = Math.max(0, Math.ceil((offer.expirationTick - world.tick) / 30));
                  return (
                    <div key={offer.id} className="pending-card">
                      <div className="pending-header">
                        <div className="pending-parties">
                          <span className="party buyer">{offer.buyerName}</span>
                          <span className="arrow">→</span>
                          <span className="party target">{offer.targetName}</span>
                        </div>
                        <span className={`offer-type-badge ${offer.offerType}`}>
                          {offer.offerType === 'friendly' ? '🤝 Dostane' : '⚔️ Düşmanca'}
                        </span>
                      </div>
                      <div className="pending-metrics">
                        <div className="p-metric">
                          <span>Teklif</span>
                          <strong>{formatMoney(offer.offerPrice)}</strong>
                        </div>
                        <div className="p-metric">
                          <span>Prim</span>
                          <strong style={{color: offer.premiumPercent >= 0 ? '#10b981' : '#ef4444'}}>
                            {offer.premiumPercent >= 0 ? '+' : ''}{offer.premiumPercent}%
                          </strong>
                        </div>
                        <div className="p-metric">
                          <span>Kurul Onay Şansı</span>
                          <strong style={{color: offer.boardApprovalChance > 60 ? '#10b981' : '#f59e0b'}}>
                            {offer.boardApprovalChance}%
                          </strong>
                        </div>
                        <div className="p-metric">
                          <span>Anti-Tröst Riski</span>
                          <strong style={{color: offer.antitrustRisk > 40 ? '#ef4444' : '#10b981'}}>
                            {offer.antitrustRisk}%
                          </strong>
                        </div>
                        <div className="p-metric">
                          <span>Kalan Süre</span>
                          <strong>{daysLeft} gün</strong>
                        </div>
                      </div>
                      <div className="pending-progress">
                        <div className="progress-bar">
                          <div className="progress-fill" style={{width: `${100 - (daysLeft / 30 * 100)}%`}}></div>
                        </div>
                        <span className="progress-label">Müzakere Süresi</span>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Show resolved offers */}
              {world.pendingAcquisitions.filter(a => a.status !== 'pending').length > 0 && (
                <>
                  <h3 className="section-title" style={{marginTop: '30px'}}>Son Sonuçlanan Teklifler</h3>
                  {world.pendingAcquisitions.filter(a => a.status !== 'pending').slice(-5).map(offer => (
                    <div key={offer.id} className={`pending-card resolved status-${offer.status}`}>
                      <div className="pending-header">
                        <div className="pending-parties">
                          <span className="party buyer">{offer.buyerName}</span>
                          <span className="arrow">→</span>
                          <span className="party target">{offer.targetName}</span>
                        </div>
                        <span className={`status-badge status-${offer.status}`}>
                          {offer.status === 'accepted' ? '✅ ONAYLANDI' :
                           offer.status === 'rejected' ? '❌ REDDEDİLDİ' :
                           offer.status === 'blocked_antitrust' ? '🚫 REGÜLATÖRLERce ENGELLENDİ' :
                           '⏰ SÜRESİ DOLDU'}
                        </span>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {/* HISTORY TAB */}
          {activeTab === 'history' && (
            <div className="history-list">
              <h3 className="section-title">Tamamlanan Satın Almalar</h3>
              {world.completedAcquisitions.length === 0 ? (
                <div className="empty-state">
                  <span style={{fontSize: '3rem'}}>📁</span>
                  <p>Henüz tamamlanmış bir satın alma işlemi yok.</p>
                </div>
              ) : (
                world.completedAcquisitions.map(acq => {
                  const buyerData = world.dataStore.getCompany(acq.buyerEntityId);
                  const targetData = world.dataStore.getCompany(acq.targetEntityId);
                  return (
                    <div key={acq.id} className="history-card">
                      <div className="history-header">
                        <h4>{buyerData?.name || 'Buyer'} → {targetData?.name || 'Target'}</h4>
                        <span className="history-price">{formatMoney(acq.price)}</span>
                      </div>
                      <div className="history-details">
                        <span>🏭 {acq.buildingsTransferred} bina transfer edildi</span>
                        <span>👥 {acq.employeesGained} çalışan kazanıldı</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
