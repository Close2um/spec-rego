// L094-duration: time.parse_duration_ns (DESIGN.md "Leaves"). Expected outcomes are OPA v1.23.0's.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rego } from '../src/index.js';

const bound = (query) => JSON.parse(rego({ query })).map((row) => row.bindings?.x);

test('units, compounds, fractions, sign, extended units', () => {
  assert.deepEqual(
    bound('x := [time.parse_duration_ns("100ms"), time.parse_duration_ns("1h30m"), time.parse_duration_ns("1.5h"), time.parse_duration_ns(".5s"), time.parse_duration_ns("1µs"), time.parse_duration_ns("1d2h"), time.parse_duration_ns("1w"), time.parse_duration_ns("-1h"), time.parse_duration_ns("0"), time.parse_duration_ns("+0")]'),
    [[100000000, 5400000000000, 5400000000000, 500000000, 1000, 93600000000000, 604800000000000, -3600000000000, 0, 0]],
  );
});

test('int64 ends: max stands, past it is undefined', () => {
  assert.deepEqual(bound('x := time.parse_duration_ns("9223372036854775807ns")'), [9223372036854775807]);
  assert.deepEqual(bound('x := time.parse_duration_ns("9223372036854775808ns")'), []);
  assert.deepEqual(bound('x := time.parse_duration_ns("300y")'), []);
});

test('malformed durations are undefined, with Go messages when strict', () => {
  for (const s of ['', '1', '1x', 'h', '1h30', '00']) {
    assert.deepEqual(bound(`x := time.parse_duration_ns(${JSON.stringify(s)})`), []);
  }
  assert.throws(
    () => rego({ query: 'x := time.parse_duration_ns("1x")', strict: true }),
    /time: unknown unit "x" in duration "1x"/,
  );
  assert.throws(
    () => rego({ query: 'x := time.parse_duration_ns("1")', strict: true }),
    /time: missing unit in duration "1"/,
  );
});
