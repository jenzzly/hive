import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { HomeIcon, DashboardIcon, FileTextIcon } from '../components/Icons';
import { useLang } from '../contexts/LanguageContext';

/** /about — what TerraViser is. Careers live on /work, partners on
 *  /partnership (previously all four routes rendered this page, with a
 *  broken local-machine image path). */
export default function Company() {
  const { t } = useLang();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const cards = [
    { icon: <HomeIcon size={22} />, title: t('pgAboutFind'), text: t('pgAboutFindText') },
    { icon: <DashboardIcon size={22} />, title: t('pgAboutManage'), text: t('pgAboutManageText') },
    { icon: <FileTextIcon size={22} />, title: t('pgAboutTrust'), text: t('pgAboutTrustText') },
  ];
  return (
    <div className="pg">
      <section className="pg-hero">
        <h1>{t('pgAboutTitle')}</h1>
        <p>{t('pgAboutSub')}</p>
        <div className="pg-ctas">
          <Link to="/" className="btn pg-btn-light">{t('browseHomes')}</Link>
          <Link to="/register" className="btn pg-btn-ghost">{t('listYourProperty')}</Link>
        </div>
      </section>
      <div className="pg-wrap">
        <h2>{t('pgAboutWhat')}</h2>
        <div className="pg-grid">
          {cards.map(c => (
            <article key={c.title} className="pg-card">
              <div className="pg-icon">{c.icon}</div>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
            </article>
          ))}
        </div>
        <h2>{t('howTitle')}</h2>
        <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>{t('pgAboutCta')}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
          <Link to="/partnership" className="btn btn-primary">{t('partnership')}</Link>
          <Link to="/work" className="btn btn-ghost">{t('careers')}</Link>
          <Link to="/pricing" className="btn btn-ghost">{t('pgPricing')}</Link>
          <Link to="/help" className="btn btn-ghost">{t('pgHelp')}</Link>
        </div>
      </div>
    </div>
  );
}
