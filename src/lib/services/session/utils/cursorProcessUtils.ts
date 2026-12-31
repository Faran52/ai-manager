import { basename } from 'node:path';

import { type BinaryRunResult, runBinary } from '../../agents/utils/binaryUtils';

export type ListProcesses = () => Promise<BinaryRunResult>;

const LIST_WAIT_MS = 5000;
// The whole name, since macOS has a CursorUIViewService of its own.
const CURSOR_PROCESS = /^cursor(?: nightly| helper.*)?(?:\.exe)?$/iu;

const WINDOWS_LIST = [
  '/FO',
  'CSV',
  '/NH',
];
const UNIX_LIST = [
  '-A',
  '-o',
  'comm=',
];

export const processesOn = (platform: NodeJS.Platform): ListProcesses => {
  return () => {
    return platform === 'win32'
      ? runBinary('tasklist', WINDOWS_LIST, { timeoutMs: LIST_WAIT_MS })
      : runBinary('ps', UNIX_LIST, { timeoutMs: LIST_WAIT_MS });
  };
};

const processName = (line: string): string => {
  const image = /^"(?<name>[^"]+)"/u.exec(line)?.groups?.name;
  const command = line.trim();

  return image ?? basename(command);
};

// An open window writes its chats back from memory, so a chat deleted under it returns.
export const refuseWhileCursorRuns = async (listProcesses: ListProcesses): Promise<void> => {
  const { ok, output } = await listProcesses();

  if (!ok || output.length === 0) {
    throw new Error('Nothing was deleted: ai-manager could not check whether Cursor is running.');
  }

  const isRunning = output
    .split('\n')
    .some((line) => {
      const name = processName(line);
      return CURSOR_PROCESS.test(name);
    });

  if (isRunning) {
    throw new Error('Nothing was deleted: Cursor is running and would bring the chat back. Quit Cursor first.');
  }
};
