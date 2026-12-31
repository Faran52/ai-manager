import { useTranslation } from 'react-i18next';

import { Button } from '@burni-ui/react';
import { AnimatePresence, motion } from 'motion/react';

import { agentBadgeLabel, settingsAgents } from '@config/agents';

import { cn } from '@utils/cnUtils';
import {
  formatTimeAgo,
  shortPath,
  sizeLabel,
} from '@utils/formatUtils';

import {
  CheckIcon,
  ChevronRightIcon,
  collapseTransition,
  GridIcon,
  SlidersIcon,
  WarningIcon,
} from '@ui/index';

import { modelSummaryOf, PROBLEM_KEYS } from '../utils/agentSetupUtils';

import { ProblemRow } from './ProblemRow';
import { SetupGroup } from './SetupGroup';

import type { AgentSetup, SetupFinding } from '@services/agents/agentsService';
import type { FC } from 'react';

export interface AgentRowProps {
  readonly setup: AgentSetup;
  readonly projectPath: string;
  readonly findings: readonly SetupFinding[];
  // Claude holds back its tools here until its trust prompt is accepted.
  readonly untrusted?: boolean;
  readonly nowMs: number;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onOpenPlugins: () => void;
  readonly onOpenSettings: () => void;
}

/*
 * Only a credential that exists is worth naming. Claude reports none on the
 * ordinary subscription, where "no credentials" is alarming and untrue.
 */
const AUTH_LABELS: Readonly<Record<string, string>> = {
  'api-key': 'authApiKey',
  'oauth': 'authOauth',
  'env': 'authEnv',
};

const QUALIFIER = 'text-muted-foreground';

export const AgentRow: FC<AgentRowProps> = ({
  setup,
  projectPath,
  findings,
  untrusted = false,
  nowMs,
  open,
  onToggle,
  onOpenPlugins,
  onOpenSettings,
}) => {
  const { t, i18n } = useTranslation('setup');
  const {
    mcpServers,
    rules,
    plugins = [],
  } = setup;
  const {
    model,
    authMethod,
    provider,
  } = modelSummaryOf(setup.modelAuth);
  const authKey = authMethod == null ? undefined : AUTH_LABELS[authMethod];
  const problems = findings.length + Number(untrusted);
  const hasPlugins = setup.agent === 'claude';
  const hasSettings = settingsAgents.includes(setup.agent);
  // Only what the agent records is named, never a zero.
  const summary = new Intl.ListFormat(i18n.language, {
    type: 'conjunction',
    style: 'narrow',
  }).format([
    ...mcpServers.length > 0 ? [t('summaryServers', { count: mcpServers.length })] : [],
    ...rules.length > 0 ? [t('summaryRules', { count: rules.length })] : [],
    ...plugins.length > 0
      ? [t('summaryPlugins', {
          enabled: plugins
            .filter((plugin) => {
              return plugin.enabled;
            }).length,
          total: plugins.length,
        })]
      : [],
  ]);

  const initial = {
    height: 0,
    opacity: 0,
  };
  const animate = {
    height: 'auto',
    opacity: 1,
  };
  const exit = {
    height: 0,
    opacity: 0,
  };
  return (
    <li
      data-agent={setup.agent}
      className="rounded-xl border border-border bg-card"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="
          flex w-full items-center gap-3 rounded-xl px-4 py-3 text-start
          focus-visible:outline-2 focus-visible:-outline-offset-2
          focus-visible:outline-primary
        "
      >
        <span
          aria-hidden="true"
          className="
            project-provider-dot size-2 shrink-0 rounded-full bg-current
          "
        />
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-ui font-semibold">
            {agentBadgeLabel(setup.agent, setup.profile)}
          </span>
          {summary.length > 0 && (
            <span className="text-body text-muted-foreground" data-summary>
              {summary}
            </span>
          )}
        </span>
        <span
          className={cn(`
            flex shrink-0 items-center gap-1.5 text-body text-muted-foreground
          `, problems > 0 && 'text-warn')}
          data-health={problems > 0 ? 'problem' : 'healthy'}
        >
          {problems > 0
            ? <WarningIcon className="size-3.5" />
            : <CheckIcon className="size-3.5" />}
          {problems > 0 ? t('problemCount', { count: problems }) : t('statusHealthy')}
        </span>
        <ChevronRightIcon className={cn(`
          size-3.5 shrink-0 text-faint transition-transform
        `, open && 'rotate-90')}
        />
      </button>

      {problems > 0 && (
        <ul>
          {findings
            .map((finding) => {
              return (
                <ProblemRow
                  key={`${finding.kind}-${finding.detail}`}
                  title={t(PROBLEM_KEYS[finding.problem])}
                  detail={finding.detail}
                  action={hasSettings && (
                    <Button size="sm" onClick={onOpenSettings}>{t('openSettings')}</Button>
                  )}
                />
              );
            })}
          {untrusted && <ProblemRow title={t('trustNeverTrusted')} detail={t('trustHint')} />}
        </ul>
      )}

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="overflow-hidden"
            data-agent-detail={setup.agent}
            initial={initial}
            animate={animate}
            exit={exit}
            transition={collapseTransition}
          >
            <div className="
              grid gap-3 border-t border-hair px-4 py-3.5 text-body
            "
            >
              <dl className="grid gap-2">
                {mcpServers.length > 0 && (
                  <SetupGroup label={t('mcpServers')}>
                    <span className="flex flex-wrap gap-x-4">
                      {mcpServers
                        .map((server) => {
                          return (
                            <span
                              key={`${server.scope}-${server.name}`}
                              title={server.command ?? server.source}
                            >
                              <span>{server.name}</span>
                              {' '}
                              <span className={QUALIFIER}>{server.scope}</span>
                            </span>
                          );
                        })}
                    </span>
                  </SetupGroup>
                )}
                {rules.length > 0 && (
                  <SetupGroup label={t('rules')}>
                    {rules
                      .map((rule) => {
                        return (
                          <p
                            key={rule.path}
                            title={rule.path}
                            className="truncate"
                          >
                            <span>{shortPath(rule.path, projectPath)}</span>
                            {' '}
                            <span className={rule.bytes === 0 ? 'text-warn' : QUALIFIER}>
                              {rule.bytes === 0
                                ? t('ruleEmpty')
                                : `${sizeLabel(rule.bytes)}, ${formatTimeAgo(rule.modifiedMs, nowMs, i18n.language)}`}
                            </span>
                          </p>
                        );
                      })}
                  </SetupGroup>
                )}
                {/* The default from settings, not the model in use: a project's
                    sessions routinely span several. */}
                {(model != null || provider != null || authKey != null) && (
                  <SetupGroup label={t('model')}>
                    <span className="flex flex-wrap gap-x-4">
                      {model != null && <span title={t('modelConfigured')}>{model}</span>}
                      {provider != null && <span className={QUALIFIER}>{provider}</span>}
                      {authKey != null && <span className={QUALIFIER}>{t(authKey)}</span>}
                    </span>
                  </SetupGroup>
                )}
              </dl>
              {(hasPlugins || hasSettings) && (
                <div className="flex gap-2">
                  {hasPlugins && (
                    <Button size="sm" onClick={onOpenPlugins}>
                      <GridIcon className="size-3" />
                      {t('pluginsTitle')}
                    </Button>
                  )}
                  {hasSettings && (
                    <Button size="sm" onClick={onOpenSettings}>
                      <SlidersIcon className="size-3" />
                      {t('configuration')}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
};
