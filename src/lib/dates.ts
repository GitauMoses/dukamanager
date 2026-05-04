import { formatInTimeZone, toZonedTime } from "date-fns-tz";

export const TZ = "Africa/Nairobi";

/** Local-day boundaries in Nairobi as UTC Date objects (for SQL comparisons). */
export function nairobiDayBounds(d: Date = new Date()) {
  const local = toZonedTime(d, TZ);
  const y = local.getFullYear();
  const m = local.getMonth();
  const day = local.getDate();
  // Nairobi is UTC+3 with no DST. The local day starts at 00:00 EAT = 21:00 prev UTC.
  const start = new Date(Date.UTC(y, m, day, -3, 0, 0));
  const end = new Date(Date.UTC(y, m, day + 1, -3, 0, 0));
  return { start, end };
}

export function fmtNairobi(d: Date, pattern = "EEE d MMM, HH:mm") {
  return formatInTimeZone(d, TZ, pattern);
}

export function nairobiDateString(d: Date = new Date()) {
  return formatInTimeZone(d, TZ, "yyyy-MM-dd");
}
