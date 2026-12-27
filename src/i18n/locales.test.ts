import {
  describe,
  expect,
  test,
} from 'vitest';

import { languages } from './config';
import { resources } from './index';

type Namespace = keyof typeof resources.en;
type Bundle = Readonly<Record<string, string>>;

const namespaces = Object.keys(resources.en) as readonly Namespace[];

const byText = (left: string, right: string): number => {
  return left.localeCompare(right);
};

const bundleFor = (language: string, namespace: Namespace): Bundle => {
  return resources[language as 'en'][namespace];
};

const baseKey = (key: string): string => {
  return key.replace(/_(zero|one|two|few|many|other)$/u, '');
};

const sortedKeys = (bundle: Bundle): readonly string[] => {
  const mapped = Object.keys(bundle).map(baseKey);
  const texts: readonly string[] = [...new Set(mapped)].sort(byText);
  return texts;
};

const placeholdersIn = (value: string): readonly string[] => {
  const texts: readonly string[] = [...value.matchAll(/\{\{(\w+)\}\}/gu)]
    .map((match) => {
      return match[1] ?? '';
    })
    .sort(byText);
  return texts;
};

describe('locale parity', () => {
  test('every language ships every namespace English ships', () => {
    for (const language of languages) {
      const sorted = Object.keys(resources[language.id as 'en']).sort(byText);
      const secondSorted = [...namespaces].sort(byText);

      expect(sorted)
        .toEqual(secondSorted);
    }
  });

  test.each(namespaces)('every language defines the same %s keys', (namespace) => {
    const expected = sortedKeys(resources.en[namespace]);

    for (const language of languages) {
      const secondSortedKeys = sortedKeys(bundleFor(language.id, namespace));
      expect(secondSortedKeys).toEqual(expected);
    }
  });

  test('no translation is left empty', () => {
    for (const language of languages) {
      for (const namespace of namespaces) {
        const bundle = bundleFor(language.id, namespace);

        for (const [key, value] of Object.entries(bundle)) {
          expect(value.length, `${language.id}/${namespace}/${key}`).toBeGreaterThan(0);
        }
      }
    }
  });

  test('translations never introduce an unknown placeholder', () => {
    for (const namespace of namespaces) {
      for (const language of languages) {
        const bundle = bundleFor(language.id, namespace);

        for (const [key, translated] of Object.entries(bundle)) {
          const base = baseKey(key);
          const allowed = Object.entries(resources.en[namespace])
            .flatMap(([englishKey, value]) => {
              return baseKey(englishKey) === base ? placeholdersIn(value) : [];
            });

          for (const placeholder of placeholdersIn(translated)) {
            expect(allowed, `${language.id}/${namespace}/${key}`).toContain(placeholder);
          }
        }
      }
    }
  });
});
