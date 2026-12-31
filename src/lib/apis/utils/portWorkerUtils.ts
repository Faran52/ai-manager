import { RequestError } from '../apiHandler';
import {
  handleAgentSetup,
  handleDeleteProject,
  handleDeleteSessions,
  handleFileHistory,
  handleListProjects,
  handleListSessions,
  handleLoadSession,
  handlePluginAction,
  handleProjectStats,
  handleReadSettings,
  handleRecentEdits,
  handleReclaimStorage,
  handleRenameSession,
  handleSearch,
  handleStorageReport,
  handleWriteSettings,
  watchSession,
} from '../endpoints';

import type {
  ClientMessage,
  RequestName,
  WorkerMessage,
} from '../messages';
import type { EndpointDeps } from './endpointDepsUtils';

type RequestHandler = (body: object, deps?: EndpointDeps) => Promise<object>;

export interface WorkerPort {
  readonly postMessage: (message: WorkerMessage) => void;
}

export interface PortWorker {
  readonly receive: (message: ClientMessage) => Promise<void>;
  readonly close: () => void;
}

const HANDLERS: Readonly<Record<RequestName, RequestHandler>> = {
  'agent-setup': handleAgentSetup,
  'file-history': handleFileHistory,
  'messages': handleLoadSession,
  'plugin-action': handlePluginAction,
  'project-delete': handleDeleteProject,
  'projects': handleListProjects,
  'recent-edits': handleRecentEdits,
  'search': handleSearch,
  'session-delete': handleDeleteSessions,
  'session-rename': handleRenameSession,
  'sessions': handleListSessions,
  'settings': handleReadSettings,
  'settings-write': handleWriteSettings,
  'stats': handleProjectStats,
  'storage': handleStorageReport,
  'storage-reclaim': handleReclaimStorage,
};

const reasonFor = (cause: unknown): string => {
  if (cause instanceof RequestError) {
    return cause.message;
  }

  console.error('unhandled request error:', cause);

  return 'Unexpected error.';
};

// The worker's end of one window's port. Closing it drops every watch that window held.
export const createPortWorker = (port: WorkerPort, deps?: EndpointDeps): PortWorker => {
  const watches = new Map<number, AbortController>();

  const release = (id: number): void => {
    watches
      .get(id)
      ?.abort();

    watches.delete(id);
  };

  const portWorker: PortWorker = {
    receive: async (message) => {
      const { id } = message;

      if (message.type === 'unwatch') {
        release(id);

        return;
      }

      try {
        if (message.type === 'watch') {
          const watch = new AbortController();
          watches.set(id, watch);

          await watchSession(message.filePath, () => {
            port.postMessage({
              type: 'changed',
              id,
            });
          }, watch.signal, deps);

          return;
        }

        const payload = await HANDLERS[message.name](message.body, deps);

        port.postMessage({
          type: 'result',
          id,
          payload,
        });
      }
      catch (cause) {
        const reason = reasonFor(cause);

        port.postMessage({
          type: 'failure',
          id,
          message: reason,
        });
      }
    },
    close: () => {
      const ids = [...watches.keys()];

      for (const id of ids) {
        release(id);
      }
    },
  };

  return portWorker;
};
