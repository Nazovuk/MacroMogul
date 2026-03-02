import { useState, useMemo } from 'react';
import { GameWorld } from '../../core/ecs/world';
import { 
  analyzePlayerPricing, 
  analyzeCityMarkets, 
  applyPricingStrategy,
  PricingStrategyType,
  ProductPricingProfile,
  CityMarketPrice,
} from '../../core/ecs/systems/PricingSystem';
import './PricingDashboard.css';

interface PricingDashboardProps {
  world: GameWorld;
  onClose: () => void;
}

export function PricingDashboard({ world, onClose }: PricingDashboardProps) {
  const [activeView, setActiveView] = useState<'products' | 'markets' | 'wars'>('products');
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [customPrice, setCustomPrice] = useState<number>(0);

  const playerPricing: ProductPricingProfile[] = useMemo(() => {
    return analyzePlayerPricing(world);
  }, [world, world.tick]);

  const cityMarkets: CityMarketPrice[] = useMemo(() => {
    return analyzeCityMarkets(world);
  }, [world, world.tick]);

  const priceWars = useMemo(() => {
    return cityMarkets.filter(cm => cm.priceWarActive);
  }, [cityMarkets]);

  const formatMoney = (cents: number) => {
    const dollars = cents / 100;
    if (Math.abs(dollars) >= 1e6) return `$${(dollars / 1e6).toFixed(1)}M`;
    if (Math.abs(dollars) >= 1e3) return `$${(dollars / 1e3).toFixed(0)}K`;
    return `$${dollars.toFixed(2)}`;
  };

  const strategyInfo: Record<PricingStrategyType, { icon: string; label: string; color: string; desc: string }> = {
    premium: { icon: '💎', label: 'Premium', color: '#a855f7', desc: 'Yüksek fiyat, düşük hacim, güçlü marka gerektirir' },
    competitive: { icon: '⚖️', label: 'Rekabetçi', color: '#3b82f6', desc: 'Piyasa ortalamasına yakın, dengeli büyüme' },
    discount: { icon: '🏷️', label: 'İndirimli', color: '#f59e0b', desc: 'Düşük fiyat, yüksek hacim, pazar payı odaklı' },
    predatory: { icon: '⚡', label: 'Yıkıcı', color: '#ef4444', desc: 'Çok düşük fiyat, rakipleri piyasadan silme stratejisi' },
    dynamic: { icon: '🤖', label: 'Dinamik (AI)', color: '#10b981', desc: 'Yapay zeka optimal fiyatı otomatik belirler' },
  };

  const handleApplyStrategy = (productId: number, strategy: PricingStrategyType, price?: number) => {
    const count = applyPricingStrategy(world, productId, strategy, price);
    if (count > 0 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('notification', {
        detail: { message: `${count} mağazada fiyat güncellendi!`, type: 'success' }
      }));
    }
  };

  return (
    <div className="pricing-overlay">
      <div className="pricing-dashboard">
        {/* Header */}
        <header className="pricing-header">
          <div className="pricing-header-left">
            <span className="pricing-logo-icon">💰</span>
            <div>
              <h1>Fiyatlandırma Merkezi</h1>
              <p>CFO - Fiyat Stratejisi & Pazar Analizi</p>
            </div>
          </div>
          <button className="pricing-close-btn" onClick={onClose}>×</button>
        </header>

        {/* Nav */}
        <nav className="pricing-nav">
          <button className={`p-nav-btn ${activeView === 'products' ? 'active' : ''}`} onClick={() => setActiveView('products')}>
            <span>📦</span> Ürün Fiyatları
          </button>
          <button className={`p-nav-btn ${activeView === 'markets' ? 'active' : ''}`} onClick={() => setActiveView('markets')}>
            <span>🏪</span> Pazar Analizi
          </button>
          <button className={`p-nav-btn ${activeView === 'wars' ? 'active' : ''}`} onClick={() => setActiveView('wars')}>
            <span>⚡</span> Fiyat Savaşları
            {priceWars.length > 0 && <span className="war-badge">{priceWars.length}</span>}
          </button>
        </nav>

        {/* Content */}
        <main className="pricing-content">
          {/* PRODUCTS VIEW */}
          {activeView === 'products' && (
            <div className="products-view">
              {playerPricing.length === 0 ? (
                <div className="pricing-empty">
                  <span style={{fontSize: '3rem'}}>📦</span>
                  <p>Henüz perakende satış yapılan ürün bulunmuyor.</p>
                  <p style={{fontSize: '0.8rem', color: '#64748b'}}>Bir mağaza kurun ve ürün stoğu ekleyin.</p>
                </div>
              ) : (
                <div className="product-pricing-list">
                  {playerPricing.map(profile => {
                    const productData = world.dataStore.getProduct(profile.productId);
                    const strategy = strategyInfo[profile.strategy];
                    const isSelected = selectedProductId === profile.productId;
                    
                    return (
                      <div key={profile.productId} className={`product-pricing-card ${isSelected ? 'expanded' : ''}`}>
                        <div className="ppc-main" onClick={() => setSelectedProductId(isSelected ? null : profile.productId)}>
                          <div className="ppc-identity">
                            <div className="ppc-icon" style={{background: `${strategy.color}20`, color: strategy.color}}>
                              {strategy.icon}
                            </div>
                            <div>
                              <h3>{productData?.name || `Ürün #${profile.productId}`}</h3>
                              <span className="ppc-strategy" style={{color: strategy.color}}>{strategy.label}</span>
                            </div>
                          </div>

                          <div className="ppc-metrics-row">
                            <div className="ppc-metric">
                              <span className="ppc-label">Mevcut Fiyat</span>
                              <span className="ppc-value">{formatMoney(profile.currentPrice)}</span>
                            </div>
                            <div className="ppc-metric">
                              <span className="ppc-label">Optimal Fiyat</span>
                              <span className="ppc-value" style={{color: '#10b981'}}>{formatMoney(profile.optimalPrice)}</span>
                            </div>
                            <div className="ppc-metric">
                              <span className="ppc-label">Kar Marjı</span>
                              <span className="ppc-value" style={{color: profile.marginPercent > 20 ? '#10b981' : profile.marginPercent > 0 ? '#f59e0b' : '#ef4444'}}>
                                {profile.marginPercent}%
                              </span>
                            </div>
                            <div className="ppc-metric">
                              <span className="ppc-label">Pazar vs</span>
                              <span className="ppc-value" style={{color: profile.priceVsMarket > 110 ? '#ef4444' : profile.priceVsMarket < 90 ? '#10b981' : '#f1f5f9'}}>
                                {profile.priceVsMarket}%
                              </span>
                            </div>
                            <div className="ppc-metric">
                              <span className="ppc-label">Tavsiye</span>
                              <span className={`ppc-rec rec-${profile.recommendedAction}`}>
                                {profile.recommendedAction === 'raise' ? '⬆️ Yükselt' :
                                 profile.recommendedAction === 'lower' ? '⬇️ Düşür' : '➡️ Koru'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Expanded Strategy Panel */}
                        {isSelected && (
                          <div className="ppc-expanded">
                            <div className="ppc-elasticity">
                              <span className="ppc-label">Talep Esnekliği</span>
                              <div className="elasticity-bar">
                                <div className="e-fill" style={{
                                  width: `${Math.abs(profile.demandElasticity / 3) * 100}%`,
                                  background: profile.demandElasticity < -2 ? '#ef4444' : profile.demandElasticity < -1 ? '#f59e0b' : '#10b981'
                                }}></div>
                              </div>
                              <span className="e-label">
                                {profile.demandElasticity < -2 ? 'Çok Hassas' : profile.demandElasticity < -1 ? 'Hassas' : 'Dayanıklı'}
                              </span>
                            </div>

                            <div className="strategy-buttons">
                              {(Object.keys(strategyInfo) as PricingStrategyType[]).map(st => (
                                <button
                                  key={st}
                                  className={`strategy-btn ${profile.strategy === st ? 'active' : ''}`}
                                  style={{ '--st-color': strategyInfo[st].color } as React.CSSProperties}
                                  onClick={() => handleApplyStrategy(profile.productId, st)}
                                >
                                  <span className="st-icon">{strategyInfo[st].icon}</span>
                                  <div>
                                    <strong>{strategyInfo[st].label}</strong>
                                    <p>{strategyInfo[st].desc}</p>
                                  </div>
                                </button>
                              ))}
                            </div>

                            <div className="custom-price-row">
                              <label>Özel Fiyat Belirle:</label>
                              <div className="custom-input-group">
                                <span>$</span>
                                <input 
                                  type="number" 
                                  value={customPrice > 0 ? customPrice / 100 : ''}
                                  onChange={e => setCustomPrice(Math.floor(Number(e.target.value) * 100))}
                                  placeholder={(profile.currentPrice / 100).toFixed(2)}
                                  min={0.01}
                                  step={0.10}
                                />
                                <button 
                                  className="apply-custom-btn"
                                  onClick={() => {
                                    if (customPrice > 0) {
                                      handleApplyStrategy(profile.productId, 'competitive', customPrice);
                                      setCustomPrice(0);
                                    }
                                  }}
                                  disabled={customPrice <= 0}
                                >
                                  Uygula
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* MARKETS VIEW */}
          {activeView === 'markets' && (
            <div className="markets-view">
              {cityMarkets.length === 0 ? (
                <div className="pricing-empty">
                  <span style={{fontSize: '3rem'}}>🏪</span>
                  <p>Pazar verisi henüz mevcut değil.</p>
                </div>
              ) : (
                <div className="market-table-container">
                  <table className="market-table">
                    <thead>
                      <tr>
                        <th>Ürün</th>
                        <th>Şehir</th>
                        <th>Ort. Fiyat</th>
                        <th>En Düşük</th>
                        <th>En Yüksek</th>
                        <th>Arz (Stok)</th>
                        <th>Mağaza</th>
                        <th>Durum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cityMarkets.map((cm, i) => {
                        const productData = world.dataStore.getProduct(cm.productId);
                        return (
                          <tr key={i} className={cm.priceWarActive ? 'price-war-row' : ''}>
                            <td className="product-name">{productData?.name || `#${cm.productId}`}</td>
                            <td>Şehir {cm.cityId}</td>
                            <td>{formatMoney(cm.avgPrice)}</td>
                            <td style={{color: '#10b981'}}>{formatMoney(cm.lowestPrice)}</td>
                            <td style={{color: '#ef4444'}}>{formatMoney(cm.highestPrice)}</td>
                            <td>{cm.totalSupply.toLocaleString()}</td>
                            <td>{cm.storeCount}</td>
                            <td>
                              {cm.priceWarActive ? (
                                <span className="war-tag">⚡ Savaş!</span>
                              ) : (
                                <span className="stable-tag">✅ Stabil</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* PRICE WARS VIEW */}
          {activeView === 'wars' && (
            <div className="wars-view">
              {priceWars.length === 0 ? (
                <div className="pricing-empty">
                  <span style={{fontSize: '3rem'}}>🕊️</span>
                  <h3>Fiyat Savaşı Yok</h3>
                  <p>Şu anda aktif fiyat savaşı bulunmuyor. Piyasa barışçıl seyrediyor.</p>
                </div>
              ) : (
                <div className="war-cards">
                  {priceWars.map((war, i) => {
                    const productData = world.dataStore.getProduct(war.productId);
                    const dropPercent = Math.round(((war.avgPrice - war.lowestPrice) / war.avgPrice) * 100);
                    return (
                      <div key={i} className="war-card">
                        <div className="war-card-header">
                          <span className="war-icon">⚡</span>
                          <div>
                            <h3>{productData?.name || `Ürün #${war.productId}`}</h3>
                            <span className="war-city">Şehir {war.cityId}</span>
                          </div>
                          <span className="war-drop">-{dropPercent}%</span>
                        </div>
                        <div className="war-details">
                          <div className="war-stat">
                            <span>Ortalama Fiyat</span>
                            <strong>{formatMoney(war.avgPrice)}</strong>
                          </div>
                          <div className="war-stat">
                            <span>En Düşük</span>
                            <strong style={{color: '#ef4444'}}>{formatMoney(war.lowestPrice)}</strong>
                          </div>
                          <div className="war-stat">
                            <span>Spread</span>
                            <strong>{formatMoney(war.highestPrice - war.lowestPrice)}</strong>
                          </div>
                        </div>
                        <p className="war-advice">
                          💡 {dropPercent > 40 ? 'Yıkıcı fiyatlandırma tespit edildi. Rakip zarar ediyor olabilir — bu sürdürülebilir değil.' :
                              'Rekabet yoğunlaşıyor. Maliyetlerinizi optimize edin veya ürün kalitesiyle farklılaşın.'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
