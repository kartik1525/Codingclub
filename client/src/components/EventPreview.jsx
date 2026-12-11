import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import ResponsivePicture from './ResponsivePicture.jsx';

export default function EventPreview({ event, photo, presentation }) {
  const { date, dateText, label, registrationHref, registrationNotice } = presentation;
  const websiteUrl = event.eventWebsiteUrl;
  const showRegister = Boolean(registrationHref && registrationHref !== websiteUrl);

  return (
    <article className={photo ? 'home-event home-event--featured' : 'home-event'}>
      {photo && (
        <ResponsivePicture
          {...photo}
          widths={[640]}
          maxWidth={photo.width}
          sizes="(min-width: 40rem) 46vw, 100vw"
          className="home-event__photo"
          loading="lazy"
          decoding="async"
        />
      )}
      <div className="home-event__body">
        <div className="home-event__meta">
          {date ? <time dateTime={date}>{dateText}</time> : <span>{dateText}</span>}
          <span>{event.category}</span>
          <span>{label}</span>
          {registrationNotice && <span>{registrationNotice}</span>}
        </div>
        <h3 className="home-item-title">{event.title}</h3>
        <p>{event.tagline}</p>
        {websiteUrl && (
          <a className="home-text-link" href={websiteUrl} target="_blank" rel="noopener noreferrer">
            Visit Event Website <ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
        {showRegister && (
          <a className="home-text-link" href={registrationHref} target="_blank" rel="noopener noreferrer">
            Register for event <ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
        {event.registrationMode === 'internal' && event.registrationOpen && (
          <Link className="home-text-link" to={`/events#${event.id}`}>
            {event.registrationFormat === 'team' ? 'Register Team' : 'Register Now'} <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        )}
        <Link className="home-text-link" to={`/events#${event.id}`} aria-label={`Event details for ${event.title}`}>
          Event details <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
