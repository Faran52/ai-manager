import { rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import {
  _electron as electron,
  type ElectronApplication,
  type Page,
  test as base,
} from '@playwright/test';

import { createHome, type Home } from './homeUtils';

interface AppFixtures {
  readonly home: Home;
  readonly shell: ElectronApplication;
  readonly main: Page;
}

const require = createRequire(import.meta.url);
// Outside Electron the package is the path of its binary, which its types do not say.
const executablePath = String(require('electron'));

const root = join(import.meta.dirname, '..', '..');

const isMainWindow = (page: Page): boolean => {
  return page
    .url()
    .endsWith('/index.html');
};

// Picked on Analytics, where the app opens: a small window folds the projects away beside the chats.
export const openShop = async (main: Page): Promise<void> => {
  await main
    .locator('[data-project-navigator]')
    .getByRole('button', { name: /^shop/u })
    .first()
    .click();

  await main
    .locator('[data-nav-destination="sessions"]')
    .click();
};

export const test = base.extend<AppFixtures>({
  home: async ({}, provide) => {
    const home = await createHome();

    await provide(home);

    await rm(home.path, {
      recursive: true,
      force: true,
    });
  },

  shell: async ({ home }, provide) => {
    const shell = await electron.launch({
      executablePath,
      cwd: root,
      args: [
        '--no-sandbox',
        `--user-data-dir=${join(home.path, 'user-data')}`,
        '--lang=en-GB',
        root,
      ],
      env: {
        PATH: process.env.PATH ?? '',
        DISPLAY: process.env.DISPLAY ?? '',
        XAUTHORITY: process.env.XAUTHORITY ?? '',
        SystemRoot: process.env.SystemRoot ?? '',
        TEMP: home.path,
        TMPDIR: home.path,
        HOME: home.path,
        USERPROFILE: home.path,
        APPDATA: join(home.path, 'AppData', 'Roaming'),
        LOCALAPPDATA: join(home.path, 'AppData', 'Local'),
      },
    });

    await provide(shell);
    await shell.close();
  },

  main: async ({ shell }, provide) => {
    const page = shell
      .windows()
      .find(isMainWindow) ?? await shell.waitForEvent('window', isMainWindow);

    await page
      .locator('[data-project-navigator]')
      .waitFor();

    await provide(page);
  },
});
