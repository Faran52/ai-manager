import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import type { ProjectSummary } from '../types';

interface ResolvedRoot {
  readonly path: string;
  readonly repoPath: string;
}

/*
 * A linked worktree .git is a file naming its repository, as
 * "gitdir: /path/to/repo/.git/worktrees/<name>". ponytail: this reads what
 * git worktree add writes; follow commondir if a --separate-git-dir store turns up.
 */
const GITDIR_PREFIX = 'gitdir:';
const WORKTREE_SEGMENT = '/worktrees/';

// Where Claude Code puts its own worktrees. Once one is removed, the path is all that names the repo.
const CLAUDE_WORKTREES = '/.claude/worktrees/';

// Undefined for the main tree, a folder that is no repository, and anything
// unreadable: all three mean the project groups under its own path.
export const repoRootOf = async (projectPath: string): Promise<string | undefined> => {
  try {
    const file = (await readFile(join(projectPath, '.git'), 'utf8'));
    const marker = file.trim();

    if (!marker.startsWith(GITDIR_PREFIX)) {
      return undefined;
    }

    const gitDir = marker
      .slice(GITDIR_PREFIX.length)
      .trim();
    const cut = gitDir.lastIndexOf(WORKTREE_SEGMENT);

    /*
     * What follows the segment is the worktree's own name, so a further slash means
     * some other path containing the word. What precedes it is the repo's git dir.
     */
    const text: string | undefined = cut === -1 || gitDir.includes('/', cut + WORKTREE_SEGMENT.length)
      ? undefined
      : dirname(gitDir.slice(0, cut));
    return text;
  }
  catch {
    const at = projectPath.indexOf(CLAUDE_WORKTREES);

    return at === -1 ? undefined : projectPath.slice(0, at);
  }
};

/*
 * A branch checked out beside the main tree is its own folder, so every agent
 * records it separately. One read per distinct folder, since agents repeat them.
 */
export const withRepoRoots = async (
  projects: readonly ProjectSummary[],
): Promise<readonly ProjectSummary[]> => {
  const flattened = projects
    .flatMap((project) => {
      const pair = project.actualPath == null ? [] : [project.actualPath];
      return pair;
    });
  const paths = [...new Set(flattened)];

  const resolved = await Promise.all(paths
    .map(async (path): Promise<ResolvedRoot | undefined> => {
      const repoPath = await repoRootOf(path);

      // A main tree resolves to itself, which is no grouping at all.
      const resolvedRoot: ResolvedRoot | undefined = repoPath == null || repoPath === path
        ? undefined
        : {
            path,
            repoPath,
          };
      return resolvedRoot;
    }));

  const pairs: (readonly [string, string])[] = [];

  for (const found of resolved) {
    if (found != null) {
      pairs.push([found.path, found.repoPath]);
    }
  }

  if (pairs.length === 0) {
    return projects;
  }

  const byPath = new Map(pairs);

  return projects
    .map((project) => {
      const repoPath = project.actualPath == null ? undefined : byPath.get(project.actualPath);

      const entry = repoPath == null
        ? project
        : {
            ...project,
            repoPath,
          };
      return entry;
    });
};
