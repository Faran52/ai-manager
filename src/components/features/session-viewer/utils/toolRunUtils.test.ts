import { expect, test } from 'vitest';

import { turnPartsOf } from './toolRunUtils';

import type {
  AssistantBlock,
  ToolOutcome,
  ToolStatus,
} from '@services/history/historyService';

const bash = (id: string): AssistantBlock => {
  const assistantBlock: AssistantBlock = {
    blockType: 'tool-use',
    call: {
      id,
      name: 'Bash',
      input: {
        kind: 'bash',
        command: id,
      },
    },
  };
  return assistantBlock;
};

const checklist: AssistantBlock = {
  blockType: 'tool-use',
  call: {
    id: 'todo',
    name: 'TodoWrite',
    input: {
      kind: 'todo-write',
      todos: [],
    },
  },
};

const shapeOf = (
  blocks: readonly AssistantBlock[],
  statuses: Readonly<Record<string, ToolStatus>>,
): readonly string[] => {
  return turnPartsOf(blocks, (toolUseId): ToolOutcome | undefined => {
    const status = statuses[toolUseId];

    const toolOutcome: ToolOutcome | undefined = status == null
      ? undefined
      : {
          toolUseId,
          status,
          images: [],
          text: undefined,
        };
    return toolOutcome;
  })
    .map((part) => {
      return part.kind === 'block'
        ? part.block.blockType
        : part.calls
            .map((call) => {
              return call.id;
            })
            .join('+');
    });
};

test('gathers successful calls and leaves every other kind of call on its own', () => {
  const shape = shapeOf([
    bash('a'),
    bash('b'),
    bash('bad'),
    bash('c'),
    bash('cut'),
    bash('waiting'),
  ], {
    a: 'ok',
    b: 'ok',
    bad: 'error',
    c: 'ok',
    cut: 'interrupted',
  });

  expect(shape).toEqual([
    'a+b',
    'bad',
    'c',
    'cut',
    'waiting',
  ]);
});

test('breaks a run at anything said between two calls', () => {
  const shape = shapeOf([
    bash('a'),
    {
      blockType: 'text',
      text: 'now the next one',
    },
    bash('b'),
  ], {
    a: 'ok',
    b: 'ok',
  });

  expect(shape).toEqual([
    'a',
    'text',
    'b',
  ]);
});

test('folds a checklist, which never gets an answer', () => {
  const shape = shapeOf([bash('a'), checklist], { a: 'ok' });
  expect(shape).toEqual(['a+todo']);
});
