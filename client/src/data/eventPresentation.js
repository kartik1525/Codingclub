const campusDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});

const dateLabel = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: 'short', day: '2-digit',
});

export function getCampusEventDate(now = new Date()) {
  const parts = Object.fromEntries(campusDate.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function getDatedEvent(event) {
  if (event.dateConfirmed === false || !/^\d{4}-\d{2}-\d{2}$/.test(event.date)) return null;
  const timestamp = Date.parse(`${event.date}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().startsWith(event.date) ? event.date : null;
}

function getRegistrationHref(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function getEventPresentation(event, today = getCampusEventDate()) {
  const date = getDatedEvent(event);
  const dateText = date ? event.formattedDate || dateLabel.format(Date.parse(`${date}T00:00:00Z`)) : 'Date awaiting confirmation';
  const base = { date, dateText, registrationHref: null, registrationNotice: null };

  if (event.status === 'completed') return { ...base, status: 'completed', label: 'Completed' };
  if (date && date < today) return { ...base, status: 'elapsed', label: 'Status unconfirmed · date passed', registrationNotice: 'Registration closed' };
  if (date && event.status === 'upcoming') {
    const registrationHref = event.registrationOpen ? getRegistrationHref(event.registrationUrl) : null;
    return {
      ...base,
      status: 'upcoming',
      label: 'Upcoming',
      registrationHref,
      registrationNotice: registrationHref ? null : 'Registration unavailable',
    };
  }
  return { ...base, status: 'unconfirmed', label: 'Status unconfirmed', registrationNotice: 'Registration unavailable' };
}
