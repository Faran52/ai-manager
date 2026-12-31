import { cn } from '@utils/cnUtils';

import type { FC, ReactNode } from 'react';

export interface TurnFrameProps {
  readonly speaker: 'user' | 'assistant';
  readonly children: ReactNode;
}

// What you wrote sits in a bubble at the end edge; a reply runs plain down the column.
export const TurnFrame: FC<TurnFrameProps> = ({ speaker, children }) => {
  const own = speaker === 'user';

  return (
    <div
      className={cn('group/turn relative', own && 'flex justify-end')}
      data-turn-frame={speaker}
    >
      <div className={cn('min-w-0', own && `
        max-w-[85%] rounded-2xl bg-muted px-4 py-2.5
      `)}
      >
        {children}
      </div>
    </div>
  );
};
