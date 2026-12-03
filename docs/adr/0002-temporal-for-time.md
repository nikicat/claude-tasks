# ADR 0002: Times are Temporal values

Status: Accepted · 2026-12-02

## Context

The dashboard deals with points in time, such as when a scan ran.
JavaScript's `Date` is mutable, has millisecond precision, and mixes an
instant with the local time zone. Epoch numbers and ISO strings are blind
primitives (ADR 0001): nothing says whether a number is seconds or
milliseconds, or whether a string is a time at all. Node 26 ships `Temporal`
as a global, and `fs.Stats` gives file times as `Temporal.Instant`
(`mtimeInstant`, nanosecond precision). TypeScript 7 types it with the
`esnext` lib.

## Decision

- A point in time is a `Temporal.Instant`. A span of time is a
  `Temporal.Duration`. A calendar date, should one appear, is a
  `Temporal.PlainDate`.
- `Date`, epoch numbers and ISO strings are not used in the model. File times
  come from `Stats.mtimeInstant`, the current time from
  `Temporal.Now.instant()`, and comparisons go through `Temporal.Instant.compare`.
- On the wire, an instant is its ISO 8601 string, which is what
  `Instant.prototype.toJSON` writes. The receiving edge parses it back with
  `Temporal.Instant.from` (ADR 0001).
- Times are shown to the user in their own time zone, through
  `toZonedDateTimeISO(Temporal.Now.timeZoneId())` and `toLocaleString`.

## Consequences

- One time type per meaning, with no unit or time-zone guessing.
- The server needs Node 26, which the dashboard already requires.
- The browser needs Temporal too. Check support in the target browsers when
  the web app is built (task Tvy7p1). If one lacks it, load a polyfill only
  there.
