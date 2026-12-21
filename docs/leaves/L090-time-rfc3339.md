# L090-time-rfc3339

`time.parse_rfc3339_ns`, and the `civilOf(ns)` export, in `src/builtins/time-rfc3339.js`.

Go's `time.Parse` of the RFC 3339 layout (a fractional second allowed), answered as nanoseconds since the
epoch. The answer must fit int64: before 1677-09-21T00:12:43.145224192Z or after
2262-04-11T23:47:16.854775807Z the error is `time outside of valid range`. `civilOf` is the inverse
conversion for the calendar leaves: proleptic Gregorian in UTC, `{year, month, day, hour, minute, second,
nanos, weekday, yday}` with weekday as Go's `time.Weekday` (Sunday 0) and yday from 1.
