import { render, screen } from '@testing-library/react';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { UserTurn } from './UserTurn';

import type { UserTurnEntry } from '@services/history/historyService';
import type { ComponentProps } from 'react';

const base: UserTurnEntry = {
  kind: 'user',
  uuid: 'u1',
  timestamp: '2026-01-01T00:00:00Z',
  sidechain: false,
  meta: false,
  text: 'hello world',
  outcomes: [],
};

describe('UserTurn', () => {
  test('shows the message bubble with a timestamp anchor', () => {
    render(
      <UserTurn
        entry={base}
        agent="claude"
        orphans={[]}
      />,
    );

    const helloWorldText = screen.getByText('hello world');
    expect(helloWorldText).toBeDefined();
    const timestampT00Z = document.querySelector('[data-timestamp="2026-01-01T00:00:00Z"]');
    expect(timestampT00Z).not.toBeNull();
  });

  test('renders the message as markdown', () => {
    const entry: ComponentProps<typeof UserTurn>['entry'] = {
      ...base,
      text: '## Plan\n\n1. first\n2. second',
    };

    render(
      <UserTurn
        agent="claude"
        entry={entry}
        orphans={[]}
      />,
    );

    expect(screen.getByText('Plan').tagName).toBe('H2');
    const closest = screen.getByText('first').closest('ol');
    expect(closest).not.toBeNull();
  });

  test('renders slash commands as chips without a bubble', () => {
    const entry: ComponentProps<typeof UserTurn>['entry'] = {
      ...base,
      text: '',
      command: '/compact',
    };

    render(
      <UserTurn
        agent="claude"
        entry={entry}
        orphans={[]}
      />,
    );

    const compactText = screen.getByText('/compact');
    expect(compactText).toBeDefined();
    const helloWorldText = screen.queryByText('hello world');
    expect(helloWorldText).toBeNull();
  });

  test('marks meta echoes and renders orphan results', () => {
    const entry: ComponentProps<typeof UserTurn>['entry'] = {
      ...base,
      meta: true,
      text: '',
      outcomes: [],
    };
    const orphans: ComponentProps<typeof UserTurn>['orphans'] = [
      {
        toolUseId: 'tu9',
        status: 'error',
        text: 'trace',
        images: [],
        stderr: undefined,
      },
    ];

    render(
      <UserTurn
        agent="claude"
        entry={entry}
        orphans={orphans}
      />,
    );

    const userTurnMeta = document.querySelector('[data-user-turn][data-meta="true"]');
    expect(userTurnMeta).not.toBeNull();
    const traceText = screen.getByText('trace');
    expect(traceText).toBeDefined();
  });
});

test('keeps injected context collapsed beside the real user message', () => {
  const entry: ComponentProps<typeof UserTurn>['entry'] = {
    ...base,
    text: 'Fix this.',
    injectedText: '<environment_context>hidden</environment_context>',
  };
  const { rerender } = render(
    <UserTurn
      agent="claude"
      entry={entry}
      orphans={[]}
    />,
  );

  const fixThisText = screen.getByText('Fix this.');
  expect(fixThisText).toBeDefined();
  const attribute = screen.getByRole('button', { name: 'Injected context' }).getAttribute('aria-expanded');
  expect(attribute).toBe('false');
  const environmentContextHiddenText = screen.queryByText('<environment_context>hidden</environment_context>');
  expect(environmentContextHiddenText).toBeNull();

  const secondEntry: ComponentProps<typeof UserTurn>['entry'] = {
    ...base,
    text: 'Fix this.',
    injectedText: '<environment_context>hidden</environment_context>',
  };
  const filters: ComponentProps<typeof UserTurn>['filters'] = {
    text: false,
    thinking: true,
    tools: true,
    commands: true,
  };

  rerender(
    <UserTurn
      agent="claude"
      entry={secondEntry}
      filters={filters}
      orphans={[]}
    />,
  );

  const injectedContextText = screen.queryByText('Injected context');
  expect(injectedContextText).toBeNull();
});

describe('UserTurn orphans without text', () => {
  test('skips them instead of rendering empty blocks', () => {
    const entry: ComponentProps<typeof UserTurn>['entry'] = {
      ...base,
      text: '',
    };
    const orphans: ComponentProps<typeof UserTurn>['orphans'] = [{
      toolUseId: 'tu404',
      status: 'ok',
      images: [],
    }];

    render(
      <UserTurn
        agent="claude"
        entry={entry}
        orphans={orphans}
      />,
    );

    const resultText = screen.queryByText('result');
    expect(resultText).toBeNull();
  });
});

describe('UserTurn dim meta turns', () => {
  test('dims meta turns that still carry text', () => {
    const entry: ComponentProps<typeof UserTurn>['entry'] = {
      ...base,
      meta: true,
      text: 'echo text',
    };

    render(
      <UserTurn
        agent="claude"
        entry={entry}
        orphans={[]}
      />,
    );

    const closest = screen.getByText('echo text').closest('.text-muted-foreground');
    expect(closest).not.toBeNull();
    const userTurnMeta = document.querySelector('[data-user-turn][data-meta="true"]');
    expect(userTurnMeta).not.toBeNull();
  });
});

test('shows a screenshot pasted into the turn', () => {
  const entry: ComponentProps<typeof UserTurn>['entry'] = {
    kind: 'user',
    uuid: 'u9',
    timestamp: '2026-06-01T10:00:00Z',
    sidechain: false,
    meta: false,
    text: 'look at this',
    images: [{
      mediaType: 'image/png',
      data: 'QUJD',
    }],
    outcomes: [],
  };

  render(
    <UserTurn
      agent="claude"
      entry={entry}
      orphans={[]}
    />,
  );

  const lookAtThisText = screen.getByText('look at this');
  expect(lookAtThisText).toBeDefined();

  const attribute = document.querySelector('[data-user-images] img')?.getAttribute('src');

  expect(attribute)
    .toBe('data:image/png;base64,QUJD');
});
