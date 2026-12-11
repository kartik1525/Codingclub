import { Link } from 'react-router-dom';
import { ArrowUpRight, Check } from 'lucide-react';
import { BackgroundSyncIndicator, ContentErrorState, ContentLoadingState } from '../components/ContentStates.jsx';
import { ActionLink, CallToAction, PageHeader } from '../components/InternalPage.jsx';
import ResponsivePicture from '../components/ResponsivePicture.jsx';
import { ABOUT_CTA, ABOUT_PAGE_HEADER, COMMUNITY_GUIDELINES, ORIGIN_ETHOS, STUDENT_OUTCOMES } from '../data/about.js';
import { CLUB_INFO } from '../data/clubInfo.js';
import { PILLARS } from '../data/pillars.js';
import { STATS } from '../data/stats.js';
import { HERO_CONTENT } from '../data/home.js';
import { useAboutQuery } from '../hooks/queries/useHomeQueries.js';
import { useSiteSettingsQuery } from '../hooks/queries/useSiteSettings.js';

const principleActions = {
  learn: 'Browse workshops',
  build: 'Explore technical areas',
  compete: 'Browse competitions',
  connect: 'Meet the community',
};

export default function AboutPage() {
  const { data, isLoading, isError, isFetching, refetch } = useAboutQuery();
  const { data: settingsData } = useSiteSettingsQuery();
  const clubInfo = settingsData?.clubInfo ?? CLUB_INFO;

  if (isLoading) return <ContentLoadingState label="Loading about page…" />;
  if (isError) return <ContentErrorState title="Unable to load About page" onRetry={refetch} />;

  const header = data?.header ?? ABOUT_PAGE_HEADER;
  const origin = data?.origin ?? ORIGIN_ETHOS;
  const pillars = data?.pillars ?? PILLARS;
  const stats = data?.stats ?? STATS;
  const campusPhoto = data?.campusPhoto ?? HERO_CONTENT.campusPhoto;

  return (
    <>
      <PageHeader title="About the club" label="About" description={header.description} />
      <BackgroundSyncIndicator isFetching={isFetching && !isLoading} />

      <section className="section-space">
        <div className="page-container in-about-origin">
          <div className="in-copy">
            <p className="in-eyebrow">{clubInfo.institution}</p>
            <h2 className="in-title">Why we started</h2>
            {origin.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            <blockquote>{origin.quote}</blockquote>
          </div>
          <figure className="in-figure">
            <ResponsivePicture
              src={header.image.src}
              widths={[640]}
              maxWidth={1024}
              sizes="(min-width: 48rem) 48vw, 100vw"
              alt={header.image.alt}
              width="1024"
              height="682"
              loading="lazy"
              decoding="async"
            />
            <figcaption>{clubInfo.institution} · {clubInfo.fullCampusLocation}</figcaption>
          </figure>
        </div>
      </section>

      <section className="section-space in-soft" aria-labelledby="about-principles">
        <div className="page-container">
          <h2 id="about-principles" className="in-title">How we work together</h2>
          <div className="in-principles">
            {PILLARS.map(pillar => (
              <article key={pillar.id} className="in-copy">
                <h3 className="in-subtitle in-title-case">{pillar.id}</h3>
                <p><strong>{pillar.tagline}</strong></p>
                <p>{pillar.description}</p>
                <ul className="in-checklist">{pillar.deliverables.map(item => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}</ul>
                <Link to={pillar.actionHref} className="in-text-link">{principleActions[pillar.id]}<ArrowUpRight size={16} aria-hidden="true" /></Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section-space">
        <div className="page-container in-editorial-columns">
          <div className="in-copy">
            <figure className="in-figure in-about-campus">
              <img src={HERO_CONTENT.campusPhoto.src} alt={HERO_CONTENT.campusPhoto.alt} width="1024" height="576" loading="lazy" decoding="async" />
              <figcaption>BBS campus · {CLUB_INFO.fullCampusLocation}</figcaption>
            </figure>
            <h2 className="in-title">Purpose and affiliation</h2>
            <dl className="in-definition-list">{ORIGIN_ETHOS.ethosCards.map(item => (
              <div key={item.id}><dt>{item.title}</dt><dd>{item.description}</dd></div>
            ))}</dl>
          </div>
          <div className="in-copy">
            <h2 className="in-title">Our club culture</h2>
            <p>{COMMUNITY_GUIDELINES.description}</p>
            <dl className="in-definition-list">{COMMUNITY_GUIDELINES.rules.map(rule => (
              <div key={rule.tag}><dt>{rule.tag}</dt><dd>{rule.text}</dd></div>
            ))}</dl>
            <h3 className="in-subtitle">What members get out of it</h3>
            <ul className="in-checklist">{STUDENT_OUTCOMES.outcomes.map(item => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="in-impact" aria-labelledby="about-highlights">
        <div className="page-container">
          <h2 id="about-highlights" className="in-title">Community highlights</h2>
          <dl className="in-metrics">{STATS.filter(stat => stat.isVerified).map(stat => (
            <div key={stat.id}><dt>{stat.label}</dt><dd>{stat.value}</dd><dd>{stat.detail}</dd></div>
          ))}</dl>
        </div>
      </section>

      <CallToAction title="Build with us" description={ABOUT_CTA.description}>
        <ActionLink to={ABOUT_CTA.secondaryBtn.path}>Explore what we do</ActionLink>
        <ActionLink to={ABOUT_CTA.primaryBtn.path} primary>Join the community</ActionLink>
      </CallToAction>
    </>
  );
}
