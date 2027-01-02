import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MailIcon, PhoneIcon } from '../components/Icons';
import { useLang } from '../contexts/LanguageContext';

/** /help (+ /faq, /contact aliases) — FAQ + real contact routes. */
export default function Help() {
  const { t } = useLang();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const faqs = [
    [t('pgHelpQ1'), t('pgHelpA1')],
    [t('pgHelpQ2'), t('pgHelpA2')],
    [t('pgHelpQ3'), t('pgHelpA3')],
    [t('pgHelpQ4'), t('pgHelpA4')],
    [t('pgHelpQ5'), t('pgHelpA5')],
  ];
  return (
    <div className="pg">
      <section className="pg-hero">
        <h1>{t('pgHelpTitle')}</h1>
        <p>{t('pgHelpSub')}</p>
        <div className="pg-ctas">
          <a href="mailto:info@terraviser.com" className="btn pg-btn-light"><MailIcon size={16} /> {t('pgEmailUs')}</a>
          <a href="tel:+250782388933" className="btn pg-btn-ghost"><PhoneIcon size={16} /> {t('pgCallUs')}</a>
        </div>
      </section>
      <div className="pg-wrap pg-faq">
        {faqs.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
        <h2>{t('pgContactUs')}</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <a href="mailto:info@terraviser.com" className="btn btn-primary"><MailIcon size={16} /> info@terraviser.com</a>
          <a href="tel:+250782388933" className="btn btn-ghost"><PhoneIcon size={16} /> +250 782 388 933</a>
          <Link to="/forgot-password" className="btn btn-ghost">{t('forgotPassword')}</Link>
        </div>
      </div>
    </div>
  );
}
