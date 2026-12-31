import { cn } from '@utils/cnUtils';

import { CheckIcon, MinusIcon } from '@ui/index';

import type { FC, MouseEvent } from 'react';
import type { TickState } from '../hooks/useSessionSelection';

export interface TickBoxProps {
  readonly state: TickState;
  readonly label: string;
  readonly onToggle: (event: MouseEvent) => void;
  // Out of the tab order where the row beside it already answers the keyboard.
  readonly pointerOnly?: boolean;
  readonly className?: string;
}

export const TickBox: FC<TickBoxProps> = ({
  state,
  label,
  onToggle,
  pointerOnly = false,
  className,
}) => {
  const Mark = state === 'mixed' ? MinusIcon : CheckIcon;

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state}
      aria-label={label}
      tabIndex={pointerOnly ? -1 : undefined}
      onClick={onToggle}
      className={cn('sidebar-check', className)}
    >
      <Mark className="size-3" />
    </button>
  );
};
