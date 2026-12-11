import { ArrowUpRight } from 'lucide-react';
import { CLUB_INFO } from '../data/clubInfo.js';
import { INSTITUTIONAL_LINKS } from '../data/navigation.js';

export default function InstitutionalTopBar() {
  return (
    <nav id="page-top" className="institutional-bar" tabIndex={-1} aria-label="Institutional links">
      <div className="page-container institutional-bar__inner">
        <a href={INSTITUTIONAL_LINKS.college}>{CLUB_INFO.institution}</a>
        <a href={INSTITUTIONAL_LINKS.portal}>
          Student Portal <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
    </nav>
  );
}
