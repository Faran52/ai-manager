import { useTranslation } from 'react-i18next';

import { Menu } from '@burni-ui/react';
import { Menu as MenuIcon } from 'lucide-react';

import { menuKeys, menuSections } from '../utils/appMenuUtils';

import type { AppCommand } from '@config/appCommands';
import type { FC } from 'react';

export interface AppMenuProps {
  readonly onCommand: (command: AppCommand) => void;
}

export const AppMenu: FC<AppMenuProps> = ({ onCommand }) => {
  const { t } = useTranslation('common');

  const items = menuSections
    .flatMap(({ group, commands }) => {
      return commands
        .map((command) => {
          const item = {
            value: command,
            label: t(menuKeys[command]),
            group: group == null ? undefined : t(group),
          };
          return item;
        });
    });

  return (
    <Menu
      size="sm"
      variant="ghost"
      label={t('appMenu')}
      trigger={<MenuIcon className="size-4" />}
      items={items}
      onSelect={(value) => {
        items
          .filter((item) => {
            return item.value === value;
          })
          .forEach((item) => {
            onCommand(item.value);
          });
      }}
    />
  );
};
