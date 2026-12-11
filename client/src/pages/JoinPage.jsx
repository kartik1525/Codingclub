import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, Check, Mail, Users, Wrench } from 'lucide-react';
import { PageHeader } from '../components/InternalPage.jsx';
import { getAreaQuery } from '../data/areaQuery.js';
import { CLUB_INFO } from '../data/clubInfo.js';
import { CONTRIBUTION_AREAS, JOIN_PAGE_HEADER, JOIN_WAYS, ORGANIZING_SECTION } from '../data/join.js';

const [community, organizing] = JOIN_WAYS;

function CommunityLink() {
  return (
    <a className="membership-link" href={CLUB_INFO.socials.whatsapp} target="_blank" rel="noopener noreferrer">
      Join on WhatsApp<ArrowUpRight size={17} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function ApplicationUnavailable() {
  return (
    <div className="in-form in-copy">
      <h2 className="in-title" id="application-title">Organizing-team applications</h2>
      <p className="in-form__note" id="application-status"><strong>Online applications are currently unavailable.</strong></p>
      <p>Explore the contribution areas and join the WhatsApp community for updates. For organizing-team enquiries, email the club.</p>
      <div className="in-actions">
        <CommunityLink />
        <a className="in-text-link" href={`mailto:${CLUB_INFO.socials.email}`}>Email the club<Mail size={17} aria-hidden="true" /></a>
      </div>
    </div>
  );
}

export default function JoinPage() {
  const [params] = useSearchParams();
  const queryArea = getAreaQuery(params);
  const initialArea = CONTRIBUTION_AREAS.find(item => item.id === queryArea) ?? CONTRIBUTION_AREAS[0];
  const [area, setSelected] = useState(initialArea);

  useEffect(() => { setSelected(initialArea); }, [initialArea]);

  return (
    <>
      <PageHeader title="Join the club" label="Join" description={JOIN_PAGE_HEADER.description} />
      <section className="section-space">
        <div className="page-container in-join-paths">
          <article className="in-copy">
            <Users size={28} className="in-accent" aria-hidden="true" />
            <h2 className="in-title">Join the community</h2>
            <p>{community.description}</p>
            <CommunityLink />
          </article>
          <article className="in-copy">
            <Wrench size={28} className="in-accent" aria-hidden="true" />
            <h2 className="in-title">Help organize activities</h2>
            <p>{organizing.description}</p>
            <a className="in-text-link" href="#application">Explore organizing roles<ArrowDown size={17} aria-hidden="true" /></a>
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
                {CONTRIBUTION_AREAS.map(item => (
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
          <ApplicationUnavailable />
        </div>
      </section>
    </>
  );
}
