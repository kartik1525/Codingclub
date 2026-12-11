import { lazy, Suspense, useRef, useState } from 'react';
import { BackgroundSyncIndicator, ContentEmptyState, ContentErrorState, ContentLoadingState } from '../components/ContentStates.jsx';
import EventCard from '../components/EventCard.jsx';
import { EmptyState, FilterBar, PageHeader } from '../components/InternalPage.jsx';

const EventGalleryModal = lazy(() => import('../components/EventGalleryModal.jsx'));
import { EVENT_CATEGORIES, EVENT_STATUSES } from '../data/events.js';
import { getArchiveMedia } from '../data/eventMedia.js';
import { getEventPresentation } from '../data/eventPresentation.js';
import { useEventsQuery } from '../hooks/queries/useEventQueries.js';
import useCampusEventDate from '../hooks/useCampusEventDate.js';

export default function EventsPage() {
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [gallery, setGallery] = useState(null);
  const firstFilterRef = useRef(null);
  const today = useCampusEventDate();
  const { data, isLoading, isError, isFetching, refetch } = useEventsQuery({ today });
  const rawEvents = data?.items ?? [];

  const events = rawEvents.map(event => ({
    event,
    presentation: data?.source === 'api'
      ? {
          date: event.date,
          dateText: event.formattedDate,
          label: event.label,
          status: event.status,
          registrationHref: event.registrationOpen ? event.registrationUrl : null,
          registrationNotice: event.registrationNotice,
        }
      : getEventPresentation(event, today),
  }));
  const matching = events.filter(({ event, presentation }) =>
    (category === 'all' || category === event.category) &&
    (status === 'all' || status === presentation.status));
  const upcoming = matching.filter(item => item.presentation.status === 'upcoming').sort((a, b) => a.presentation.date.localeCompare(b.presentation.date));
  const history = matching.filter(item => item.presentation.status !== 'upcoming').sort((a, b) =>
    (b.presentation.date ?? '').localeCompare(a.presentation.date ?? ''));
  const reset = () => {
    setCategory('all');
    setStatus('all');
    firstFilterRef.current.focus();
  };

  function renderEvents(items) {
    return items.map(({ event, presentation }) => {
      const media = getArchiveMedia(event);
      return <EventCard key={event.id} event={event} presentation={presentation} media={media}
        onOpenGallery={click => setGallery({
          event: { ...event, formattedDate: presentation.date ? presentation.dateText : null, gallery: media?.gallery ?? [], galleryAlt: media?.galleryAlt },
          trigger: click.currentTarget,
        })} />;
    });
  }

  return (
    <>
      <PageHeader title="Events & workshops" label="Events" description="Explore what students learn and build together, from lab workshops and study jams to campus hackathons." />
      <BackgroundSyncIndicator isFetching={isFetching && !isLoading} />
      {isLoading ? (
        <ContentLoadingState label="Loading events…" />
      ) : isError ? (
        <ContentErrorState title="Unable to load events" onRetry={refetch} />
      ) : rawEvents.length === 0 ? (
        <ContentEmptyState title="No events published yet" description="Upcoming workshops, study jams, and hackathons will appear here once published." />
      ) : (
      <div className="page-container in-event-page">
        <div className="in-filter-band">
          <FilterBar label="Event category" options={EVENT_CATEGORIES} value={category} onChange={setCategory} allRef={firstFilterRef} />
          <FilterBar label="Event status" options={EVENT_STATUSES} value={status} onChange={setStatus} />
          <p role="status">{matching.length} {matching.length === 1 ? 'event' : 'events'}</p>
        </div>
        {matching.length === 0 ? (
          <EmptyState title={status === 'upcoming' ? 'No upcoming events match' : 'No events match these filters'} onReset={reset}>
            Try another category or reset the filters to see the event history.
          </EmptyState>
        ) : (
          <>
            {upcoming.length > 0 && <section className="in-event-group"><h2 className="in-title">Upcoming events</h2>{renderEvents(upcoming)}</section>}
            {history.length > 0 && (
              <section className="in-event-group">
                <h2 className="in-title">Event history</h2>
                {category === 'all' && status === 'all' && upcoming.length === 0 && <p>No upcoming events are currently listed.</p>}
                {renderEvents(history)}
              </section>
            )}
          </>
        )}
      </div>
      )}
      {gallery && (
        <Suspense fallback={null}>
          <EventGalleryModal event={gallery.event} returnFocusTo={gallery.trigger} onClose={() => setGallery(null)} />
        </Suspense>
      )}
    </>
  );
}
