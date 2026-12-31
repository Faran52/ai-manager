import {
  type FC,
  type ReactNode,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { Diff, Disclosure } from '@burni-ui/react';

import { cn } from '@utils/cnUtils';

import {
  CodeIcon,
  GlobeIcon,
  PluginIcon,
  SearchIcon,
  TerminalIcon,
  WarningIcon,
  WrenchIcon,
} from '@ui/index';

import { mcpToolIdentity } from '../utils/mcpToolUtils';
import { toolSummary, type ToolTone } from '../utils/toolSummaryUtils';

import { OutcomeBody } from './OutcomeBody';
import { StatusBadge } from './StatusBadge';
import { ToolInputBody } from './ToolInputBody';

import type {
  ToolCall,
  ToolOutcome,
  ToolStatus,
} from '@services/history/historyService';

export interface ToolExecutionCardProps {
  readonly call: ToolCall;
  readonly outcome?: ToolOutcome | undefined;
}

const TONE_ICONS: Record<ToolTone, ReactNode> = {
  code: <CodeIcon className="size-3.5" />,
  search: <SearchIcon className="size-3.5" />,
  shell: <TerminalIcon className="size-3.5" />,
  web: <GlobeIcon className="size-3.5" />,
  plug: <PluginIcon className="size-3.5" />,
  plain: <WrenchIcon className="size-3.5" />,
};

export const ToolExecutionCard: FC<ToolExecutionCardProps> = ({ call, outcome }) => {
  const { t } = useTranslation('session');
  const status: ToolStatus = outcome?.status ?? 'ok';
  const [open, setOpen] = useState(status === 'error');
  const showOutcome = outcome != null;
  // A checklist is the whole content of its own call, so there is no result to be waiting on.
  const isChecklist = call.input.kind === 'todo-write';
  const mcpIdentity = mcpToolIdentity(call);
  const summary = toolSummary(call, outcome);
  const failed = status === 'error';
  let outcomeKind: 'default' | 'mcp' | 'web-fetch' | 'web-search' = 'default';

  if (mcpIdentity != null) {
    outcomeKind = 'mcp';
  }
  else if (call.input.kind === 'web-search' || call.input.kind === 'web-fetch') {
    outcomeKind = call.input.kind;
  }

  const silentFailure = failed && outcome?.text == null && outcome?.patch == null;

  return (
    <div
      className={cn(
        'rounded-md',
        // The only step with a box of its own, so a failure is found at a glance.
        failed && 'border border-destructive/40 bg-destructive/[0.07]',
      )}
      data-tool-card
      data-tool-kind={outcomeKind}
      data-status={status}
    >
      <Disclosure
        lazy
        size="sm"
        open={open}
        onOpenChange={setOpen}
        summary={(
          <>
            <span className="shrink-0 text-faint" data-tool-tone={summary.tone}>
              {TONE_ICONS[summary.tone]}
            </span>
            <span className="shrink-0 text-body text-foreground-2">
              {summary.label}
            </span>
            <span
              dir="auto"
              className="
                min-w-0 flex-1 truncate foreign-line font-mono text-body
                font-normal text-muted-foreground
              "
              title={summary.detail}
              data-tool-detail
            >
              {summary.detail}
            </span>
          </>
        )}
        meta={<StatusBadge status={status} pending={outcome == null && !isChecklist} />}
      >
        <div className="space-y-2">
          <ToolInputBody call={call} changeRecorded={outcome?.patch != null} />
          {/* A recorded diff wins over the outcome text either way: Codex reports
              apply_patch as a generic call, not a file-edit, but still hands its
              patch to the outcome. */}
          {showOutcome && outcome.patch != null && <Diff data-patch-view hunks={outcome.patch} />}
          {showOutcome && outcome.patch == null && <OutcomeBody outcome={outcome} kind={outcomeKind} />}
          {showOutcome && silentFailure && (
            <p className="flex items-center gap-1 text-body text-destructive">
              <WarningIcon className="size-3.5" />
              {' '}
              {t('toolErrorNoDetails')}
            </p>
          )}
        </div>
      </Disclosure>
    </div>
  );
};
