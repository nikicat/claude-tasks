// A segmented toggle that keeps exactly one of its options selected (pv.md, "UI components", U1).

import { ToggleButton, ToggleButtonGroup, type ToggleButtonGroupProps, type ToggleButtonProps } from 'react-aria-components';

import { selectedKeys } from '../aria.ts';

type GroupProps = Omit<ToggleButtonGroupProps, 'selectionMode' | 'disallowEmptySelection' | 'selectedKeys' | 'onSelectionChange' | 'children'>;

export interface SegmentedProps<T extends string> extends GroupProps {
  options: readonly T[];
  selected: T;
  onChange(value: T): void;
  // Returns the props of the segment that shows the option. Its content goes in `children`.
  segment(value: T): Omit<ToggleButtonProps, 'id'>;
}

export function Segmented<T extends string>({ options, selected, onChange, segment, ...group }: SegmentedProps<T>) {
  return (
    <ToggleButtonGroup
      {...group}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[selected]}
      onSelectionChange={(keys) => {
        const value = options.find((option) => option === selectedKeys(keys)[0]);
        if (value !== undefined) onChange(value);
      }}
    >
      {options.map((value) => (
        <ToggleButton key={value} id={value} data-part="segment" {...segment(value)} />
      ))}
    </ToggleButtonGroup>
  );
}
