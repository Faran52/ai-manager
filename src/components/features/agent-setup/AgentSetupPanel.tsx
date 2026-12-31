import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@burni-ui/react';
import { HeartPulse } from 'lucide-react';
import { motion } from 'motion/react';

import { agentBadgeLabel, settingsAgents } from '@config/agents';

import {
  EmptyState,
  fadeTransition,
  Loader,
  Modal,
  useMinLoad,
} from '@ui/index';

import { type AsyncStatus, useSettings } from '../history-data';
import { SettingsView } from '../settings';

import {
  AgentRow,
  HealthHeader,
  PluginInventory,
  ProblemRow,
} from './partials';
import {
  agentIsConfigured,
  findingsFor,
  PROBLEM_KEYS,
  setupByKey,
  setupKey,
} from './utils/agentSetupUtils';

import type {
  AgentSetup,
  InstalledPlugin,
  ProjectTrust,
  SetupFinding,
} from '@services/agents/agentsService';

export interface AgentSetupPanelProps {
  readonly projectSelected: boolean;
  readonly projectPath: string;
  // The read behind the panel, for the loader's wait.
  readonly status: AsyncStatus;
  readonly setups: readonly AgentSetup[];
  readonly findings: readonly SetupFinding[];
  readonly trust: ProjectTrust;
  readonly nowMs: number;
  readonly onPluginToggle: (plugin: InstalledPlugin, profile?: string) => Promise<void>;
}

export const AgentSetupPanel: FC<AgentSetupPanelProps> = ({
  projectSelected,
  projectPath,
  status,
  setups,
  findings,
  trust,
  nowMs,
  onPluginToggle,
}) => {
  const { t, i18n } = useTranslation('setup');
  const [expanded, setExpanded] = useState<string | null>(null);
  /*
   * Which card's table or sheet is open, by key rather than by the setup object: a
   * toggle reloads the setups and a held object would show the pre-toggle plugins.
   */
  const [pluginsKey, setPluginsKey] = useState<string | null>(null);
  const [settingsKey, setSettingsKey] = useState<string | null>(null);
  const pluginsFor = setupByKey(setups, pluginsKey);
  const settingsFor = setupByKey(setups, settingsKey);
  const settings = useSettings(
    settingsFor == null ? null : projectPath,
    settingsFor?.agent ?? 'claude',
    settingsFor?.profile,
  );
  const waiting = useMinLoad(status === 'loading');

  if (projectSelected && projectPath.length === 0) {
    return (
      <EmptyState
        icon={<HeartPulse />}
        title={t('projectLocationUnknown', { ns: 'sidebar' })}
        hint={t('noFolderOnDisk')}
      />
    );
  }

  if (waiting) {
    return (
      <div className="flex justify-center py-16" data-health-loading>
        <Loader icon={<HeartPulse />} label={t('loadingHealth')} />
      </div>
    );
  }

  const hasFinding = (setup: AgentSetup): boolean => {
    return findingsFor(findings, setup).length > 0;
  };

  const untrusted = projectSelected && trust.known && !trust.trusted;
  const flagged = setups.filter(hasFinding);
  // A flagged agent leads, and is listed even with nothing else set up.
  const listed = setups
    .filter((setup) => {
      return agentIsConfigured(setup) || hasFinding(setup);
    })
    .sort((left, right) => {
      const finding = hasFinding(right);
      const leftFinding = hasFinding(left);
      return Number(finding) - Number(leftFinding);
    });
  const unused = setups
    .filter((setup) => {
      return !listed.includes(setup);
    });
  const unusedNames = unused
    .map((setup) => {
      return agentBadgeLabel(setup.agent, setup.profile);
    });
  const openPlugins = pluginsFor?.plugins ?? [];
  const enabledPlugins = openPlugins
    .filter((plugin) => {
      return plugin.enabled;
    }).length;

  const initial = { opacity: 0 };
  const animate = { opacity: 1 };
  return (
    <motion.div
      className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4 p-2"
      initial={initial}
      animate={animate}
      transition={fadeTransition}
    >
      <HealthHeader
        configured={setups.filter(agentIsConfigured).length}
        total={setups.length}
        flagged={flagged.length}
      />
      {(findings.length > 0 || untrusted) && (
        <ul className="grid gap-2">
          {findings
            .map((finding) => {
              return (
                <ProblemRow
                  key={`${setupKey(finding)}-${finding.kind}-${finding.detail}`}
                  title={`${agentBadgeLabel(finding.agent, finding.profile)}: ${t(PROBLEM_KEYS[finding.problem])}`}
                  detail={finding.detail}
                  action={settingsAgents.includes(finding.agent) && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setSettingsKey(setupKey(finding));
                      }}
                    >
                      {t('openSettings')}
                    </Button>
                  )}
                />
              );
            })}
          {untrusted && (
            <ProblemRow title={t('trustNeverTrusted')} detail={t('trustHint')} />
          )}
        </ul>
      )}
      {listed.length > 0 && (
        <ul
          className="
            divide-y divide-hair rounded-lg border border-border bg-card
          "
          data-agent-list
        >
          {listed
            .map((setup) => {
              const key = setupKey(setup);

              return (
                <AgentRow
                  key={key}
                  setup={setup}
                  projectPath={projectPath}
                  findings={findingsFor(findings, setup)}
                  nowMs={nowMs}
                  open={expanded === key}
                  onToggle={() => {
                    setExpanded(expanded === key ? null : key);
                  }}
                  onOpenPlugins={() => {
                    setPluginsKey(key);
                  }}
                  onOpenSettings={() => {
                    setSettingsKey(key);
                  }}
                />
              );
            })}
        </ul>
      )}
      {unused.length > 0 && (
        <p className="text-body text-muted-foreground" data-not-set-up>
          {t('notSetUpNames', {
            names: new Intl.ListFormat(i18n.language, {
              type: 'conjunction',
              style: 'narrow',
            }).format(unusedNames),
          })}
        </p>
      )}
      <Modal
        open={pluginsFor != null}
        onClose={() => {
          setPluginsKey(null);
        }}
        title={t('pluginsTitle')}
        widthClass="max-w-3xl"
      >
        <div className="flex max-h-[70vh] flex-col">
          <h3
            className="
              flex items-baseline gap-2 border-b border-border px-3 py-2 text-sm
              font-semibold
            "
          >
            {t('pluginsTitle')}
            {/* The dialog is already titled Plugins, so the count is only the ratio. */}
            <span className="
              font-mono text-xs font-normal text-muted-foreground
            "
            >
              {`${String(enabledPlugins)}/${String(openPlugins.length)}`}
            </span>
          </h3>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            <PluginInventory
              plugins={openPlugins}
              onToggle={(plugin) => {
                return onPluginToggle(plugin, pluginsFor?.profile);
              }}
            />
          </div>
        </div>
      </Modal>
      <Modal
        open={settingsFor != null}
        onClose={() => {
          setSettingsKey(null);
        }}
        title={t('configuration')}
        widthClass="max-w-3xl"
        variant="sheet"
      >
        {/* The sheet variant gives the view a definite height to fill and
            scroll inside; a max-height wrapper alone left h-full nothing to
            resolve against and clipped the Save bar off the bottom. */}
        <SettingsView
          settings={settings}
          projectPath={projectPath}
          agent={settingsFor?.agent ?? 'claude'}
          profile={settingsFor?.profile}
        />
      </Modal>
    </motion.div>
  );
};
