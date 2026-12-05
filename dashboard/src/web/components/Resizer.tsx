// A splitter that sets the width of a panel (ui.md, "Layout", the "Splitters" item).

import { useRef, useState, type CSSProperties, type RefObject } from 'react';
import { mergeProps, useFocusRing, useHover, useMove } from 'react-aria';

import { clampWidth, shownWidth, type Panel, type PanelBounds, type PanelPreference, type PanelWidth } from '../panel-width.ts';

// How far one arrow key press moves the panel's edge, in CSS pixels.
const KEY_STEP = 16;

export interface PanelSize {
  panel: Panel;
  width: PanelPreference;
  // The style for the `body` part that sets the panel's chosen width (ui.md, "Customizing the look").
  style: CSSProperties;
  // Sets the width without storing it.
  preview: (width: PanelWidth) => void;
  // Sets the width and stores it.
  choose: (preference: PanelPreference) => void;
}

/** Returns the panel's width, starting from the stored one. */
export function usePanelSize(panel: Panel): PanelSize {
  const [width, setWidth] = useState(() => panel.stored.get());
  const choose = (preference: PanelPreference) => {
    setWidth(preference);
    panel.stored.set(preference);
  };
  return { panel, width, style: panel.style(width), preview: setWidth, choose };
}

interface MeasuredBounds {
  // Null before the first measure, or when the tokens give no bounds.
  bounds: PanelBounds | null;
  measure: () => PanelBounds | null;
}

/** Returns the bounds that the element's style gave at the last measure. */
function usePanelBounds(panel: Panel, element: RefObject<HTMLElement | null>): MeasuredBounds {
  const [bounds, setBounds] = useState<PanelBounds | null>(null);
  const measure = () => {
    const read = element.current ? panel.bounds(getComputedStyle(element.current)) : null;
    setBounds(read);
    return read;
  };
  return { bounds, measure };
}

// One drag, from the move start to its end.
interface Drag {
  bounds: PanelBounds;
  // The width that follows the pointer, before it is clamped to the bounds.
  unclamped: number;
  // The width the drag gave last, or null before it moved.
  width: PanelWidth | null;
}

export function Resizer({ size }: { size: PanelSize }) {
  const { panel, width, preview, choose } = size;
  const self = useRef<HTMLDivElement>(null);
  const { bounds, measure } = usePanelBounds(panel, self);
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);

  const { moveProps } = useMove({
    onMoveStart(e) {
      const measured = measure();
      if (!measured) return;
      drag.current = { bounds: measured, unclamped: shownWidth(width, measured), width: null };
      setDragging(e.pointerType !== 'keyboard');
    },
    onMove(e) {
      const d = drag.current;
      if (!d) return;
      // useMove reports the Up and Down keys too, as moves with no horizontal change.
      // Ignoring them keeps such a key from storing the current width as chosen.
      if (e.deltaX === 0) return;
      d.unclamped += panel.widthChange(e.pointerType === 'keyboard' ? e.deltaX * KEY_STEP : e.deltaX);
      d.width = clampWidth(d.unclamped, d.bounds);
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
      data-part="resizer"
      data-panel={panel.name}
      data-hovered={isHovered || undefined}
      data-focus-visible={isFocusVisible || undefined}
      data-dragging={dragging || undefined}
      role="separator"
      aria-orientation="vertical"
      aria-label={panel.label}
      aria-valuenow={bounds ? Math.round(shownWidth(width, bounds)) : undefined}
      aria-valuemin={bounds ? Math.round(bounds.min) : undefined}
      aria-valuemax={bounds ? Math.round(bounds.max) : undefined}
      tabIndex={0}
      onDoubleClick={() => choose(null)}
    />
  );
}
