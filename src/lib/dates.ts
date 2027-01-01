/**
 * Calendar helpers. Dates are plain local "YYYY-MM-DD" strings in Europe/Luxembourg.
 * Arithmetic uses UTC internally only as a neutral calendar (no time-zone shifts).
 */
export const TIME_ZONE = "Europe/Luxembourg";

const localDateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Europe/Luxembourg. */
export function todayLocal(now: Date = new Date()): string {
  return localDateFmt.format(now);
}

const localTimeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The moment a Europe/Luxembourg wall clock shows this date and "HH:MM". */
export function localToInstant(date: string, time: string): Date {
  const asUtc = Date.parse(`${date}T${time}:00Z`);
  const shown = new Date(asUtc);
  const offset = Date.parse(`${todayLocal(shown)}T${localTimeFmt.format(shown)}:00Z`) - asUtc;
  return new Date(asUtc - offset);
}

/** "HH:MM" in Europe/Luxembourg. */
export const timeLocal = (at: Date) => localTimeFmt.format(at);

/** Minutes since midnight in Europe/Luxembourg. */
export function minutesLocal(now: Date = new Date()): number {
  return toMinutes(localTimeFmt.format(now));
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDateString(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  return toCalendarDate(value).toISOString().slice(0, 10) === value;
}

function toCalendarDate(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromCalendarDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = toCalendarDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromCalendarDate(d);
}

/** The first day of the month `months` away from the one `date` is in. */
export function addMonths(date: string, months: number): string {
  const d = toCalendarDate(date);
  d.setUTCMonth(d.getUTCMonth() + months, 1);
  return fromCalendarDate(d);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: string, b: string): number {
  return Math.round((toCalendarDate(b).getTime() - toCalendarDate(a).getTime()) / 86_400_000);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: string): number {
  const day = toCalendarDate(date).getUTCDay();
  return day === 0 ? 7 : day;
}

export function startOfWeek(date: string): string {
  return addDays(date, 1 - isoWeekday(date));
}

/** Inclusive list of dates from `from` to `to`. */
export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

function fmt(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(toCalendarDate(date));
}

export const formatWeekdayShort = (date: string) => fmt(date, { weekday: "short" });
export const formatDayMonth = (date: string) => fmt(date, { day: "numeric", month: "short" });
export const formatDayMonthYear = (date: string) => fmt(date, { day: "numeric", month: "short", year: "numeric" });
export const formatLong = (date: string) =>
  fmt(date, { weekday: "long", day: "numeric", month: "long" });

/** "December 2026", "Nov – Dec 2026" or "Dec 2026 – Jan 2027". */
export function formatMonthSpan(from: string, to: string): string {
  if (from.slice(0, 7) === to.slice(0, 7)) return fmt(from, { month: "long", year: "numeric" });
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const start = fmt(from, { month: "short", year: sameYear ? undefined : "numeric" });
  return `${start} – ${fmt(to, { month: "short", year: "numeric" })}`;
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** "HH:MM" + minutes → "HH:MM" (wraps past midnight). */
export function addMinutesToTime(time: string, minutes: number): string {
  const total = (((toMinutes(time) + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "45 min", "2 h", "1 h 30". */
export function formatDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m}`;
}

/** Weekday names in ISO order, Monday first. */
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

/** ISO weekdays in words: "every day", "Monday to Friday", "Mon, Wed". */
export function daysText(days: number[]) {
  const key = days.join("");
  if (key === "1234567") return "every day";
  if (key === "12345") return "Monday to Friday";
  if (key === "67") return "weekends";
  return days.map((d) => WEEKDAYS[d - 1].slice(0, 3)).join(", ");
}

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
