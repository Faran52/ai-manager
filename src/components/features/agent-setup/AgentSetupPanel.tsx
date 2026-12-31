import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Dialog,
  EmptyState,
  Loader,
} from '@burni-ui/react';
import { motion } from 'motion/react';

import {
  fadeTransition,
  PulseIcon,
  useMinLoad,
} from '@ui/index';

import { type AsyncStatus, useSettings } from '../history-data';
import { SettingsView } from '../settings';

import {
  AgentRow,
  HealthHeader,
  PluginInventory,
} from './partials';
import {
  agentIsConfigured,
  findingsFor,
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
  const { t } = useTranslation('setup');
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
        icon={<PulseIcon />}
        title={t('projectLocationUnknown', { ns: 'sidebar' })}
        hint={t('noFolderOnDisk')}
      />
    );
  }

  if (waiting) {
    return (
      <div className="flex justify-center py-16" data-health-loading>
        <Loader icon={<PulseIcon />} label={t('loadingHealth')} />
      </div>
    );
  }

  const hasFinding = (setup: AgentSetup): boolean => {
    return findingsFor(findings, setup).length > 0;
  };

  const untrusted = projectSelected && trust.known && !trust.trusted;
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
  const trustCard = untrusted
    ? listed
        .find((setup) => {
          return setup.agent === 'claude' && setup.profile == null;
        })
    : undefined;
  const flagged = listed
    .filter((setup) => {
      return hasFinding(setup) || setup === trustCard;
    });

  if (listed.length === 0) {
    return (
      <EmptyState
        icon={<PulseIcon />}
        title={t('noneSetUp')}
        hint={t('noneSetUpHint')}
      />
    );
  }

  const openPlugins = pluginsFor?.plugins ?? [];
  const enabledPlugins = openPlugins
    .filter((plugin) => {
      return plugin.enabled;
    }).length;

  const initial = { opacity: 0 };
  const animate = { opacity: 1 };
  return (
    <motion.div
      className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-4 p-2"
      initial={initial}
      animate={animate}
      transition={fadeTransition}
    >
      <HealthHeader flagged={flagged.length} />
      <ul
        className="grid gap-3"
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
                untrusted={setup === trustCard}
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
      <Dialog
        open={pluginsFor != null}
        onClose={() => {
          setPluginsKey(null);
        }}
        title={t('pluginsTitle')}
        note={`${String(enabledPlugins)}/${String(openPlugins.length)}`}
        size="lg"
      >
        <div className="max-h-[65vh] overflow-y-auto">
          <PluginInventory
            plugins={openPlugins}
            onToggle={(plugin) => {
              return onPluginToggle(plugin, pluginsFor?.profile);
            }}
          />
        </div>
      </Dialog>
      <Dialog
        open={settingsFor != null}
        onClose={() => {
          setSettingsKey(null);
        }}
        title={t('configuration')}
        closeLabel={t('close', { ns: 'common' })}
        variant="tall"
      >
        {settingsFor != null && (
          <SettingsView
            settings={settings}
            projectPath={projectPath}
            agent={settingsFor.agent}
            profile={settingsFor.profile}
          />
        )}
      </Dialog>
    </motion.div>
  );
};
