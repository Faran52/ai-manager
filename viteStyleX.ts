import { fileURLToPath } from 'node:url';

import stylex from '@stylexjs/unplugin';

import type { Plugin } from 'vite';

const styles = fileURLToPath(new URL('src/styles', import.meta.url));

const isPlugin = (value: unknown): value is Plugin => {
  return typeof value === 'object' && value !== null && 'name' in value;
};

const adapter = [stylex.vite({
  // burni-ui's stylesheet holds StyleX classes too, outside every layer: a shared name would let its rules win here.
  classNamePrefix: 'am-',
  useCSSLayers: {
    before: [
      'properties',
      'theme',
      'base',
      'components',
      'utilities',
    ],
    prefix: 'stylex',
  },
  // StyleX resolves a token file itself, before Vite's aliases apply.
  aliases: { '@styles/*': `${styles}/*` },
})];

// The package types its Vite adapter as `any`.
export const styleX = adapter.filter(isPlugin);
