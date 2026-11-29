/** Shared display helpers. Kept free of DOM so both UI and CLI can use them. */

export const hhmm = (d: Date): string =>
  d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dhaka',
  });

export const pct = (n: number): string => `${Math.round(n * 100)}%`;

/**
 * Comfort colour ramp: red (0) → amber (0.5) → emerald (1).
 * Hue 4 is a deep red, 140 a fresh green.
 */
export function scoreColor(score: number): string {
  const clamped = Math.max(0, Math.min(1, score));
  const hue = 4 + clamped * 136;
  return `hsl(${hue.toFixed(0)} 70% 38%)`;
}

export function scoreLabel(score: number): string {
  if (score > 0.85) return 'very comfortable';
  if (score > 0.7) return 'comfortable';
  if (score > 0.55) return 'fairly comfortable';
  if (score > 0.4) return 'some sun / rougher ride';
  if (score > 0.2) return 'sunny and rough';
  return 'sunny, roughest ride';
}

/** Parse a `datetime-local` value as Bangladesh local time. */
export function parseDhakaLocal(value: string): Date {
  const withOffset = /(?:Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}:00+06:00`;
  const date = new Date(withOffset);
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid date: ${value}`);
  return date;
}

/** Format a Date for a `datetime-local` input, in Dhaka time. */
export function toDhakaLocalInput(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
}

/** Default departure input value in Dhaka time: tomorrow (today + 1 day) at 09:00. */
export function defaultDhakaDepartureInput(now: Date = new Date()): string {
  const [datePart] = toDhakaLocalInput(now).split('T');
  const [year, month, day] = (datePart ?? '').split('-').map(Number);
  const tomorrow = new Date(Date.UTC(year!, month! - 1, day! + 1));
  const y = tomorrow.getUTCFullYear();
  const m = String(tomorrow.getUTCMonth() + 1).padStart(2, '0');
  const d = String(tomorrow.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}T09:00`;
}
