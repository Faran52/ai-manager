import {
  type FC,
  type ReactNode,
  useId,
} from 'react';

import { Card } from '@burni-ui/react';

export interface SettingGroupProps {
  readonly title: string;
  readonly children: ReactNode;
}

// Rows that belong together, on one card under one name.
export const SettingGroup: FC<SettingGroupProps> = ({ title, children }) => {
  const id = useId();

  return (
    <section aria-labelledby={id} className="grid gap-2">
      <h3 id={id} className="px-1 text-ui font-semibold text-foreground">{title}</h3>
      <Card>
        {/* The card pads all four sides; the rules between rows run to its far edge. */}
        <div className="-my-4 -me-4">{children}</div>
      </Card>
    </section>
  );
};
