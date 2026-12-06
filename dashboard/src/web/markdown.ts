// Remark plugins for a task's body in the pane (fr-dp.md, DP6.2). Task refs in
// prose become links, with prose as data.md, "Input" defines it.

import type { Root, Text } from 'mdast';
import { findAndReplace } from 'mdast-util-find-and-replace';
import type { ExtraProps } from 'react-markdown';

import { REF_IN_PROSE, RefText, WrittenRef, type Ref } from '../model/refs.ts';
import { isNotProse, isTitle } from '../model/task-file.ts';

const TASK_REF_PROPERTY = 'dataTaskRef';

interface TaskRefNode {
  type: 'taskRef';
  children: [Text];
  data: { hName: 'a'; hProperties: { [TASK_REF_PROPERTY]: WrittenRef } };
}

declare module 'mdast' {
  interface PhrasingContentMap {
    taskRef: TaskRefNode;
  }
}

/** Replaces each task ref in the body's prose with a taskRef node. */
export function remarkTaskRefs() {
  return (tree: Root) => {
    findAndReplace(tree, [REF_IN_PROSE, (text: string) => taskRefNode(WrittenRef.parse(text))], { ignore: isNotProse });
  };
}

function taskRefNode(ref: WrittenRef): TaskRefNode {
  return { type: 'taskRef', children: [{ type: 'text', value: ref }], data: { hName: 'a', hProperties: { [TASK_REF_PROPERTY]: ref } } };
}

/** Returns the task ref that a link rendered by remarkTaskRefs carries, or undefined for any other link. */
export function taskRefOf(node: ExtraProps['node']): Ref | undefined {
  const written = RefText.safeParse(node?.properties[TASK_REF_PROPERTY]);
  return written.success ? written.data : undefined;
}

/** Removes the body's title heading (data.md, "Input"), which the pane shows on its own (pv.md, DP6). */
export function remarkDropTitle() {
  return (tree: Root) => {
    const at = tree.children.findIndex(isTitle);
    if (at !== -1) tree.children.splice(at, 1);
  };
}
