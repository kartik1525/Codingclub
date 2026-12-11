import { useRef, useState } from 'react';
import { ArrowUpRight, Mail } from 'lucide-react';
import { CallToAction, EmptyState, FilterBar, PageHeader } from '../components/InternalPage.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import { CLUB_INFO } from '../data/clubInfo.js';
import { PROJECTS, PROJECT_CATEGORIES } from '../data/projects.js';

export default function ProjectsPage() {
  const [category, setCategory] = useState('all');
  const firstFilterRef = useRef(null);
  const matching = PROJECTS.filter(project => category === 'all' || category === project.categoryId);

  function reset() {
    setCategory('all');
    firstFilterRef.current.focus();
  }

  return (
    <>
      <PageHeader title="Student projects" label="Projects" description="Discover the software and prototypes students build to solve problems for the club and campus." />
      <div className="page-container in-project-page">
        <div className="in-filter-band">
          <FilterBar label="Project category" options={PROJECT_CATEGORIES} value={category} onChange={setCategory} allRef={firstFilterRef} />
          <p role="status">{matching.length} {matching.length === 1 ? 'project' : 'projects'}</p>
        </div>
        {matching.length > 0
          ? <section className="in-project-list" aria-label="Projects">{matching.map(project => <ProjectCard key={project.id} project={project} />)}</section>
          : <EmptyState title="No published projects in this category" onReset={reset}>See all builds or get in touch about sharing a student project.</EmptyState>}
      </div>
      <CallToAction title="Share a student project" description="Get in touch about sharing a student project with the club.">
        <a className="in-text-link" href={CLUB_INFO.websiteRepository} target="_blank" rel="noopener noreferrer">Open the club repository<ArrowUpRight size={17} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
        <a className="membership-link" href={`mailto:${CLUB_INFO.socials.email}`}>Contact the club<Mail size={17} aria-hidden="true" /></a>
      </CallToAction>
    </>
  );
}
