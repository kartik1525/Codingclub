import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, Check, HandHeart, Mail, Users, Wrench } from 'lucide-react';
import { BackgroundSyncIndicator } from '../components/ContentStates.jsx';
import { PageHeader } from '../components/InternalPage.jsx';
import RecruitmentApplicationForm from '../components/RecruitmentApplicationForm.jsx';
import { getAreaQuery } from '../data/areaQuery.js';
import { CLUB_INFO } from '../data/clubInfo.js';
import { CONTRIBUTION_AREAS, JOIN_PAGE_HEADER, JOIN_WAYS, ORGANIZING_SECTION } from '../data/join.js';
import { useRecruitmentOverviewQuery } from '../hooks/queries/useRecruitmentQueries.js';
import { useSiteSettingsQuery } from '../hooks/queries/useSiteSettings.js';

const [community, organizing] = JOIN_WAYS;

function CommunityLink({ whatsappUrl, officialEmail }) {
  if (whatsappUrl) {
    return (
      <a className="membership-link" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
        Join on WhatsApp<ArrowUpRight size={17} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }
  if (officialEmail) {
    return (
      <a className="in-text-link" href={`mailto:${officialEmail}`}>
        Email the club<Mail size={17} aria-hidden="true" />
      </a>
    );
  }
  return null;
}

function ApplicationUnavailable({ clubInfo, membership }) {
  return (
    <div className="in-form in-copy">
      <h2 className="in-title" id="application-title">Organizing-team applications</h2>
      <p className="in-form__note" id="application-status">
        <strong>{membership?.availabilityNotice || 'Online applications are currently unavailable.'}</strong>
      </p>
      <p>Explore the contribution areas and join the WhatsApp community for updates. For organizing-team or volunteer enquiries, email the club.</p>
      <div className="in-actions">
        <CommunityLink whatsappUrl={clubInfo?.socials?.whatsapp} officialEmail={clubInfo?.socials?.email} />
        {clubInfo?.socials?.email && clubInfo?.socials?.whatsapp && (
          <a className="in-text-link" href={`mailto:${clubInfo.socials.email}`}>Email the club<Mail size={17} aria-hidden="true" /></a>
        )}
      </div>
    </div>
  );
}

export default function JoinPage() {
  const [params] = useSearchParams();
  const { data: settingsData, isFetching } = useSiteSettingsQuery();
  const { data: recruitment } = useRecruitmentOverviewQuery();
  const clubInfo = settingsData?.clubInfo ?? CLUB_INFO;
  const membership = settingsData?.membership;
  const contributionAreas = settingsData?.join?.contributionAreas ?? CONTRIBUTION_AREAS;
  const queryArea = getAreaQuery(params);
  const queryDriveSlug = params.get('drive');

  const initialArea = contributionAreas.find(item => item.id === queryArea) ?? contributionAreas[0];
  const [area, setSelected] = useState(initialArea);
  const [selectedDriveSlug, setSelectedDriveSlug] = useState(queryDriveSlug || '');

  useEffect(() => { setSelected(initialArea); }, [initialArea]);
  useEffect(() => {
    if (queryDriveSlug) setSelectedDriveSlug(queryDriveSlug);
  }, [queryDriveSlug]);

  const allDrives = recruitment?.drives ?? [];
  const openDrives = allDrives.filter(d => d.isAcceptingApplications);
  const volunteerDrives = openDrives.filter(d => d.recruitmentType === 'PERMANENT_VOLUNTEER' || d.recruitmentType === 'EVENT_VOLUNTEER');
  const coreTeamDrives = openDrives.filter(d => d.recruitmentType === 'CORE_TEAM');
  const activeDrive = openDrives.find(d => d.slug === selectedDriveSlug) || null;
  const whatsappUrl = recruitment?.community?.whatsappUrl ?? clubInfo?.socials?.whatsapp;
  const officialEmail = recruitment?.community?.officialEmail ?? clubInfo?.socials?.email;

  return (
    <>
      <PageHeader title="Join the club" label="Join" description={JOIN_PAGE_HEADER.description} />
      <BackgroundSyncIndicator isFetching={isFetching} />
      <section className="section-space">
        <div className="page-container in-join-paths">
          <article className="in-copy">
            <Users size={28} className="in-accent" aria-hidden="true" />
            <h2 className="in-title">Join the community</h2>
            <p>{community.description} No application, approval, or website account is required.</p>
            <CommunityLink whatsappUrl={whatsappUrl} officialEmail={officialEmail} />
          </article>

          <article className="in-copy">
            <HandHeart size={28} className="in-accent" aria-hidden="true" />
            <h2 className="in-title">Become a volunteer</h2>
            <p>Support club workshops, hackathons, and campus activities as a permanent club volunteer or for an individual event.</p>
            {volunteerDrives.length > 0 ? (
              <div className="in-actions">
                {volunteerDrives.map(d => (
                  <a
                    key={d.slug}
                    className="in-text-link"
                    href="#application"
                    onClick={() => setSelectedDriveSlug(d.slug)}
                  >
                    Apply: {d.title}<ArrowDown size={17} aria-hidden="true" />
                  </a>
                ))}
              </div>
            ) : (
              <a className="in-text-link" href="#application">View volunteer status<ArrowDown size={17} aria-hidden="true" /></a>
            )}
          </article>

          <article className="in-copy">
            <Wrench size={28} className="in-accent" aria-hidden="true" />
            <h2 className="in-title">Join the core team</h2>
            <p>{organizing.description}</p>
            {coreTeamDrives.length > 0 ? (
              <div className="in-actions">
                {coreTeamDrives.map(d => (
                  <a
                    key={d.slug}
                    className="in-text-link"
                    href="#application"
                    onClick={() => setSelectedDriveSlug(d.slug)}
                  >
                    Apply: {d.title}<ArrowDown size={17} aria-hidden="true" />
                  </a>
                ))}
              </div>
            ) : (
              <a className="in-text-link" href="#application">Explore organizing roles<ArrowDown size={17} aria-hidden="true" /></a>
            )}
          </article>
        </div>
      </section>

      <section id="application" tabIndex={-1} className="section-space in-soft" aria-labelledby="application-title" aria-describedby="application-status">
        <div className="page-container in-application">
          <div className="in-copy">
            <h2 className="in-title">Ways to contribute</h2>
            <p>{ORGANIZING_SECTION.description}</p>
            <ul className="in-tags" aria-label="Organizing responsibilities">{ORGANIZING_SECTION.areas.map(item => <li key={item}>{item}</li>)}</ul>
            <fieldset className="in-filter">
              <legend>Contribution area</legend>
              <div className="in-controls">
                {contributionAreas.map(item => (
                  <label className="in-choice" key={item.id}>
                    <input className="sr-only" type="radio" name="contribution-area" value={item.id}
                      checked={area.id === item.id} aria-controls="contribution-detail" onChange={() => setSelected(item)} />
                    <span className="in-control">{item.title}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <section id="contribution-detail" className="in-contribution in-copy" aria-labelledby="contribution-title">
              <h3 className="in-subtitle" id="contribution-title">{area.title}</h3>
              <p>{area.description}</p>
              <ul className="in-checklist">{area.activities.map(activity => <li key={activity}><Check size={16} aria-hidden="true" />{activity}</li>)}</ul>
              <ul className="in-tags" aria-label="Tools and skills">{area.technologies.map(tool => <li key={tool}>{tool}</li>)}</ul>
            </section>
            <p className="in-form__note">{ORGANIZING_SECTION.disclaimer}</p>
          </div>

          {activeDrive ? (
            <RecruitmentApplicationForm
              key={activeDrive.slug}
              drive={activeDrive}
              defaultInterests={[area.title]}
              officialEmail={officialEmail}
              onBack={openDrives.length > 1 ? () => setSelectedDriveSlug('') : null}
            />
          ) : openDrives.length > 0 ? (
            <div className="in-form in-copy">
              <h2 className="in-title" id="application-title">Open recruitment drives</h2>
              <p className="in-form__note" id="application-status">
                Select an open recruitment drive below to submit your application.
              </p>
              <div className="in-actions">
                {openDrives.map(d => (
                  <button
                    key={d.slug}
                    type="button"
                    className="in-control"
                    onClick={() => setSelectedDriveSlug(d.slug)}
                  >
                    {d.title}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ApplicationUnavailable clubInfo={clubInfo} membership={membership} />
          )}
        </div>
      </section>
    </>
  );
}
