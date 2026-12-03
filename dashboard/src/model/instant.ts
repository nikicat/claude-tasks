// Times are Temporal values in the model and ISO 8601 strings on the wire
// (docs/adr/0002-temporal-for-time.md).

import { z } from 'zod';

export const Instant = z.codec(z.iso.datetime({ offset: true }), z.instanceof(Temporal.Instant), {
  decode: (text) => Temporal.Instant.from(text),
  encode: (instant) => instant.toString(),
});
