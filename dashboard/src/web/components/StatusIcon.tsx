// Shows a task's status by shape as well as color, so status never depends on
// color alone (ui.md, "Accessibility").

import type { PlanningStatus } from '../../model/task-graph.ts';

const SHAPES: Record<PlanningStatus, React.ReactNode> = {
  doing: <circle cx="7" cy="7" r="5" />,
  ready: <circle cx="7" cy="7" r="4.5" data-outline="" />,
  blocked: <rect x="2.5" y="2.5" width="9" height="9" rx="1.5" />,
  other: <circle cx="7" cy="7" r="4.5" data-outline="" data-dashed="" />,
};

export function StatusIcon({ status }: { status: PlanningStatus }) {
  return (
    <svg data-part="status-icon" data-status={status} viewBox="0 0 14 14" role="img" aria-label={status}>
      {SHAPES[status]}
    </svg>
  );
}

