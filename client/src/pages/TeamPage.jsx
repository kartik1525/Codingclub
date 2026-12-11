import { useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Mail } from 'lucide-react';
import { BackgroundSyncIndicator, ContentEmptyState, ContentErrorState, ContentLoadingState } from '../components/ContentStates.jsx';
import MemberPortrait from '../components/MemberPortrait.jsx';
import { ActionLink, CallToAction, PageHeader } from '../components/InternalPage.jsx';
import { TEAM_PAGE_HEADER, LEADERSHIP_NOMINATIONS_CALLOUT } from '../data/team.js';
import { useSiteSettingsQuery } from '../hooks/queries/useSiteSettings.js';
import { useTeamQuery } from '../hooks/queries/useTeamQueries.js';

const GROUP_LABELS = [
  ['president', 'Club president'],
  ['executive', 'Executive team'],
  ['leads', 'Club leads'],
  ['coordinators', 'Coordinators'],
  ['other', 'Team members'],
];

function groupMembers(members) {
  if (members.length > 0 && !members[0].teamGroup) {
    return [
      { label: 'Club president', members: members.slice(0, 1) },
      { label: 'Executive team', members: members.slice(1, 3) },
      { label: 'Club leads', members: members.slice(3, 7) },
      { label: 'Coordinators', members: members.slice(7) },
    ].filter(g => g.members.length > 0);
  }
  return GROUP_LABELS
    .map(([key, label]) => ({ label, members: members.filter(m => (m.teamGroup || 'other') === key) }))
    .filter(g => g.members.length > 0);
}

function Profile({ member, featured }) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = `responsibilities-${member.id}`;

  return (
    <article className={featured ? 'in-profile in-profile--featured' : 'in-profile'}>
      <MemberPortrait member={member} className="in-portrait" />
      <div className="in-copy">
        <h3 className="in-subtitle">{member.name}</h3>
        <p className="in-profile__role">{member.designation}{member.branch ? ` · ${member.branch}` : ''}</p>
        <p>{member.shortDescription}</p>
        {member.responsibilities?.length > 0 && (
          <>
            <div className="in-actions">
              <button type="button" className="in-control" aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpanded(value => !value)}>
                Responsibilities<span className="sr-only"> for {member.name}</span><ChevronDown size={16} aria-hidden="true" />
              </button>
            </div>
            <div id={detailsId} hidden={!expanded}>
              <p><strong>{member.primaryRole}</strong></p>
              <ul className="in-checklist">{member.responsibilities.map(item => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}</ul>
            </div>
          </>
        )}
      </div>
    </article>
  );
}

export default function TeamPage() {
  const { data, isLoading, isError, isFetching, refetch } = useTeamQuery();
  const { data: settingsData } = useSiteSettingsQuery();
  const members = data?.members ?? [];
  const groups = groupMembers(members);
  const clubInfo = settingsData?.clubInfo;

  return (
    <>
      <PageHeader title="Meet the team" label="Team" description={TEAM_PAGE_HEADER.description} />
      <BackgroundSyncIndicator isFetching={isFetching && !isLoading} />
      {isLoading ? (
        <ContentLoadingState label="Loading team directory…" />
      ) : isError ? (
        <ContentErrorState title="Unable to load team directory" onRetry={refetch} />
      ) : members.length === 0 ? (
        <ContentEmptyState title="No team appointments published yet" description="Team appointments for the current academic session will appear here once published." />
      ) : (
        <div className="page-container in-team-directory">
          {groups.map(({ label, members: groupList }, i) => (
            <section className="in-team-group" key={label}>
              <h2 className="in-title">{label}</h2>
              <div className="in-team-group__profiles">{groupList.map(member => <Profile key={member.id} member={member} featured={i === 0} />)}</div>
            </section>
          ))}
          {clubInfo && (
            <section className="in-team-social in-copy">
              <h2 className="in-subtitle">Club-wide accounts</h2>
              <div className="in-actions">
                {clubInfo.socials?.email && <a className="in-text-link" href={`mailto:${clubInfo.socials.email}`}><Mail size={16} aria-hidden="true" />Email the club</a>}
                {clubInfo.websiteRepository && <a className="in-text-link" href={clubInfo.websiteRepository} target="_blank" rel="noopener noreferrer">Website repository<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>}
                {clubInfo.socials?.instagram && <a className="in-text-link" href={clubInfo.socials.instagram} target="_blank" rel="noopener noreferrer">Club Instagram<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>}
              </div>
            </section>
          )}
        </div>
      )}
      <CallToAction title="Help build the community" description={LEADERSHIP_NOMINATIONS_CALLOUT.description}>
        <ActionLink to={LEADERSHIP_NOMINATIONS_CALLOUT.cta.path} primary>Join the community</ActionLink>
      </CallToAction>
    </>
  );
}
