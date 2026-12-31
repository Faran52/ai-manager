import { useState } from 'react';

export interface RawText {
  readonly raw: boolean;
  readonly toggleRaw: () => void;
}

// A turn that scrolls out of a long chat unmounts, so its choice is kept here.
const shownRaw = new Set<string>();

export const useRawText = (id: string): RawText => {
  const [raw, setRaw] = useState(() => {
    return shownRaw.has(id);
  });

  const rawText: RawText = {
    raw,
    toggleRaw: () => {
      if (raw) {
        shownRaw.delete(id);
      }
      else {
        shownRaw.add(id);
      }

      setRaw(!raw);
    },
  };
  return rawText;
};
