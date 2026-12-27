import { editsInSession, splitPath } from './sessionEditsUtils';

import type { EditedFile, EditKind } from '@services/edits/editsService';

const NOW = Date.parse('2026-08-28T12:00:00Z');

const edited = (kind: EditKind, sessionFilePath: string, changes: number) => {
  const value = {
    kind,
    sessionId: sessionFilePath,
    sessionTitle: sessionFilePath,
    sessionFilePath,
    timestampMs: NOW,
    changes,
  };
  return value;
};

const editedFile: EditedFile = {
  path: '/repo/src/a.ts',
  edits: 7,
  writes: 2,
  sessionCount: 3,
  lastEditedMs: NOW + 1000,
  recent: [edited('edit', '/sessions/mine.jsonl', 3), edited('write', '/sessions/theirs.jsonl', 1)],
};

test('hands back every file when no session is open', () => {
  const secondEditsInSession = editsInSession([editedFile], undefined);
  expect(secondEditsInSession).toEqual([editedFile]);
});

test('keeps only what the open session changed and recounts it', () => {
  const secondEditsInSession = editsInSession([editedFile], '/sessions/mine.jsonl');

  expect(secondEditsInSession).toEqual([{
    ...editedFile,
    edits: 3,
    writes: 0,
    sessionCount: 1,
    lastEditedMs: NOW,
    recent: [edited('edit', '/sessions/mine.jsonl', 3)],
  }]);
});

test('drops a file the open session never touched', () => {
  const secondEditsInSession = editsInSession([editedFile], '/sessions/nobody.jsonl');
  expect(secondEditsInSession).toEqual([]);
});

test('splits a path into its name and the directory relative to the project', () => {
  const repoSrcSplitPath = splitPath('/repo/src/a.ts', '/repo');

  expect(repoSrcSplitPath).toEqual({
    name: 'a.ts',
    directory: 'src',
  });

  const secondSplitPath = splitPath('/repo/src/a.ts', '/elsewhere');

  expect(secondSplitPath).toEqual({
    name: 'a.ts',
    directory: '/repo/src',
  });

  const thirdSplitPath = splitPath('/repo/src/a.ts', undefined);

  expect(thirdSplitPath).toEqual({
    name: 'a.ts',
    directory: '/repo/src',
  });

  const repoReadmeSplitPath = splitPath('/repo/README.md', '/repo');

  expect(repoReadmeSplitPath).toEqual({
    name: 'README.md',
    directory: '',
  });

  const readmeMdSplitPath = splitPath('README.md', undefined);

  expect(readmeMdSplitPath).toEqual({
    name: 'README.md',
    directory: '',
  });
});
