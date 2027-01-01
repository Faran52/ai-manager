import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { changedRows } from '@mocks/diffFixtures';

import { ToolExecutionCard } from './ToolExecutionCard';

import type { ToolCall, ToolOutcome } from '@services/history/historyService';
import type { ComponentProps } from 'react';

const bashCall: ToolCall = {
  id: 'tu1',
  name: 'Bash',
  input: {
    kind: 'bash',
    command: 'pnpm check',
  },
};

const okOutcome: ToolOutcome = {
  toolUseId: 'tu1',
  status: 'ok',
  images: [],
  text: 'all green',
};
const errorOutcome: ToolOutcome = {
  toolUseId: 'tu1',
  status: 'error',
  images: [],
  text: 'stack trace',
  stderr: 'npm err!',
};

describe('ToolExecutionCard', () => {
  test('starts collapsed for successful calls and expands on click', async () => {
    render(<ToolExecutionCard call={bashCall} outcome={okOutcome} />);

    const toolCardStatus = document.querySelector('[data-tool-card][data-status="ok"]');
    expect(toolCardStatus).not.toBeNull();
    expect(document.querySelector('[data-tool-detail]')?.textContent).toBe('pnpm check');
    const allGreenText = screen.queryByText('all green');
    expect(allGreenText).toBeNull();

    await userEvent.click(screen.getByRole('button'));

    expect(screen.getAllByText('pnpm check').length).toBeGreaterThan(1);
    const secondAllGreenText = screen.getByText('all green');
    expect(secondAllGreenText).toBeDefined();
  });

  test('opens immediately when the result failed and shows streams', () => {
    render(<ToolExecutionCard call={bashCall} outcome={errorOutcome} />);

    const toolCardStatus = document.querySelector('[data-tool-card][data-status="error"]');
    expect(toolCardStatus).not.toBeNull();
    const errorText = screen.getByText('Error');
    expect(errorText).toBeDefined();
    const stackTraceText = screen.getByText('stack trace');
    expect(stackTraceText).toBeDefined();
    const npmErrText = screen.getByText('npm err!');
    expect(npmErrText).toBeDefined();
  });

  test('reports an error without any payload text', () => {
    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'tu1',
      status: 'error',
      images: [],
    };

    render(
      <ToolExecutionCard
        call={bashCall}
        outcome={outcome}
      />,
    );

    const reportedAnErrorText = screen.getByText(/reported an error without details/);
    expect(reportedAnErrorText).toBeDefined();
  });

  test('renders structured patches for edits', async () => {
    const editCall: ToolCall = {
      id: 'tu2',
      name: 'Edit',
      input: {
        kind: 'file-edit',
        path: '/a.ts',
        oldString: 'b',
        newString: 'c',
        replaceAll: false,
      },
    };

    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'tu2',
      status: 'ok',
      images: [],
      patch: [{
        oldStart: 1,
        oldLines: 1,
        newStart: 1,
        newLines: 1,
        lines: ['-b', '+c'],
      }],
    };

    render(
      <ToolExecutionCard
        call={editCall}
        outcome={outcome}
      />,
    );

    await userEvent.click(screen.getByRole('button'));

    const patchView = document.querySelector('[data-patch-view]');
    expect(patchView).not.toBeNull();
  });

  test('falls back to outcome text when an edit has no patch', async () => {
    const editCall: ToolCall = {
      id: 'tu3',
      name: 'MultiEdit',
      input: {
        kind: 'multi-edit',
        path: '/a.ts',
        edits: [{
          oldString: 'x',
          newString: 'y',
          replaceAll: false,
        }],
      },
    };

    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'tu3',
      status: 'ok',
      images: [],
      text: 'plain',
    };

    render(
      <ToolExecutionCard
        call={editCall}
        outcome={outcome}
      />,
    );

    await userEvent.click(screen.getByRole('button'));

    const plainText = screen.getByText('plain');
    expect(plainText).toBeDefined();
  });

  test('lists todo state with completion styling', async () => {
    const todoCall: ToolCall = {
      id: 'tu4',
      name: 'TodoWrite',
      input: {
        kind: 'todo-write',
        todos: [
          {
            content: 'done thing',
            status: 'completed',
          },
          {
            content: 'ship it',
            status: 'in_progress',
            activeForm: 'shipping it',
          },
        ],
      },
    };

    render(<ToolExecutionCard call={todoCall} outcome={undefined} />);
    await userEvent.click(screen.getByRole('button'));

    const doneThingText = screen.getByText('done thing');
    expect(doneThingText).toBeDefined();
    const shippingItText = screen.getByText('shipping it');
    expect(shippingItText).toBeDefined();
  });

  test('shows generic rows and embedded images', async () => {
    const genericCall: ToolCall = {
      id: 'tu5',
      name: 'NotebookEdit',
      input: {
        kind: 'generic',
        title: 'NotebookEdit',
        rows: [{
          label: 'file',
          value: '/n.ipynb',
        }],
      },
    };

    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'tu5',
      status: 'ok',
      images: [{
        mediaType: 'image/png',
        data: 'QUJD',
      }],
    };
    const { container } = render(
      <ToolExecutionCard
        call={genericCall}
        outcome={outcome}
      />,
    );
    await userEvent.click(screen.getByRole('button'));

    const nIpynbText = screen.getByText('/n.ipynb');
    expect(nIpynbText).toBeDefined();

    const image = container.querySelector('img');

    const attribute = image?.getAttribute('src');
    expect(attribute).toBe('data:image/png;base64,QUJD');
  });
});

