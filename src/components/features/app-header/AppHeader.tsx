import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  motion,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { FolderIcon, SearchIcon } from '@ui/index';

import { RefreshButton } from './RefreshButton';

import type { FC, ReactNode } from 'react';

export type AppView = 'sessions' | 'analytics' | 'health';

export interface AppHeaderProps {
  // The app menu, where the system draws no menu bar.
  readonly menu?: ReactNode;
  // macOS draws the window buttons over the leading edge of this row.
  readonly trafficLights: boolean;
  // The project the columns are scoped to, or null for the whole machine.
  readonly projectName: string | null;
  readonly onOpenSearch: () => void;
  readonly onReload: () => void;
}

const styles = stylex.create({
  bar: {
    position: 'relative',
    display: 'flex',
    flexShrink: 0,
    gap: '0.5rem',
    alignItems: 'center',
    // Pixels, and physical sides: the window buttons stay put in Arabic and at every text size.
    paddingLeft: {
      'default': 'calc(env(titlebar-area-x, 0px) + 0.75rem)',
      ':is([data-traffic-lights="true"])': '80px',
    },
    paddingRight: {
      'default': 'calc(100vw - env(titlebar-area-x, 0px) - env(titlebar-area-width, 100vw) + 0.75rem)',
      ':is([data-traffic-lights="true"])': '0.75rem',
    },
    borderBottomColor: colors.border,
    borderBottomStyle: 'solid',
    borderBottomWidth: '1px',
    height: '42px',
    backgroundColor: colors.chrome,
    WebkitAppRegion: 'drag',
  },
  // A dragged region swallows clicks.
  clickable: {
    display: 'grid',
    WebkitAppRegion: 'no-drag',
  },
  trailing: {
    marginInlineStart: 'auto',
    flexShrink: 0,
  },
  scope: {
    display: 'inline-flex',
    flexShrink: 0,
    gap: '0.375rem',
    alignItems: 'center',
    paddingInline: '0.625rem',
    borderColor: colors.border,
    borderRadius: radii.md,
    borderStyle: 'solid',
    borderWidth: '1px',
    height: '1.625rem',
    fontSize: textSizes.ui,
    color: colors.foreground2,
    whiteSpace: 'nowrap',
    backgroundColor: colors.muted,
  },
  scopeIcon: {
    flexShrink: 0,
    width: '0.75rem',
    height: '0.75rem',
    opacity: 0.7,
  },
  scopeName: {
    maxWidth: '10rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  search: {
    position: 'absolute',
    left: '50%',
    display: 'flex',
    gap: '0.4375rem',
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: '0.5625rem',
    borderColor: {
      'default': colors.border,
      ':hover': colors.raised,
    },
    borderRadius: radii.md,
    borderStyle: 'solid',
    borderWidth: '1px',
    outlineColor: { 'default': null, ':focus-visible': colors.ring },
    outlineOffset: { 'default': null, ':focus-visible': '1px' },
    outlineStyle: { 'default': null, ':focus-visible': 'solid' },
    outlineWidth: { 'default': null, ':focus-visible': '2px' },
    width: 'min(380px, 40vw)',
    height: '1.625rem',
    fontSize: textSizes.ui,
    color: {
      'default': colors.mutedForeground,
      ':hover': colors.foreground2,
    },
    backgroundColor: colors.muted,
    transform: 'translateX(-50%)',
    transitionDuration: motion.fast,
    transitionProperty: 'color, border-color',
    transitionTimingFunction: motion.ease,
    WebkitAppRegion: 'no-drag',
  },
  searchIcon: {
    width: '0.75rem',
    height: '0.75rem',
  },
  shortcut: {
    marginInlineStart: '0.25rem',
    paddingInline: '0.25rem',
    borderColor: colors.border,
    borderRadius: radii.xs,
    borderStyle: 'solid',
    borderWidth: '1px',
    fontFamily: fonts.mono,
    fontSize: textSizes.eyebrow,
    color: colors.faint,
  },
});

// The window carries no wordmark: the OS names it.
export const AppHeader: FC<AppHeaderProps> = ({
  menu,
  trafficLights,
  projectName,
  onOpenSearch,
  onReload,
}) => {
  const { t } = useTranslation('common');

  return (
    <header
      {...stylex.props(styles.bar)}
      data-app-header
      data-traffic-lights={trafficLights}
    >
      {menu != null && <div {...stylex.props(styles.clickable)}>{menu}</div>}
      <span {...stylex.props(styles.scope)}>
        <FolderIcon {...stylex.props(styles.scopeIcon)} />
        <span {...stylex.props(styles.scopeName)}>{projectName ?? t('allProjects')}</span>
      </span>

      <button
        type="button"
        onClick={onOpenSearch}
        aria-label={t('searchAllChats')}
        {...stylex.props(styles.search)}
      >
        <SearchIcon {...stylex.props(styles.searchIcon)} />
        {t('searchPlaceholder')}
        <kbd {...stylex.props(styles.shortcut)}>/</kbd>
      </button>

      <div {...stylex.props(styles.clickable, styles.trailing)}>
        <RefreshButton onReload={onReload} />
      </div>
    </header>
  );
};
