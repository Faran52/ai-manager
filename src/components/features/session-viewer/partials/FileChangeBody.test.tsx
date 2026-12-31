import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { changedRows } from '@mocks/diffFixtures';

import { FileChangeBody } from './FileChangeBody';

import type { ComponentProps } from 'react';

test('shows a written file as an addition throughout', () => {
  const input: ComponentProps<typeof FileChangeBody>['input'] = {
    kind: 'file-write',
    path: '/repo/new.ts',
    content: 'first\nsecond',
  };

  render(
    <FileChangeBody
      input={input}
    />,
  );

  const repoNewTsText = screen.getByText('/repo/new.ts');
  expect(repoNewTsText).toBeDefined();
  const rows = changedRows();
  expect(rows).toContain('+first');
  expect(rows).toContain('+second');
});

test('shows an edit as the replacement it is', () => {
  const input: ComponentProps<typeof FileChangeBody>['input'] = {
    kind: 'file-edit',
    path: '/repo/a.ts',
    oldString: 'const a = 1;',
    newString: 'const a = 2;',
    replaceAll: false,
  };

  render(
    <FileChangeBody
      input={input}
    />,
  );

  const rows = changedRows();
  expect(rows).toContain('-const a = 1;');
  expect(rows).toContain('+const a = 2;');
});

test('shows every edit of a batch', () => {
  const input: ComponentProps<typeof FileChangeBody>['input'] = {
    kind: 'multi-edit',
    path: '/repo/a.ts',
    edits: [
      {
        oldString: 'one',
        newString: 'uno',
        replaceAll: false,
      },
      {
        oldString: 'two',
        newString: 'dos',
        replaceAll: false,
      },
    ],
  };

  render(
    <FileChangeBody
      input={input}
    />,
  );

  const rows = changedRows();
  expect(rows).toContain('-one');
  expect(rows).toContain('+dos');
});

test('says so when the call described no change at all', () => {
  const input: ComponentProps<typeof FileChangeBody>['input'] = {
    kind: 'file-edit',
    path: '/repo/a.ts',
    oldString: 'same',
    newString: 'same',
    replaceAll: false,
  };

  render(
    <FileChangeBody
      input={input}
    />,
  );

  const noChangeWasText = screen.getByText('No change was described.');
  expect(noChangeWasText).toBeDefined();
});
