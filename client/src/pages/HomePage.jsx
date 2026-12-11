import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Camera } from 'lucide-react';
import { BackgroundSyncIndicator, ContentErrorState, ContentLoadingState } from '../components/ContentStates.jsx';
import Hero from '../components/Hero.jsx';
import StatsSection from '../components/StatsSection.jsx';
import HomeAreas from '../components/HomeAreas.jsx';
import EventPreview from '../components/EventPreview.jsx';
import CoreLeadershipRoster from '../components/CoreLeadershipRoster.jsx';
import ResponsivePicture from '../components/ResponsivePicture.jsx';
import TerminalBlock from '../components/TerminalBlock.jsx';

const EventGalleryModal = lazy(() => import('../components/EventGalleryModal.jsx'));
import { CLUB_INFO } from '../data/clubInfo.js';
import { getEventPresentation } from '../data/eventPresentation.js';
import useCampusEventDate from '../hooks/useCampusEventDate.js';
import { useHomeQuery } from '../hooks/queries/useHomeQueries.js';
import { HERO_CONTENT } from '../data/home.js';
import { PILLARS } from '../data/pillars.js';
import '../styles/home.css';

const officialProjectId = 'bbs-official-web';

function MoreLink({ to, children }) {
  return <Link className="home-text-link" to={to}>{children} <ArrowUpRight size={17} aria-hidden="true" /></Link>;
}

