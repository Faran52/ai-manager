import { render, screen } from '@testing-library/react';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { AssistantTurn } from './AssistantTurn';

import type { AssistantTurnEntry } from '@services/history/historyService';

const turn = (blocks: AssistantTurnEntry['blocks'], over?: Partial<AssistantTurnEntry>): AssistantTurnEntry => {
  const assistantTurnEntry: AssistantTurnEntry = {
    kind: 'assistant',
    uuid: 'a1',
    timestamp: 't',
    sidechain: false,
    model: 'claude-sonnet-5',
    usage: {
      inputTokens: 1,
      outputTokens: 22,
      cacheCreationTokens: 0,
      cacheReadTokens: 33,
    },
    costUsd: 0.25,
    blocks,
    ...over,
  };
  return assistantTurnEntry;
};

describe('AssistantTurn', () => {
  test('names the model and hides its usage behind a title', () => {
    render(
      <AssistantTurn
        agent="claude"
        entry={turn([{
          blockType: 'text',
          text: 'hello',
        }])}
        outcomeFor={() => {
          return undefined;
        }}
      />,
    );

    const model = screen.getByText('claude-sonnet-5');

    const attribute = model.getAttribute('title');
    expect(attribute).toContain('22 out');
    const titleAttribute = model.getAttribute('title');
    expect(titleAttribute).toContain('33 cached');
    const secondAttribute = model.getAttribute('title');
    expect(secondAttribute).toContain('$0.25');
    const claudeCodeText = screen.getByText('Claude Code');
    expect(claudeCodeText).toBeDefined();
    const helloText = screen.getByText('hello');
    expect(helloText).toBeDefined();
  });

  test('names the profile a session came from', () => {
    render(
      <AssistantTurn
        agent="claude"
        profile="Personal"
        entry={turn([{
          blockType: 'text',
          text: 'hello',
        }])}
        outcomeFor={() => {
          return undefined;
        }}
      />,
    );

    const claudeCodePersonalText = screen.getByText('Claude Code Personal');
    expect(claudeCodePersonalText).toBeDefined();
  });

  test('dispatches thinking, redacted and tool-use blocks', () => {
    render(
      <AssistantTurn
        agent="claude"
        entry={turn([
          {
            blockType: 'thinking',
            thinking: 'deep thought',
          },
          { blockType: 'redacted' },
          {
            blockType: 'tool-use',
            call: {
              id: 'tu1',
              name: 'Bash',
              input: {
                kind: 'bash',
                command: 'ls',
              },
            },
          },
        ])}
        outcomeFor={() => {
          const outcome = {
            toolUseId: 'tu1',
            status: 'error',
            images: [],
            text: undefined,
          } as const;
          return outcome;
        }}
      />,
    );

    const thinkingTexts = screen.getAllByText('Thinking');
    expect(thinkingTexts).toHaveLength(2);
    expect(screen.getAllByText('Bash').length).toBeGreaterThan(0);
    const errorText = screen.getByText('Error');
    expect(errorText).toBeDefined();
  });

  test('notes how many blocks a filter is hiding', () => {
    render(
      <AssistantTurn
        agent="claude"
        entry={turn([{
          blockType: 'text',
          text: 'shown',
        }])}
        visibleBlocks={[]}
        hiddenCount={2}
        outcomeFor={() => {
          return undefined;
        }}
      />,
    );

    const hiddenBlocks = document.querySelector('[data-hidden-blocks]');
    expect(hiddenBlocks).not.toBeNull();
  });

  test('hides the chip row when no metadata exists', () => {
    render(
      <AssistantTurn
        agent="claude"
        entry={turn([], {
          model: undefined,
          usage: undefined,
          costUsd: undefined,
        })}
        outcomeFor={() => {
          return undefined;
        }}
      />,
    );

    const outText = screen.queryByText(/out/);
    expect(outText).toBeNull();
  });
});
