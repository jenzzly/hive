import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { HomeIcon, DashboardIcon, UsersIcon } from '../components/Icons';
import { useLang } from '../contexts/LanguageContext';

/** /pricing — no invented prices: browsing/account free, any fee is
 *  shown (owner Settings platform fee) and agreed in writing first. */
export default function Pricing() {
  const { t } = useLang();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const cards = [
    { icon: <HomeIcon size={22} />, title: t('pgPriceRenter'), text: t('pgPriceRenterText'), cta: <Link to="/" className="btn btn-primary">{t('browseHomes')}</Link> },
    { icon: <DashboardIcon size={22} />, title: t('pgPriceOwner'), text: t('pgPriceOwnerText'), cta: <Link to="/register" className="btn btn-primary">{t('listYourProperty')}</Link> },
    { icon: <UsersIcon size={22} />, title: t('pgPricePartner'), text: t('pgPricePartnerText'), cta: <Link to="/partnership" className="btn btn-primary">{t('pgPriceAsk')}</Link> },
  ];
  return (
    <div className="pg">
      <section className="pg-hero">
        <h1>{t('pgPricingTitle')}</h1>
        <p>{t('pgPricingSub')}</p>
      </section>
      <div className="pg-wrap">
        <div className="pg-grid">
          {cards.map(c => (
            <article key={c.title} className="pg-card">
              <div className="pg-icon">{c.icon}</div>
              <h3>{c.title}</h3>
              <p className="pg-price">{t('pgPriceFree')}</p>
              <p style={{ margin: '8px 0 16px' }}>{c.text}</p>
              {c.cta}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
