import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import {
  GlobeIcon,
  SearchIcon,
} from '@ui/index';

import { webUrl } from '../utils/webUtils';

import { CardStack } from './CardStack';
import { IconTile } from './IconTile';
import { OutsideLinkText } from './OutsideLinkText';

import type { WebFetchInput, WebSearchInput } from '@services/history/types';
import type { FC } from 'react';

type WebToolInput = WebFetchInput | WebSearchInput;

export interface WebToolBodyProps {
  readonly input: WebToolInput;
}

const styles = stylex.create({
  row: {
    gap: '0.625rem',
    alignItems: 'flex-start',
    display: 'flex',
  },
  icon: {
    height: '0.875rem',
    width: '0.875rem',
  },
  facts: {
    minWidth: 0,
    paddingTop: '0.125rem',
  },
  label: {
    color: colors.mutedForeground,
    fontSize: textSizes.figure,
    letterSpacing: '0.025em',
    textTransform: 'uppercase',
  },
  query: {
    color: colors.foreground,
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    overflowWrap: 'break-word',
  },
  address: {
    color: colors.foreground,
    fontFamily: fonts.mono,
    fontSize: textSizes.body,
    wordBreak: 'break-all',
  },
  link: {
    gap: '0.25rem',
    alignItems: 'center',
    color: colors.primary,
    display: 'inline-flex',
    fontSize: textSizes.body,
    textDecorationLine: {
      'default': null,
      ':hover': { 'default': null, '@media (hover: hover)': 'underline' },
    },
    maxWidth: '100%',
  },
  prompt: {
    borderColor: colors.border,
    borderStyle: 'solid',
    borderWidth: 0,
    color: colors.mutedForeground,
    fontSize: textSizes.body,
    borderInlineStartWidth: '1px',
    overflowWrap: 'anywhere',
    paddingInlineStart: '0.5rem',
  },
});

export const WebToolBody: FC<WebToolBodyProps> = ({ input }) => {
  if (input.kind === 'web-search') {
    return (
      <div data-web-tool-body="search" {...stylex.props(styles.row)}>
        <IconTile size="large">
          <SearchIcon {...stylex.props(styles.icon)} />
        </IconTile>
        <div {...stylex.props(styles.facts)}>
          <p {...stylex.props(styles.label)}>
            query
          </p>
          <p {...stylex.props(styles.query)}>{input.query}</p>
        </div>
      </div>
    );
  }

  const url = webUrl(input.url);

  return (
    <div data-web-tool-body="fetch">
      <CardStack>
        <div {...stylex.props(styles.row)}>
          <IconTile size="large">
            <GlobeIcon {...stylex.props(styles.icon)} />
          </IconTile>
          <div {...stylex.props(styles.facts)}>
            <p {...stylex.props(styles.label)}>
              {url?.hostname ?? 'url'}
            </p>
            {url == null
              ? <p {...stylex.props(styles.address)}>{input.url}</p>
              : (
                  <a
                    href={url.href}
                    title={input.url}
                    target="_blank"
                    rel="noreferrer"
                    {...stylex.props(styles.link)}
                  >
                    <OutsideLinkText text={input.url} />
                  </a>
                )}
          </div>
        </div>
        {input.prompt != null && input.prompt.length > 0 && (
          <div {...stylex.props(styles.prompt)}>
            {input.prompt}
          </div>
        )}
      </CardStack>
    </div>
  );
};
