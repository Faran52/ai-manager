import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import * as stylex from '@stylexjs/stylex';
import { expect, test } from 'vitest';

import {
  colors,
  fonts,
  motion,
  radii,
  textSizes,
} from './tokens.stylex';

const { resolve } = createRequire(import.meta.url);
const kitStylesheet = resolve('@burni-ui/tokens/tokens.css');
const kitTokens = readFileSync(kitStylesheet, 'utf8');

const styles = stylex.create({
  title: {
    fontSize: textSizes.ui,
    color: colors.foreground,
  },
});

test.each([
  ['colors', colors],
  ['fonts', fonts],
  ['motion', motion],
  ['radii', radii],
  ['textSizes', textSizes],
])('every name in %s is a custom property the kit declares', (_group, tokens) => {
  const references = Object
    .values(tokens)
    .filter((value) => {
      return value.startsWith('var(');
    });

  expect(references).not.toHaveLength(0);

  for (const reference of references) {
    expect(kitTokens).toContain(`${reference.slice(4, -1)}:`);
  }
});

test('a style that reads a token is compiled to class names', () => {
  const { className } = stylex.props(styles.title);

  expect(className).toMatch(/^am-\S+ am-\S+$/u);
});
