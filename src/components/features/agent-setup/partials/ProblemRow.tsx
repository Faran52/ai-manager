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
      className="flex items-center gap-3 border-t border-hair px-4 py-3"
      data-problem
    >
      <div className="min-w-0 flex-1">
        <p className="text-ui">{title}</p>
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
