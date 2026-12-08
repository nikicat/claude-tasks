import { describe, expect, it } from 'vitest';

import { makeFixture } from '../../test/fixtures.ts';
import { DEFAULT_SEARCH_DEPTH, scan } from '../server/scan.ts';
import { Snapshot } from './snapshot.ts';

const TASK = '---\nstatus: todo\ndeps: [Tc9wdr, billing#Tm3xaj]\ntags: [backend]\nowner: nb\n---\n# T\n\npart of nb/tasks#Th4tzb\n\n## Goal\nx\n';

describe('Snapshot', () => {
  it('survives a trip through JSON: encode on the server, decode in the browser', async () => {
    using f = makeFixture([
      { at: 'api', git: { remote: 'git@github.com:acme/api.git' }, tasks: { '7kq2x-a.md': TASK, 'ab-c.md': TASK } },
      { at: 'scratch' },
    ]);
    const snapshot = await scan({ root: f.root, depth: DEFAULT_SEARCH_DEPTH });
    const decoded = Snapshot.decode(JSON.parse(JSON.stringify(Snapshot.encode(snapshot))));
    expect(decoded.scannedAt).toBeInstanceOf(Temporal.Instant);
    expect(decoded.scannedAt.equals(snapshot.scannedAt)).toBe(true);
    expect({ ...decoded, scannedAt: null }).toEqual({ ...snapshot, scannedAt: null });
  });

  it('rejects JSON that does not have the shape', () => {
    const json = { scannedAt: 'yesterday', root: 'relative', projects: [], tasks: [] };
    expect(Snapshot.safeDecode(json).success).toBe(false);
  });

  it('keeps nanoseconds in the scan time', () => {
    const scannedAt = Temporal.Instant.from('2026-12-03T10:20:28.834131104Z');
    const json = Snapshot.encode({ scannedAt, root: Snapshot.shape.root.parse('/x'), projects: [], tasks: [] });
    expect(json.scannedAt).toBe('2026-12-03T10:20:28.834131104Z');
  });
});
