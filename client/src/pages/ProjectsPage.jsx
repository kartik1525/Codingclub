import { useRef, useState } from 'react';
import { ArrowUpRight, Mail } from 'lucide-react';
import { BackgroundSyncIndicator, ContentEmptyState, ContentErrorState, ContentLoadingState } from '../components/ContentStates.jsx';
import { CallToAction, EmptyState, FilterBar, PageHeader } from '../components/InternalPage.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import { PROJECT_CATEGORIES } from '../data/projects.js';
import { useProjectsQuery } from '../hooks/queries/useProjectQueries.js';
import { useSiteSettingsQuery } from '../hooks/queries/useSiteSettings.js';

export default function ProjectsPage() {
  const [category, setCategory] = useState('all');
  const firstFilterRef = useRef(null);
  const { data, isLoading, isError, isFetching, refetch } = useProjectsQuery();
  const { data: settingsData } = useSiteSettingsQuery();

  const projects = data?.items ?? [];
  const categories = data?.categories ?? PROJECT_CATEGORIES;
  const clubInfo = settingsData?.clubInfo;
  const matching = projects.filter(project => category === 'all' || category === project.categoryId);

  function reset() {
    setCategory('all');
    firstFilterRef.current?.focus();
  }

  return (
    <>
      <PageHeader title="Student projects" label="Projects" description="Discover the software and prototypes students build to solve problems for the club and campus." />
      <BackgroundSyncIndicator isFetching={isFetching && !isLoading} />
      {isLoading ? (
        <ContentLoadingState label="Loading student projects…" />
      ) : isError ? (
        <ContentErrorState title="Unable to load projects" onRetry={refetch} />
      ) : projects.length === 0 ? (
        <ContentEmptyState title="No published projects yet" description="Check back soon for student software builds and open-source repositories." />
      ) : (
        <div className="page-container in-project-page">
          <div className="in-filter-band">
            <FilterBar label="Project category" options={categories} value={category} onChange={setCategory} allRef={firstFilterRef} />
            <p role="status">{matching.length} {matching.length === 1 ? 'project' : 'projects'}</p>
          </div>
          {matching.length > 0
            ? <section className="in-project-list" aria-label="Projects">{matching.map(project => <ProjectCard key={project.id} project={project} />)}</section>
            : <EmptyState title="No published projects in this category" onReset={reset}>See all builds or get in touch about sharing a student project.</EmptyState>}
        </div>
      )}
      <CallToAction title="Share a student project" description="Get in touch about sharing a student project with the club.">
        {clubInfo?.websiteRepository && (
          <a className="in-text-link" href={clubInfo.websiteRepository} target="_blank" rel="noopener noreferrer">Open the club repository<ArrowUpRight size={17} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
        )}
        {clubInfo?.socials?.email && (
          <a className="membership-link" href={`mailto:${clubInfo.socials.email}`}>Contact the club<Mail size={17} aria-hidden="true" /></a>
        )}
      </CallToAction>
    </>
  );
}
