import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import { agentBadgeLabel, type AgentId } from '@config/agents';
import { colors, textSizes } from '@styles/tokens.stylex';

import { EyeSlashIcon } from '@ui/index';

import { useRawText } from '../hooks/useRawText';
import { turnPartsOf } from '../utils/toolRunUtils';

import { MessageHeader } from './MessageHeader';
import { ThinkingCard } from './ThinkingCard';
import { ToolRun } from './ToolRun';
import { TurnActions } from './TurnActions';
import { TurnFrame } from './TurnFrame';
import { TurnPart } from './TurnPart';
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

const styles = stylex.create({
  hidden: {
    gap: '0.375rem',
    alignItems: 'center',
    color: `color-mix(in oklab, ${colors.mutedForeground} 80%, transparent)`,
    display: 'flex',
    fontSize: textSizes.body,
  },
  hiddenIcon: {
    width: '0.75rem',
    height: '0.75rem',
  },
});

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
        <div>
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
                  <TurnPart key={key}>
                    <ToolRun calls={part.calls} outcomeFor={outcomeFor} />
                  </TurnPart>
                );
              }

              const { block } = part;

              switch (block.blockType) {
                case 'text':
                  return (
                    <TurnPart key={key}>
                      <TurnText
                        text={block.text}
                        raw={raw}
                        trusted
                      />
                    </TurnPart>
                  );
                case 'thinking':
                  return <TurnPart key={key}><ThinkingCard thinking={block.thinking} /></TurnPart>;
                case 'redacted':
                  return <TurnPart key={key}><ThinkingCard thinking="[redacted]" /></TurnPart>;
              }
            })}
          {hiddenCount > 0 && (
            <p data-hidden-blocks {...stylex.props(styles.hidden)}>
              <EyeSlashIcon {...stylex.props(styles.hiddenIcon)} />
              {t('hiddenBlocks', { count: hiddenCount })}
            </p>
          )}
        </div>
      </TurnFrame>
    </article>
  );
};
