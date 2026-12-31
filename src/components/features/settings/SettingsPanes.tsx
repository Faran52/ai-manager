import {
  type FC,
  type ReactNode,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@utils/cnUtils';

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
}

interface Destination {
  readonly id: SettingsPane;
  readonly labelKey: string;
  readonly icon: ReactNode;
  readonly tile: string;
}

const PANES: readonly Destination[] = [
  {
    id: 'appearance',
    labelKey: 'settingsAppearance',
    icon: <PaintbrushIcon className="size-3.5" />,
    tile: 'bg-(image:--tile-appearance)',
  },
  {
    id: 'storage',
    labelKey: 'settingsStorage',
    icon: <ArchiveIcon className="size-3.5" />,
    tile: 'bg-(image:--tile-storage)',
  },
];

const ROW = `
  flex w-full items-center gap-2.5 rounded-md p-1.5 text-ui text-foreground
  transition-colors
  hover:bg-accent/50
  focus-visible:ring-2 focus-visible:ring-ring
`;

export const SettingsPanes: FC<SettingsPanesProps> = ({ themeMode, onThemeChange }) => {
  const { t } = useTranslation('common');
  const [pane, setPane] = useState<SettingsPane>('appearance');
  const storage = useStorage(pane === 'storage');
  const title = pane === 'appearance' ? t('settingsAppearance') : t('settingsStorage');

  return (
    <div className="flex min-h-0 flex-1">
      <nav
        aria-label={t('navSettings')}
        data-settings-rail
        className="
          window-handle window-lead glass-pane m-2 flex w-48 shrink-0 flex-col
          gap-1 rounded-xl border border-border bg-background px-2 pb-2
        "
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
                className={cn(ROW, active && 'bg-accent font-medium')}
              >
                <span className={cn(
                  `
                    grid size-6 shrink-0 place-items-center rounded-md
                    text-white shadow-sm
                  `,
                  destination.tile,
                )}
                >
                  {destination.icon}
                </span>
                {t(destination.labelKey)}
              </button>
            );
          })}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <h2 className="
          window-handle grid h-12 shrink-0 place-items-center text-ui
          font-semibold
        "
        >
          {title}
        </h2>
        <div className="
          grid min-h-0 flex-1 content-start gap-6 overflow-y-auto px-6 pb-6
        "
        >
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
