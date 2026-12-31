import { useTranslation } from 'react-i18next';

import { Button } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import { AnimatePresence, motion } from 'motion/react';

import { agentBadgeLabel, settingsAgents } from '@config/agents';
import {
  colors,
  motion as timing,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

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

const styles = stylex.create({
  card: {
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderStyle: 'solid',
    borderWidth: '1px',
    backgroundColor: colors.card,
  },
  toggle: {
    display: 'flex',
    gap: '0.75rem',
    alignItems: 'center',
    paddingBlock: '0.75rem',
    paddingInline: '1rem',
    borderRadius: radii.xl,
    outlineColor: { 'default': null, ':focus-visible': colors.primary },
    outlineOffset: { 'default': null, ':focus-visible': '-2px' },
    outlineStyle: { 'default': null, ':focus-visible': 'solid' },
    outlineWidth: { 'default': null, ':focus-visible': '2px' },
    width: '100%',
    textAlign: 'start',
  },
  dot: {
    flexShrink: 0,
    borderRadius: '9999px',
    width: '0.5rem',
    height: '0.5rem',
    backgroundColor: 'currentColor',
  },
  identity: {
    display: 'grid',
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
  name: {
    fontSize: textSizes.ui,
    fontWeight: 600,
  },
  truncate: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  summary: {
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
  health: {
    display: 'flex',
    flexShrink: 0,
    gap: '0.375rem',
    alignItems: 'center',
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
  warn: {
    color: colors.warn,
  },
  healthIcon: {
    width: '0.875rem',
    height: '0.875rem',
  },
  chevron: {
    flexShrink: 0,
    width: '0.875rem',
    height: '0.875rem',
    color: colors.faint,
    transitionDuration: timing.fast,
    transitionProperty: 'rotate',
    transitionTimingFunction: timing.ease,
  },
  chevronOpen: {
    rotate: '90deg',
  },
  collapse: {
    overflow: 'hidden',
  },
  detail: {
    display: 'grid',
    gap: '0.75rem',
    paddingBlock: '0.875rem',
    paddingInline: '1rem',
    borderBlockStartColor: colors.hair,
    borderBlockStartStyle: 'solid',
    borderBlockStartWidth: '1px',
    fontSize: textSizes.body,
  },
  groups: {
    display: 'grid',
    gap: '0.5rem',
  },
  values: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: '1rem',
  },
  qualifier: {
    color: colors.mutedForeground,
  },
  actions: {
    display: 'flex',
    gap: '0.5rem',
  },
  actionIcon: {
    width: '0.75rem',
    height: '0.75rem',
  },
});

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
      {...stylex.props(styles.card)}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        {...stylex.props(styles.toggle)}
      >
        <span
          {...stylex.props(styles.dot)}
          aria-hidden="true"
          data-provider-dot
        />
        <span {...stylex.props(styles.identity)}>
          <span {...stylex.props(styles.name, styles.truncate)}>
            {agentBadgeLabel(setup.agent, setup.profile)}
          </span>
          {summary.length > 0 && (
            <span {...stylex.props(styles.summary)} data-summary>
              {summary}
            </span>
          )}
        </span>
        <span
          {...stylex.props(styles.health, problems > 0 && styles.warn)}
          data-health={problems > 0 ? 'problem' : 'healthy'}
        >
          {problems > 0
            ? <WarningIcon {...stylex.props(styles.healthIcon)} />
            : <CheckIcon {...stylex.props(styles.healthIcon)} />}
          {problems > 0 ? t('problemCount', { count: problems }) : t('statusHealthy')}
        </span>
        <ChevronRightIcon {...stylex.props(styles.chevron, open && styles.chevronOpen)} />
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
            {...stylex.props(styles.collapse)}
            data-agent-detail={setup.agent}
            initial={initial}
            animate={animate}
            exit={exit}
            transition={collapseTransition}
          >
            <div {...stylex.props(styles.detail)}>
              <dl {...stylex.props(styles.groups)}>
                {mcpServers.length > 0 && (
                  <SetupGroup label={t('mcpServers')}>
                    <span {...stylex.props(styles.values)}>
                      {mcpServers
                        .map((server) => {
                          return (
                            <span
                              key={`${server.scope}-${server.name}`}
                              title={server.command ?? server.source}
                            >
                              <span>{server.name}</span>
                              {' '}
                              <span {...stylex.props(styles.qualifier)}>{server.scope}</span>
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
                            {...stylex.props(styles.truncate)}
                          >
                            <span>{shortPath(rule.path, projectPath)}</span>
                            {' '}
                            <span {...stylex.props(rule.bytes === 0 ? styles.warn : styles.qualifier)}>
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
                    <span {...stylex.props(styles.values)}>
                      {model != null && <span title={t('modelConfigured')}>{model}</span>}
                      {provider != null && <span {...stylex.props(styles.qualifier)}>{provider}</span>}
                      {authKey != null && <span {...stylex.props(styles.qualifier)}>{t(authKey)}</span>}
                    </span>
                  </SetupGroup>
                )}
              </dl>
              {(hasPlugins || hasSettings) && (
                <div {...stylex.props(styles.actions)}>
                  {hasPlugins && (
                    <Button size="sm" onClick={onOpenPlugins}>
                      <GridIcon {...stylex.props(styles.actionIcon)} />
                      {t('pluginsTitle')}
                    </Button>
                  )}
                  {hasSettings && (
                    <Button size="sm" onClick={onOpenSettings}>
                      <SlidersIcon {...stylex.props(styles.actionIcon)} />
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
