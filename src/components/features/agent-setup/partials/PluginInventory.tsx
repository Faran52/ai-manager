import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Switch } from '@burni-ui/react';

import { cn } from '@utils/cnUtils';

import { useMutationRunner } from '@ui/index';

import { versionIn } from '../utils/pluginTableUtils';

import type { InstalledPlugin } from '@services/agents/agentsService';

export interface PluginInventoryProps {
  readonly plugins: readonly InstalledPlugin[];
  readonly onToggle: (plugin: InstalledPlugin) => Promise<void>;
}

export const PluginInventory: FC<PluginInventoryProps> = ({ plugins, onToggle }) => {
  const { t } = useTranslation('setup');
  // The row whose switch is flipping, so the other rows stay live.
  const [busyId, setBusyId] = useState<string | null>(null);
  const mutation = useMutationRunner();
  // By name, never by state: a plugin keeps its row when toggled.
  const listed = [...plugins]
    .sort((left, right) => {
      return left.id.localeCompare(right.id);
    });

  const toggle = async (plugin: InstalledPlugin): Promise<void> => {
    setBusyId(plugin.id);

    await mutation
      .run(() => {
        return onToggle(plugin);
      });

    setBusyId(null);
  };

  if (plugins.length === 0) {
    return <p className="pt-3 text-xs text-muted-foreground">{t('none', { ns: 'common' })}</p>;
  }

  return (
    <section>
      <ul className="divide-y divide-hair" data-plugin-list>
        {listed
          .map((plugin) => {
            const end = `${plugin.id}@`.indexOf('@');
            const name = plugin.id.slice(0, end);

            return (
              <li
                key={plugin.id}
                className="flex items-center gap-3 py-2 text-ui"
              >
                <span
                  className={cn('min-w-0 flex-1 truncate', !plugin.enabled && `
                    text-muted-foreground
                  `)}
                  title={plugin.marketplace}
                >
                  {name}
                </span>
                {/* Nearly every plugin shares one marketplace, so only an
                  unrecognised one is named. */}
                {!plugin.knownMarketplace && (
                  <span className="truncate text-figure text-warn">
                    {`${plugin.marketplace} ?`}
                  </span>
                )}
                <span
                  className="
                    shrink-0 font-mono text-figure text-muted-foreground
                    tabular-nums
                  "
                  title={plugin.version}
                >
                  {versionIn(plugin.version)}
                </span>
                <Switch
                  checked={plugin.enabled}
                  busy={busyId === plugin.id}
                  onCheckedChange={() => {
                    void toggle(plugin);
                  }}
                  label={name}
                  hideLabel
                />
              </li>
            );
          })}
      </ul>
      {mutation.error.length > 0 && (
        <p className="mt-1 text-xs text-warn">{mutation.error}</p>
      )}
    </section>
  );
};
