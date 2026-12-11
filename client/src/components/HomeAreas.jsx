import { useState } from 'react';
import { ArrowUpRight, BrainCircuit, Code2, Network, Plus, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AREAS } from '../data/areas.js';

const AREA_ICONS = {
  'web-software': Code2,
  'ai-ml': BrainCircuit,
  dsa: Network,
  'hackathons-innovation': Trophy,
};

export default function HomeAreas() {
  const [activeArea, setActiveArea] = useState(null);

  return (
    <ul className="home-area-grid">
      {AREAS.map((area) => {
        const Icon = AREA_ICONS[area.id];
        const isOpen = activeArea === area.id;
        const panelId = `home-area-${area.id}`;

        return (
          <li key={area.id} className="home-area">
            <Icon size={29} strokeWidth={1.65} className="home-area__icon" aria-hidden="true" />
            <h3 className="home-item-title">
              <Link className="home-area__title" to={`/explore?area=${area.id}`}>
                {area.title} <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </h3>
            <p>{area.tagline}</p>
            <button
              type="button"
              className="home-area__toggle"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setActiveArea(isOpen ? null : area.id)}
            >
              <Plus size={16} aria-hidden="true" /> Topics<span className="sr-only"> for {area.title}</span>
            </button>
            <ul id={panelId} hidden={!isOpen} className="home-area__topics">
              {area.topics.slice(0, 3).map(topic => <li key={topic}>{topic}</li>)}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
