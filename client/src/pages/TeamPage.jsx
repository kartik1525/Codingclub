import { useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Mail } from 'lucide-react';
import MemberPortrait from '../components/MemberPortrait.jsx';
import { ActionLink, CallToAction, PageHeader } from '../components/InternalPage.jsx';
import { CLUB_INFO } from '../data/clubInfo.js';
import { TEAM_MEMBERS, TEAM_PAGE_HEADER, LEADERSHIP_NOMINATIONS_CALLOUT } from '../data/team.js';

const groups = [
  { label: 'Club president', members: TEAM_MEMBERS.slice(0, 1) },
  { label: 'Executive team', members: TEAM_MEMBERS.slice(1, 3) },
  { label: 'Club leads', members: TEAM_MEMBERS.slice(3, 7) },
  { label: 'Coordinators', members: TEAM_MEMBERS.slice(7) },
];

function Profile({ member, featured }) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = `responsibilities-${member.id}`;

  return (
    <article className={featured ? 'in-profile in-profile--featured' : 'in-profile'}>
      <MemberPortrait member={member} className="in-portrait" />
      <div className="in-copy">
        <h3 className="in-subtitle">{member.name}</h3>
        <p className="in-profile__role">{member.designation} · {member.branch}</p>
        <p>{member.shortDescription}</p>
        <div className="in-actions">
          <button type="button" className="in-control" aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpanded(value => !value)}>
            Responsibilities<span className="sr-only"> for {member.name}</span><ChevronDown size={16} aria-hidden="true" />
          </button>
        </div>
        <div id={detailsId} hidden={!expanded}>
          <p><strong>{member.primaryRole}</strong></p>
          <ul className="in-checklist">{member.responsibilities.map(item => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}</ul>
        </div>
      </div>
    </article>
  );
}

export default function TeamPage() {
  return (
    <>
      <PageHeader title="Meet the team" label="Team" description={TEAM_PAGE_HEADER.description} />
      <div className="page-container in-team-directory">
        {groups.map(({ label, members }, i) => (
          <section className="in-team-group" key={label}>
            <h2 className="in-title">{label}</h2>
            <div className="in-team-group__profiles">{members.map(member => <Profile key={member.id} member={member} featured={i === 0} />)}</div>
          </section>
        ))}
        <section className="in-team-social in-copy">
          <h2 className="in-subtitle">Club-wide accounts</h2>
          <div className="in-actions">
            <a className="in-text-link" href={`mailto:${CLUB_INFO.socials.email}`}><Mail size={16} aria-hidden="true" />Email the club</a>
            <a className="in-text-link" href={CLUB_INFO.websiteRepository} target="_blank" rel="noopener noreferrer">Website repository<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
            <a className="in-text-link" href={CLUB_INFO.socials.instagram} target="_blank" rel="noopener noreferrer">Club Instagram<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
          </div>
        </section>
      </div>
      <CallToAction title="Help build the community" description={LEADERSHIP_NOMINATIONS_CALLOUT.description}>
        <ActionLink to={LEADERSHIP_NOMINATIONS_CALLOUT.cta.path} primary>Join the community</ActionLink>
      </CallToAction>
    </>
  );
}
