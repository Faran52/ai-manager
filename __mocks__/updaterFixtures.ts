import { installBindings } from './desktopBindings';

// The installer is only present when a test asks for it, because the probe branches on it.
export const stubUpdater = (
  checkForUpdate: () => Promise<DesktopUpdate>,
  installUpdate?: () => Promise<void>,
): void => {
  installBindings({
    checkForUpdate,
    ...installUpdate == null ? {} : { installUpdate },
  });
};
