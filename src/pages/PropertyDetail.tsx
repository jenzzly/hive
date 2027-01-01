import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getProperty } from '../services/propertyService';
import { getUserProfile } from '../services/authService';
// FIX: import from services/ (the single canonical email file), not utils/
import { notifyOwnerContact, notifyOwnerBookingRequest } from '../services/emailService';
import { createBookingRequest } from '../services/bookingService';
import { getOrCreateConversation } from '../services/messageService';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LanguageContext';
import PropertyGallery from '../components/PropertyGallery';
import { useSettings } from '../contexts/SettingsContext';
import { formatCurrency } from '../utils/format';
import type { Property, User, Unit } from '../types';
import { getPropertyUnits } from '../services/unitService';
import { ErrorState, EmptyState } from '../components/StateViews';

const TYPE_LABEL_KEYS: Record<string, 'apartment' | 'house' | 'villa' | 'detachedHouse' | 'studio' | 'unit' | 'garage' | 'room' | 'commercial' | 'residential'> = {
  apartment: 'apartment', house: 'house', villa: 'villa',
  'detached house': 'detachedHouse', studio: 'studio',
  unit: 'unit', garage: 'garage', room: 'room',
  commercial: 'commercial', residential: 'residential',
};

type PanelMode = 'contact' | 'book';