function SectionHeading({ id, title, description, action }) {
  return (
    <div className="home-section-heading">
      <div>
        <h2 id={id} className="home-section-title">{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

export default function HomePage() {
  const [openPhoto, setOpenPhoto] = useState(null);
  const today = useCampusEventDate();
  const { data, isLoading, isError, isFetching, refetch } = useHomeQuery({ today });

  if (isLoading) return <ContentLoadingState label="Loading BBS Coding Club…" />;
  if (isError) return <ContentErrorState title="Unable to load homepage" onRetry={refetch} />;

  const rawEvents = data?.events ?? [];
  const listedEvents = rawEvents.map(event => ({
    event,
    presentation: data?.source === 'api'
      ? {
          date: event.date,
          dateText: event.formattedDate,
          label: event.label,
          status: event.status,
          registrationHref: event.registrationOpen ? event.registrationUrl : null,
          registrationNotice: event.registrationNotice,
        }
      : getEventPresentation(event, today),
  }));
  const workshop = rawEvents.find(event => event.id === 'github-workshop');
  const featuredWorkshop = listedEvents.find(({ event }) => event === workshop);
  const hasUpcoming = listedEvents.some(({ presentation }) => presentation.status === 'upcoming');
  const otherEvents = listedEvents.filter(({ event }) => event !== workshop).sort((a, b) => {
    const upcomingDifference = Number(b.presentation.status === 'upcoming') - Number(a.presentation.status === 'upcoming');
    return upcomingDifference || (b.presentation.date ?? '').localeCompare(a.presentation.date ?? '');
  });
  const projects = data?.projects ?? [];
  const featuredGallery = data?.featuredGallery;
  const workshopPhotos = featuredGallery?.previews ?? [];
  const homeGalleryEvent = featuredGallery;
  const workshopMedia = workshop?.coverMedia ? { cover: workshop.coverMedia } : null;
  const clubInfo = data?.settings ?? CLUB_INFO;

  return (
    <div className="home-page">
      <BackgroundSyncIndicator isFetching={isFetching && !isLoading} />
      <Hero />
      <StatsSection />

      <section id="about" className="section-space" aria-labelledby="home-about-title">
        <div className="page-container home-about">
          <figure className="home-about__image">
            <ResponsivePicture
              src={HERO_CONTENT.campusPhoto.src}
              widths={[640]}
              maxWidth={1024}
              sizes="(min-width: 40rem) 46vw, 100vw"
              alt={HERO_CONTENT.campusPhoto.alt}
              width="1024"
              height="576"
              loading="lazy"
              decoding="async"
            />
            <figcaption>{CLUB_INFO.institution}</figcaption>
          </figure>
          <div>
            <h2 id="home-about-title" className="home-section-title">Built by students,<br /> open to curiosity.</h2>
            <p className="home-lead">We’re a student-led club at BBS. Bring a question, a project idea, or a problem you’re stuck on and work through it with peers.</p>
            <ul className="home-principles">
              {PILLARS.map(pillar => <li key={pillar.id}><Link to={pillar.actionHref}>{pillar.id} <ArrowUpRight size={14} aria-hidden="true" /></Link></li>)}
            </ul>
            <MoreLink to="/about">About the Club</MoreLink>
          </div>
        </div>
      </section>

      <section id="areas" className="section-space home-soft" aria-labelledby="home-areas-title">
        <div className="page-container">
          <SectionHeading id="home-areas-title" title="Technical areas" description="Find a topic to explore and a group to build with." action={<MoreLink to="/explore">Explore all areas</MoreLink>} />
          <HomeAreas />
        </div>
      </section>

      <section id="events" className="section-space" aria-labelledby="home-events-title">
        <div className="page-container">
          <SectionHeading id="home-events-title" title="Events & activities" description="Workshops, study jams, and campus hackathons." action={<MoreLink to="/events">View all events</MoreLink>} />
          {!hasUpcoming && <p className="home-event-note">No upcoming events are currently listed. Explore the archive for past workshops and activities.</p>}
          <div className="home-events-layout">
            {featuredWorkshop && <EventPreview {...featuredWorkshop} photo={workshopMedia?.cover} />}
            <div className="home-event-list">{otherEvents.map(item => <EventPreview key={item.event.id} {...item} />)}</div>
          </div>
        </div>
      </section>

      <section id="projects" className="section-space home-soft" aria-labelledby="home-projects-title">
        <div className="page-container">
          <SectionHeading id="home-projects-title" title="Student projects" description="Tools students build for the club and campus." action={<MoreLink to="/projects">View all projects</MoreLink>} />
          <div className="home-projects">
            {projects.map(project => (
              <article key={project.id} className="home-project">
                {project.id === officialProjectId && project.image && (
                  <figure>
                    <ResponsivePicture
                      src={project.image}
                      widths={[800]}
                      maxWidth={1400}
                      sizes="(min-width: 40rem) 50vw, 100vw"
                      alt="Earlier version of the BBS Coding Club homepage"
                      width="1400"
                      height="694"
                      loading="lazy"
                      decoding="async"
                    />
                    <figcaption>Earlier version of the club site</figcaption>
                  </figure>
                )}
                <div className="home-project__body">
                  <p className="home-project__category">{project.category}</p>
                  <h3 className="home-item-title">{project.title}</h3>
                  <p>{project.tagline}</p>
                  <ul className="home-project__stack" aria-label="Technology stack">{project.techTags.map(tag => <li key={tag}>{tag}</li>)}</ul>
                  {project.verifiedRepoUrl ? (
                    <a className="home-text-link" href={project.verifiedRepoUrl}>Website source on GitHub <ArrowUpRight size={16} aria-hidden="true" /></a>
                  ) : <MoreLink to="/projects">Project overview</MoreLink>}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="team" className="section-space" aria-labelledby="home-team-title">
        <div className="page-container">
          <SectionHeading id="home-team-title" title="Club leadership" description="Meet the students who organize activities and support the club." action={<MoreLink to="/team">Meet the full team</MoreLink>} />
          <CoreLeadershipRoster />
        </div>
      </section>

      <section id="gallery" className="section-space home-institutional" aria-labelledby="home-gallery-title">
        <div className="page-container">
          <SectionHeading id="home-gallery-title" title="Life at BBS Coding Club"
            description={workshopPhotos.length ? 'Inside the hands-on Git & GitHub workshop at BBS.' : 'Verified workshop photos are currently unavailable.'}
            action={workshop && <MoreLink to={`/events#${workshop.id}`}>Find the event gallery</MoreLink>} />
          {workshopPhotos.length > 0 && (
            <div className="home-gallery">
              {workshopPhotos.map((photo, index) => (
                <button key={photo.src} type="button" aria-haspopup="dialog" aria-label={`Open workshop photo ${index + 1}: ${photo.alt}`}
                  onClick={event => setOpenPhoto({ index, trigger: event.currentTarget })}>
                  <ResponsivePicture
                    {...photo}
                    widths={[640]}
                    maxWidth={photo.width}
                    sizes={index === 0 ? '(min-width: 40rem) 44vw, 100vw' : '(min-width: 40rem) 28vw, 50vw'}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <span aria-hidden="true"><Camera size={19} /></span>
                </button>
              ))}
            </div>
          )}
        </div>
        {openPhoto && (
          <Suspense fallback={null}>
            <EventGalleryModal initialIndex={openPhoto.index} event={homeGalleryEvent} returnFocusTo={openPhoto.trigger} onClose={() => setOpenPhoto(null)} />
          </Suspense>
        )}
      </section>

      <TerminalBlock />

      <section id="join" className="section-space home-join" aria-labelledby="home-join-title">
        <div className="page-container home-join__layout">
          <div>
            <h2 id="home-join-title" className="home-section-title">Build something with us.</h2>
            <p>Meet student developers, find teammates, and join the next conversation.</p>
          </div>
          <div className="home-join__actions">
            <Link to="/join" className="membership-link">Join the Club <ArrowRight size={17} aria-hidden="true" /></Link>
            {clubInfo?.socials?.whatsapp && (
              <a href={clubInfo.socials.whatsapp} className="home-text-link">Join on WhatsApp <ArrowUpRight size={17} aria-hidden="true" /></a>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
