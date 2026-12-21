// L090-time-rfc3339: time.parse_rfc3339_ns in UTC. Its row is in DESIGN.md "Leaves".
//
// OPA's builtinTimeParseRFC3339Ns: Go's time.Parse of the RFC 3339 layout
// (2006-01-02T15:04:05Z07:00, a fractional second allowed), answered as nanoseconds since the epoch. The
// answer must fit int64, so an instant before 1677-09-21T00:12:43.145224192Z or after
// 2262-04-11T23:47:16.854775807Z is refused with eval_builtin_error `time outside of valid range`; a text
// that is not RFC 3339 is refused with Go's parse message. civilOf is the inverse conversion the calendar
// leaves build on: proleptic Gregorian, UTC, weekday as Go's time.Weekday (Sunday 0), yday from 1.

import { num } from '../core/number.js';
import { builtinError, operandOf } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';

const NAME = 'time.parse_rfc3339_ns';
const MIN_NS = -9223372036854775808n;
const MAX_NS = 9223372036854775807n;
const DAY_NS = 86400000000000n;

// Days from 1970-01-01 to the civil date y-m-d (Howard Hinnant's days_from_civil; exact for any year).
function daysFromCivil(y, m, d) {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m > 2 ? m - 3 : m + 9) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

// The civil date of `z` days after 1970-01-01 (civil_from_days, the inverse of the above).
function civilFromDays(z) {
  const zz = z + 719468;
  const era = Math.floor(zz / 146097);
  const doe = zz - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  return { year: month <= 2 ? y + 1 : y, month, day };
}

const leap = (y) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// Go's parse message for a text that is not RFC 3339, at the part `rest` that failed against `want`.
function parseError(text, rest, want) {
  return builtinError(
    NAME,
    `parsing time ${JSON.stringify(text)} as "2006-01-02T15:04:05Z07:00": `
    + `cannot parse ${JSON.stringify(rest)} as ${JSON.stringify(want)}`,
  );
}

const RFC3339 = /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?([Zz]|[+-]\d{2}:\d{2})$/;

function parseRFC3339(text) {
  const m = RFC3339.exec(text);
  if (m === null) throw parseError(text, text, '2006-01-02T15:04:05Z07:00');
  const [year, month, day, hour, minute, second] = m.slice(1, 7).map(Number);
  const range = (what) => builtinError(NAME, `parsing time ${JSON.stringify(text)}: ${what} out of range`);
  if (month < 1 || month > 12) throw range('month');
  const monthDays = MONTH_DAYS[month - 1] + (month === 2 && leap(year) ? 1 : 0);
  if (day < 1 || day > monthDays) throw range('day');
  if (hour > 23) throw range('hour');
  if (minute > 59) throw range('minute');
  if (second > 59) throw range('second');
  let offsetSeconds = 0;
  if (m[8] !== 'Z' && m[8] !== 'z') {
    const offHour = Number(m[8].slice(1, 3));
    const offMinute = Number(m[8].slice(4, 6));
    if (offHour > 23 || offMinute > 59) throw parseError(text, m[8], 'Z07:00');
    offsetSeconds = (offHour * 3600 + offMinute * 60) * (m[8][0] === '-' ? -1 : 1);
  }
  const nanos = m[7] === undefined ? 0n : BigInt(m[7].slice(0, 9).padEnd(9, '0'));
  const days = BigInt(daysFromCivil(year, month, day));
  const seconds = days * 86400n + BigInt(hour * 3600 + minute * 60 + second - offsetSeconds);
  const ns = seconds * 1000000000n + nanos;
  if (ns < MIN_NS || ns > MAX_NS) throw builtinError(NAME, 'time outside of valid range');
  return ns;
}

defineBuiltin(NAME, {
  fn: ([v]) => {
    operandOf(NAME, 1, v, 'string');
    return num(parseRFC3339(v));
  },
});

// civilOf(ns): the UTC civil time {year, month, day, hour, minute, second, nanos, weekday, yday} of the
// nanoseconds `ns` (a bigint).
export function civilOf(ns) {
  let days = ns / DAY_NS;
  let rest = ns % DAY_NS;
  if (rest < 0n) {
    days -= 1n;
    rest += DAY_NS;
  }
  const dayCount = Number(days);
  const { year, month, day } = civilFromDays(dayCount);
  const secs = Number(rest / 1000000000n);
  return {
    year,
    month,
    day,
    hour: Math.floor(secs / 3600),
    minute: Math.floor(secs / 60) % 60,
    second: secs % 60,
    nanos: Number(rest % 1000000000n),
    // 1970-01-01 was a Thursday (4, with Sunday 0).
    weekday: (((dayCount + 4) % 7) + 7) % 7,
    yday: dayCount - daysFromCivil(year, 1, 1) + 1,
  };
}
