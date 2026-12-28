import {
  CODEX_ESCAPES,
  CODEX_PATCH_CLOSE,
  CODEX_PATCH_OPEN,
  CODEX_SHELL_FIELD,
} from '../constants';

// Reads a "..." or `...` literal that opens at `open`, unescaping the common
// sequences. Codex writes cmd values and whole patches as escaped JS strings.
const readLiteral = (source: string, open: number): string | undefined => {
  const quote = source.charAt(open);

  if (quote !== '"' && quote !== '`') {
    return undefined;
  }

  let body = '';
  let escaped = false;

  for (let index = open + 1; index < source.length; index += 1) {
    const char = source.charAt(index);

    if (escaped) {
      body += CODEX_ESCAPES.get(char) ?? char;
      escaped = false;
      continue;
    }

    if (char === '\\') {
      escaped = true;
      continue;
    }

    if (char === quote) {
      return body;
    }

    body += char;
  }

  return undefined;
};

export const unescape = (value: string): string => {
  return value
    .replaceAll(/\\(.)/gu, (_, char: string) => {
      return CODEX_ESCAPES.get(char) ?? char;
    });
};

const keyPattern = (name: string): RegExp => {
  return new RegExp(`[{,]\\s*["']?${name.replaceAll(/[$]/gu, '\\$&')}["']?\\s*:\\s*`, 'u');
};

export const stringField = (source: string, name: string): string | undefined => {
  const match = keyPattern(name).exec(source);

  return match?.index == null ? undefined : readLiteral(source, match.index + match[0].length);
};

// The last string literal inside a `[...]`, which is where a `["bash","-lc",...]`
// style command keeps the part worth showing.
const lastArrayString = (source: string, open: number): string | undefined => {
  const close = source.indexOf(']', open);
  const slice = close < 0 ? source.slice(open) : source.slice(open, close);

  const quoted = [...slice.matchAll(/"(?:[^"\\]|\\.)*"/gu)]
    .map((match) => {
      const inside = match[0].slice(1, -1);
      return unescape(inside);
    });
  const present = quoted
    .filter((part) => {
      return part.length > 0;
    });

  return present.at(-1);
};

export const shellCommands = (source: string): readonly string[] => {
  const texts: readonly string[] = [...source.matchAll(CODEX_SHELL_FIELD)]
    .flatMap((match) => {
      const at = match.index + match[0].length;
      const value = source.charAt(at) === '['
        ? lastArrayString(source, at)
        : readLiteral(source, at);

      const pair = value != null && value.length > 0 ? [value] : [];
      return pair;
    });
  return texts;
};

// The patch text: the string literal that carries `*** Begin Patch`, or the bare
// span when it was not written as a literal.
export const patchText = (source: string): string | undefined => {
  const marker = source.indexOf(CODEX_PATCH_OPEN);

  if (marker < 0) {
    return undefined;
  }

  const open = source.lastIndexOf('"', marker);
  const literal = open < 0 ? undefined : readLiteral(source, open);

  if (literal != null) {
    return literal;
  }

  const close = source.indexOf(CODEX_PATCH_CLOSE, marker);

  return close < 0 ? source.slice(marker) : source.slice(marker, close + CODEX_PATCH_CLOSE.length);
};
