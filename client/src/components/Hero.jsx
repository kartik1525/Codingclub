import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, MapPin } from 'lucide-react';
import ResponsivePicture from './ResponsivePicture.jsx';
import { CLUB_INFO } from '../data/clubInfo.js';
import { ABOUT_PAGE_HEADER } from '../data/about.js';

export default function Hero() {
  return (
    <section id="hero" className="home-hero home-institutional" aria-labelledby="home-title">
      <div className="page-container home-hero__layout">
        <div className="home-hero__copy">
          <p className="home-kicker">Student-led coding community</p>
          <h1 id="home-title">Where ideas become <em>innovation.</em></h1>
          <p className="home-hero__intro">
            At {CLUB_INFO.institution}, students learn together, build useful software, and put their skills to work in workshops and hackathons.
          </p>
          <div className="home-hero__actions">
            <Link className="membership-link" to="/join" id="hero-join-btn">
              Join the Club <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <a className="home-outline-link" href="#areas">Explore areas <ArrowDown size={17} aria-hidden="true" /></a>
          </div>
        </div>
        <figure className="home-hero__figure home-hero__figure--reveal">
          <ResponsivePicture
            src={ABOUT_PAGE_HEADER.image.src}
            widths={[640]}
            maxWidth={1024}
            sizes="(min-width: 48rem) 50vw, 100vw"
            alt={ABOUT_PAGE_HEADER.image.alt}
            width="1024"
            height="682"
            fetchPriority="high"
            decoding="async"
          />
          <figcaption><MapPin size={15} aria-hidden="true" /> BBS campus · {CLUB_INFO.fullCampusLocation}</figcaption>
        </figure>
      </div>
    </section>
  );
}