export default function PropertyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userProfile, firebaseUser } = useAuth();
  const { t, language } = useLang();
  const { defaultCurrency } = useSettings();

  const [property, setProperty] = useState<Property | null>(null);
  const [owner, setOwner] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [contactMsg, setContactMsg] = useState('');
  const [bookingMsg, setBookingMsg] = useState('');
  const [moveInDate, setMoveInDate] = useState('');
  const [durationMonths, setDurationMonths] = useState('12');
  const [phone, setPhone] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [contactError, setContactError] = useState('');
  const [booked, setBooked] = useState(false);
  const [panel, setPanel] = useState<PanelMode>('book');
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [units, setUnits] = useState<Unit[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);

  useEffect(() => {
    const h = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);

  // Load property (public, no auth required)
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true); setLoadError(null); setNotFound(false);
    getProperty(id).then(p => {
      if (!p) { setNotFound(true); setLoading(false); return; }
      setProperty(p);
      // Units are an enhancement: a units failure must not hide the property.
      getPropertyUnits(id).then(setUnits).catch(err => console.error('Units load failed', err));
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoadError(t('propertyLoadError'));
      setLoading(false);
    });
  }, [id, t]);

  // FIX: Load owner profile in a separate effect that re-runs whenever
  // firebaseUser changes. Previously this was nested inside the property
  // fetch and ran only once — if auth resolved after the property loaded
  // (very common on first paint), owner stayed null and emails were never sent.
  useEffect(() => {
    if (!property) return;
    getUserProfile(property.ownerId)
      .then(ownerData => setOwner(ownerData))
      .catch(() => setOwner(null));
  }, [property, firebaseUser]); // re-run when user signs in/out

  const handleContact = async () => {
    if (!owner || !userProfile || !property || sending) return;
    if (!contactMsg.trim()) { setContactError(t('writeMessageToOwner')); return; }
    setSending(true); setContactError('');
    try {
      await notifyOwnerContact(
        owner.email,
        owner.name,
        userProfile.name,
        property.title,
        contactMsg,
      );
      setSent(true);
      setContactMsg('');
    } catch (err: any) {
      console.error('Contact email failed:', err);
      setContactError(t('messageSendFailed'));
    } finally { setSending(false); }
  };

  const handleBook = async () => {
    if (!firebaseUser || !userProfile || !property || sending) return;
    if (!moveInDate) { setBookingError(t('chooseMoveInDate')); return; }
    if (!durationMonths || Number(durationMonths) < 1) { setBookingError(t('chooseStayLength')); return; }
    if (!bookingMsg.trim()) { setBookingError(t('writeShortMessage')); return; }
    setSending(true);
    setBookingError('');
    try {
      const details = [
        `Preferred move-in: ${moveInDate}`,
        `Duration: ${durationMonths} month${durationMonths === '1' ? '' : 's'}`,
        ...(phone.trim() ? [`Phone: ${phone.trim()}`] : []),
      ].join('\n');
      const fullMessage = `${details}\n\n${bookingMsg.trim()}`;
      const bookingData: any = {
        propertyId: property.id,
        tenantId: userProfile.id,
        ownerId: property.ownerId,
        // Denormalized: owner cannot read the renter user doc.
        tenantName: userProfile.name,
        ownerName: owner?.name,
        message: fullMessage,
        moveInDate,
        durationMonths: Number(durationMonths),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      };
      if (selectedUnit?.id) bookingData.unitId = selectedUnit.id;

      await createBookingRequest(bookingData);
      // Pre-create conversation thread so owner can reply immediately
      await getOrCreateConversation(
        property.id,
        property.title + (selectedUnit ? ` - ${selectedUnit.title}` : ''),
        property.ownerId,
        userProfile.id,
        { tenantName: userProfile.name, ownerName: owner?.name },
      );
      // Email notification to owner (fire-and-forget)
      if (owner) {
        notifyOwnerBookingRequest(
          owner.email,
          owner.name,
          userProfile.name,
          property.title + (selectedUnit ? ` - ${selectedUnit.title}` : ''),
          fullMessage,
        );
      }
      setBooked(true);
      setBookingMsg('');
    } catch (e: any) {
      console.error('Reservation failed:', e);
      setBookingError(t('reservationFailed'));
    }
    setSending(false);
  };

  if (loading) return <div className="loading-center" > <div className="spinner" /> </div>;
  if (loadError) return <div className="container page"><ErrorState message={loadError} onRetry={() => window.location.reload()} /></div>;
  if (notFound || !property) return (
    <div className="container page">
      <EmptyState title={t('propertyNotFound')} message={t('propertyNotFoundSub')}
        actionLabel={t('browseProperties')} onAction={() => navigate('/')} />
    </div>
  );

  const isAvailable = property.status === 'available' || (property as any).lifecycleStatus === 'active';
  const rawType = (property as any).subcategory || (property as any).type || (property as any).propertyType || '';
  const typeKey = TYPE_LABEL_KEYS[String(rawType).toLowerCase()];
  const displayType = typeKey ? t(typeKey) : rawType;
  const categoryKey = TYPE_LABEL_KEYS[String((property as any).category || '').trim().toLowerCase()];
  const displayCategory = categoryKey ? t(categoryKey) : ((property as any).category || '');

  // The action card content
  const ActionCard = (
    <div className="card" style={{ 
      padding: 24, 
      position: isMobile ? 'static' : 'sticky', 
      top: 92, 
      zIndex: 10,
      boxShadow: 'var(--shadow-lg)'
    }}>
      {/* Price */}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 4 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.375rem', color: 'var(--teal)', fontWeight: 700 }}>
          {formatCurrency(selectedUnit ? selectedUnit.price : property.price, (selectedUnit ? selectedUnit.currency : property.currency) || 'USD', language)}
        </span>
        <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}> {t('perMonth')} </span>
      </div>
      < div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 5 }}>
        📍 {property.location}
      </div>

      {/* Status */}
      <div style={{ marginBottom: 16 }}>
        <span className={`badge ${isAvailable ? 'badge-green' : 'badge-amber'}`} style={{ fontSize: '0.8125rem' }}>
          ● {isAvailable ? t('available') : t('occupied')}
        </span>
      </div>

      {
        isAvailable ? (
          <>
            {/* Panel toggle */}
            < div style={S.panelToggle} >
              <button style={{ ...S.panelBtn, ...(panel === 'book' ? S.panelBtnActive : {}) }} onClick={() => setPanel('book')
              }>
                📋 {t('bookProperty')}
              </button>
              < button style={{ ...S.panelBtn, ...(panel === 'contact' ? S.panelBtnActive : {}) }} onClick={() => setPanel('contact')}>
                ✉ {t('contactOwner')}
              </button>
            </div>

            {
              panel === 'book' ? (
                /* RESERVATION PANEL */
                !firebaseUser ? (
                  <div style={S.loginPrompt} >
                    <div style={S.loginPromptIcon} >🏠</div>
                    < div style={{ fontWeight: 600, marginBottom: 6, color: 'var(--text-primary)' }
                    }>
                      {t('loginToBook')}
                    </div>
                    <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: 16 }}>
                      {t('loginToBookSub')}
                    </p>
                    < Link to={`/login?redirect=/property/${property.id}`} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', display: 'flex', marginBottom: 8 }}>
                      {t('signIn')}
                    </Link>
                    < Link to={`/register?redirect=/property/${property.id}`} className="btn btn-ghost" style={{ width: '100%', justifyContent: 'center', display: 'flex' }}>
                      {t('getStarted')}
                    </Link>
                  </div>
                ) : booked ? (
                  <div style={S.successBox}>
                    <div style={{ fontSize: '1.125rem', marginBottom: 8 }}>✓</div>
                    <div style={{ fontWeight: 600 }}>{t('bookingSuccess')}</div>
                    <p style={{ fontSize: '0.8125rem', marginTop: 4, opacity: 0.8 }}>
                      {t('ownerReviewSoon')}
                    </p>
                    <p style={{ fontSize: '0.8125rem', marginTop: 8, opacity: 0.75, lineHeight: 1.5 }}>
                      <Link to="/messages" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', display: 'flex', margin: '12px 0' }}>{t('messageTheOwner')}</Link>
                      {t('afterReservingNote')}
                    </p>
                  </div>
                ) : (
                  <>
                    <label className="form-label" htmlFor="booking-move-in">{t('moveInDate')}</label>
                    <input id="booking-move-in" type="date" required className="form-input" min={new Date().toISOString().slice(0, 10)}
                      value={moveInDate} onChange={e => setMoveInDate(e.target.value)} style={{ marginBottom: 12, minHeight: 44 }} />
                    <label className="form-label" htmlFor="booking-duration">{t('stayLength')}</label>
                    <select id="booking-duration" required className="form-input" value={durationMonths}
                      onChange={e => setDurationMonths(e.target.value)} style={{ marginBottom: 12, minHeight: 44 }}>
                      {[1, 3, 6, 12, 24].map(m => <option key={m} value={m}>{t(m === 1 ? 'monthCount' : 'monthsCount', { count: m })}</option>)}
                    </select>
                    <label className="form-label" htmlFor="booking-phone">{t('phoneOptional')}</label>
                    <input id="booking-phone" type="tel" autoComplete="tel" inputMode="tel" className="form-input"
                      placeholder={t('phonePlaceholder')} value={phone}
                      onChange={e => setPhone(e.target.value)} style={{ marginBottom: 12, minHeight: 44 }} />
                    <label className="form-label" htmlFor="booking-message">{t('messageToOwner')}</label>
                    <textarea id="booking-message" required aria-describedby={bookingError ? 'booking-error' : undefined}
                      className="form-input"
                      placeholder={t('bookingMessage')}
                      value={bookingMsg}
                      onChange={e => setBookingMsg(e.target.value)}
                      rows={4}
                      style={{ marginBottom: 12 }}
                    />
                    {bookingError && (
                      <div id="booking-error" role="alert" style={{ color: '#b91c1c', fontSize: '0.8125rem', marginBottom: 8, padding: '8px 12px', background: '#fef2f2', borderRadius: 8, border: '1px solid #fecaca' }}>
                        ⚠ {bookingError}
                      </div>
                    )}
                    {(!moveInDate || !bookingMsg.trim()) && !sending && (
                      <p id="booking-helper" style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
                        {!moveInDate && !bookingMsg.trim() ? t('reserveHelperBoth') : !moveInDate ? t('reserveHelperDate') : t('reserveHelperMessage')}
                      </p>
                    )}
                    <button
                      className="btn btn-primary"
                      style={{ width: '100%', justifyContent: 'center', minHeight: 48 }}
                      onClick={handleBook}
                      disabled={!moveInDate || !bookingMsg.trim() || sending}
                      aria-describedby={!moveInDate || !bookingMsg.trim() ? 'booking-helper' : undefined}
                    >
                      {sending ? t('sending') : t('submitBooking')}
                    </button>
                  </>
                )
              ) : (
                /* CONTACT PANEL */
                !firebaseUser ? (
                  <div style={S.loginPrompt} >
                    <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
                      {t('signInToMessageOwner')}
                    </p>
                    < Link to={`/login?redirect=/property/${property.id}`} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', display: 'flex' }}>
                      {t('signIn')}
                    </Link>
                  </div>
                ) : sent ? (
                  <div style={S.successBox} > {t('messageSent')} </div>
                ) : (
                  <>
                    <label className="form-label" htmlFor="contact-message">{t('messageToOwner')}</label>
                    <textarea id="contact-message" required aria-describedby={contactError ? 'contact-error' : undefined}
                      className="form-input"
                      placeholder={t('writeMessagePlaceholder')}
                      value={contactMsg}
                      onChange={e => setContactMsg(e.target.value)}
                      rows={4}
                      style={{ marginBottom: 12 }}
                    />
                    {contactError && <div id="contact-error" role="alert" style={{ color: '#b91c1c', fontSize: '0.8125rem', marginBottom: 8, padding: '8px 12px', background: '#fef2f2', borderRadius: 8, border: '1px solid #fecaca' }}>{contactError}</div>}
                    {!contactMsg.trim() && !sending && (
                      <p id="contact-helper" style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
                        {t('writeMessageHelper')}
                      </p>
                    )}
                    < button
                      className="btn btn-secondary"
                      style={{ width: '100%', justifyContent: 'center', minHeight: 48 }}
                      onClick={handleContact}
                      disabled={!contactMsg.trim() || sending}
                      aria-describedby={!contactMsg.trim() ? 'contact-helper' : undefined}
                    >
                      {sending ? t('sending') : t('sendMessage')}
                    </button>
                  </>
                )
              )}
          </>
        ) : (
          <div style={{ padding: '16px', background: 'var(--surface2)', borderRadius: 10, textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            {t('occupiedNotBookable')}
          </div>
        )}

      {/* Owner info */}
      {
        owner && (
          <div style={S.ownerRow}>
            <div style={S.ownerAvatar}> {owner.name.charAt(0).toUpperCase()} </div>
            < div >
              <div style={{ fontWeight: 600, fontSize: '0.8125rem', color: 'var(--text-primary)' }}> {owner.name} </div>
              < div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }
              }> {t('propertyOwner')} </div>
            </div>
          </div>
        )}
    </div>
  );

  return (
    <div className="container page" >
      <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)} style={{ marginBottom: 20 }}>
        {t('back')}
      </button>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0, 1fr) 340px', gap: 28, alignItems: 'start' }}>
        {/* Left column */}
        <div style={{ minWidth: 0 }}>
          {
            (selectedUnit || property).images?.length > 0 && (
              <PropertyGallery 
                images={selectedUnit ? selectedUnit.images : property.images} 
                title={selectedUnit ? selectedUnit.title : property.title} 
              />
            )
          }

          <div className="card" style={{ padding: 28, marginTop: 20 }}>
            {selectedUnit && (
              <button 
                className="btn btn-ghost btn-sm" 
                onClick={() => setSelectedUnit(null)}
                style={{ marginBottom: 16, color: 'var(--teal)' }}
              >
                {t('backToUnits')}
              </button>
            )}
            {(displayCategory || displayType) && (
              <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                {displayCategory && <span className="badge badge-teal" > {displayCategory} </span>}
                {displayType && <span className="badge badge-outline" > {displayType} </span>}
              </div>
            )}
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', marginBottom: 8 }}>
              {selectedUnit ? selectedUnit.title : property.title}
            </h1>
            < p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.7 }}>
              {selectedUnit ? selectedUnit.description : property.description}
            </p>

            {!selectedUnit && units.length > 0 && (
              <div style={{ marginTop: 32, borderTop: '1px solid var(--border)', paddingTop: 24 }}>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1rem', marginBottom: 16 }}>
                  {t('availableUnits', { count: units.length })}
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }}>
                  {units.map(unit => (
                    <div 
                      key={unit.id} 
                      className="card" 
                      style={{ 
                        padding: 16, 
                        cursor: 'pointer', 
                        transition: 'transform 0.2s',
                        border: '1px solid var(--border)'
                      }}
                      onClick={() => setSelectedUnit(unit)}
                      onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-4px)'}
                      onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                    >
                      <div style={{ height: 120, borderRadius: 8, overflow: 'hidden', marginBottom: 12 }}>
                        <img 
                          src={unit.images[0] || 'https://via.placeholder.com/300x200?text=No+Image'} 
                          alt={unit.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </div>
                      <div style={{ fontWeight: 600, fontSize: '0.875rem', marginBottom: 4 }}>{unit.title}</div>
                      <div style={{ color: 'var(--teal)', fontWeight: 700, fontSize: '0.9375rem' }}>
                        {formatCurrency(unit.price, unit.currency, language)}
                      </div>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: 4 }}>
                        {unit.status === 'available' ? `✅ ${t('available')}` : `❌ ${t('occupied')}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {
              property.amenities?.length > 0 && (
                <div style={{ marginTop: 24 }}>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '0.875rem', marginBottom: 12 }}> {t('amenities')} </h3>
                  < div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }
                  }>
                    {
                      property.amenities.map(a => (
                        <span key={a} className="badge badge-outline" > {a} </span>
                      ))
                    }
                  </div>
                </div>
              )}

            {/* Property Location Section */}
            <div style={{ marginTop: 32, borderTop: '1px solid var(--border)', paddingTop: 24 }}>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '0.9375rem', marginBottom: 16 }}>📍 {t('propertyLocation')}</h3>
              
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '24px 20px', textAlign: 'center' }}>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: '#1a1a1a', marginBottom: 8 }}>{property.location}</div>
                <p style={{ fontSize: '0.875rem', color: '#64748b', marginBottom: 20 }}>{t('directionsHint')}</p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(property.location)}`}
                  target="_blank" rel="noreferrer"
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 10,
                    background: '#5b21b6', color: '#fff', padding: '12px 24px',
                    borderRadius: 8, fontWeight: 700, textDecoration: 'none',
                    fontSize: '0.875rem', transition: 'all 0.15s',
                    boxShadow: '0 4px 12px rgba(0,53,128,0.2)'
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = '#4c1d95'}
                  onMouseLeave={e => e.currentTarget.style.background = '#5b21b6'}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></svg>
                  {t('getDirections')}
                </a>
              </div>

              <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: 12, lineHeight: 1.6, padding: '10px 14px', background: 'var(--surface2)', borderRadius: 8 }}>
                {t('afterBookingNote')}
              </p>
            </div>
          </div>
        </div>

        {/* Right column — sticky action card */}
        {isMobile ? null : ActionCard}
      </div>

      {/* Mobile action card (bottom) */}
      {isMobile && <div style={{ marginTop: 20 }}> {ActionCard} </div>}
      {isMobile && isAvailable && (
        <div className="tv-detail-sticky-cta">
          <div><strong>{formatCurrency(selectedUnit ? selectedUnit.price : property.price, (selectedUnit ? selectedUnit.currency : property.currency) || 'USD', language)}</strong><span> {t('perMonth')}</span></div>
          <a href="#booking-message" className="btn btn-primary" onClick={() => setPanel('book')}>{t('bookProperty')}</a>
        </div>
      )}
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
const S: Record<string, React.CSSProperties> = {
  panelToggle: {
    display: 'flex', gap: 4, marginBottom: 16,
    background: 'var(--surface2)', borderRadius: 10, padding: 4,
  },
  panelBtn: {
    flex: 1, minHeight: 44, padding: '8px 4px', border: 'none', borderRadius: 8,
    background: 'transparent', cursor: 'pointer', fontSize: '0.8125rem',
    fontWeight: 500, color: 'var(--text-secondary)', transition: 'all 0.15s',
  },
  panelBtnActive: {
    background: 'var(--surface)', color: 'var(--text-primary)',
    boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
  },
  loginPrompt: {
    background: 'var(--surface2)', borderRadius: 10,
    padding: '20px 16px', textAlign: 'center',
  },
  loginPromptIcon: { fontSize: '1.375rem', marginBottom: 10 },
  successBox: {
    background: 'var(--teal-light)', borderRadius: 10, padding: '20px 16px',
    textAlign: 'center', color: 'var(--teal)', fontWeight: 600, fontSize: '0.875rem',
  },
  ownerRow: {
    display: 'flex', alignItems: 'center', gap: 12,
    marginTop: 20, paddingTop: 20, borderTop: '1px solid var(--border)',
  },
  ownerAvatar: {
    width: 38, height: 38, borderRadius: '50%',
    background: 'var(--teal-light)', color: 'var(--teal)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 700, fontSize: '0.875rem',
  },
};