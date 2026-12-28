import type { MenuItemConstructorOptions } from 'electron';

/*
 * Electron's own menu description, built from the page's. The page holds the
 * labels in the reader's language and the ids its handlers already know, so it
 * describes the menu and this translates it.
 */
export const toMenuItem = (
  item: AppMenuItem,
  onCommand: (id: string) => void,
): MenuItemConstructorOptions => {
  if (item === 'separator') {
    const menuItemConstructorOptions: MenuItemConstructorOptions = { type: 'separator' };
    return menuItemConstructorOptions;
  }

  if ('role' in item) {
    const menuItemConstructorOptions: MenuItemConstructorOptions = { role: item.role };
    return menuItemConstructorOptions;
  }

  if ('submenu' in item) {
    const menuItemConstructorOptions: MenuItemConstructorOptions = {
      label: item.submenu.label,
      submenu: item.submenu.items
        .map((child) => {
          return toMenuItem(child, onCommand);
        }),
    };
    return menuItemConstructorOptions;
  }

  const {
    accelerator,
    enabled,
    id,
    label,
  } = item.item;

  const itemConstructorOptions: MenuItemConstructorOptions = {
    label,
    enabled,
    // Omitted rather than undefined: an absent accelerator is not a blank one.
    ...accelerator == null ? {} : { accelerator },
    click: () => {
      onCommand(id);
    },
  };
  return itemConstructorOptions;
};
