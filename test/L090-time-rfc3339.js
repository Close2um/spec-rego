// L090-time-rfc3339: time.parse_rfc3339_ns, civilOf (DESIGN.md "Leaves"). Expected outcomes are OPA v1.23.0's.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { civilOf } from '../src/builtins/time-rfc3339.js';
import { rego } from '../src/index.js';

const bound = (query) => JSON.parse(rego({ query })).map((row) => row.bindings?.x);

test('epoch, offsets, fractions, int64 ends', () => {
  assert.deepEqual(
    bound('x := [time.parse_rfc3339_ns("1970-01-01T00:00:00Z"), time.parse_rfc3339_ns("2017-06-02T19:00:00-07:00"), time.parse_rfc3339_ns("1970-01-01T00:00:00.123456789Z"), time.parse_rfc3339_ns("2262-04-11T23:47:16.854775807Z"), time.parse_rfc3339_ns("1677-09-21T00:12:43.145224192Z")]'),
    [[0, 1496455200000000000, 123456789, 9223372036854775807, -9223372036854775808]],
  );
});

test('outside int64 and malformed texts are refused', () => {
  assert.throws(
    () => rego({ query: 'x := time.parse_rfc3339_ns("2262-04-11T23:47:16.854775808Z")', strict: true }),
    /time outside of valid range/,
  );
  assert.deepEqual(bound('x := time.parse_rfc3339_ns("2017-02-29T00:00:00Z")'), []);
  assert.deepEqual(bound('x := time.parse_rfc3339_ns("2017-06-02 19:00:00Z")'), []);
  assert.deepEqual(bound('x := time.parse_rfc3339_ns("2017-06-02T19:00:00")'), []);
});

test('civilOf inverts the epoch conversion', () => {
  assert.deepEqual(civilOf(0n), {
    year: 1970, month: 1, day: 1, hour: 0, minute: 0, second: 0, nanos: 0, weekday: 4, yday: 1,
  });
  assert.deepEqual(civilOf(-1n), {
    year: 1969, month: 12, day: 31, hour: 23, minute: 59, second: 59, nanos: 999999999, weekday: 3, yday: 365,
  });
  // 2024-02-29T12:00:00Z, a Thursday.
  assert.deepEqual(civilOf(1709208000000000000n), {
    year: 2024, month: 2, day: 29, hour: 12, minute: 0, second: 0, nanos: 0, weekday: 4, yday: 60,
  });
});
