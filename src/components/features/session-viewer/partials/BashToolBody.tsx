import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

import { CodeLine } from '@ui/index';

import { CardStack } from './CardStack';

import type { FC } from 'react';

export interface BashToolBodyProps {
  readonly command: string;
  readonly description?: string | undefined;
}

const styles = stylex.create({
  description: {
    color: colors.mutedForeground,
    fontSize: textSizes.body,
    fontStyle: 'italic',
  },
});

export const BashToolBody: FC<BashToolBodyProps> = ({ command, description }) => {
  // Codex records some shell calls with the command on the outcome alone, so an
  // empty one is left to its output rather than drawn as a blank code line.
  if (command.length === 0 && description == null) {
    return null;
  }

  return (
    <CardStack>
      {description != null && (
        <p {...stylex.props(styles.description)}>
          {description}
        </p>
      )}
      {command.length > 0 && <CodeLine text={command} />}
    </CardStack>
  );
};
