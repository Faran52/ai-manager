import {
  type FC,
  type ReactNode,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { HardDrive, Palette } from 'lucide-react';

import { cn } from '@utils/cnUtils';

import { useStorage } from '../history-data';
import { LanguagePicker } from '../language';
import {
  AccentPicker,
  FontSizePicker,
  LookPicker,
  type ThemeMode,
  ThemePicker,
} from '../theme';

import { SettingRow, StoragePanel } from './partials';

type SettingsPane = 'appearance' | 'storage';

export interface SettingsPanesProps {
  readonly themeMode: ThemeMode;
  readonly onThemeChange: (mode: ThemeMode) => void;
}

interface Destination {
  readonly id: SettingsPane;
  readonly labelKey: string;
  readonly icon: ReactNode;
}

const PANES: readonly Destination[] = [
  {
    id: 'appearance',
    labelKey: 'settingsAppearance',
    icon: <Palette className="size-4" />,
  },
  {
    id: 'storage',
    labelKey: 'settingsStorage',
    icon: <HardDrive className="size-4" />,
  },
];

const ROW = `
  relative flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-ui
  text-foreground-2 transition-colors
  hover:text-foreground
  focus-visible:ring-2 focus-visible:ring-ring
`;

export const SettingsPanes: FC<SettingsPanesProps> = ({ themeMode, onThemeChange }) => {
  const { t } = useTranslation('common');
  const [pane, setPane] = useState<SettingsPane>('appearance');
  const storage = useStorage(pane === 'storage');

  return (
    <div className="flex min-h-0 flex-1">
      <nav
        aria-label={t('navSettings')}
        data-settings-rail
        className="
          glass-pane w-44 shrink-0 border-e border-border bg-background p-2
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
                className={cn(ROW, active && `
                  bg-accent font-medium text-foreground
                `)}
              >
                <span className={active ? 'text-primary' : 'text-faint'}>
                  {destination.icon}
                </span>
                {t(destination.labelKey)}
              </button>
            );
          })}
      </nav>

      <div className="min-w-0 flex-1 overflow-y-auto bg-popover p-5">
        {pane === 'appearance'
          ? (
              <section>
                <h3 className="text-value font-semibold">{t('settingsAppearance')}</h3>
                <p className="mt-1 text-body text-muted-foreground">
                  {t('settingsAppearanceIntro')}
                </p>
                <div className="mt-4">
                  <SettingRow label={t('theme')} hint={t('themeHint')}>
                    <ThemePicker mode={themeMode} onChange={onThemeChange} />
                  </SettingRow>
                  <SettingRow label={t('look')} hint={t('lookHint')}>
                    <LookPicker />
                  </SettingRow>
                  <SettingRow label={t('accent')} hint={t('accentHint')}>
                    <AccentPicker />
                  </SettingRow>
                  <SettingRow label={t('textSize')} hint={t('textSizeHint')}>
                    <FontSizePicker />
                  </SettingRow>
                  <SettingRow label={t('language')} hint={t('languageHint')}>
                    <LanguagePicker />
                  </SettingRow>
                </div>
              </section>
            )
          : (
              <section>
                <h3 className="text-value font-semibold">{t('settingsStorage')}</h3>
                <p className="mt-1 text-body text-muted-foreground">
                  {t('settingsStorageIntro')}
                </p>
                <div className="mt-4">
                  <StoragePanel storage={storage} />
                </div>
              </section>
            )}
      </div>
    </div>
  );
};
