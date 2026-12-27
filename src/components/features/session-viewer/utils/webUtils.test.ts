import {
  describe,
  expect,
  test,
} from 'vitest';

import { resultUrls, webUrl } from './webUtils';

describe('resultUrls', () => {
  test('lists distinct links without their trailing punctuation, six at most', () => {
    const text = [
      'See https://a.example/docs), and https://a.example/docs. again,',
      'plus https://b.example/x; https://c.example/, https://d.example/,',
      'https://e.example/, https://f.example/, https://g.example/',
    ].join(' ');

    const mapped = resultUrls(text)
      .map((url) => {
        return url.host;
      });

    expect(mapped).toEqual([
      'a.example',
      'b.example',
      'c.example',
      'd.example',
      'e.example',
      'f.example',
    ]);
  });

  test('drops a match that is not a url', () => {
    const httpsBadResultUrls = resultUrls('https://[bad and https://ok.example/');
    expect(httpsBadResultUrls).toHaveLength(1);
  });
});

describe('webUrl', () => {
  test('accepts http and https and nothing else', () => {
    expect(webUrl('https://ok.example/path')?.host).toBe('ok.example');
    const ftpFilesWebUrl = webUrl('ftp://files.example');
    expect(ftpFilesWebUrl).toBeUndefined();
    const notAWebUrl = webUrl('not a url');
    expect(notAWebUrl).toBeUndefined();
  });
});
