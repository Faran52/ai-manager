import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

import { alias } from './viteAlias';
import { styleX } from './viteStyleX';

// Read out of .git, not git rev-parse, which lint refuses for resolving off PATH.
const headCommit = (): string => {
  const head = readFileSync('.git/HEAD', 'utf8').trim();

  if (!head.startsWith('ref: ')) {
    return head;
  }

  const ref = head.slice(5);

  try {
    return readFileSync(`.git/${ref}`, 'utf8').trim();
  }
  catch {
    const packed = readFileSync('.git/packed-refs', 'utf8');

    return packed
      .split('\n')
      .find((line) => {
        return line.endsWith(` ${ref}`);
      })
      ?.split(' ')[0] ?? '';
  }
};

const buildCommit = (): string => {
  try {
    return (process.env.GITHUB_SHA ?? headCommit()).slice(0, 7);
  }
  catch {
    return '';
  }
};

const path = (relative: string): string => {
  const url = new URL(relative, import.meta.url);
  return fileURLToPath(url);
};

const commit = buildCommit();

const define = { __BUILD_COMMIT__: JSON.stringify(commit) };

const MARKDOWN_LIBRARIES = [
  'hast-',
  'mdast-',
  'micromark',
  'property-information',
  'react-markdown',
  'remark-',
  'unified',
  'unist-',
  'vfile',
];

const isMarkdownLibrary = (id: string): boolean => {
  const library = id
    .split(/node_modules[\\/]/u)
    .at(-1) ?? '';

  return id.includes('node_modules') && MARKDOWN_LIBRARIES
    .some((name) => {
      return library.startsWith(name);
    });
};

export default defineConfig({
  main: {
    resolve: { alias },
    define,
    build: {
      outDir: 'dist/main',
      rolldownOptions: { input: { main: path('electron/main.ts') } },
    },
  },
  preload: {
    resolve: { alias },
    define,
    build: {
      outDir: 'dist/preload',
      externalizeDeps: false,
      // A sandboxed preload is loaded as CommonJS, whatever the package says.
      rolldownOptions: {
        input: { preload: path('electron/preload.ts') },
        output: { format: 'cjs' },
      },
    },
  },
  renderer: {
    root: path('src/windows'),
    publicDir: path('public'),
    resolve: { alias },
    plugins: [
      styleX,
      react({ compiler: true }),
      tailwindcss(),
    ],
    define,
    build: {
      outDir: path('dist/renderer'),
      minify: true,
      rolldownOptions: {
        input: {
          index: path('src/windows/index.html'),
          about: path('src/windows/about.html'),
          settings: path('src/windows/settings.html'),
        },
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'base',
                test: /node_modules[\\/](?:clsx|react|react-dom|scheduler)[\\/]/,
                priority: 2,
              },
              {
                name: 'motion',
                test: /node_modules[\\/](?:motion|framer-motion|motion-dom|motion-utils)[\\/]/,
                priority: 2,
              },
              {
                name: 'markdown',
                test: isMarkdownLibrary,
                priority: 2,
              },
              {
                name: 'locales',
                test: /src[\\/]i18n[\\/]locales[\\/]/,
                priority: 1,
              },
            ],
          },
        },
      },
    },
  },
});
