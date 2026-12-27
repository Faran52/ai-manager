import { useState } from 'react';

import { toErrorMessage } from '@utils/errorUtils';

export interface MutationRunner {
  readonly busy: boolean;
  readonly error: string;
  // Resolves true when the action settled cleanly, so a dialog can close itself only then.
  readonly run: (action: () => Promise<void>) => Promise<boolean>;
  // Drops a stale error, for a view that moves on before the next run.
  readonly clear: () => void;
}

// One busy flag and one error line for any view that runs a mutation and reports how it went.
// A view that shows errors elsewhere, in a toast or a notice line, passes onError.
export const useMutationRunner = (onError?: (message: string) => void): MutationRunner => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (action: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setError('');

    try {
      await action();

      return true;
    }
    catch (cause: unknown) {
      const message = toErrorMessage(cause);

      setError(message);
      onError?.(message);

      return false;
    }
    finally {
      setBusy(false);
    }
  };

  const mutationRunner: MutationRunner = {
    busy,
    error,
    run,
    clear: () => {
      setError('');
    },
  };
  return mutationRunner;
};
