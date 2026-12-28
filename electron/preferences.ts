import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  app,
  protocol,
  WebContentsView,
} from 'electron';

import { pagesOrigin } from './pages';

// Where releases up to 0.3 kept every preference: the origin of the server they ran.
const FORMER_ORIGIN = 'http://127.0.0.1:41780';

const BLANK_PAGE = '<!doctype html><title>AI Manager</title>';

/*
 * Copies the preferences an earlier release saved into this one's origin, once.
 * The former address is answered from here, so no port opens to read it.
 */
export const carryOverPreferences = async (): Promise<void> => {
  const userData = app.getPath('userData');
  const marker = join(userData, 'preferences-carried-over');

  if (!app.isPackaged || existsSync(marker)) {
    return;
  }

  // Not a window: closing the only one open would quit the app.
  const { webContents } = new WebContentsView();

  protocol.handle('http', () => {
    return new Response(BLANK_PAGE, { headers: { 'content-type': 'text/html' } });
  });

  try {
    await webContents.loadURL(FORMER_ORIGIN);
    const saved = await webContents
      .executeJavaScript('JSON.stringify(localStorage)')
      .then(String);

    await webContents.loadURL(`${pagesOrigin}/blank.html`);

    await webContents.executeJavaScript(`
      for (const [key, value] of Object.entries(${saved})) {
        if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
      }
    `);

    writeFileSync(marker, '');
  }
  catch (error) {
    console.error('preferences were not carried over:', error);
  }
  finally {
    protocol.unhandle('http');
    webContents.close();
  }
};