describe('ToolExecutionCard input rows and image fallbacks', () => {
  test('renders row kinds for read, search, web and task tools', async () => {
    const calls: readonly ToolCall[] = [
      {
        id: '1',
        name: 'Read',
        input: {
          kind: 'file-read',
          path: '/a.ts',
        },
      },
      {
        id: '2',
        name: 'Grep',
        input: {
          kind: 'search-files',
          tool: 'grep',
          pattern: 'todo',
          searchPath: '/src',
        },
      },
      {
        id: '3',
        name: 'WebSearch',
        input: {
          kind: 'web-search',
          query: 'weather',
        },
      },
      {
        id: '4',
        name: 'WebFetch',
        input: {
          kind: 'web-fetch',
          url: 'https://x.dev',
        },
      },
      {
        id: '5',
        name: 'Task',
        input: {
          kind: 'task',
          agentType: 'scout',
          description: 'explore',
          prompt: 'go',
        },
      },
    ];

    for (const call of calls) {
      const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
        toolUseId: call.id,
        status: 'ok',
        images: [],
      };

      render(
        <ToolExecutionCard
          call={call}
          outcome={outcome}
        />,
      );
    }

    for (const button of screen.getAllByRole('button')) {
      await userEvent.click(button);
    }

    const aTsText = screen.getByText('/a.ts');
    expect(aTsText).toBeDefined();
    const todoText = screen.getByText('todo');
    expect(todoText).toBeDefined();
    expect(screen.getAllByText('weather').length).toBeGreaterThan(1);
    const httpsXDevText = screen.getByText('https://x.dev');
    expect(httpsXDevText).toBeDefined();
    const promptText = screen.getByText(/^prompt · 2/u);
    expect(promptText).toBeDefined();

    const details = [...document.querySelectorAll('[data-tool-detail]')]
      .map((node) => {
        return node.textContent;
      });

    expect(details).toEqual([
      'a.ts',
      'todo · src',
      'weather',
      'x.dev',
      'explore · scout',
    ]);
  });

  test('skips images that have neither data nor url', async () => {
    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'tu1',
      status: 'ok',
      images: [{
        mediaType: undefined,
        data: undefined,
        url: undefined,
      }],
    };
    const { container } = render(
      <ToolExecutionCard

        call={bashCall}
        outcome={outcome}
      />,
    );
    await userEvent.click(screen.getByRole('button'));

    const imgElement = container.querySelector('img');
    expect(imgElement).toBeNull();
  });

  test('shows stderr alone when there is no stdout payload', async () => {
    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'tu1',
      status: 'interrupted',
      images: [],
      stderr: 'killed',
    };

    render(
      <ToolExecutionCard
        call={bashCall}
        outcome={outcome}
      />,
    );

    const button = screen.getAllByRole<HTMLButtonElement>('button').at(-1);

    if (button != null) {
      await userEvent.click(button);
    }

    const killedText = screen.getByText('killed');
    expect(killedText).toBeDefined();
    const interruptedText = screen.getByText('Interrupted');
    expect(interruptedText).toBeDefined();
  });
});

