/** Календарный день срезов: Europe/Kiev (как кроны и бизнес-логика). */
const SLICE_TIMEZONE = "Europe/Kiev";

/** С этого часа по Киеву открыт срез следующего календарного дня (как cron `0 0 20`). */
const SLICE_OPEN_HOUR = 20;

const kyivCalendarPartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: SLICE_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const kyivHourFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: SLICE_TIMEZONE,
  hour: "numeric",
  hourCycle: "h23",
});

function formatKyivYmd(d: Date): string {
  const parts = kyivCalendarPartsFormatter.formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  if (!y || !m || !day) {
    throw new Error("toSliceDate: could not read calendar date in Europe/Kiev");
  }
  return `${y}-${m}-${day}`;
}

/**
 * Ключ дня среза: календарная дата по стенным часам Киева (`Europe/Kiev`),
 * хранится как `YYYY-MM-DDT00:00:00.000Z` — тот же контракт, что у `dateStringSchema`
 * (строка `YYYY-MM-DD` из API).
 */
export function toSliceDate(d: Date): Date {
  const ymd = formatKyivYmd(d);
  return new Date(`${ymd}T00:00:00.000Z`);
}

/**
 * Ключ среза на следующий календарный день в Киеве (для вечернего крона: та же дата,
 * что дал бы `toSliceDate` в полночь наступившего дня).
 */
export function toNextKyivSliceDate(d: Date): Date {
  const ymd = formatKyivYmd(d);
  const [yStr, mStr, dStr] = ymd.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const day = Number(dStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(day)) {
    throw new Error("toNextKyivSliceDate: invalid YMD from Europe/Kiev");
  }
  const next = new Date(Date.UTC(y, m - 1, day + 1));
  const yy = next.getUTCFullYear();
  const mm = String(next.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(next.getUTCDate()).padStart(2, "0");
  return new Date(`${yy}-${mm}-${dd}T00:00:00.000Z`);
}

function kyivHour(d: Date): number {
  const hourPart = kyivHourFormatter.formatToParts(d).find((p) => p.type === "hour");
  const hour = Number(hourPart?.value);
  if (!Number.isFinite(hour) || hour < 0 || hour > 23) {
    throw new Error("toOpenKyivSliceDate: could not read hour in Europe/Kiev");
  }
  return hour;
}

/**
 * Ключ среза, который можно проводить сейчас.
 * С 20:00 Europe/Kiev — следующий календарный день, до 20:00 — сегодняшний.
 * Утро дня среза и вечер предыдущего дня смотрят в одну дату.
 */
export function toOpenKyivSliceDate(d: Date): Date {
  if (kyivHour(d) >= SLICE_OPEN_HOUR) {
    return toNextKyivSliceDate(d);
  }
  return toSliceDate(d);
}

function shiftUtcSliceDay(sliceDate: Date, deltaDays: number): Date {
  const y = sliceDate.getUTCFullYear();
  const m = sliceDate.getUTCMonth();
  const day = sliceDate.getUTCDate();
  const shifted = new Date(Date.UTC(y, m, day + deltaDays));
  const yy = shifted.getUTCFullYear();
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(shifted.getUTCDate()).padStart(2, "0");
  return new Date(`${yy}-${mm}-${dd}T00:00:00.000Z`);
}

/**
 * Предыдущий ключ относительно открытого среза.
 * После 20:00 это календарный сегодняшний день, который только что закрылся.
 */
export function toPreviousOpenKyivSliceDate(d: Date): Date {
  return shiftUtcSliceDay(toOpenKyivSliceDate(d), -1);
}

export function isSameSliceDate(a: Date, b: Date): boolean {
  return a.toISOString() === b.toISOString();
}

export type ClientSliceIngestDateResolution =
  { ok: true; date: Date } | { ok: false; code: "SLICE_DATE_NOT_ALLOWED"; message: string };

/**
 * Client-ingest пишет только в открытый срез или предыдущий день.
 * Без requestedDate — открытый срез, как раньше.
 */
export function resolveClientSliceIngestDate(
  now: Date,
  requestedDate?: Date,
): ClientSliceIngestDateResolution {
  const openDate = toOpenKyivSliceDate(now);
  if (!requestedDate) {
    return { ok: true, date: openDate };
  }

  const previousDate = toPreviousOpenKyivSliceDate(now);
  if (isSameSliceDate(requestedDate, openDate) || isSameSliceDate(requestedDate, previousDate)) {
    return { ok: true, date: requestedDate };
  }

  return {
    ok: false,
    code: "SLICE_DATE_NOT_ALLOWED",
    message: "Client ingest date must be the open slice day or the previous slice day",
  };
}
