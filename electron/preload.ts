// The window's side of the desktop shell, sandboxed: it holds the worker's port and nothing else.
import { contextBridge, ipcRenderer } from 'electron';

import { createPortClient } from '@lib/apis/utils/portClientUtils';

import type { WorkerMessage } from '@lib/apis/messages';

const { port1, port2 } = new MessageChannel();
const client = createPortClient(port1);

port1
  .addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
    client.receive(event.data);
  });

port1.start();
ipcRenderer.postMessage('desktop:connect', null, [port2]);

const bindings: DesktopBindings = {
  request: client.request,
  watchSession: client.watchSession,
  desktopPlatform: () => {
    return ipcRenderer.invoke('desktop:platform');
  },
  setApplicationMenu: (items) => {
    return ipcRenderer.invoke('desktop:menu', items);
  },
  revealInFolder: (target) => {
    return ipcRenderer.invoke('desktop:reveal', target);
  },
  openAbout: () => {
    return ipcRenderer.invoke('desktop:about');
  },
  openSettings: () => {
    return ipcRenderer.invoke('desktop:settings');
  },
  checkForUpdate: () => {
    return ipcRenderer.invoke('desktop:update');
  },
  // Only macOS swaps its own bundle. Windows and Linux still have an installer.
  ...process.platform === 'darwin'
    ? {
        installUpdate: () => {
          return ipcRenderer.invoke('desktop:install');
        },
      }
    : {
        setTitleBarColors: (colors) => {
          return ipcRenderer.invoke('desktop:titlebar', colors);
        },
      },
};

contextBridge.exposeInMainWorld('bindings', bindings);

// A menu click lands in the main process, so it is handed back to the page as
// the event the page's own handlers already listen for.
ipcRenderer
  .on('app-menu-command', (_event, id: string) => {
    window.dispatchEvent(new CustomEvent('app-menu-command', { detail: id }));
  });

ipcRenderer
  .on('app-update-progress', (_event, fraction: number) => {
    window.dispatchEvent(new CustomEvent('app-update-progress', { detail: fraction }));
  });

/*
 * Only macOS keeps the window's buttons over the app's own first row, and only the
 * stylesheet knows how much room that takes, so it is told which platform it is on.
 * Waited for: a preload runs before there is an html element to mark.
 */
document.addEventListener('DOMContentLoaded', () => {
  document.documentElement.dataset.desktop = process.platform;
});
