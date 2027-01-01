import {
  type FC,
  type ReactNode,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { Diff, Disclosure } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import {
  CodeIcon,
  GlobeIcon,
  PeopleIcon,
  PluginIcon,
  SearchIcon,
  TerminalIcon,
  WarningIcon,
  WrenchIcon,
} from '@ui/index';

import { mcpToolIdentity } from '../utils/mcpToolUtils';
import { isBackgroundLaunch } from '../utils/subagentUtils';
import { toolSummary, type ToolTone } from '../utils/toolSummaryUtils';

import { CardStack } from './CardStack';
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

const styles = stylex.create({
  card: {
    borderRadius: radii.md,
  },
  // The only step with a fill of its own, so a failure is found at a glance.
  failed: {
    backgroundColor: `color-mix(in oklab, ${colors.destructive} 7%, transparent)`,
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
  tone: {
    color: colors.faint,
    flexShrink: 0,
  },
  label: {
    color: colors.foreground2,
    flexShrink: 0,
    overflow: 'hidden',
    fontSize: textSizes.body,
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: '60%',
  },
  detail: {
    flexBasis: '0%',
    flexGrow: 1,
    overflow: 'hidden',
    color: colors.mutedForeground,
    fontFamily: fonts.mono,
    fontSize: textSizes.body,
    fontWeight: 400,
    textAlign: '-webkit-match-parent',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: 0,
  },
  prose: {
    fontFamily: fonts.sans,
  },
  background: {
    color: colors.mutedForeground,
    fontSize: textSizes.body,
  },
  silent: {
    gap: '0.25rem',
    alignItems: 'center',
    color: colors.destructive,
    display: 'flex',
    fontSize: textSizes.body,
  },
});

const TONE_ICONS: Record<ToolTone, ReactNode> = {
  code: <CodeIcon {...stylex.props(styles.icon)} />,
  search: <SearchIcon {...stylex.props(styles.icon)} />,
  shell: <TerminalIcon {...stylex.props(styles.icon)} />,
  web: <GlobeIcon {...stylex.props(styles.icon)} />,
  agent: <PeopleIcon {...stylex.props(styles.icon)} />,
  plug: <PluginIcon {...stylex.props(styles.icon)} />,
  plain: <WrenchIcon {...stylex.props(styles.icon)} />,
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

  const inBackground = call.input.kind === 'task' && isBackgroundLaunch(outcome?.text);
  const silentFailure = failed && outcome?.text == null && outcome?.patch == null;

  return (
    <div
      data-tool-card
      data-tool-kind={outcomeKind}
      data-status={status}
      {...stylex.props(styles.card, failed && styles.failed)}
    >
      <Disclosure
        lazy
        size="sm"
        open={open}
        onOpenChange={setOpen}
        summary={(
          <>
            <span data-tool-tone={summary.tone} {...stylex.props(styles.tone)}>
              {TONE_ICONS[summary.tone]}
            </span>
            <span title={summary.label} {...stylex.props(styles.label)}>
              {summary.label}
            </span>
            <span
              dir="auto"
              title={summary.detail}
              data-tool-detail
              {...stylex.props(styles.detail, call.input.kind === 'task' && styles.prose)}
            >
              {summary.detail}
            </span>
          </>
        )}
        meta={<StatusBadge status={status} pending={outcome == null && !isChecklist} />}
      >
        <CardStack>
          <ToolInputBody call={call} changeRecorded={outcome?.patch != null} />
          {/* A recorded diff wins over the outcome text either way: Codex reports
              apply_patch as a generic call, not a file-edit, but still hands its
              patch to the outcome. */}
          {showOutcome && outcome.patch != null && <Diff data-patch-view hunks={outcome.patch} />}
          {showOutcome && outcome.patch == null && !inBackground && (
            <OutcomeBody outcome={outcome} kind={outcomeKind} />
          )}
          {inBackground && <p {...stylex.props(styles.background)}>{t('startedInBackground')}</p>}
          {showOutcome && silentFailure && (
            <p {...stylex.props(styles.silent)}>
              <WarningIcon {...stylex.props(styles.icon)} />
              {' '}
              {t('toolErrorNoDetails')}
            </p>
          )}
        </CardStack>
      </Disclosure>
    </div>
  );
};
