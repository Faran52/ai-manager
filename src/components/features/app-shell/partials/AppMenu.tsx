import { type FC, Fragment } from 'react';
import { useTranslation } from 'react-i18next';

import { Menu as MenuIcon } from 'lucide-react';

import {
  Menu,
  MenuItem,
  MenuSeparator,
} from '@ui/index';

import { menuKeys, menuSections } from '../utils/appMenuUtils';

import type { AppCommand } from '@config/appCommands';

export interface AppMenuProps {
  readonly onCommand: (command: AppCommand) => void;
}

export const AppMenu: FC<AppMenuProps> = ({ onCommand }) => {
  const { t } = useTranslation('common');

  return (
    <Menu
      align="start"
      label={t('appMenu')}
      trigger={(
        <button
          type="button"
          aria-label={t('appMenu')}
          className="chrome-icon-button"
        >
          <MenuIcon className="size-4" />
        </button>
      )}
    >
      {menuSections
        .map((commands, index) => {
          return (
            <Fragment key={commands[0]}>
              {index > 0 && <MenuSeparator />}
              {commands
                .map((command) => {
                  return (
                    <MenuItem
                      key={command}
                      onSelect={() => {
                        onCommand(command);
                      }}
                    >
                      {t(menuKeys[command])}
                    </MenuItem>
                  );
                })}
            </Fragment>
          );
        })}
    </Menu>
  );
};
