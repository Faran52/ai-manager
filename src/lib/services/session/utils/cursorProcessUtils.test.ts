import {
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest';

import { type BinaryRunResult, runBinary } from '../../agents/utils/binaryUtils';

import { processesOn, refuseWhileCursorRuns } from './cursorProcessUtils';

vi.mock('../../agents/utils/binaryUtils', () => {
  const mocked = { runBinary: vi.fn() };
  return mocked;
});

const check = (output: string, ok = true, platform: NodeJS.Platform = 'darwin'): Promise<void> => {
  const result: BinaryRunResult = {
    ok,
    output,
  };

  vi
    .mocked(runBinary)
    .mockResolvedValue(result);

  const listProcesses = processesOn(platform);
  return refuseWhileCursorRuns(listProcesses);
};

beforeEach(() => {
  vi
    .mocked(runBinary)
    .mockReset();
});

test.each([
  '/sbin/launchd\n/Applications/Cursor.app/Contents/MacOS/Cursor',
  '/Applications/Cursor.app/Contents/Frameworks/Cursor Helper (GPU).app/Contents/MacOS/Cursor Helper (GPU)',
  '/Applications/Cursor Nightly.app/Contents/MacOS/Cursor Nightly',
  'systemd\ncursor\nbash',
  '"System","4","Services","0","8 K"\r\n"Cursor.exe","812","Console","1","90 K"',
])('refuses while Cursor is among the processes: %s', async (output) => {
  const checked = check(output);
  await expect(checked).rejects.toThrow('Cursor is running');
});

test.each([
  '/System/Library/TextInputUIMacHelper.framework/XPCServices/CursorUIViewService',
  '/Applications/Cursor.app.old/Contents/MacOS/Other',
  '/Users/me/.local/bin/cursor-agent',
  '/usr/bin/xcursor',
  '"Cursorial.exe","812","Console","1","90 K"',
])('does not take another program for Cursor: %s', async (output) => {
  const checked = check(output);
  await expect(checked).resolves.toBeUndefined();
});

test.each([
  ['spawn ps ENOENT', false],
  ['', true],
])('refuses when the processes cannot be listed', async (output, ok) => {
  const checked = check(output, ok);
  await expect(checked).rejects.toThrow('could not check whether Cursor is running');
});

test('asks each platform for its own process list', async () => {
  await check('launchd');
  await check('System', true, 'win32');

  const options = { timeoutMs: 5000 };
  const macList = [
    '-A',
    '-o',
    'comm=',
  ];
  const windowsList = [
    '/FO',
    'CSV',
    '/NH',
  ];

  expect(runBinary).toHaveBeenNthCalledWith(1, 'ps', macList, options);
  expect(runBinary).toHaveBeenNthCalledWith(2, 'tasklist', windowsList, options);
});
