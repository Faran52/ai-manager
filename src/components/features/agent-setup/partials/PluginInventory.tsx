import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Switch } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import { useMutationRunner } from '@ui/index';

import { versionIn } from '../utils/pluginTableUtils';

import type { InstalledPlugin } from '@services/agents/agentsService';

export interface PluginInventoryProps {
  readonly plugins: readonly InstalledPlugin[];
  readonly onToggle: (plugin: InstalledPlugin) => Promise<void>;
}

const styles = stylex.create({
  none: {
    paddingBlockStart: '0.75rem',
    fontSize: '0.75rem',
    lineHeight: '1rem',
    color: colors.mutedForeground,
  },
  plugin: {
    display: 'flex',
    gap: '0.75rem',
    alignItems: 'center',
    paddingBlock: '0.5rem',
    borderBlockEndColor: colors.hair,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: { 'default': '1px', ':last-child': 0 },
    fontSize: textSizes.ui,
  },
  truncate: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  name: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
  off: {
    color: colors.mutedForeground,
  },
  unknown: {
    fontSize: textSizes.figure,
    color: colors.warn,
  },
  version: {
    flexShrink: 0,
    fontFamily: fonts.mono,
    fontSize: textSizes.figure,
    fontVariantNumeric: 'tabular-nums',
    color: colors.mutedForeground,
  },
  failure: {
    marginBlockStart: '0.25rem',
    fontSize: '0.75rem',
    lineHeight: '1rem',
    color: colors.warn,
  },
});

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
    return <p {...stylex.props(styles.none)}>{t('none', { ns: 'common' })}</p>;
  }

  return (
    <section>
      <ul data-plugin-list>
        {listed
          .map((plugin) => {
            const end = `${plugin.id}@`.indexOf('@');
            const name = plugin.id.slice(0, end);

            return (
              <li
                key={plugin.id}
                {...stylex.props(styles.plugin)}
              >
                <span
                  {...stylex.props(styles.truncate, styles.name, !plugin.enabled && styles.off)}
                  title={plugin.marketplace}
                >
                  {name}
                </span>
                {/* Nearly every plugin shares one marketplace, so only an
                  unrecognised one is named. */}
                {!plugin.knownMarketplace && (
                  <span {...stylex.props(styles.truncate, styles.unknown)}>
                    {`${plugin.marketplace} ?`}
                  </span>
                )}
                <span
                  {...stylex.props(styles.version)}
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
        <p {...stylex.props(styles.failure)}>{mutation.error}</p>
      )}
    </section>
  );
};
