// Launches a packaged build and uses it: CI runs this, a desktop need not.
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import {
  _electron as electron,
  type ElectronApplication,
  type Page,
} from 'playwright-core';

const FORMER_ORIGIN = 'http://127.0.0.1:41780';
const CARRIED_KEY = 'smoke-carried-over';

const [
  ,
  ,
  executablePath,
  screenshot,
] = process.argv;

if (executablePath == null || screenshot == null) {
  throw new Error('usage: node scripts/smokeShell.ts <executable> <screenshot.png>');
}

const launch = (): Promise<ElectronApplication> => {
  return electron.launch({
    executablePath,
    args: ['--no-sandbox'],
  });
};

const isMainWindow = (page: Page): boolean => {
  return page
    .url()
    .startsWith('app://ai-manager/index.html');
};

const openWindow = async (shell: ElectronApplication): Promise<Page> => {
  const page = shell
    .windows()
    .find(isMainWindow) ?? await shell.waitForEvent('window', isMainWindow);

  await page
    .locator('[data-app-header]')
    .waitFor();

  return page;
};

const first = await launch();
const userData = await first
  .evaluate(({ app }) => {
    return app.getPath('userData');
  });

try {
  const page = await openWindow(first);
  const answer = await page
    .evaluate(() => {
      return window.bindings.request('projects', {});
    });

  if (!('projects' in answer)) {
    throw new Error('the worker did not list the projects');
  }

  await page.screenshot({ path: screenshot });

  const settingsOpened = first.waitForEvent('window');

  await page
    .evaluate(() => {
      return window.bindings.openSettings();
    });

  const settings = await settingsOpened;

  await settings
    .getByRole('radio')
    .first()
    .waitFor();

  // What a release before this one left behind: a preference at the address of its server.
  await first
    .evaluate(async ({ BrowserWindow, protocol }, { origin, key }) => {
      protocol
        .handle('http', () => {
          return new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
        });

      const former = new BrowserWindow({ show: false });
      await former.loadURL(origin);
      await former.webContents.executeJavaScript(`localStorage.setItem('${key}', 'kept')`);
      former.webContents.session.flushStorageData();
      former.destroy();
      protocol.unhandle('http');
    }, {
      origin: FORMER_ORIGIN,
      key: CARRIED_KEY,
    });
}
finally {
  await first.close();
}

const marker = join(userData, 'preferences-carried-over');
await rm(marker);

const second = await launch();

try {
  const page = await openWindow(second);
  const carried = await page
    .evaluate((key) => {
      return localStorage.getItem(key);
    }, CARRIED_KEY);

  if (carried !== 'kept') {
    throw new Error('the preferences of an earlier release were lost');
  }
}
finally {
  await second.close();
}

process.stdout.write('the packaged app opened, answered and kept its preferences\n');
