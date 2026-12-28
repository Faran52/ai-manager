import { INJECTED_CONTEXT_PREFIXES, WRAPPED_BLOCK } from '../constants';

interface SplitUserText {
  readonly text: string;
  readonly injectedText?: string | undefined;
  readonly meta: boolean;
}

const injectionBoundary = (text: string): number | undefined => {
  let boundary = Number.POSITIVE_INFINITY;

  for (const prefix of INJECTED_CONTEXT_PREFIXES) {
    const direct = text.startsWith(prefix) ? 0 : text.indexOf(`\n${prefix}`);

    if (direct >= 0) {
      boundary = Math.min(boundary, direct === 0 ? 0 : direct + 1);
    }
  }

  return Number.isFinite(boundary) ? boundary : undefined;
};

// Context injectors append, so the first marker is the safe boundary.
export const splitUserText = (text: string): SplitUserText => {
  const tag = WRAPPED_BLOCK.exec(text)?.[1];
  const wrapped = tag != null && text.includes(`</${tag}>`);

  const boundary = injectionBoundary(text);

  if (boundary != null) {
    const visible = text
      .slice(0, boundary)
      .trimEnd();

    const plainText: SplitUserText = {
      text: visible,
      injectedText: text
        .slice(boundary)
        .trim(),
      meta: visible.length === 0,
    };
    return plainText;
  }

  const splitText: SplitUserText = wrapped
    ? {
        text: '',
        injectedText: text,
        meta: true,
      }
    : {
        text,
        meta: false,
      };
  return splitText;
};
