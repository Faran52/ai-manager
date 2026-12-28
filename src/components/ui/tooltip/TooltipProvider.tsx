import { TooltipProvider as RadixTooltipProvider } from '@radix-ui/react-tooltip';

import { MOTION_DURATION_BASE } from '../constants';

import type { FC, ReactNode } from 'react';

export interface TooltipProviderProps {
  readonly children: ReactNode;
}

const SECOND_MS = 1000;
const DELAY_MS = MOTION_DURATION_BASE * SECOND_MS;

// Once per window, so moving along a toolbar opens each next tooltip without waiting again.
export const TooltipProvider: FC<TooltipProviderProps> = ({ children }) => {
  return <RadixTooltipProvider delayDuration={DELAY_MS}>{children}</RadixTooltipProvider>;
};
