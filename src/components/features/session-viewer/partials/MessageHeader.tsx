import { useTranslation } from 'react-i18next';

import { cn } from '@utils/cnUtils';
import {
  formatClock,
  formatCost,
  formatDateTime,
} from '@utils/formatUtils';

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

  return (
    <div
      className={cn(
        'flex items-center gap-2 text-body text-muted-foreground',
        agent == null && !sidechain && 'sr-only',
      )}
      data-message-header
    >
      {agent != null && (
        <span
          className="agent-dot size-1.5 shrink-0 rounded-full"
          data-agent={agent}
          aria-hidden="true"
        />
      )}
      <span className="font-semibold text-foreground">{name ?? t(roleKey)}</span>
      {readable && (
        <time dateTime={timestamp} title={formatDateTime(timestampMs)}>
          {formatClock(timestampMs)}
        </time>
      )}
      {sidechain && (
        <span className="
          rounded-full bg-warn/15 px-1.5 py-0.5 font-mono text-figure text-warn
        "
        >
          {t('branch')}
        </span>
      )}
      {model != null && (
        <span
          className="truncate text-figure"
          title={details.length > 0 ? `${model} · ${details}` : model}
          data-message-model
        >
          {shortModel(model)}
        </span>
      )}
    </div>
  );
};
