import { useMemo, type ReactNode } from 'react';
import { Button, Menu, MenuItem, MenuTrigger, Popover, ToggleButton, ToggleButtonGroup } from 'react-aria-components';

import { onlyStatus, tagCounts, toggleOnlyStatus } from '../../model/filter.ts';
import { PlanningStatus } from '../../model/task-graph.ts';
import { Tag } from '../../model/task.ts';
import { selectedKeys } from '../aria.ts';
import { Grouping } from '../view-search.ts';
import { useSetFilter, useSetSearch, useView } from '../use-view.ts';
import { StatusIcon } from './StatusIcon.tsx';

const GROUPING_LABELS: Record<Grouping, string> = { project: 'Project', umbrella: 'Umbrella' };

export function Toolbar({ children }: { children?: ReactNode }) {
  const { filter, visible, totals } = useView();
  const setFilter = useSetFilter();
  const tags = useMemo(() => tagCounts(visible).map((t) => t.tag), [visible]);

  return (
    <div data-part="toolbar">
      <FilterMenu
        label="Status"
        menuLabel="Status"
        noneSelected="all open"
        options={PlanningStatus.options}
        selected={filter.statuses}
        parse={(key) => PlanningStatus.parse(key)}
        onChange={(statuses) => setFilter({ ...filter, statuses })}
      >
        {(status) => (
          <>
            <StatusIcon status={status} /> {status}
          </>
        )}
      </FilterMenu>
      <FilterMenu
        label="Tag"
        menuLabel="Tags"
        noneSelected="any"
        options={tags}
        selected={filter.tags}
        parse={(key) => Tag.parse(key)}
        onChange={(tags) => setFilter({ ...filter, tags })}
      >
        {(tag) => tag}
      </FilterMenu>
      <div data-part="totals" role="group" aria-label="Totals by status, click to filter">
        {PlanningStatus.options
          .filter((status) => totals[status] > 0)
          .map((status) => (
            <ToggleButton
              key={status}
              data-part="total"
              data-status={status}
              isSelected={onlyStatus(filter, status)}
              onChange={() => setFilter(toggleOnlyStatus(filter, status))}
            >
              <StatusIcon status={status} />
              <b>{totals[status]}</b> {status}
            </ToggleButton>
          ))}
      </div>
      {children}
    </div>
  );
}

interface FilterMenuProps<T extends string> {
  label: string;
  menuLabel: string;
  // The button's summary while nothing is selected.
  noneSelected: string;
  options: readonly T[];
  selected: T[];
  parse: (key: string) => T;
  onChange: (selected: T[]) => void;
  children: (option: T) => ReactNode;
}

function FilterMenu<T extends string>({ label, menuLabel, noneSelected, options, selected, parse, onChange, children }: FilterMenuProps<T>) {
  return (
    <MenuTrigger>
      <Button data-part="filter-button" data-active={selected.length > 0 || undefined} isDisabled={options.length === 0}>
        {label}: <b>{selected.length === 0 ? noneSelected : selected.join(', ')}</b>
      </Button>
      <Popover data-part="popover">
        <Menu
          aria-label={menuLabel}
          selectionMode="multiple"
          selectedKeys={selected}
          onSelectionChange={(keys) => onChange(selectedKeys(keys).map((k) => parse(String(k))))}
        >
          {options.map((option) => (
            <MenuItem key={option} id={option} data-part="menu-item">
              {children(option)}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

export function GroupingSwitch() {
  const { search } = useView();
  const setSearch = useSetSearch();
  return (
    <div data-part="grouping">
      <span id="group-label">Group</span>
      <ToggleButtonGroup
        data-part="segmented"
        aria-labelledby="group-label"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[search.group]}
        onSelectionChange={(keys) => {
          const [key] = selectedKeys(keys);
          if (key !== undefined) setSearch({ group: Grouping.parse(key) });
        }}
      >
        {Grouping.options.map((g) => (
          <ToggleButton key={g} id={g} data-part="segment">
            {GROUPING_LABELS[g]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </div>
  );
}
