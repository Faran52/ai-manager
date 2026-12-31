import { DividerLabel } from '@burni-ui/react';

import type { FC } from 'react';

export interface SummaryDividerProps {
  readonly text: string;
}

export const SummaryDivider: FC<SummaryDividerProps> = ({ text }) => {
  return <DividerLabel label={text} />;
};
