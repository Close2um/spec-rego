# L094-duration

`time.parse_duration_ns`, in `src/builtins/duration.js`.

Go's `time.ParseDuration` as OPA extends it: units `ns`, `us`/`µs`/`μs`, `ms`, `s`, `m`, `h`, and `d` (24h),
`w` (7d), `y` (365d); an optional sign and a sequence of decimal numbers each with a unit, the unitless `0`
alone excepted. The answer is nanoseconds in int64; overflow and malformed texts are refused with Go's
messages (`time: invalid duration "..."`, `time: missing unit in duration "..."`,
`time: unknown unit "..." in duration "..."`). The fractional part follows Go's float64 computation.
