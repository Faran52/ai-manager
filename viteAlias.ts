import { fileURLToPath } from 'node:url';

const at = (relative: string): string => {
  const url = new URL(relative, import.meta.url);
  return fileURLToPath(url);
};

// The same names tsconfig.json gives the compiler.
export const alias = {
  '@components': at('src/components'),
  '@ui': at('src/components/ui'),
  '@features': at('src/components/features'),
  '@lib': at('src/lib'),
  '@store': at('src/lib/store'),
  '@utils': at('src/lib/utils'),
  '@services': at('src/lib/services'),
  '@config': at('src/config'),
  '@i18n': at('src/i18n'),
  '@styles': at('src/styles'),
  '@svgs': at('assets/svgs'),
  '@mocks': at('__mocks__'),
};
