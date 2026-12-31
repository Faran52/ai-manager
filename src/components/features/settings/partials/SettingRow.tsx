import type { FC, ReactNode } from 'react';

export interface SettingRowProps {
  readonly label: string;
  readonly hint?: string | undefined;
  readonly children?: ReactNode;
}

// One line of a group: a name on the left, its control or its figure on the right.
export const SettingRow: FC<SettingRowProps> = ({
  label,
  hint,
  children,
}) => {
  return (
    <div className="
      flex min-h-11 items-center gap-4 border-b border-border py-2 pe-4
      last:border-b-0
    "
    >
      <div className="min-w-0 flex-1">
        <p className="text-ui text-foreground">{label}</p>
        {hint != null && <p className="mt-0.5 text-body text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
};
