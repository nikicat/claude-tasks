import { describe, expect, it } from 'vitest';

import { NO_SEARCH, SearchText, type TaskFilter, type Visibility } from '../model/filter.ts';
import { ProjectPath } from '../model/paths.ts';
import { PlanningStatus } from '../model/task-graph.ts';
import { Tag } from '../model/task.ts';
import { decodeSearch, filterOf, filterParams, parseSearch, patchSearch, stringifySearch, visibilityOf, visibilityParams, withoutFilters } from './view-search.ts';

const read = (text: string) => decodeSearch(parseSearch(text));

describe('view search', () => {
  it('fills in defaults for an empty URL, and writes them as nothing', () => {
    const view = read('');
    expect(view).toEqual({ status: [], tag: [], q: '', show: [], hide: [], group: 'project', fold: [] });
    expect(stringifySearch(view)).toBe('');
  });

  it('reads a repeated parameter as a list, and writes it back repeated', () => {
    const view = read('?hide=vendor%2Fsdk&hide=a,b&status=blocked');
    expect(view.hide).toEqual(['vendor/sdk', 'a,b']);
    expect(view.status).toEqual(['blocked']);
    expect(stringifySearch(view)).toBe('?status=blocked&hide=vendor%2Fsdk&hide=a%2Cb');
  });

  it('reads the selection as a project path and an id, the root project included', () => {
    expect(read('?sel=perp-deploy/vendor/perpbot/7kq2x').sel).toEqual({ project: 'perp-deploy/vendor/perpbot', id: '7kq2x' });
    expect(read('?sel=./0007').sel).toEqual({ project: '.', id: '0007' });
    expect(stringifySearch({ sel: read('?sel=./0007').sel! })).toBe('?sel=.%2F0007');
  });

  it('leaves out a parameter it cannot read, and keeps the rest', () => {
    expect(read('?status=bogus&group=umbrella&sel=nope')).toMatchObject({ status: [], group: 'umbrella' });
    expect(read('?sel=nope').sel).toBeUndefined();
  });

  it('normalizes the raw parameters the router has just parsed', () => {
    expect(stringifySearch(parseSearch('?show=api&group=project&sel=api%2F7kq2x&status=bogus'))).toBe('?show=api&sel=api%2F7kq2x');
  });

  it('ignores the dropped groupings, so old links still open', () => {
    expect(read('?group=none&lanes=umbrella')).toMatchObject({ group: 'project' });
    expect(stringifySearch(read('?group=none&lanes=umbrella'))).toBe('');
  });

  it('reads show over hide, and all when neither is given', () => {
    expect(visibilityOf(read('?show=a&hide=b'))).toEqual({ kind: 'only', shown: ['a'] });
    expect(visibilityOf(read(''))).toEqual({ kind: 'all' });
  });

  it('writes a filter as parameters that read back as the same filter', () => {
    const filters: TaskFilter[] = [
      { statuses: [], tags: [], text: NO_SEARCH },
      { statuses: [PlanningStatus.parse('ready')], tags: [Tag.parse('backend')], only: 'umbrellas', text: SearchText.parse('login') },
    ];
    for (const filter of filters) expect(filterOf(filterParams(filter))).toEqual(filter);
  });

  it('writes a visibility as parameters that read back as the same visibility', () => {
    const paths = [ProjectPath.parse('api'), ProjectPath.parse('vendor/sdk')];
    const visibilities: Visibility[] = [{ kind: 'all' }, { kind: 'except', hidden: paths }, { kind: 'only', shown: paths }];
    for (const visibility of visibilities) expect(visibilityOf(visibilityParams(visibility))).toEqual(visibility);
  });

  it('clears every filter and the visibility, keeping the grouping and the selection', () => {
    const text = '?status=ready&tag=backend&only=umbrellas&q=login&show=api&group=umbrella&fold=web&sel=api%2F7kq2x';
    expect(stringifySearch(withoutFilters(read(text)))).toBe('?group=umbrella&fold=web&sel=api%2F7kq2x');
  });

  it("unfolds the lane of a task that a patch selects, and keeps the folds otherwise", () => {
    const folded = read('?fold=api&fold=web');
    expect(stringifySearch(patchSearch({ sel: read('?sel=api%2F7kq2x').sel! })(folded))).toBe('?fold=web&sel=api%2F7kq2x');
    expect(stringifySearch(patchSearch({ q: SearchText.parse('x') })(folded))).toBe('?q=x&fold=api&fold=web');
  });

  it('round-trips every parameter', () => {
    const text = '?status=ready&status=doing&tag=backend&only=umbrellas&q=login&show=api&group=umbrella&fold=web&sel=api%2F7kq2x';
    expect(stringifySearch(read(text))).toBe(text);
  });
});
