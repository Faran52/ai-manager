import { expect, test } from 'vitest';

import { runSteps } from './runSummaryUtils';

import type { ToolCall } from '@services/history/historyService';

const read = (id: string, path: string): ToolCall => {
  const call: ToolCall = {
    id,
    name: 'Read',
    input: {
      kind: 'file-read',
      path,
    },
  };
  return call;
};

const bash = (id: string): ToolCall => {
  const call: ToolCall = {
    id,
    name: 'Bash',
    input: {
      kind: 'bash',
      command: 'ls',
    },
  };
  return call;
};

test('counts a file read twice once, and the same command twice', () => {
  const calls = [
    read('1', '/a.ts'),
    bash('2'),
    read('3', '/a.ts'),
    read('4', '/b.ts'),
    bash('5'),
  ];
  const steps = runSteps(calls);

  expect(steps).toEqual([
    {
      labelKey: 'stepsRead',
      count: 2,
    },
    {
      labelKey: 'stepsRan',
      count: 2,
    },
  ]);
});
