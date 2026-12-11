import { FEATURED_LEADS } from '../data/team.js';
import MemberPortrait from './MemberPortrait.jsx';

export default function CoreLeadershipRoster() {
  return (
    <ul className="home-leadership">
      {FEATURED_LEADS.map(member => (
        <li key={member.id} className="home-leader">
          <MemberPortrait member={member} className="home-leader__portrait" />
          <h3 className="home-item-title">{member.name}</h3>
          <p>{member.designation}</p>
          <details>
            <summary>Profile details<span className="sr-only"> for {member.name}</span></summary>
            <p>{member.branch}</p>
            <p>{member.shortDescription}</p>
          </details>
        </li>
      ))}
    </ul>
  );
}
