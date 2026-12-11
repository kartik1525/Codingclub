import { calendarDateAt } from '../validators/fields.js';

export function getEventTemporalState(schedule, now = new Date()) {
  if (schedule?.verification !== 'confirmed' || !schedule.startsOn) return 'unconfirmed';
  const today = calendarDateAt(now, schedule.timezone);
  if (today < schedule.startsOn || (schedule.startAt && now < schedule.startAt)) return 'upcoming';
  if (schedule.endAt) return now < schedule.endAt ? 'ongoing' : 'elapsed';
  if (schedule.endsOn) return today <= schedule.endsOn ? 'ongoing' : 'elapsed';
  if (schedule.startAt) return 'elapsed';
  return today === schedule.startsOn ? 'ongoing' : 'elapsed';
}
