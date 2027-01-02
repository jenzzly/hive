import { useEffect, useState } from 'react';
import { UsersIcon, HomeIcon, DashboardIcon, WalletIcon } from '../components/Icons';
import { useLang } from '../contexts/LanguageContext';

/** /partnership — partner types, benefits, process, enquiry form.
 *  No invented stats/testimonials; terms agreed in writing first.
 *  The form composes a mailto to the partnerships inbox (no backend
 *  endpoint exists for partner enquiries yet). */
export default function Partnership() {
  const { t } = useLang();
  const [name, setName] = useState('');
  const [type, setType] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const types = [
    { icon: <UsersIcon size={22} />, title: t('pgPartnerAgents'), text: t('pgPartnerAgentsText') },
    { icon: <HomeIcon size={22} />, title: t('pgPartnerOwners'), text: t('pgPartnerOwnersText') },
    { icon: <DashboardIcon size={22} />, title: t('pgPartnerDevs'), text: t('pgPartnerDevsText') },
    { icon: <WalletIcon size={22} />, title: t('pgPartnerBanks'), text: t('pgPartnerBanksText') },
  ];
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`TerraViser partnership — ${type || 'enquiry'}`);
    const body = encodeURIComponent(`${name}\n${type}\n\n${msg}`);
    window.location.href = `mailto:partners@terraviser.com?subject=${subject}&body=${body}`;
  };
  return (
    <div className="pg">
      <section className="pg-hero">
        <h1>{t('pgPartnerTitle')}</h1>
        <p>{t('pgPartnerSub')}</p>
        <div className="pg-ctas">
          <a href="#partner-form" className="btn pg-btn-light">{t('pgPartnerForm')}</a>
        </div>
      </section>
      <div className="pg-wrap">
        <div className="pg-grid pg-grid--4">
          {types.map(c => (
            <article key={c.title} className="pg-card">
              <div className="pg-icon">{c.icon}</div>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
            </article>
          ))}
        </div>
        <h2>{t('pgPartnerBenefits')}</h2>
        <ul className="pg-list">
          <li>{t('pgPartnerBenefit1')}</li>
          <li>{t('pgPartnerBenefit2')}</li>
          <li>{t('pgPartnerBenefit3')}</li>
        </ul>
        <h2>{t('pgPartnerProcess')}</h2>
        <div className="pg-steps">
          <div className="pg-step">{t('pgPartnerStep1')}</div>
          <div className="pg-step">{t('pgPartnerStep2')}</div>
          <div className="pg-step">{t('pgPartnerStep3')}</div>
        </div>
        <h2 id="partner-form">{t('pgPartnerForm')}</h2>
        <form className="pg-form" onSubmit={submit}>
          <label>{t('pgPartnerName')}
            <input className="form-input" value={name} onChange={e => setName(e.target.value)} required autoComplete="name" />
          </label>
          <label>{t('pgPartnerType')}
            <select className="form-input" value={type} onChange={e => setType(e.target.value)} required>
              <option value="" disabled>—</option>
              {types.map(c => <option key={c.title} value={c.title}>{c.title}</option>)}
            </select>
          </label>
          <label>{t('pgPartnerMsg')}
            <textarea className="form-input" rows={4} value={msg} onChange={e => setMsg(e.target.value)} required />
          </label>
          <button type="submit" className="btn btn-primary">{t('pgPartnerSend')}</button>
          <p className="pg-note">{t('pgPartnerMailNote')}</p>
        </form>
      </div>
    </div>
  );
}
