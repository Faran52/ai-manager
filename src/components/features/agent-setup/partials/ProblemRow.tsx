import { TriangleAlert } from 'lucide-react';

import type { FC, ReactNode } from 'react';

export interface ProblemRowProps {
  readonly title: string;
  readonly detail: string;
  readonly action?: ReactNode;
}

export const ProblemRow: FC<ProblemRowProps> = ({
  title,
  detail,
  action,
}) => {
  return (
    <li
      className="
        flex items-center gap-3 rounded-lg border border-warn/35 bg-warn/5 px-3
        py-2.5
      "
      data-problem
    >
      <TriangleAlert className="size-4 shrink-0 text-warn" />
      <div className="min-w-0 flex-1">
        <p className="text-ui font-semibold">{title}</p>
        <p
          dir="auto"
          className="foreign-line text-body wrap-anywhere text-muted-foreground"
        >
          {detail}
        </p>
      </div>
      {action}
    </li>
  );
};
