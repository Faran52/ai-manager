import { useTranslation } from 'react-i18next';

import { agentBadgeLabel, type AgentId } from '@config/agents';

import { EyeSlashIcon } from '@ui/index';

import { useRawText } from '../hooks/useRawText';
import { turnPartsOf } from '../utils/toolRunUtils';

import { MessageHeader } from './MessageHeader';
import { ThinkingCard } from './ThinkingCard';
import { ToolRun } from './ToolRun';
import { TurnActions } from './TurnActions';
import { TurnFrame } from './TurnFrame';
import { TurnText } from './TurnText';

import type {
  AssistantBlock,
  AssistantTurnEntry,
  ToolOutcome,
} from '@services/history/historyService';
import type { FC } from 'react';

export interface AssistantTurnProps {
  readonly entry: AssistantTurnEntry;
  // The session's agent, so the turn's mark carries its hue.
  readonly agent: AgentId;
  readonly profile?: string | undefined;
  readonly visibleBlocks?: readonly AssistantBlock[];
  readonly outcomeFor: (toolUseId: string) => ToolOutcome | undefined;
  readonly hiddenCount?: number;
  readonly showHeader?: boolean;
}

export const AssistantTurn: FC<AssistantTurnProps> = ({
  entry,
  agent,
  profile,
  visibleBlocks = entry.blocks,
  outcomeFor,
  hiddenCount = 0,
  showHeader = true,
}) => {
  const { t } = useTranslation('session');
  const { raw, toggleRaw } = useRawText(entry.uuid);
  const written = visibleBlocks
    .filter((block) => {
      return block.blockType === 'text';
    })
    .map((block) => {
      return block.text;
    })
    .join('\n\n');

  return (
    <article data-assistant-turn data-timestamp={entry.timestamp}>
      <TurnFrame
        speaker="assistant"
      >
        {written.length > 0 && (
          <TurnActions
            text={written}
            raw={raw}
            onToggleRaw={toggleRaw}
          />
        )}
        <div className="space-y-2">
          {entry.blocks.length > 0 && showHeader && (
            <MessageHeader
              roleKey="assistant"
              agent={agent}
              name={agentBadgeLabel(agent, profile)}
              timestamp={entry.timestamp}
              sidechain={entry.sidechain}
              model={entry.model}
              usage={entry.usage}
              costUsd={entry.costUsd}
            />
          )}
          {turnPartsOf(visibleBlocks, outcomeFor)
            .map((part, index) => {
              const key = `${entry.uuid}-${String(index)}`;

              if (part.kind === 'calls') {
                return (
                  <ToolRun
                    key={key}
                    calls={part.calls}
                    outcomeFor={outcomeFor}
                  />
                );
              }

              const { block } = part;

              switch (block.blockType) {
                case 'text':
                  return (
                    <TurnText
                      key={key}
                      text={block.text}
                      raw={raw}
                      trusted
                    />
                  );
                case 'thinking':
                  return <ThinkingCard key={key} thinking={block.thinking} />;
                case 'redacted':
                  return <ThinkingCard key={key} thinking="[redacted]" />;
              }
            })}
          {hiddenCount > 0 && (
            <p
              className="
                flex items-center gap-1.5 text-body text-muted-foreground/80
              "
              data-hidden-blocks
            >
              <EyeSlashIcon className="size-3" />
              {t('hiddenBlocks', { count: hiddenCount })}
            </p>
          )}
        </div>
      </TurnFrame>
    </article>
  );
};
