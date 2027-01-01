import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import {
  formatClock,
  formatCost,
  formatDateTime,
} from '@utils/formatUtils';

import { AgentDot, ScreenReaderText } from '@ui/index';

import type { AgentId } from '@config/agents';
import type { TokenUsage } from '@services/history/historyService';
import type { FC } from 'react';

export interface MessageHeaderProps {
  readonly roleKey: string;
  // Whose reply it is. Your own messages need no name on screen, only for readers.
  readonly agent?: AgentId;
  // The speaker's name when it is more than the bare role: an assistant turn
  // reads by its agent ("Claude Code"), the same mark the avatar carries.
  readonly name?: string | undefined;
  readonly timestamp: string;
  readonly sidechain?: boolean;
  readonly model?: string | undefined;
  readonly usage?: TokenUsage | undefined;
  readonly costUsd?: number | undefined;
}

const styles = stylex.create({
  header: {
    gap: '0.5rem',
    alignItems: 'center',
    color: colors.mutedForeground,
    display: 'flex',
    fontSize: textSizes.body,
    marginBottom: { 'default': '0.5rem', ':last-child': 0 },
  },
  name: {
    color: colors.foreground,
    fontWeight: 600,
  },
  branch: {
    borderRadius: '9999px',
    paddingBlock: '0.125rem',
    paddingInline: '0.375rem',
    backgroundColor: `color-mix(in oklab, ${colors.warn} 15%, transparent)`,
    color: colors.warn,
    fontFamily: fonts.mono,
    fontSize: textSizes.figure,
  },
  model: {
    fontSize: textSizes.figure,
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },
});

// The full model id is long enough to crowd the row, and the family is the part being scanned for.
const shortModel = (model: string): string => {
  const lastIndex = model.lastIndexOf('/');
  const index = model.lastIndexOf(':');
  return model.slice(Math.max(lastIndex, index) + 1);
};

const usageTitle = (
  usage: TokenUsage | undefined,
  costUsd: number | undefined,
  label: (key: string, count: number) => string,
): string => {
  if (usage == null) {
    return '';
  }

  const text: string = [
    label('inTokens', usage.inputTokens),
    label('outTokens', usage.outputTokens),
    usage.cacheReadTokens > 0 ? label('cachedTokens', usage.cacheReadTokens) : '',
    costUsd != null && costUsd > 0 ? formatCost(costUsd) : '',
  ]
    .filter((part) => {
      return part.length > 0;
    })
    .join(' · ');
  return text;
};

export const MessageHeader: FC<MessageHeaderProps> = ({
  roleKey,
  agent,
  name,
  timestamp,
  sidechain = false,
  model,
  usage,
  costUsd,
}) => {
  const { t } = useTranslation('session');
  const timestampMs = Date.parse(timestamp);
  const readable = !Number.isNaN(timestampMs);
  const details = usageTitle(usage, costUsd, (key, count) => {
    return t(key, { count });
  });

  const speaker = (
    <>
      <span {...stylex.props(styles.name)}>{name ?? t(roleKey)}</span>
      {' '}
      {readable && (
        <time dateTime={timestamp} title={formatDateTime(timestampMs)}>
          {formatClock(timestampMs)}
        </time>
      )}
    </>
  );

  if (agent == null && !sidechain) {
    return <ScreenReaderText>{speaker}</ScreenReaderText>;
  }

  return (
    <div data-message-header {...stylex.props(styles.header)}>
      {agent != null && <AgentDot agent={agent} />}
      {speaker}
      {sidechain && (
        <span {...stylex.props(styles.branch)}>
          {t('branch')}
        </span>
      )}
      {model != null && (
        <span
          title={details.length > 0 ? `${model} · ${details}` : model}
          data-message-model
          {...stylex.props(styles.model)}
        >
          {shortModel(model)}
        </span>
      )}
    </div>
  );
};
