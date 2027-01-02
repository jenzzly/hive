import { useEffect } from 'react';
import { ClipboardIcon, HomeIcon, MessagesIcon, MailIcon } from '../components/Icons';
import { useLang } from '../contexts/LanguageContext';

/** /work + /careers — join the team. Distinct from /about and
 *  /partnership. No invented openings: roles we hire for + apply CTA. */
export default function Work() {
  const { t } = useLang();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const roles = [
    { icon: <ClipboardIcon size={22} />, title: t('pgWorkRoleEng'), text: t('pgWorkRoleEngText') },
    { icon: <HomeIcon size={22} />, title: t('pgWorkRoleOps'), text: t('pgWorkRoleOpsText') },
    { icon: <MessagesIcon size={22} />, title: t('pgWorkRoleSupport'), text: t('pgWorkRoleSupportText') },
  ];
  return (
    <div className="pg">
      <section className="pg-hero">
        <h1>{t('pgWorkTitle')}</h1>
        <p>{t('pgWorkSub')}</p>
        <div className="pg-ctas">
          <a href="mailto:careers@terraviser.com?subject=TerraViser%20application" className="btn pg-btn-light">
            <MailIcon size={16} /> {t('pgWorkApply')}
          </a>
        </div>
      </section>
      <div className="pg-wrap">
        <h2>{t('pgWorkRoles')}</h2>
        <div className="pg-grid">
          {roles.map(r => (
            <article key={r.title} className="pg-card">
              <div className="pg-icon">{r.icon}</div>
              <h3>{r.title}</h3>
              <p>{r.text}</p>
            </article>
          ))}
        </div>
        <h2>{t('pgWorkCulture')}</h2>
        <ul className="pg-list">
          <li>{t('pgWorkCulture1')}</li>
          <li>{t('pgWorkCulture2')}</li>
          <li>{t('pgWorkCulture3')}</li>
        </ul>
        <h2>{t('pgWorkApply')}</h2>
        <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>{t('pgWorkApplyText')}</p>
        <p style={{ marginTop: 14 }}>
          <a href="mailto:careers@terraviser.com?subject=TerraViser%20application" className="btn btn-primary">
            <MailIcon size={16} /> careers@terraviser.com
          </a>
        </p>
      </div>
    </div>
  );
}
