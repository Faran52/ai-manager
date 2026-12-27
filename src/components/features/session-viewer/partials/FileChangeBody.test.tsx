import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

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
  const firstText = screen.getByText('+first');
  expect(firstText).toBeDefined();
  const secondText = screen.getByText('+second');
  expect(secondText).toBeDefined();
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

  const constAText = screen.getByText('-const a = 1;');
  expect(constAText).toBeDefined();
  const secondConstAText = screen.getByText('+const a = 2;');
  expect(secondConstAText).toBeDefined();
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

  const oneText = screen.getByText('-one');
  expect(oneText).toBeDefined();
  const dosText = screen.getByText('+dos');
  expect(dosText).toBeDefined();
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
