import { useTranslation } from 'react-i18next';

import { Disclosure } from '@burni-ui/react';

import { cn } from '@utils/cnUtils';

import { DocumentInIcon, TerminalIcon } from '@ui/index';

import { useRawText } from '../hooks/useRawText';
import { defaultMessageFilters, type MessageContentFilters } from '../utils/messageFilterUtils';

import { InjectedContextBody } from './InjectedContextBody';
import { MessageHeader } from './MessageHeader';
import { OutcomeImages } from './OutcomeImages';
import { ToolOutput } from './ToolOutput';
import { TurnActions } from './TurnActions';
import { TurnFrame } from './TurnFrame';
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
        <div className="space-y-2">
          {showHeader && (
            <MessageHeader
              roleKey="user"
              timestamp={entry.timestamp}
              sidechain={entry.sidechain}
            />
          )}
          {filters.commands && entry.command != null && (
            <span className="
              inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1
              font-mono text-body text-primary
            "
            >
              <TerminalIcon className="size-3.5" />
              {entry.command}
            </span>
          )}
          {filters.text && entry.text.length > 0 && (
            <div className={cn(entry.meta
              ? 'text-muted-foreground'
              : 'text-foreground')}
            >
              <TurnText text={entry.text} raw={raw} />
            </div>
          )}
          {images.length > 0 && (
            <div data-user-images>
              <OutcomeImages images={images} />
            </div>
          )}
          {injectedText != null && (
            <Disclosure
              lazy
              size="sm"
              className="rounded-lg border border-border bg-muted/40"
              summary={(
                <>
                  <DocumentInIcon className="size-3.5 shrink-0" />
                  <span>{t('injectedContext')}</span>
                </>
              )}
            >
              <div className="border-t border-border px-3 py-2">
                <InjectedContextBody text={injectedText} />
              </div>
            </Disclosure>
          )}
          {filters.tools && orphans.length > 0 && (
            <div className="space-y-2">
              {orphans
                .map((outcome) => {
                  if (outcome.text == null) {
                    return null;
                  }

                  return (
                    <ToolOutput
                      key={outcome.toolUseId}
                      label={t('result')}
                      text={outcome.text}
                    />
                  );
                })}
            </div>
          )}
        </div>
      </TurnFrame>
    </article>
  );
};
