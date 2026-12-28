import { resolve } from 'node:path';

import { app } from 'electron';
import electronUpdater from 'electron-updater';

import { installUpdate, type UpdateFile } from './update';

interface WaitingRelease {
  readonly version: string;
  readonly files: readonly UpdateFile[];
}

// electron-updater is CommonJS, so ESM sees the default export rather than the
// named ones its types advertise.
const { autoUpdater } = electronUpdater;

// macOS downloads and swaps its own bundle, so the updater would only fetch it a second time.
autoUpdater.autoDownload = process.platform !== 'darwin';

/* What the last check found, which is what installing it downloads. */
let waiting: WaitingRelease | undefined;

/*
 * Three answers, not two: a version is waiting, this build is current, or there
 * is no feed at all. Only a throw is a failure.
 */
export const checkForUpdate = async (): Promise<DesktopUpdate> => {
  const unpublished: DesktopUpdate = {
    available: false,
    unpublished: true,
  };

  try {
    const result = await autoUpdater.checkForUpdates();

    if (result == null) {
      return unpublished;
    }

    if (!result.isUpdateAvailable) {
      const desktopUpdate: DesktopUpdate = { available: false };
      return desktopUpdate;
    }

    const { files, version } = result.updateInfo;

    waiting = {
      version,
      files,
    };

    const update: DesktopUpdate = {
      available: true,
      version,
    };
    return update;
  }
  catch (error) {
    // No channel file, which is what `--publish never` looks like from here.
    if (error instanceof Error && 'code' in error && error.code === 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND') {
      return unpublished;
    }

    throw error;
  }
};

// The app has to go for its own bundle to be replaced, so this quits into it.
export const installWaitingUpdate = async (onProgress: (fraction: number) => void): Promise<void> => {
  if (waiting == null) {
    throw new Error('no update has been found to install');
  }

  const path = app.getPath('exe');

  await installUpdate({
    files: waiting.files,
    version: waiting.version,
    onProgress,
    arm64: process.arch === 'arm64',
    // .../AI Manager.app/Contents/MacOS/AI Manager, three up from the bundle.
    bundlePath: resolve(path, '../../..'),
    resourcesPath: process.resourcesPath,
    pid: process.pid,
  });

  app.quit();
};