describe('long payloads', () => {
  test('notes the length once output runs past the cap', async () => {
    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'tu1',
      status: 'ok',
      images: [],
      text: 'x'.repeat(20_500),
    };

    render(
      <ToolExecutionCard
        call={bashCall}
        outcome={outcome}
      />,
    );

    const button = screen.getAllByRole<HTMLButtonElement>('button').at(-1);

    if (button != null) {
      await userEvent.click(button);
    }

    const charsText = await screen.findByText(/20500 chars/u);
    expect(charsText).toBeDefined();
  });
});

describe('todo fallback label', () => {
  test('shows content when an in-progress todo has no activeForm', async () => {
    const call: ComponentProps<typeof ToolExecutionCard>['call'] = {
      id: 'tu9',
      name: 'TodoWrite',
      input: {
        kind: 'todo-write',
        todos: [{
          content: 'plain step',
          status: 'in_progress',
        }],
      },
    };

    render(
      <ToolExecutionCard
        call={call}
        outcome={undefined}
      />,
    );

    const button = screen.getAllByRole<HTMLButtonElement>('button').at(-1);

    if (button != null) {
      await userEvent.click(button);
    }

    const plainStepText = screen.getByText('plain step');
    expect(plainStepText).toBeDefined();
  });
});

describe('optional-field arms on row tools', () => {
  test('glob without a path omits the location row', async () => {
    const call: ComponentProps<typeof ToolExecutionCard>['call'] = {
      id: 'g1',
      name: 'Glob',
      input: {
        kind: 'search-files',
        tool: 'glob',
        pattern: '*.md',
        searchPath:
          undefined,
      },
    };

    render(
      <ToolExecutionCard
        call={call}
        outcome={undefined}
      />,
    );

    const button = screen.getAllByRole<HTMLButtonElement>('button').at(-1);

    if (button != null) {
      await userEvent.click(button);
    }

    expect(screen.getAllByText('*.md').length).toBeGreaterThan(1);
    const srcText = screen.queryByText('/src');
    expect(srcText).toBeNull();
  });

  test('minimal task calls render only their present fields', async () => {
    const call: ComponentProps<typeof ToolExecutionCard>['call'] = {
      id: 'k1',
      name: 'Task',
      input: { kind: 'task' },
    };

    render(
      <ToolExecutionCard
        call={call}
        outcome={undefined}
      />,
    );

    const button = screen.getAllByRole<HTMLButtonElement>('button').at(-1);

    if (button != null) {
      await userEvent.click(button);
    }

    const promptText = screen.queryByText(/^prompt/u);
    expect(promptText).toBeNull();
  });

  test('a background agent says so instead of showing the note meant for the model', async () => {
    const call: ComponentProps<typeof ToolExecutionCard>['call'] = {
      id: 'k2',
      name: 'Agent',
      input: {
        kind: 'task',
        description: 'explore',
        prompt: 'go',
      },
    };
    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'k2',
      status: 'ok',
      images: [],
      text: 'Async agent launched successfully. agentId: a1',
    };

    render(
      <ToolExecutionCard
        call={call}
        outcome={outcome}
      />,
    );

    await userEvent.click(screen.getByRole('button'));

    const started = screen.getByText(/^Started in the background/u);
    expect(started).toBeDefined();
    const note = screen.queryByText(/agentId/u);
    expect(note).toBeNull();
  });

  test('keeps images visible alongside textual output', async () => {
    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'tu1',
      status: 'ok',
      text: 'screenshot saved',
      images: [{
        mediaType: 'image/png',
        data: 'QUJD',
      }],
    };
    const { container } = render(
      <ToolExecutionCard
        call={bashCall}
        outcome={outcome}
      />,
    );
    const button = screen.getAllByRole<HTMLButtonElement>('button').at(-1);

    if (button != null) {
      await userEvent.click(button);
    }

    const screenshotSavedText = screen.getByText('screenshot saved');
    expect(screenshotSavedText).toBeDefined();
    const imgElement = container.querySelector('img');
    expect(imgElement).not.toBeNull();
  });
});

