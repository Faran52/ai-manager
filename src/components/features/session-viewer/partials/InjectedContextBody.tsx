import { useTranslation } from 'react-i18next';

import { Disclosure } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import { MarkdownView } from '@ui/index';

import { parseInjectedContext, stripEnvelopes } from '../utils/injectedContextUtils';

import { RowsList } from './RowsList';

import type { FC } from 'react';

export interface InjectedContextBodyProps {
  readonly text: string;
}

const styles = stylex.create({
  section: {
    marginBottom: { 'default': '0.75rem', ':last-child': 0 },
  },
  label: {
    color: colors.dim,
    fontSize: textSizes.eyebrow,
    fontWeight: 500,
    letterSpacing: '0.025em',
    marginBottom: '0.25rem',
    textTransform: 'uppercase',
  },
  plugins: {
    marginInlineStart: '-0.5rem',
  },
  count: {
    color: colors.dim,
    fontFamily: fonts.mono,
    fontSize: textSizes.figure,
  },
  names: {
    color: colors.mutedForeground,
    fontFamily: fonts.mono,
    fontSize: textSizes.body,
    paddingTop: '0.25rem',
  },
  pluginName: {
    marginBottom: { 'default': '0.125rem', ':last-child': 0 },
  },
});

/*
 * A known context shape splits into parts. Anything unrecognised goes to
 * MarkdownView, which parses only if it reads as Markdown.
 */
export const InjectedContextBody: FC<InjectedContextBodyProps> = ({ text }) => {
  const { t } = useTranslation('session');
  const parsed = parseInjectedContext(text);

  if (parsed == null) {
    return <MarkdownView text={stripEnvelopes(text)} bare />;
  }

  return (
    <div>
      {parsed.instructions != null && (
        <div {...stylex.props(styles.section)}>
          <p {...stylex.props(styles.label)}>{t('injectedInstructions')}</p>
          <MarkdownView
            text={parsed.instructions}
            trusted
            bare
          />
        </div>
      )}
      {parsed.environment != null && (
        <div {...stylex.props(styles.section)}>
          <p {...stylex.props(styles.label)}>{t('injectedEnvironment')}</p>
          <RowsList rows={parsed.environment} />
        </div>
      )}
      {parsed.plugins != null && (
        <Disclosure
          lazy
          size="sm"
          summary={(
            <>
              <span>{t('injectedPlugins')}</span>
              <span {...stylex.props(styles.count)}>{parsed.plugins.length}</span>
            </>
          )}
          {...stylex.props(styles.section, styles.plugins)}
        >
          <ul {...stylex.props(styles.names)}>
            {parsed.plugins
              .map((name) => {
                return <li key={name} {...stylex.props(styles.pluginName)}>{name}</li>;
              })}
          </ul>
        </Disclosure>
      )}
      {parsed.rest != null && <MarkdownView text={stripEnvelopes(parsed.rest)} bare />}
    </div>
  );
};
