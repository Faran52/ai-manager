import type {
  ClientMessage,
  RequestName,
  WorkerMessage,
} from '../messages';

export interface ClientPort {
  readonly postMessage: (message: ClientMessage) => void;
}

interface PendingRequest {
  readonly resolve: (payload: object) => void;
  readonly reject: (cause: Error) => void;
}

export interface PortClient {
  readonly request: (name: RequestName, body: object) => Promise<object>;
  readonly watchSession: (filePath: string, onChange: () => void) => () => void;
  readonly receive: (message: WorkerMessage) => void;
}

// The window's end of the port: matches each answer to the call that asked for it.
export const createPortClient = (port: ClientPort): PortClient => {
  const pending = new Map<number, PendingRequest>();
  const watching = new Map<number, () => void>();
  let lastId = 0;

  const nextId = (): number => {
    lastId += 1;

    return lastId;
  };

  const take = (id: number): PendingRequest | undefined => {
    const request = pending.get(id);
    pending.delete(id);

    return request;
  };

  const client: PortClient = {
    request: (name, body) => {
      return new Promise<object>((resolve, reject) => {
        const id = nextId();

        pending.set(id, {
          resolve,
          reject,
        });

        port.postMessage({
          type: 'request',
          id,
          name,
          body,
        });
      });
    },
    watchSession: (filePath, onChange) => {
      const id = nextId();

      watching.set(id, onChange);

      port.postMessage({
        type: 'watch',
        id,
        filePath,
      });

      return () => {
        watching.delete(id);

        port.postMessage({
          type: 'unwatch',
          id,
        });
      };
    },
    receive: (message) => {
      if (message.type === 'changed') {
        watching.get(message.id)?.();
      }
      else if (message.type === 'result') {
        take(message.id)?.resolve(message.payload);
      }
      else {
        const cause = new Error(message.message);
        take(message.id)?.reject(cause);
      }
    },
  };

  return client;
};
