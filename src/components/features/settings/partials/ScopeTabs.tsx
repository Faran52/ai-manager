import { type FC, useId } from 'react';
import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';
import { motion } from 'motion/react';

import {
  colors,
  fonts,
  motion as timing,
  textSizes,
} from '@styles/tokens.stylex';

import { controlTransition } from '@ui/index';

import { type Draft, managedCount } from '../utils/settingsDraftUtils';

import type { ScopeSettings, SettingsScope } from '@services/settings/settingsService';

export interface ScopeTabsProps {
  readonly scopes: readonly ScopeSettings[];
  readonly active: SettingsScope;
  // Parked edits keyed by file path; a tab with one carries an unsaved dot.
  readonly drafts: Readonly<Record<string, Draft>>;
  readonly onSelect: (scope: SettingsScope) => void;
}

const styles = stylex.create({
  tabs: {
    display: 'flex',
    gap: '0.25rem',
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomStyle: 'solid',
    borderBottomWidth: '1px',
  },
  tab: {
    position: 'relative',
    display: 'flex',
    gap: '0.375rem',
    alignItems: 'center',
    paddingBlock: '0.375rem',
    paddingInline: '0.75rem',
    fontSize: '0.75rem',
    fontWeight: 500,
    lineHeight: '1rem',
    color: {
      'default': colors.mutedForeground,
      ':hover': {
        'default': null,
        '@media (hover: hover)': colors.foreground,
      },
    },
    transitionDuration: timing.fast,
    transitionProperty: 'color',
    transitionTimingFunction: timing.ease,
  },
  active: {
    color: colors.foreground,
  },
  marker: {
    position: 'absolute',
    insetInline: 0,
    bottom: '-1px',
    height: '0.125rem',
    backgroundColor: colors.primary,
  },
  count: {
    fontFamily: fonts.mono,
    fontSize: textSizes.figure,
    fontWeight: 400,
    lineHeight: 1.3334,
    opacity: 0.6,
  },
  unsaved: {
    borderRadius: '9999px',
    width: '0.375rem',
    height: '0.375rem',
    backgroundColor: colors.warn,
  },
});

// Keys, not text, the map lives outside the component where t is unavailable.
const SCOPE_LABELS: Record<SettingsScope, string> = {
  user: 'scopeUser',
  project: 'scopeProject',
  local: 'scopeLocal',
};

// Tabs on the file: the agent is fixed by the Health card this opened from.
export const ScopeTabs: FC<ScopeTabsProps> = ({
  scopes,
  active,
  drafts,
  onSelect,
}) => {
  const { t } = useTranslation('settings');
  // One underline for the strip, so it slides between files rather than
  // vanishing under one tab and appearing under the next.
  const markerId = useId();

  if (scopes.length === 0) {
    return null;
  }

  return (
    <nav
      {...stylex.props(styles.tabs)}
      aria-label={t('scopes')}
    >
      {scopes
        .map((scope) => {
          return (
            <button
              key={scope.scope}
              type="button"
              aria-current={scope.scope === active ? 'true' : undefined}
              onClick={() => {
                onSelect(scope.scope);
              }}
              {...stylex.props(styles.tab, scope.scope === active && styles.active)}
            >
              {scope.scope === active && (
                <motion.span
                  {...stylex.props(styles.marker)}
                  layoutId={markerId}
                  transition={controlTransition}
                />
              )}
              {t(SCOPE_LABELS[scope.scope])}
              {/*
              What the file holds, so scopes need not be opened one at a time.
              Not on a read-only surface: it manages no rules, so it would read as empty.
            */}
              {(!scope.exists || scope.editable === true) && (
                <span {...stylex.props(styles.count)}>
                  {scope.exists ? managedCount(drafts[scope.path] ?? scope) : t('absent')}
                </span>
              )}
              {drafts[scope.path] != null && (
                <span
                  {...stylex.props(styles.unsaved)}
                  title={t('unsaved')}
                />
              )}
            </button>
          );
        })}
    </nav>
  );
};
