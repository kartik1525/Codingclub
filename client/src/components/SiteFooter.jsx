import { Link } from 'react-router-dom';
import { ArrowUp, ArrowUpRight, Mail } from 'lucide-react';
import { CLUB_INFO } from '../data/clubInfo.js';
import { FOOTER_NAV } from '../data/navigation.js';

function FooterNavigation({ title, links }) {
  return (
    <nav aria-label={`${title} footer links`}>
      <h2 className="site-footer__heading">{title}</h2>
      <ul className="site-footer__links">
        {links.map(({ label, path }) => (
          <li key={label}><Link to={path}>{label}</Link></li>
        ))}
      </ul>
    </nav>
  );
}

export default function SiteFooter({ onOpenPrivacy, onOpenTerms }) {
  return (
    <footer className="site-footer">
      <div className="page-container">
        <div className="section-space site-footer__grid">
          <div className="site-footer__identity">
            <Link to="/" className="site-brand site-footer__brand">
              <picture>
                <source type="image/webp" srcSet="/bbs-logo-96.webp" />
                <img src="/bbs-logo-96.jpg" alt="" width="44" height="44" loading="lazy" decoding="async" />
              </picture>
              {CLUB_INFO.name}
            </Link>
            <p>{FOOTER_NAV.description}</p>
          </div>

          <FooterNavigation title="Explore" links={FOOTER_NAV.explore} />
          <FooterNavigation title="Community" links={FOOTER_NAV.community} />

          <div>
            <h2 className="site-footer__heading">Connect</h2>
            <ul className="site-footer__links">
              {FOOTER_NAV.connect.map(({ label, href }) => {
                const isEmail = label === 'Email';
                const Icon = isEmail ? Mail : ArrowUpRight;
                return (
                  <li key={label}>
                    <a
                      href={href}
                      target={isEmail ? undefined : '_blank'}
                      rel={isEmail ? undefined : 'noopener noreferrer'}
                    >
                      {label}<Icon size={14} aria-hidden="true" />
                      {!isEmail && <span className="sr-only"> (opens in a new tab)</span>}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="site-footer__bottom">
          <small>© {CLUB_INFO.estYear} {CLUB_INFO.name} · {CLUB_INFO.fullCampusLocation}</small>
          <div className="site-footer__policies">
            <button type="button" onClick={onOpenPrivacy} aria-haspopup="dialog">Privacy Charter</button>
            <button type="button" onClick={onOpenTerms} aria-haspopup="dialog">Code of Conduct</button>
            <a href="#page-top">Back to top <ArrowUp size={14} aria-hidden="true" /></a>
          </div>
        </div>
      </div>
    </footer>
  );
}
