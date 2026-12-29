const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidDateString(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidTimeString(value: string): boolean {
  return TIME_RE.test(value.trim());
}

export function compareDates(a: string, b: string): number {
  return a.localeCompare(b);
}

export function getTripDays(startDate: string, endDate: string): string[] {
  if (!isValidDateString(startDate) || !isValidDateString(endDate)) return [];
  if (compareDates(startDate, endDate) > 0) return [];

  const [sy, sm, sd] = startDate.split('-').map((n) => Number.parseInt(n, 10));
  const [ey, em, ed] = endDate.split('-').map((n) => Number.parseInt(n, 10));

  const current = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));

  const days: string[] = [];
  // Safety cap at 60 days to prevent accidental runaway loops on extreme dates
  let guard = 0;
  while (current.getTime() <= end.getTime() && guard < 60) {
    const y = current.getUTCFullYear();
    const m = String(current.getUTCMonth() + 1).padStart(2, '0');
    const d = String(current.getUTCDate()).padStart(2, '0');
    days.push(`${y}-${m}-${d}`);
    current.setUTCDate(current.getUTCDate() + 1);
    guard += 1;
  }
  return days;
}

function parseUtcDate(value: string): Date | null {
  if (!isValidDateString(value)) return null;
  const [y, m, d] = value.split('-').map((n) => Number.parseInt(n, 10));
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatShortDate(value: string): string {
  const dt = parseUtcDate(value);
  if (!dt) return value;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatLongDate(value: string): string {
  const dt = parseUtcDate(value);
  if (!dt) return value;
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatDateRange(startDate: string, endDate: string): string {
  const start = parseUtcDate(startDate);
  const end = parseUtcDate(endDate);
  if (!start || !end) return `${startDate} – ${endDate}`;

  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const sameMonth = sameYear && start.getUTCMonth() === end.getUTCMonth();

  if (startDate === endDate) {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(start);
  }

  if (sameMonth) {
    const monthYear = new Intl.DateTimeFormat('en-GB', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(end);
    return `${start.getUTCDate()}–${end.getUTCDate()} ${monthYear}`;
  }

  if (sameYear) {
    const s = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(start);
    const e = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(end);
    return `${s} – ${e}`;
  }

  return `${formatShortDate(startDate)} ${start.getUTCFullYear()} – ${formatShortDate(endDate)} ${end.getUTCFullYear()}`;
}

export function getDayLabel(date: string, tripDays: string[]): string {
  const index = tripDays.indexOf(date);
  if (index >= 0) {
    return `Day ${index + 1} · ${formatShortDate(date)}`;
  }
  return formatShortDate(date);
}
