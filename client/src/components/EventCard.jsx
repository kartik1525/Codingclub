import { ArrowUpRight, Clock, Images, MapPin } from 'lucide-react';
import ResponsivePicture from './ResponsivePicture.jsx';

export default function EventCard({ event, presentation, media, onOpenGallery }) {
  const { date, dateText, label, status, registrationHref, registrationNotice } = presentation;
  const hasPhotos = Boolean(media?.gallery.length);
  const galleryLabel = hasPhotos ? 'View photo gallery' : 'Photo gallery unavailable';

  return (
    <article id={event.id} className="in-event">
      {date
        ? <time className="in-event__date" dateTime={date}>{dateText}</time>
        : <span className="in-event__date">{dateText}</span>}
      <div className="in-event__content in-copy">
        <div className="in-event__labels"><span>{event.category}</span><span>{label}</span></div>
        <h3 className="in-subtitle">{event.title}</h3>
        <p><strong>{event.tagline}</strong></p>
        <p>{status === 'completed' || status === 'upcoming' ? event.description : 'This listing records the original announcement. The club has yet to confirm that the event took place.'}</p>
        {(event.time || event.location) && (
          <ul className="in-event__location">
            {event.time && <li><Clock size={16} aria-hidden="true" />{event.time}</li>}
            {event.location && <li><MapPin size={16} aria-hidden="true" />{event.location}</li>}
          </ul>
        )}
        {event.tracks?.length > 0 && <ul className="in-tags" aria-label="Event topics">{event.tracks.map(track => <li key={track}>{track}</li>)}</ul>}
        {status === 'upcoming' && registrationHref && event.note && <p>{event.note}</p>}
        <div className="in-actions">
          {status === 'completed' && (hasPhotos || event.galleryPendingVerification) && (
            <button type="button" className="in-control" aria-haspopup="dialog" onClick={onOpenGallery}>
              <Images size={17} aria-hidden="true" /> {galleryLabel}<span className="sr-only"> for {event.title}</span>
            </button>
          )}
          {registrationHref && (
            <a className="membership-link" href={registrationHref} target="_blank" rel="noopener noreferrer">
              Register for event<ArrowUpRight size={17} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
          {registrationNotice && <p className="in-event__closed">{registrationNotice}</p>}
        </div>
      </div>
      {media?.cover && (
        <ResponsivePicture
          className="in-event__cover"
          {...media.cover}
          widths={[640]}
          maxWidth={media.cover.width}
          sizes="(min-width: 64rem) 24vw, (min-width: 40rem) 80vw, 100vw"
          loading="lazy"
          decoding="async"
        />
      )}
    </article>
  );
}
