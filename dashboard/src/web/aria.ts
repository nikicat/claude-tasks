import type { Selection as AriaSelection, Key } from 'react-aria-components';

/** Returns the keys of a react-aria selection. Select-all gives no keys, since no list on the page offers it. */
export function selectedKeys(selection: AriaSelection): Key[] {
  return selection === 'all' ? [] : [...selection];
}
