/** Poll closing time, expressed as a number of minutes from opening. */

const HOUR = 60;
const DAY = 24 * HOUR;

export const MAX_EXPIRY_MINUTES = 365 * DAY;

/** What the create form's "Voting closes" starts on. */
export const DEFAULT_EXPIRY_MINUTES = DAY;

export const EXPIRY_PRESETS: { value: number; label: string }[] = [
  { value: 3, label: "3 minutes" },
  { value: HOUR, label: "1 hour" },
  { value: DAY, label: "1 day" },
  { value: 3 * DAY, label: "3 days" },
  { value: 7 * DAY, label: "1 week" },
  { value: 14 * DAY, label: "2 weeks" },
  { value: 30 * DAY, label: "30 days" },
];

export const DURATION_UNITS = [
  { value: "minutes", label: "minutes", minutes: 1 },
  { value: "hours", label: "hours", minutes: HOUR },
  { value: "days", label: "days", minutes: DAY },
  { value: "weeks", label: "weeks", minutes: 7 * DAY },
] as const;

export type DurationUnit = (typeof DURATION_UNITS)[number]["value"];

/** "3 weeks", "2 days", "90 minutes" — the largest unit that divides evenly. */
export function formatDuration(minutes: number): string {
  for (const unit of [...DURATION_UNITS].reverse()) {
    if (minutes % unit.minutes === 0) {
      const n = minutes / unit.minutes;
      return `${n} ${n === 1 ? unit.label.slice(0, -1) : unit.label}`;
    }
  }
  return `${minutes} minutes`;
}

/** A datetime-local value for `date` in the browser's own time zone. */
export function toLocalInput(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
