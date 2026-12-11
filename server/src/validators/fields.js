const SLUG = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

export function isEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isHttpsUrl(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value) || /[\\\s\u0000-\u001f\u007f]/u.test(value)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname && !url.username && !url.password);
  } catch {
    return false;
  }
}

export function isSitePath(value) {
  return /^\/(?!\/)[^\\\s\u0000-\u001f\u007f]*$/u.test(value);
}

export function isDestination(value) {
  return isHttpsUrl(value) || isSitePath(value) || /^#[a-z0-9][a-z0-9._-]*$/i.test(value) ||
    /^mailto:[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/i.test(value);
}

export function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isTimezone(value) {
  if (typeof value !== 'string' || /^[-+]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function calendarDateAt(instant, timeZone) {
  const parts = new Intl.DateTimeFormat('en', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(instant);
  const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${year.padStart(4, '0')}-${month}-${day}`;
}

export const text = (maxlength, required = false) => ({ type: String, trim: true, maxlength, required });
export const slug = () => ({ ...text(100, true), lowercase: true, match: SLUG, immutable: true });
export const order = () => ({ type: Number, default: 0, min: 0, max: 10_000, validate: Number.isInteger });
export const optionalInteger = (min, max = Number.MAX_SAFE_INTEGER) => ({
  type: Number, default: null, min, max, validate: value => value == null || Number.isSafeInteger(value),
});
export const optionalDate = () => ({ type: Date, default: null });
export const optionalUrl = (check = isHttpsUrl) => ({
  ...text(2048), default: null, validate: { validator: value => value == null || check(value), message: 'Invalid URL or destination.' },
});
export const localDate = () => ({
  ...text(10), default: null, validate: { validator: value => value == null || isCalendarDate(value), message: 'Invalid calendar date.' },
});
export const bounded = (type, max) => ({
  type: [type],
  default: () => [],
  validate: {
    validator: values => Array.isArray(values) && values.length <= max && values.every(value => value != null),
    message: `Use at most ${max} nonempty items.`,
  },
});
