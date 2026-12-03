import { describe, expect, it } from 'vitest';

import { bareName, ProjectName, projectKey } from './project-name.ts';

describe('projectKey', () => {
  it('is namespace/name for a qualified name and the name alone for a bare one', () => {
    expect(projectKey(ProjectName.parse({ kind: 'qualified', namespace: 'acme', name: 'api' }))).toBe('acme/api');
    expect(projectKey(bareName('scratch'))).toBe('scratch');
  });
});
