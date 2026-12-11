import { STATS } from '../data/stats.js';

const HIGHLIGHT_LABELS = {
  'community-network': 'Community members',
  'core-builders': 'Core student organizers',
  'foundation-year': 'Founded at BBS',
};

export default function StatsSection() {
  const metrics = STATS.filter(stat => stat.isVerified && HIGHLIGHT_LABELS[stat.id]);

  return (
    <section id="stats" className="home-stats" aria-labelledby="stats-title">
      <div className="page-container home-stats__layout">
        <h2 id="stats-title">Community<br className="hidden lg:block" /> highlights</h2>
        <dl>
          {metrics.map(stat => (
            <div key={stat.id}>
              <dt>{HIGHLIGHT_LABELS[stat.id]}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
