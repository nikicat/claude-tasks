// The splitter on the rail's right edge (ui.md, "Layout").

import { useRef, useState, type RefObject } from 'react';
import { mergeProps, useFocusRing, useHover, useMove } from 'react-aria';

import {
  clampWidth,
  railBounds,
  storedRailWidth,
  type RailBounds,
  type RailPreference,
  type RailWidth,
} from '../rail-width.ts';

// How far one arrow key press moves the rail's edge, in CSS pixels.
const KEY_STEP = 16;

export interface RailSize {
  width: RailPreference;
  // Sets the width without storing it.
  preview: (width: RailWidth) => void;
  // Sets the width and stores it.
  choose: (preference: RailPreference) => void;
}

/** Returns the rail's width, starting from the stored one. */
export function useRailSize(): RailSize {
  const [width, setWidth] = useState(() => storedRailWidth.get());
  const choose = (preference: RailPreference) => {
    setWidth(preference);
    storedRailWidth.set(preference);
  };
  return { width, preview: setWidth, choose };
}

interface MeasuredBounds {
  // Null before the first measure, or when railBounds gives null.
  bounds: RailBounds | null;
  measure: () => RailBounds | null;
}

/** Returns the bounds that the element's style gave at the last measure. */
function useRailBounds(element: RefObject<HTMLElement | null>): MeasuredBounds {
  const [bounds, setBounds] = useState<RailBounds | null>(null);
  const measure = () => {
    const read = element.current ? railBounds(getComputedStyle(element.current)) : null;
    setBounds(read);
    return read;
  };
  return { bounds, measure };
}

// One drag, from the move start to its end.
interface Drag {
  bounds: RailBounds;
  // The edge follows the pointer without a limit. Only the width taken from it is clamped.
  edge: number;
  // The width the drag gave last, or null before it moved.
  width: RailWidth | null;
}

export function RailResizer({ size }: { size: RailSize }) {
  const { width, preview, choose } = size;
  const self = useRef<HTMLDivElement>(null);
  const { bounds, measure } = useRailBounds(self);
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);
  const current = (b: RailBounds) => clampWidth(width ?? b.preset, b);

  const { moveProps } = useMove({
    onMoveStart(e) {
      const measured = measure();
      if (!measured) return;
      drag.current = { bounds: measured, edge: current(measured), width: null };
      setDragging(e.pointerType !== 'keyboard');
    },
    onMove(e) {
      const d = drag.current;
      if (!d) return;
      d.edge += e.pointerType === 'keyboard' ? e.deltaX * KEY_STEP : e.deltaX;
      d.width = clampWidth(d.edge, d.bounds);
      preview(d.width);
    },
    onMoveEnd() {
      const d = drag.current;
      drag.current = null;
      setDragging(false);
      if (d && d.width !== null) choose(d.width);
    },
  });
  const { hoverProps, isHovered } = useHover({});
  const { focusProps, isFocusVisible } = useFocusRing();
  // The bounds are measured just before each use, so a stylesheet that changes
  // the tokens later still counts.
  const ownProps = {
    onFocus: measure,
    onPointerEnter: measure,
    onKeyDown(e: React.KeyboardEvent) {
      if (e.key !== 'Home' && e.key !== 'End') return;
      const measured = measure();
      if (!measured) return;
      e.preventDefault();
      choose(e.key === 'Home' ? measured.min : measured.max);
    },
  };

  return (
    <div
      {...mergeProps(moveProps, hoverProps, focusProps, ownProps)}
      ref={self}
      data-part="rail-resizer"
      data-hovered={isHovered || undefined}
      data-focus-visible={isFocusVisible || undefined}
      data-dragging={dragging || undefined}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize projects and filters"
      aria-valuenow={bounds ? Math.round(current(bounds)) : undefined}
      aria-valuemin={bounds ? Math.round(bounds.min) : undefined}
      aria-valuemax={bounds ? Math.round(bounds.max) : undefined}
      tabIndex={0}
      onDoubleClick={() => choose(null)}
    />
  );
}
