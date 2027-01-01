import { useTranslation } from 'react-i18next';

import { Disclosure } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { colors } from '@styles/tokens.stylex';

import { LightbulbIcon, MarkdownText } from '@ui/index';

import type { FC } from 'react';

export interface ThinkingCardProps {
  readonly thinking: string;
}

const styles = stylex.create({
  card: {
    marginInlineStart: '-0.5rem',
  },
  icon: {
    flexShrink: 0,
    width: '0.875rem',
    height: '0.875rem',
  },
  body: {
    color: colors.mutedForeground,
    borderInlineStartColor: colors.border,
    borderInlineStartStyle: 'solid',
    borderInlineStartWidth: '1px',
    marginInlineStart: '0.375rem',
    paddingInlineStart: '0.75rem',
  },
});

export const ThinkingCard: FC<ThinkingCardProps> = ({ thinking }) => {
  const { t } = useTranslation('session');

  return (
    <Disclosure
      lazy
      size="sm"
      summary={(
        <>
          <LightbulbIcon {...stylex.props(styles.icon)} />
          <span>{t('thinking')}</span>
        </>
      )}
      {...stylex.props(styles.card)}
    >
      {/* Codex and Gemini both record reasoning as `**subject**` headers, so the
          body is Markdown by nature and renders parsed without asking. */}
      <div {...stylex.props(styles.body)}>
        <MarkdownText text={thinking} />
      </div>
    </Disclosure>
  );
};
