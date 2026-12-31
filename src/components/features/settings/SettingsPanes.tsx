import {
  type FC,
  type ReactNode,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import {
  colors,
  motion,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { ArchiveIcon, PaintbrushIcon } from '@ui/index';

import { useStorage } from '../history-data';
import { LanguagePicker } from '../language';
import {
  AccentPicker,
  FontSizePicker,
  LookPicker,
  type ThemeMode,
  ThemePicker,
} from '../theme';

import {
  SettingGroup,
  SettingRow,
  StoragePanel,
} from './partials';

type SettingsPane = 'appearance' | 'storage';

export interface SettingsPanesProps {
  readonly themeMode: ThemeMode;
  readonly onThemeChange: (mode: ThemeMode) => void;
  readonly trafficLights: boolean;
}

interface Destination {
  readonly id: SettingsPane;
  readonly labelKey: string;
  readonly icon: ReactNode;
}

const styles = stylex.create({
  panes: {
    display: 'flex',
    flexBasis: '0%',
    flexGrow: 1,
    minHeight: 0,
  },
  rail: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    gap: '0.25rem',
    margin: '0.5rem',
    paddingInline: '0.5rem',
    paddingBottom: '0.5rem',
    paddingTop: {
      'default': '0.5rem',
      ':is([data-traffic-lights="true"])': '44px',
    },
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderStyle: 'solid',
    borderWidth: '1px',
    width: '12rem',
    backgroundColor: colors.background,
    WebkitAppRegion: 'drag',
  },
  destination: {
    display: 'flex',
    gap: '0.625rem',
    alignItems: 'center',
    padding: '0.375rem',
    borderRadius: radii.md,
    width: '100%',
    fontSize: textSizes.ui,
    color: colors.foreground,
    backgroundColor: {
      'default': null,
      ':hover': {
        'default': null,
        '@media (hover: hover)': `color-mix(in oklab, ${colors.accent} 50%, transparent)`,
      },
    },
    boxShadow: {
      'default': null,
      ':focus-visible': `0 0 0 2px ${colors.ring}`,
    },
    transitionDuration: motion.fast,
    transitionProperty: 'color, background-color',
    transitionTimingFunction: motion.ease,
    // A dragged region swallows clicks.
    WebkitAppRegion: 'no-drag',
  },
  active: {
    fontWeight: 500,
    backgroundColor: {
      'default': colors.accent,
      ':hover': {
        'default': null,
        '@media (hover: hover)': `color-mix(in oklab, ${colors.accent} 50%, transparent)`,
      },
    },
  },
  tile: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    borderRadius: radii.md,
    width: '1.5rem',
    height: '1.5rem',
    color: 'white',
    boxShadow: '0 1px 3px 0 rgb(0 0 0 / 10%), 0 1px 2px -1px rgb(0 0 0 / 10%)',
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
  main: {
    display: 'flex',
    flexBasis: '0%',
    flexDirection: 'column',
    flexGrow: 1,
    minWidth: 0,
  },
  title: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    height: '3rem',
    fontSize: textSizes.ui,
    fontWeight: 600,
    WebkitAppRegion: 'drag',
  },
  content: {
    display: 'grid',
    flexBasis: '0%',
    flexGrow: 1,
    gap: '1.5rem',
    alignContent: 'start',
    paddingInline: '1.5rem',
    paddingBottom: '1.5rem',
    minHeight: 0,
    overflowY: 'auto',
  },
});

const tiles = stylex.create({
  appearance: {
    backgroundImage: 'var(--tile-appearance)',
  },
  storage: {
    backgroundImage: 'var(--tile-storage)',
  },
});

const PANES: readonly Destination[] = [
  {
    id: 'appearance',
    labelKey: 'settingsAppearance',
    icon: <PaintbrushIcon {...stylex.props(styles.icon)} />,
  },
  {
    id: 'storage',
    labelKey: 'settingsStorage',
    icon: <ArchiveIcon {...stylex.props(styles.icon)} />,
  },
];

export const SettingsPanes: FC<SettingsPanesProps> = ({
  themeMode,
  onThemeChange,
  trafficLights,
}) => {
  const { t } = useTranslation('common');
  const [pane, setPane] = useState<SettingsPane>('appearance');
  const storage = useStorage(pane === 'storage');
  const title = pane === 'appearance' ? t('settingsAppearance') : t('settingsStorage');

  return (
    <div {...stylex.props(styles.panes)}>
      <nav
        aria-label={t('navSettings')}
        data-settings-rail
        data-traffic-lights={trafficLights}
        {...stylex.props(styles.rail)}
      >
        {PANES
          .map((destination) => {
            const active = pane === destination.id;

            return (
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                data-settings-pane={destination.id}
                key={destination.id}
                onClick={() => {
                  setPane(destination.id);
                }}
                {...stylex.props(styles.destination, active && styles.active)}
              >
                <span {...stylex.props(styles.tile, tiles[destination.id])}>
                  {destination.icon}
                </span>
                {t(destination.labelKey)}
              </button>
            );
          })}
      </nav>

      <div {...stylex.props(styles.main)}>
        <h2 {...stylex.props(styles.title)}>{title}</h2>
        <div {...stylex.props(styles.content)}>
          {pane === 'appearance'
            ? (
                <>
                  <SettingGroup title={t('settingsGroupColour')}>
                    <SettingRow label={t('theme')}>
                      <ThemePicker mode={themeMode} onChange={onThemeChange} />
                    </SettingRow>
                    <SettingRow label={t('look')}>
                      <LookPicker />
                    </SettingRow>
                    <SettingRow label={t('accent')}>
                      <AccentPicker />
                    </SettingRow>
                  </SettingGroup>
                  <SettingGroup title={t('settingsGroupReading')}>
                    <SettingRow label={t('textSize')}>
                      <FontSizePicker />
                    </SettingRow>
                    <SettingRow label={t('language')}>
                      <LanguagePicker />
                    </SettingRow>
                  </SettingGroup>
                </>
              )
            : <StoragePanel storage={storage} />}
        </div>
      </div>
    </div>
  );
};
