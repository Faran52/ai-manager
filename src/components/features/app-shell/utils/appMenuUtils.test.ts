import { expect, test } from 'vitest';

import { applicationMenu } from './appMenuUtils';

// The key back, so a label proves which string the menu asked for.
const label = (key: string): string => {
  return `<${key}>`;
};

const sectionLabels = (items: readonly AppMenuItem[]): readonly string[] => {
  return items
    .flatMap((item) => {
      const pair = typeof item === 'object' && 'submenu' in item ? [item.submenu.label] : [];
      return pair;
    });
};

const sectionItems = (
  items: readonly AppMenuItem[],
  name: string,
): readonly AppMenuItem[] => {
  const found = items
    .find((item) => {
      return typeof item === 'object' && 'submenu' in item && item.submenu.label === name;
    });

  return found != null && typeof found === 'object' && 'submenu' in found
    ? found.submenu.items
    : [];
};

const idsIn = (items: readonly AppMenuItem[]): readonly string[] => {
  return items
    .flatMap((item) => {
      const pair = typeof item === 'object' && 'item' in item ? [item.item.id] : [];
      return pair;
    });
};

test('names every section in the language the page is reading', () => {
  const secondSectionLabels = sectionLabels(applicationMenu(label));

  expect(secondSectionLabels).toEqual([
    'AI Manager',
    '<menuEdit>',
    '<menuView>',
    '<menuWindow>',
    '<menuHelp>',
  ]);
});

test('says the same words the rail and the shortcut sheet already use', () => {
  const menu = applicationMenu(label);

  const aiManagerIdsIn = idsIn(sectionItems(menu, 'AI Manager'));
  expect(aiManagerIdsIn).toEqual(['about', 'settings']);

  const menuViewIdsIn = idsIn(sectionItems(menu, '<menuView>'));

  expect(menuViewIdsIn).toEqual([
    'viewSessions',
    'viewAnalytics',
    'viewHealth',
    'reload',
  ]);
});

test('leaves cut, copy and paste to the roles a webview needs them from', () => {
  const edit = sectionItems(applicationMenu(label), '<menuEdit>');
  const roles = edit
    .flatMap((item) => {
      const pair = typeof item === 'object' && 'role' in item ? [item.role] : [];
      return pair;
    });

  expect(roles).toEqual([
    'undo',
    'redo',
    'cut',
    'copy',
    'paste',
    'selectAll',
  ]);
});

test('carries an accelerator only where one belongs', () => {
  const app = sectionItems(applicationMenu(label), 'AI Manager');

  const byId = (id: string): AppMenuItem | undefined => {
    return app
      .find((item) => {
        return typeof item === 'object' && 'item' in item && item.item.id === id;
      });
  };

  const settingsById = byId('settings');

  expect(settingsById).toEqual({
    item: {
      label: '<navSettings>',
      id: 'settings',
      enabled: true,
      accelerator: 'CmdOrCtrl+,',
    },
  });

  const aboutById = byId('about');

  expect(aboutById).toEqual({
    item: {
      label: '<settingsAbout>',
      id: 'about',
      enabled: true,
    },
  });
});
