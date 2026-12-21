// L094-duration: time.parse_duration_ns (Go's time.ParseDuration). Its row is in DESIGN.md "Leaves".
//
// Go's ParseDuration, as OPA's builtinTimeParseDurationNs extends it with the units d (24h), w (7d) and
// y (365d) beside ns, us (also µs and μs), ms, s, m and h. A duration is an optional sign and a sequence of
// decimal numbers each with a unit ("1h30m", "1.5h", ".5s"); the one unitless form is "0" (signed or not).
// The result is nanoseconds in int64: a magnitude past its end overflows and is refused, as Go refuses it,
// with eval_builtin_error carrying Go's message (`time: invalid duration "..."`, `time: missing unit in
// duration "..."`, `time: unknown unit "..." in duration "..."`). The fractional part is Go's float64
// computation (fraction x unit, truncated), so its rounding is Go's too.

import { num } from '../core/number.js';
import { builtinError, operandOf } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';

const NAME = 'time.parse_duration_ns';
const MAX = 9223372036854775807n;
const UNITS = new Map([
  ['ns', 1n], ['us', 1000n], ['µs', 1000n], ['μs', 1000n], ['ms', 1000000n],
  ['s', 1000000000n], ['m', 60000000000n], ['h', 3600000000000n],
  ['d', 86400000000000n], ['w', 604800000000000n], ['y', 31536000000000000n],
]);

// Go's %q quoting of `s`, for the messages below: printable text as it stands, the rest escaped.
function quote(s) {
  let out = '"';
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (ch === '"' || ch === '\\') out += `\\${ch}`;
    else if (ch === '\n') out += '\\n';
    else if (ch === '\t') out += '\\t';
    else if (ch === '\r') out += '\\r';
    else if (cp < 0x20 || cp === 0x7f) out += `\\x${cp.toString(16).padStart(2, '0')}`;
    else out += ch;
  }
  return `${out}"`;
}

const invalid = (orig) => builtinError(NAME, `time: invalid duration ${quote(orig)}`);

function parseDuration(orig) {
  let s = orig;
  let neg = false;
  if (s.startsWith('-') || s.startsWith('+')) {
    neg = s[0] === '-';
    s = s.slice(1);
  }
  if (s === '') throw invalid(orig);
  if (s === '0') return 0n;
  let total = 0n;
  while (s !== '') {
    // The number: integer digits, then a fraction after a dot; at least one digit of the two.
    let i = 0;
    while (i < s.length && s[i] >= '0' && s[i] <= '9') i += 1;
    const intText = s.slice(0, i);
    let fracText = '';
    let hasDot = false;
    if (s[i] === '.') {
      hasDot = true;
      i += 1;
      const start = i;
      while (i < s.length && s[i] >= '0' && s[i] <= '9') i += 1;
      fracText = s.slice(start, i);
    }
    if (intText === '' && fracText === '') throw invalid(orig);
    // The unit: the run of characters that are neither digits nor a dot.
    const start = i;
    while (i < s.length && !(s[i] >= '0' && s[i] <= '9') && s[i] !== '.') i += 1;
    if (start === i) throw builtinError(NAME, `time: missing unit in duration ${quote(orig)}`);
    const unitText = s.slice(start, i);
    const unit = UNITS.get(unitText);
    if (unit === undefined) {
      throw builtinError(NAME, `time: unknown unit ${quote(unitText)} in duration ${quote(orig)}`);
    }
    s = s.slice(i);
    let v = intText === '' ? 0n : BigInt(intText);
    if (v > MAX / unit) throw invalid(orig);
    v *= unit;
    if (hasDot && fracText !== '') {
      // Go's fraction: a float64 of the digits over their scale, times the unit, truncated.
      const f = Number(fracText) / 10 ** fracText.length;
      v += BigInt(Math.trunc(f * Number(unit)));
      if (v > MAX) throw invalid(orig);
    }
    total += v;
    if (total > MAX) throw invalid(orig);
  }
  return neg ? -total : total;
}

defineBuiltin(NAME, {
  fn: ([v]) => {
    operandOf(NAME, 1, v, 'string');
    return num(parseDuration(v));
  },
});
