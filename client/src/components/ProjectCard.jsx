import { ArrowUpRight } from 'lucide-react';
import ResponsivePicture from './ResponsivePicture.jsx';

export default function ProjectCard({ project }) {
  const hasScreenshot = project.id === 'bbs-official-web' && project.image;
  return (
    <article className={`in-project ${hasScreenshot ? 'in-project--featured' : ''}`}>
      <div className="in-copy">
        <p className="in-eyebrow">{project.status}</p>
        <h2 className="in-title">{project.title}</h2>
        <p><strong>{project.tagline}</strong></p>
        <p>{project.description}</p>
        <ul className="in-tags" aria-label="Technology stack">{project.techTags.map(tech => <li key={tech}>{tech}</li>)}</ul>
        <p className="in-project__credits">{project.year} · {project.category} · {project.contributors.join(', ')}</p>
        {project.context && <details className="in-project__details"><summary>Project context</summary><p>{project.context}</p></details>}
        {project.verifiedRepoUrl
          ? <a href={project.verifiedRepoUrl} className="in-text-link" target="_blank" rel="noopener noreferrer">View source on GitHub<ArrowUpRight size={17} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
          : <p>Public source and demo links are currently unavailable.</p>}
      </div>
      {hasScreenshot && (
        <figure className="in-figure in-project__image">
          <ResponsivePicture
            src={project.image}
            widths={[800]}
            maxWidth={1400}
            sizes="(min-width: 48rem) 45vw, 100vw"
            alt="Earlier version of the BBS Coding Club homepage"
            width="1400"
            height="694"
            loading="lazy"
            decoding="async"
          />
          <figcaption>Earlier version of the club website</figcaption>
        </figure>
      )}
    </article>
  );
}
