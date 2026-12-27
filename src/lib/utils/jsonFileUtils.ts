import { readFile } from 'node:fs/promises';

import { type JsonValue, parseJsonContainer } from './jsonUtils';

// A config file that is missing or malformed reads as null, the same as an empty one.
export const readJsonFile = async (path: string): Promise<JsonValue> => {
  try {
    const file = await readFile(path, 'utf8');
    return parseJsonContainer(file);
  }
  catch {
    return null;
  }
};
