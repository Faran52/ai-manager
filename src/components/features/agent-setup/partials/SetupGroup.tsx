import type { FC, ReactNode } from 'react';

export interface SetupGroupProps {
  readonly label: string;
  readonly children: ReactNode;
}

// The label column is fixed so the values line up down the page.
export const SetupGroup: FC<SetupGroupProps> = ({ label, children }) => {
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
};