describe('bash descriptions and pending todos', () => {
  test('shows the italic description when present', async () => {
    const call: ComponentProps<typeof ToolExecutionCard>['call'] = {
      id: 'd1',
      name: 'Bash',
      input: {
        kind: 'bash',
        command: 'make',
        description: 'build it',
      },
    };
    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'd1',
      status: 'ok',
      images: [],
    };

    render(
      <ToolExecutionCard
        call={call}
        outcome={outcome}
      />,
    );

    const button = screen.getAllByRole<HTMLButtonElement>('button').at(-1);

    if (button != null) {
      await userEvent.click(button);
    }

    const buildItText = screen.getByText('build it');
    expect(buildItText).toBeDefined();
  });

  test('styles pending todos with the neutral tone and waits on no result of its own', async () => {
    const call: ComponentProps<typeof ToolExecutionCard>['call'] = {
      id: 'p1',
      name: 'TodoWrite',
      input: {
        kind: 'todo-write',
        todos: [{
          content: 'later step',
          status: 'pending',
        }],
      },
    };
    const { container } = render(
      <ToolExecutionCard
        call={call}
        outcome={undefined}
      />,
    );
    const button = screen.getAllByRole<HTMLButtonElement>('button').at(-1);

    if (button != null) {
      await userEvent.click(button);
    }

    const laterStepText = screen.getByText('later step');
    expect(laterStepText).toBeDefined();
    const statusBadgePending = container.querySelector('[data-status-badge="pending"]');
    expect(statusBadgePending).toBeNull();
  });
});

describe('mcp calls', () => {
  test('titles the card by server and tool and labels the result', async () => {
    const call: ComponentProps<typeof ToolExecutionCard>['call'] = {
      id: 'm1',
      name: 'search',
      serverName: 'linear',
      input: {
        kind: 'generic',
        title: 'search',
        rows: [{
          label: 'query',
          value: 'open bugs',
        }],
      },
    };
    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'm1',
      status: 'ok',
      images: [],
      text: 'two issues',
    };

    render(
      <ToolExecutionCard
        call={call}
        outcome={outcome}
      />,
    );

    const label = screen.getByTitle('search');
    expect(label.textContent).toBe('search');

    const button = screen.getAllByRole<HTMLButtonElement>('button').at(-1);

    if (button != null) {
      await userEvent.click(button);
    }

    const toolCardTool = document.querySelector('[data-tool-card][data-tool-kind="mcp"]');
    expect(toolCardTool).not.toBeNull();
    expect(screen.getAllByText('linear').length).toBeGreaterThan(0);
    const twoIssuesText = screen.getByText('two issues');
    expect(twoIssuesText).toBeDefined();
  });
});

describe('ToolExecutionCard file changes', () => {
  const writeCall: ToolCall = {
    id: 'tu9',
    name: 'Write',
    input: {
      kind: 'file-write',
      path: '/repo/new.ts',
      content: 'written line',
    },
  };

  test('shows the change a write asked for when nothing recorded what it applied', async () => {
    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'tu9',
      status: 'ok',
      images: [],
      text: 'File created',
    };

    render(
      <ToolExecutionCard
        call={writeCall}
        outcome={outcome}
      />,
    );

    await userEvent.click(screen.getByRole('button'));

    const rows = changedRows();
    expect(rows).toContain('+written line');
  });

  test('prefers the change the agent recorded applying', async () => {
    const outcome: ComponentProps<typeof ToolExecutionCard>['outcome'] = {
      toolUseId: 'tu9',
      status: 'ok',
      images: [],
      patch: [{
        oldStart: 1,
        oldLines: 1,
        newStart: 1,
        newLines: 1,
        lines: ['+what landed'],
      }],
    };

    render(
      <ToolExecutionCard
        call={writeCall}
        outcome={outcome}
      />,
    );

    await userEvent.click(screen.getByRole('button'));

    const rows = changedRows();
    expect(rows).toContain('+what landed');
    expect(rows).not.toContain('+written line');
  });
});
