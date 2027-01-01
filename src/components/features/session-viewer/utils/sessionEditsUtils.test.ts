import { splitPath } from './sessionEditsUtils';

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
