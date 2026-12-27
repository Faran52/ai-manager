import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  directionOf,
  fallbackLanguage,
  languages,
} from './config';

describe('language config', () => {
  test('marks arabic as the only right to left locale', () => {
    const direction = directionOf('ar');
    expect(direction).toBe('rtl');
    const enDirection = directionOf('en');
    expect(enDirection).toBe('ltr');
    const jaDirection = directionOf('ja');
    expect(jaDirection).toBe('ltr');
  });

  test('treats an unknown language as left to right', () => {
    const direction = directionOf('xx');
    expect(direction).toBe('ltr');
  });

  test('ships every locale with a label and includes the fallback', () => {
    const mapped = languages.map((option) => {
      return option.id;
    });
    expect(mapped).toContain(fallbackLanguage);

    const every = languages.every((option) => {
      return option.label.length > 0;
    });
    expect(every).toBe(true);
  });
});
