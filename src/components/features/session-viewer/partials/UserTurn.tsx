import { useTranslation } from 'react-i18next';

import { Disclosure } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { DocumentInIcon, TerminalIcon } from '@ui/index';

import { useRawText } from '../hooks/useRawText';
import { defaultMessageFilters, type MessageContentFilters } from '../utils/messageFilterUtils';

import { InjectedContextBody } from './InjectedContextBody';
import { MessageHeader } from './MessageHeader';
import { OutcomeImages } from './OutcomeImages';
import { ToolOutput } from './ToolOutput';
import { TurnActions } from './TurnActions';
import { TurnFrame } from './TurnFrame';
import { TurnPart } from './TurnPart';
import { TurnText } from './TurnText';

import type { ToolOutcome, UserTurnEntry } from '@services/history/historyService';
import type { FC } from 'react';

export interface UserTurnProps {
  readonly entry: UserTurnEntry;
  readonly orphans: readonly ToolOutcome[];
  readonly filters?: MessageContentFilters;
  readonly showHeader?: boolean;
}

const DEFAULT_CONTENT = defaultMessageFilters().content;

const styles = stylex.create({
  command: {
    gap: '0.25rem',
    alignItems: 'center',
    marginBottom: { 'default': '0.5rem', ':last-child': 0 },
    paddingBlock: '0.25rem',
    paddingInline: '0.5rem',
    borderRadius: radii.md,
    color: colors.primary,
    fontFamily: fonts.mono,
    fontSize: textSizes.body,
    backgroundColor: `color-mix(in oklab, ${colors.primary} 10%, transparent)`,
    display: 'inline-flex',
  },
  icon: {
    flexShrink: 0,
    width: '0.875rem',
    height: '0.875rem',
  },
  context: {
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderStyle: 'solid',
    borderWidth: '1px',
    backgroundColor: `color-mix(in oklab, ${colors.muted} 40%, transparent)`,
  },
  contextBody: {
    paddingBlock: '0.5rem',
    paddingInline: '0.75rem',
    borderTopColor: colors.border,
    borderTopStyle: 'solid',
    borderTopWidth: '1px',
  },
});

export const UserTurn: FC<UserTurnProps> = ({
  entry,
  orphans,
  filters = DEFAULT_CONTENT,
  showHeader = true,
}) => {
  const { t } = useTranslation('session');
  const { raw, toggleRaw } = useRawText(entry.uuid);
  const injectedText = filters.text ? entry.injectedText : undefined;
  const images = filters.text ? (entry.images ?? []) : [];

  return (
    <article
      data-user-turn
      data-meta={entry.meta ? 'true' : 'false'}
      data-timestamp={entry.timestamp}
    >
      <TurnFrame
        speaker="user"
      >
        {filters.text && entry.text.length > 0 && (
          <TurnActions
            text={entry.text}
            raw={raw}
            onToggleRaw={toggleRaw}
          />
        )}
        <div>
          {showHeader && (
            <MessageHeader
              roleKey="user"
              timestamp={entry.timestamp}
              sidechain={entry.sidechain}
            />
          )}
          {filters.commands && entry.command != null && (
            <span {...stylex.props(styles.command)}>
              <TerminalIcon {...stylex.props(styles.icon)} />
              {entry.command}
            </span>
          )}
          {filters.text && entry.text.length > 0 && (
            <TurnPart quiet={entry.meta}>
              <TurnText text={entry.text} raw={raw} />
            </TurnPart>
          )}
          {images.length > 0 && (
            <TurnPart>
              <OutcomeImages images={images} />
            </TurnPart>
          )}
          {injectedText != null && (
            <TurnPart>
              <Disclosure
                lazy
                size="sm"
                summary={(
                  <>
                    <DocumentInIcon {...stylex.props(styles.icon)} />
                    <span>{t('injectedContext')}</span>
                  </>
                )}
                {...stylex.props(styles.context)}
              >
                <div {...stylex.props(styles.contextBody)}>
                  <InjectedContextBody text={injectedText} />
                </div>
              </Disclosure>
            </TurnPart>
          )}
          {filters.tools && orphans.length > 0 && (
            <TurnPart>
              {orphans
                .map((outcome) => {
                  if (outcome.text == null) {
                    return null;
                  }

                  return (
                    <TurnPart key={outcome.toolUseId}>
                      <ToolOutput label={t('result')} text={outcome.text} />
                    </TurnPart>
                  );
                })}
            </TurnPart>
          )}
        </div>
      </TurnFrame>
    </article>
  );
};
