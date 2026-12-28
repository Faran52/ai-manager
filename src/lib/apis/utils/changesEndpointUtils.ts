import { watch } from 'node:fs';

import { decodeReference } from '@services/history/utils/cursorStoreUtils';
import { containedIn } from '@utils/pathUtils';

import { CHANGE_DEBOUNCE_MS } from '../constants';

import { type EndpointDeps, resolveEndpointRoots } from './endpointDepsUtils';

const agentRoots = (deps: EndpointDeps | undefined): readonly string[] => {
  const endpointRoots = resolveEndpointRoots(deps);
  const texts: readonly string[] = [...new Set(Object.values(endpointRoots).flat() as readonly string[])];
  return texts;
};

// A transcript is its own file. A session in a database is that database plus
// the WAL sidecar, which is where a write lands until a checkpoint.
const watchTargets = (filePath: string): readonly [string, ...string[]] => {
  const reference = decodeReference(filePath);

  const items: readonly [string, ...string[]] = reference == null
    ? [filePath]
    : [reference.databasePath, `${reference.databasePath}-wal`];
  return items;
};

/**
 * Says when the conversation a window has open grew, until the signal aborts.
 *
 * Watching the agent roots instead would be thousands of directories, one
 * inotify entry each on Linux. Lists are read once and refreshed by hand.
 */
export const watchSession = async (
  filePath: string,
  onChange: () => void,
  signal: AbortSignal,
  deps?: EndpointDeps,
): Promise<void> => {
  const targets = watchTargets(filePath);

  // The window names the file, so the name is checked: unchecked, this watches any path on the machine.
  const isContained = await containedIn(agentRoots(deps), targets[0]);

  if (!isContained || signal.aborted) {
    return;
  }

  let debounce: NodeJS.Timeout | undefined;

  // An agent writes a turn in pieces, and each one refetches the same tail.
  const announce = (): void => {
    clearTimeout(debounce);

    debounce = setTimeout(onChange, CHANGE_DEBOUNCE_MS);
  };

  signal
    .addEventListener('abort', () => {
      clearTimeout(debounce);
    });

  for (const target of targets) {
    try {
      // An unheard watcher error ends the process, and a file that went away is a change too.
      watch(target, { signal }, announce)
        .on('error', announce);
    }
    catch {
      // A sidecar that is not there, which is the usual case.
    }
  }
};
