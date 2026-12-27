const SHORT_SHA = 7;
const SHA = /^[0-9a-f]{7,40}$/u;

/*
 * A commit id is not a version. Twelve hex characters crowd the column and say
 * no more than seven do, and a plugin with no version at all says nothing.
 */
export const versionIn = (version: string): string => {
  if (version === 'unknown') {
    return '';
  }

  return SHA.test(version) ? version.slice(0, SHORT_SHA) : version;
};
