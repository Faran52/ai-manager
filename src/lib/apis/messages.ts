export type RequestName =
  | 'agent-setup'
  | 'file-history'
  | 'messages'
  | 'plugin-action'
  | 'project-delete'
  | 'projects'
  | 'recent-edits'
  | 'search'
  | 'session-delete'
  | 'session-rename'
  | 'sessions'
  | 'settings'
  | 'settings-write'
  | 'stats'
  | 'storage'
  | 'storage-reclaim';

interface RequestMessage {
  readonly type: 'request';
  readonly id: number;
  readonly name: RequestName;
  readonly body: object;
}

interface WatchMessage {
  readonly type: 'watch';
  readonly id: number;
  readonly filePath: string;
}

interface UnwatchMessage {
  readonly type: 'unwatch';
  readonly id: number;
}

// What a window sends the worker.
export type ClientMessage = RequestMessage | UnwatchMessage | WatchMessage;

interface ResultMessage {
  readonly type: 'result';
  readonly id: number;
  readonly payload: object;
}

interface FailureMessage {
  readonly type: 'failure';
  readonly id: number;
  readonly message: string;
}

interface ChangedMessage {
  readonly type: 'changed';
  readonly id: number;
}

// What the worker sends back.
export type WorkerMessage = ChangedMessage | FailureMessage | ResultMessage;
