import { Link } from 'react-router-dom';
import { MailIcon, PhoneIcon, BugIcon } from './Icons';
import { Logo } from './Logo';
import { BROWSE_HOMES } from './JourneyNav';
import { useLang } from '../contexts/LanguageContext';

/**
 * Pale-lavender footer: marketplace links + contact. Browse homes
 * is the shared BROWSE_HOMES item, same as header and app menu. No claims beyond what the
 * product does — find a house, apartment or villa to rent, and manage
 * rentals as an owner or renter.
 */
export default function Footer() {
  const { t } = useLang();
  return (
    <footer className="app-footer tv-footer">
      <div className="tv-footer__inner">
        <div>
          <div className="footer-brand tv-footer__brand">
            <Logo size={28} />
          </div>
          <p className="tv-footer__tagline">{t('footerTagline')}</p>
        </div>

        <nav aria-label={t('marketplace')}>
          <h2 className="tv-footer__heading">{t('marketplace')}</h2>
          <ul className="tv-footer__links footer-links">
            <li><Link to={BROWSE_HOMES.to}>{t(BROWSE_HOMES.labelKey)}</Link></li>
            <li><Link to="/about">{t('aboutUs')}</Link></li>
            <li><Link to="/partnership">{t('partnership')}</Link></li>
            <li><Link to="/pricing">{t('pgPricing')}</Link></li>
            <li><Link to="/work">{t('careers')}</Link></li>
            <li><Link to="/help">{t('pgHelp')}</Link></li>
          </ul>
        </nav>

        <nav aria-label={t('legal')}>
          <h2 className="tv-footer__heading">{t('legal')}</h2>
          <ul className="tv-footer__links footer-links">
            <li><Link to="/privacy">{t('privacyPolicy')}</Link></li>
            <li><Link to="/terms">{t('termsOfService')}</Link></li>
          </ul>
        </nav>

        <div>
          <h2 className="tv-footer__heading">{t('contact')}</h2>
          <address className="footer-contact tv-footer__contact">
            <a href="mailto:info@terraviser.com">
              <MailIcon size={16} />
              info@terraviser.com
            </a>
            <a href="tel:+250782388933">
              <PhoneIcon size={16} />
              +250 782 388 933
            </a>
            <a
              href="mailto:info@terraviser.com?subject=Bug Report"
              className="tv-footer__bug"
            >
              <BugIcon size={15} />
              {t('reportBug')}
            </a>
          </address>
        </div>
      </div>

      <div className="footer-copy tv-footer__copy">
        {t('allRightsReserved', { year: new Date().getFullYear() })}
      </div>
    </footer>
  );
}
