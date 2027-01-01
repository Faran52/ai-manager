export type SharedLoad<T> = (key: string, load: () => Promise<T>) => Promise<T>;

// Two requests for the same thing at once share one read of it.
export const createSharedLoad = <T>(): SharedLoad<T> => {
  const pending = new Map<string, Promise<T>>();

  return async (key, load) => {
    const running = pending.get(key) ?? load();

    pending.set(key, running);

    try {
      return await running;
    }
    finally {
      pending.delete(key);
    }
  };
};
