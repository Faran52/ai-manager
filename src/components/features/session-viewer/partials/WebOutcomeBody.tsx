import * as stylex from '@stylexjs/stylex';

import {
  colors,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { resultUrls } from '../utils/webUtils';

import { CardStack } from './CardStack';
import { OutsideLinkText } from './OutsideLinkText';
import { ToolOutput } from './ToolOutput';

import type { FC } from 'react';

export interface WebOutcomeBodyProps {
  readonly label: string;
  readonly text: string;
}

const styles = stylex.create({
  sources: {
    gap: '0.375rem',
    display: 'flex',
    flexWrap: 'wrap',
  },
  source: {
    gap: '0.25rem',
    paddingBlock: '0.25rem',
    paddingInline: '0.5rem',
    borderColor: {
      'default': colors.border,
      ':hover': {
        'default': null,
        '@media (hover: hover)': `color-mix(in oklab, ${colors.primary} 40%, transparent)`,
      },
    },
    borderRadius: radii.md,
    borderStyle: 'solid',
    borderWidth: '1px',
    alignItems: 'center',
    backgroundColor: `color-mix(in oklab, ${colors.background} 60%, transparent)`,
    color: {
      'default': colors.mutedForeground,
      ':hover': { 'default': null, '@media (hover: hover)': colors.primary },
    },
    display: 'inline-flex',
    fontSize: textSizes.body,
    maxWidth: '13rem',
  },
});

export const WebOutcomeBody: FC<WebOutcomeBodyProps> = ({ label, text }) => {
  const urls = resultUrls(text);

  return (
    <div data-web-outcome>
      <CardStack>
        {urls.length > 0 && (
          <div {...stylex.props(styles.sources)}>
            {urls
              .map((url) => {
                return (
                  <a
                    key={url.href}
                    href={url.href}
                    target="_blank"
                    rel="noreferrer"
                    {...stylex.props(styles.source)}
                  >
                    <OutsideLinkText text={url.hostname} />
                  </a>
                );
              })}
          </div>
        )}
        <ToolOutput label={label} text={text} />
      </CardStack>
    </div>
  );
};
