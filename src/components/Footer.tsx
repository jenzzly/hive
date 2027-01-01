import { Link } from 'react-router-dom';
import { BrandLogo, MailIcon, PhoneIcon, BugIcon } from './Icons';
import { BROWSE_HOMES } from './JourneyNav';

/**
 * Pale-lavender footer: marketplace links + contact. Browse homes
 * is the shared BROWSE_HOMES item, same as header and app menu. No claims beyond what the
 * product does — find a house, apartment or villa to rent, and manage
 * rentals as an owner or renter.
 */
export default function Footer() {
  return (
    <footer className="app-footer tv-footer">
      <div className="tv-footer__inner">
        <div>
          <div className="footer-brand tv-footer__brand">
            <BrandLogo size={28} />
            <span>TerraViser</span>
          </div>
          <p className="tv-footer__tagline">
            Find a house, apartment or villa to rent — and manage your
            rentals in one place.
          </p>
        </div>

        <nav aria-label="Marketplace">
          <h2 className="tv-footer__heading">Marketplace</h2>
          <ul className="tv-footer__links footer-links">
            <li><Link to={BROWSE_HOMES.to}>{BROWSE_HOMES.label}</Link></li>
            <li><Link to="/work">How it Works</Link></li>
            <li><Link to="/about">About Us</Link></li>
            <li><Link to="/partnership">Partnership</Link></li>
            <li><Link to="/careers">Careers</Link></li>
          </ul>
        </nav>

        <nav aria-label="Legal">
          <h2 className="tv-footer__heading">Legal</h2>
          <ul className="tv-footer__links footer-links">
            <li><Link to="/privacy">Privacy Policy</Link></li>
            <li><Link to="/terms">Terms of Service</Link></li>
          </ul>
        </nav>

        <div>
          <h2 className="tv-footer__heading">Contact</h2>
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
              Report a bug / Support
            </a>
          </address>
        </div>
      </div>

      <div className="footer-copy tv-footer__copy">
        © {new Date().getFullYear()} TerraViser. All rights reserved.
      </div>
    </footer>
  );
}
