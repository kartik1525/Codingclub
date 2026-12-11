import { useEffect, useState } from 'react';
import { getCampusEventDate } from '../data/eventPresentation.js';

export default function useCampusEventDate() {
  const [today, setToday] = useState(getCampusEventDate);

  useEffect(() => {
    let timer;

    function refresh() {
      clearTimeout(timer);
      const now = new Date();
      const date = getCampusEventDate(now);
      setToday(date);
      // Asia/Kolkata uses UTC+05:30 year-round. Refresh at the next campus midnight.
      const midnight = Date.parse(`${date}T00:00:00+05:30`) + 86_400_000;
      timer = setTimeout(refresh, midnight - now.getTime());
    }

    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return today;
}
