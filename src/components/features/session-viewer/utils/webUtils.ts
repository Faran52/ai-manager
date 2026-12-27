const URL_PATTERN = /https?:\/\/\S+/gu;
// Prose wraps a link in punctuation, and the match is greedy enough to swallow it.
const TRAILING_URL_CHARS = new Set([
  ')',
  ',',
  '.',
  ';',
  ']',
]);

const MAX_RESULT_URLS = 6;

const cleanUrl = (value: string): string => {
  let cleaned = value;

  let lastChar = cleaned.slice(-1);

  while (TRAILING_URL_CHARS.has(lastChar)) {
    cleaned = cleaned.slice(0, -1);
    lastChar = cleaned.slice(-1);
  }

  return cleaned;
};

// The distinct, parseable links a web result cites, six at most.
export const resultUrls = (text: string): readonly URL[] => {
  const seen = new Set<string>();

  const urls: readonly URL[] = [...text.matchAll(URL_PATTERN)]
    .flatMap((match) => {
      const raw = cleanUrl(match[0]);

      if (seen.has(raw)) {
        return [];
      }

      try {
        const url = new URL(raw);

        seen.add(raw);

        const pair = [url];
        return pair;
      }
      catch {
        return [];
      }
    })
    .slice(0, MAX_RESULT_URLS);
  return urls;
};

// A fetch target worth linking: http or https, and nothing else.
export const webUrl = (value: string): URL | undefined => {
  try {
    const url = new URL(value);

    return url.protocol === 'http:' || url.protocol === 'https:' ? url : undefined;
  }
  catch {
    return undefined;
  }
};
