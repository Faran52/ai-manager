/*
 * Electron rather than `deno desktop`, whose webview cannot drag a frameless
 * window at all: WKWebView ignores `-webkit-app-region` (denoland/deno#35635).
 */
import { fileURLToPath } from 'node:url';

import {
  app,
  BrowserWindow,
  type BrowserWindowConstructorOptions,
  ipcMain,
  Menu,
  shell,
  utilityProcess,
  type WindowOpenHandlerResponse,
} from 'electron';

import { toMenuItem } from './menu';
import {
  isOwnPage,
  pagesOrigin,
  registerPagesScheme,
  servePages,
} from './pages';
import { carryOverPreferences } from './preferences';
import { checkForUpdate, installWaitingUpdate } from './updates';
import workerPath from './worker?modulePath';

/*
 * The product's name, not the package's. The roles the OS fills in for itself
 * read it, so without this the Quit item says "Quit ai-manager". Set before
 * `ready`, which is what also puts the app's stored state under that name.
 */
app.setName('AI Manager');
registerPagesScheme();

// The event the page listens for, declared in src/types/desktopBindings.d.ts.
const MENU_COMMAND = 'app-menu-command';

const UPDATE_PROGRESS = 'app-update-progress';

const preload = fileURLToPath(new URL('../preload/preload.cjs', import.meta.url));

/*
 * The page speaks the platform's common name rather than Node's build tag, and
 * decides from it whether the menu belongs in a system bar or its own titlebar.
 */
const platform = process.platform === 'win32' ? 'windows' : process.platform;

let worker: ReturnType<typeof utilityProcess.fork> | undefined;
let quitting = false;

const startWorker = (): void => {
  worker = utilityProcess.fork(workerPath, [], { serviceName: 'AI Manager worker' });

  // A window with nothing to answer it is worse than no window.
  worker
    .once('exit', () => {
      if (!quitting) {
        app.quit();
      }
    });
};

app.on('will-quit', () => {
  quitting = true;
  worker?.kill();
});

const DENIED: WindowOpenHandlerResponse = { action: 'deny' };

// A transcript can hold any link, and none of them may open inside a window that holds the bindings.
app.on('web-contents-created', (_event, contents) => {
  contents
    .setWindowOpenHandler(({ url }) => {
      if (/^https?:/u.test(url)) {
        void shell.openExternal(url);
      }

      return DENIED;
    });

  contents
    .on('will-navigate', (event) => {
      if (!isOwnPage(event.url)) {
        event.preventDefault();
      }
    });
});

let mainWindow: BrowserWindow | undefined;

/* The windows that are not the main one, kept by the page each one shows. */
const panels = new Map<string, BrowserWindow>();

/*
 * An unpainted window is a white rectangle, so a dark app opens with a flash of
 * light. Held back until first paint, by which time the boot script has run.
 */
const shownOnFirstPaint = (window: BrowserWindow): void => {
  window
    .once('ready-to-show', () => {
      window.show();
    });
};

/*
 * Opens a secondary window, or raises it if it is already up. Choosing About or
 * Settings twice stacking a second copy is the bug this is guarding against,
 * and closing either one leaves the app running.
 */
const openPanel = async (path: string, options: BrowserWindowConstructorOptions): Promise<void> => {
  const already = panels.get(path);

  if (already != null && !already.isDestroyed()) {
    already.focus();

    return;
  }

  const opened = new BrowserWindow({
    ...options,
    autoHideMenuBar: true,
    show: false,
    webPreferences: { preload },
  });

  shownOnFirstPaint(opened);
  panels.set(path, opened);

  await opened.loadURL(`${pagesOrigin}/${path}`);
};

// macOS draws the traffic lights over the page; elsewhere a panel keeps the system's bar.
const UNDER_PAGE: BrowserWindowConstructorOptions = platform === 'darwin'
  ? {
      titleBarStyle: 'hiddenInset',
      trafficLightPosition: {
        x: 20,
        y: 20,
      },
    }
  : {};

/*
 * About is a window of its own rather than a sheet over the app, which is what
 * every other Mac app does with it.
 */
const openAbout = async (): Promise<void> => {
  await openPanel('about.html', {
    title: 'About AI Manager',
    width: 300,
    height: 300,
    resizable: false,
    ...UNDER_PAGE,
  });
};

/*
 * Settings is a window here for the same reason About is: it is where a Mac app
 * keeps it. Wider than About because it carries a rail, and resizable because
 * the panes it will carry are lists.
 */
const openSettings = async (): Promise<void> => {
  await openPanel('settings.html', {
    title: 'Settings',
    width: 760,
    height: 520,
    minWidth: 620,
    minHeight: 420,
    ...UNDER_PAGE,
  });
};

ipcMain.on('desktop:connect', (event) => {
  const [port] = event.ports;

  if (port != null && event.senderFrame != null && isOwnPage(event.senderFrame.url)) {
    worker?.postMessage(null, [port]);
  }
});

ipcMain.handle('desktop:platform', () => {
  return platform;
});

ipcMain.handle('desktop:menu', (_event, items: readonly AppMenuItem[]) => {
  const mapped = items
    .map((item) => {
      return toMenuItem(item, (id) => {
        mainWindow?.webContents.send(MENU_COMMAND, id);
      });
    });
  Menu.setApplicationMenu(Menu.buildFromTemplate(mapped));
});

ipcMain.handle('desktop:titlebar', (_event, colors: TitleBarColors) => {
  mainWindow?.setTitleBarOverlay(colors);
});

ipcMain.handle('desktop:reveal', (_event, target: string) => {
  shell.showItemInFolder(target);
});

ipcMain.handle('desktop:about', openAbout);

ipcMain.handle('desktop:settings', openSettings);

ipcMain.handle('desktop:update', checkForUpdate);

ipcMain.handle('desktop:install', () => {
  return installWaitingUpdate((fraction) => {
    mainWindow?.webContents.send(UPDATE_PROGRESS, fraction);
  });
});

/*
 * Every platform drops the system bar, so the app's own first row runs to the top
 * of the window. The system still draws its buttons over that row, which
 * AppHeader.css sets to 42px tall and pads clear of them.
 */
const TITLE_BAR: BrowserWindowConstructorOptions = process.platform === 'darwin'
  ? {
      titleBarStyle: 'hiddenInset',
      trafficLightPosition: {
        x: 13,
        y: 15,
      },
    }
  : {
      titleBarStyle: 'hidden',
      // One short of the row, so its bottom border runs under the buttons.
      titleBarOverlay: { height: 41 },
    };

const openMain = async (): Promise<void> => {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    ...TITLE_BAR,
    show: false,
    webPreferences: { preload },
  });

  shownOnFirstPaint(window);
  mainWindow = window;

  // Only this window ends the app. A secondary window closing leaves it running.
  window
    .on('closed', () => {
      app.quit();
    });

  await window.loadURL(`${pagesOrigin}/index.html`);
};

// The one already running is raised instead of a second copy opening.
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (mainWindow?.isMinimized() === true) {
      mainWindow.restore();
    }

    mainWindow?.focus();
  });

  // Not a top-level await: `ready` only comes once this module has finished evaluating.
  void (async () => {
    await app.whenReady();
    servePages();
    startWorker();
    await carryOverPreferences();
    await openMain();
  })();
}
else {
  app.quit();
}
