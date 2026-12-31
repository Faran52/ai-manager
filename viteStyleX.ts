import { fileURLToPath } from 'node:url';

import stylex from '@stylexjs/unplugin';

import type { Plugin } from 'vite';

const styles = fileURLToPath(new URL('src/styles', import.meta.url));

const isPlugin = (value: unknown): value is Plugin => {
  return typeof value === 'object' && value !== null && 'name' in value;
};

const sourceMapPreset = { sourceMaps: true };

const options = {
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
  // The plugin runs Babel without source maps, and coverage then reports the compiled file's lines.
  babelConfig: { presets: [sourceMapPreset] },
  // StyleX resolves a token file itself, before Vite's aliases apply.
  aliases: { '@styles/*': `${styles}/*` },
};

const adapter = [stylex.vite(options)];

// The package types its Vite adapter as `any`.
export const styleX = adapter.filter(isPlugin);
