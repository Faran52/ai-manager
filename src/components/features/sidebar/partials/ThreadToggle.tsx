import { useTooltip } from '@burni-ui/react';

import { ChevronDownIcon } from '@ui/index';

import type { FC } from 'react';

export interface ThreadToggleProps {
  readonly threadKey: string;
  readonly open: boolean;
  readonly label: string;
  readonly onToggle: (threadKey: string) => void;
}

export const ThreadToggle: FC<ThreadToggleProps> = ({
  threadKey,
  open,
  label,
  onToggle,
}) => {
  const { control, surface } = useTooltip({ content: label });

  return (
    <>
      <button
        {...control}
        type="button"
        aria-expanded={open}
        aria-label={label}
        data-thread-toggle={threadKey}
        onClick={() => {
          onToggle(threadKey);
        }}
        className="sidebar-thread-toggle ms-auto"
      >
        <ChevronDownIcon className="size-3" />
      </button>
      {surface}
    </>
  );
};
