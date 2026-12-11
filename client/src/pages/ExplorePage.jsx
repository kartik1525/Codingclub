import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BrainCircuit, Check, ChevronRight, Code2, Cpu, Database, GitBranch, Globe, Layers, Network, Shield, Sparkles, Terminal, Trophy } from 'lucide-react';
import { BackgroundSyncIndicator, ContentEmptyState, ContentErrorState, ContentLoadingState } from '../components/ContentStates.jsx';
import { ActionLink, CallToAction, PageHeader } from '../components/InternalPage.jsx';
import { getAreaQuery } from '../data/areaQuery.js';
import { AREAS_PAGE_HEADER } from '../data/areas.js';
import { useTechnicalAreasQuery } from '../hooks/queries/useTechnicalAreaQueries.js';

const icons = {
  'web-software': Code2,
  'ai-ml': BrainCircuit,
  dsa: Network,
  'hackathons-innovation': Trophy,
  'code-2': Code2,
  'brain-circuit': BrainCircuit,
  network: Network,
  trophy: Trophy,
  terminal: Terminal,
  cpu: Cpu,
  globe: Globe,
  database: Database,
  shield: Shield,
  layers: Layers,
  'git-branch': GitBranch,
  sparkles: Sparkles,
};

export default function ExplorePage() {
  const [searchParams] = useSearchParams();
  const queryArea = getAreaQuery(searchParams);
  const { data, isLoading, isError, isFetching, refetch } = useTechnicalAreasQuery();
  const areas = data?.items ?? [];
  const defaultId = areas.find(item => item.id === 'dsa')?.id ?? areas[0]?.id ?? 'dsa';
  const initialId = queryArea ? (areas.find(item => item.id === queryArea)?.id ?? areas[0]?.id ?? defaultId) : defaultId;
  const [selected, setSelected] = useState(initialId);
  const area = areas.find(item => item.id === selected) || areas[0];
  const Icon = area ? (icons[area.icon] || icons[area.id] || Code2) : Code2;
  const contribution = area?.id === 'hackathons-innovation' ? 'hackathons' : 'technical';

  useEffect(() => { setSelected(initialId); }, [initialId]);

  return (
    <>
      <PageHeader title="Technical areas" label="Explore" description={AREAS_PAGE_HEADER.description} />
      <BackgroundSyncIndicator isFetching={isFetching && !isLoading} />
      {isLoading ? (
        <ContentLoadingState label="Loading technical areas…" />
      ) : isError ? (
        <ContentErrorState title="Unable to load technical areas" onRetry={refetch} />
      ) : areas.length === 0 ? (
        <ContentEmptyState title="No technical areas published yet" description="Technical areas will appear here once published." />
      ) : (
      <section className="section-space" aria-label="Technical area directory">
        <div className="page-container in-directory">
          <div className="in-copy">
            <h2 className="in-subtitle" id="area-selector-title">Choose an area</h2>
            <fieldset className="in-directory__choices" aria-labelledby="area-selector-title">
              {areas.map(item => {
                const AreaIcon = icons[item.icon] || icons[item.id] || Code2;
                const active = item.id === area.id;
                return (
                  <label className="in-choice" key={item.id}>
                    <input className="sr-only" type="radio" name="technical-area" value={item.id}
                      checked={active} aria-controls="area-detail" onChange={() => setSelected(item.id)} />
                    <span className="in-directory__choice">
                      <AreaIcon size={20} aria-hidden="true" />
                      <span>{item.shortTitle}</span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </span>
                  </label>
                );
              })}
            </fieldset>
          </div>

          <section id="area-detail" className="in-area-detail in-copy" aria-labelledby="area-title">
            <Icon size={30} className="in-accent" aria-hidden="true" />
            <h2 className="in-title" id="area-title">{area.title}</h2>
            <p><strong>{area.tagline}</strong></p>
            <p>{area.overview}</p>
            <div className="in-editorial-columns in-area-detail__topics">
              <div>
                <h3 className="in-subtitle">Topics</h3>
                <ul className="in-checklist">{area.topics.map(topic => <li key={topic}><Check size={16} aria-hidden="true" />{topic}</li>)}</ul>
                <h3 className="in-subtitle in-stack-heading">Tools and technologies</h3>
                <ul className="in-tags">{area.technologies.map(tool => <li key={tool}>{tool}</li>)}</ul>
              </div>
              <div>
                <h3 className="in-subtitle">What members do</h3>
                <dl className="in-definition-list">{area.detailedActivities.map(item => (
                  <div key={item.title}><dt>{item.title}</dt><dd>{item.description}</dd></div>
                ))}</dl>
              </div>
            </div>
            <ActionLink to={`/join?area=${contribution}#application`}>Explore ways to contribute</ActionLink>
          </section>
        </div>
      </section>
      )}
      <CallToAction title="Find people to build with" description="You can explore more than one area, try a new topic, or bring a project you already have in mind.">
        <ActionLink to="/events">See club activities</ActionLink>
        <ActionLink to="/join" primary>Join the club</ActionLink>
      </CallToAction>
    </>
  );
}
