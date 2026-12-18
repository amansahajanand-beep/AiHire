import { useEffect, useState } from 'react';
import { fetchScreeningUsage } from '../api/resume';
import { getPlanInfo } from '../utils/planInfo';

/** The usage warning shows once this many (or fewer) monthly screenings are left. Same count as the Plan & Usage box. */
export const LOW_SCREENINGS_LEFT = 10;

/**
 * Monthly profile screenings left for a Free account, as the server counts them (completed screenings this billing
 * month) against the plan's allowance. `ready` stays false until the server has answered, and for every other plan, so
 * nothing is shown that is not a real count.
 */
export default function useScreeningsLeft(plan) {
  const info = getPlanInfo(plan);
  const [monthly, setMonthly] = useState(null);

  useEffect(() => {
    if (!info.isFree) return undefined;
    let alive = true;
    fetchScreeningUsage()
      .then((u) => { if (alive) setMonthly(u); })
      .catch(() => {});
    return () => { alive = false; };
  }, [info.isFree]);

  const limit = monthly && typeof monthly.limit === 'number'
    ? monthly.limit
    : (info.screenings && !info.screenings.unlimited ? info.screenings.value : null);
  const used = monthly && typeof monthly.used === 'number' ? monthly.used : null;
  const ready = info.isFree && typeof limit === 'number' && limit > 0 && used !== null;
  return {
    ready,
    limit: ready ? limit : null,
    used: ready ? used : null,
    remaining: ready ? Math.max(0, limit - used) : null,
  };
}
