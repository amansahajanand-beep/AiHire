// Date ranges for the dashboard's screening chart. The server returns consecutive weeks (Monday start) or months ending
// with the current one, in the viewer's own time zone, so each point's range follows from its position.

const KIND_BY_COUNT = { 8: 'week', 12: 'month' }; // the server sends 14 days, 8 weeks, 12 months or 5 years

const month = (d) => d.toLocaleDateString('en-GB', { month: 'short' });
// One short line for the axis: "7–13 Dec", or "30 Nov–6 Dec" when the week crosses into the next month.
const axisRange = (start, end) => (start.getMonth() === end.getMonth()
  ? `${start.getDate()}–${end.getDate()} ${month(end)}`
  : `${start.getDate()} ${month(start)}–${end.getDate()} ${month(end)}`);
const full = (d) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

/** Adds `range` (axis, one line) and `title` (tooltip and table, with the year) to week and month points, and the `title` to day points. */
export function withPeriodRanges(points, today = new Date()) {
  // Year points are already named ("2026"); "All" can return any number of them, including 8 or 12.
  if (/^\d{4}$/.test(points[0]?.label || '')) return points;
  // Day points: the last one is today. The axis keeps the server's short label; the tooltip adds the year.
  if (points.length === 14) {
    return points.map((point, i) => ({
      ...point,
      title: full(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (13 - i))),
    }));
  }
  const kind = KIND_BY_COUNT[points.length];
  if (!kind) return points;
  const monday = today.getDate() - ((today.getDay() + 6) % 7);
  return points.map((point, i) => {
    const back = points.length - 1 - i;
    const start = kind === 'week'
      ? new Date(today.getFullYear(), today.getMonth(), monday - 7 * back)
      : new Date(today.getFullYear(), today.getMonth() - back, 1);
    const end = kind === 'week'
      ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)
      : new Date(start.getFullYear(), start.getMonth() + 1, 0);
    return { ...point, range: axisRange(start, end), title: `${full(start)} – ${full(end)}` };
  });
}
