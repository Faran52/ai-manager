import { sumBy } from 'es-toolkit';

import type {
  AgentStorage,
  StorageEntry,
  StorageReport,
} from '@services/storage/storageService';

export interface Held {
  readonly shown: readonly AgentStorage[];
  readonly totalBytes: number;
  readonly reclaimableBytes: number;
  readonly disposable: readonly StorageEntry[];
}

// What the storage panel shows: every agent with its totals, and
// the entries the agents can rebuild on their own.
export const heldBy = (report: StorageReport | undefined): Held => {
  const shown = report?.agents ?? [];

  const nextHeld: Held = {
    shown,
    totalBytes: sumBy(shown, (held) => {
      return held.bytes;
    }),
    reclaimableBytes: sumBy(shown, (held) => {
      return held.reclaimableBytes;
    }),
    disposable: shown
      .flatMap((held) => {
        return held.entries
          .filter((entry) => {
            return entry.reclaimable;
          });
      }),
  };
  return nextHeld;
};
