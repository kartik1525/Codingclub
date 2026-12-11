import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import MobileNavigation from './MobileNavigation.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { CLUB_INFO } from '../data/clubInfo.js';
import { HEADER_NAV_LINKS, HEADER_CTA } from '../data/navigation.js';

function PrimaryLinks({ currentPath, onNavigate }) {
  return (
    <ul className="site-nav__list">
      {HEADER_NAV_LINKS.map(({ label, path }) => (
        <li key={path}>
          <Link
            to={path}
            className="site-nav__link"
            aria-current={currentPath === path ? 'page' : undefined}
            onClick={onNavigate}
          >
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function JoinLink({ currentPath, onNavigate, className = '', id }) {
  return (
    <Link
      to={HEADER_CTA.path}
      className={`membership-link ${className}`}
      aria-current={currentPath === HEADER_CTA.path ? 'page' : undefined}
      onClick={onNavigate}
      id={id}
    >
      {HEADER_CTA.label}
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}

export default function SiteHeader() {
  const { pathname } = useLocation();
  const normalizedPath = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  const currentPath = normalizedPath === '/departments' ? '/explore' : normalizedPath;

  return (
    <header className="site-header">
      <div className="page-container site-header__inner">
        <Link to="/" className="site-brand" aria-label={`${CLUB_INFO.name} home`}>
          <span className="site-brand__logos" aria-hidden="true">
            <picture>
              <source type="image/webp" srcSet="/bbs-college-logo-96.webp" />
              <img src={CLUB_INFO.collegeLogo} alt="" width="40" height="40" decoding="async" className="site-brand__college" />
            </picture>
            <picture>
              <source type="image/webp" srcSet="/bbs-logo-96.webp" />
              <img src="/bbs-logo-96.jpg" alt="" width="40" height="40" decoding="async" className="site-brand__club" />
            </picture>
          </span>
          <span>{CLUB_INFO.name}</span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden lg:block">
          <PrimaryLinks currentPath={currentPath} />
        </nav>

        <div className="site-header__actions">
          <ThemeToggle className="hidden lg:inline-flex" />
          <JoinLink currentPath={currentPath} className="hidden sm:inline-flex" id="desktop-join-btn" />
          <MobileNavigation>
            {(onNavigate) => (
              <>
                <nav aria-label="Primary navigation">
                  <PrimaryLinks currentPath={currentPath} onNavigate={onNavigate} />
                </nav>
                <div className="mobile-navigation__actions">
                  <JoinLink currentPath={currentPath} onNavigate={onNavigate} />
                  <ThemeToggle showLabel />
                </div>
              </>
            )}
          </MobileNavigation>
        </div>
      </div>
    </header>
  );
}
