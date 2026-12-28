import { vi } from 'vitest';

import type { RequestName } from '@lib/apis/messages';

type Answer = (name: RequestName, body: object) => object | Promise<object>;

type RequestMock = ReturnType<typeof vi.fn<DesktopBindings['request']>>;

const listeners = new Set<() => void>();

const settled = (): Promise<void> => {
  return Promise.resolve();
};

export const failWith = (message: string): Promise<never> => {
  const cause = new Error(message);
  return Promise.reject(cause);
};

// The preload's side of the window, answering nothing until a test says what to answer.
export const installBindings = (overrides: Partial<DesktopBindings> = {}): void => {
  const bindings: DesktopBindings = {
    request: (name) => {
      return failWith(`${name} was not stubbed`);
    },
    watchSession: (_filePath, onChange) => {
      listeners.add(onChange);

      return () => {
        listeners.delete(onChange);
      };
    },
    desktopPlatform: () => {
      return Promise.resolve('linux');
    },
    setApplicationMenu: settled,
    revealInFolder: settled,
    openAbout: settled,
    openSettings: settled,
    checkForUpdate: () => {
      return Promise.resolve({ available: false });
    },
    ...overrides,
  };

  Object.defineProperty(window, 'bindings', {
    configurable: true,
    writable: true,
    value: bindings,
  });
};

export const stubRequests = (answer: Answer): RequestMock => {
  const request = vi.fn<DesktopBindings['request']>(async (name, body) => {
    return answer(name, body);
  });

  installBindings({
    ...window.bindings,
    request,
  });

  return request;
};

// Every open conversation reloads, the way a write on disk would make it.
export const emitChange = (): void => {
  const items = [...listeners];

  for (const listener of items) {
    listener();
  }
};

export const projectIdOf = (body: object): string => {
  return 'projectId' in body && typeof body.projectId === 'string' ? body.projectId : '';
};
