import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import {
  clampLimit,
  clampOffset,
  jsonError,
  jsonOk,
  readJsonObject,
  withJsonErrors,
} from './apiHandler';

interface StreamingRequestInit extends RequestInit {
  readonly duplex: 'half';
}

describe('json helpers', () => {
  test('serialise payloads with json content type', () => {
    const ok = jsonOk({ a: 1 });

    expect(ok.status).toBe(200);
    const found = ok.headers.get('content-type');
    expect(found).toBe('application/json');

    const err = jsonError(418, 'teapot');

    expect(err.status).toBe(418);
    const contentTypeFound = err.headers.get('content-type');
    expect(contentTypeFound).toBe('application/json');
  });
});

describe('readJsonObject', () => {
  test('parses object bodies and rejects everything else', async () => {
    const body = await readJsonObject(new Request('https://x', {
      method: 'POST',
      body: '{"a":1}',
    }));

    expect(body).toEqual({ a: 1 });

    const items = [
      '',
      '[1]',
      'null',
      '5',
      '"s"',
      '{oops',
    ];

    for (const raw of items) {
      const request = new Request('https://x', {
        method: 'POST',
        body: raw,
      });
      const result = await readJsonObject(request);

      expect(result).toBeUndefined();
    }
  });
});

describe('clamps', () => {
  test('limit falls back to the default page size and respects the cap', () => {
    const secondClampLimit = clampLimit(undefined);
    expect(secondClampLimit).toBe(120);
    const thirdClampLimit = clampLimit(0);
    expect(thirdClampLimit).toBe(1);
    const fourthClampLimit = clampLimit(-5);
    expect(fourthClampLimit).toBe(1);
    const fifthClampLimit = clampLimit(99_999);
    expect(fifthClampLimit).toBe(400);
    const sixthClampLimit = clampLimit(2.7);
    expect(sixthClampLimit).toBe(2);
  });

  test('offset floors at zero and drops fractions', () => {
    const secondClampOffset = clampOffset();
    expect(secondClampOffset).toBe(0);
    const thirdClampOffset = clampOffset(-3);
    expect(thirdClampOffset).toBe(0);
    const fourthClampOffset = clampOffset(4.9);
    expect(fourthClampOffset).toBe(4);
  });
});

describe('readJsonObject with a failing stream', () => {
  test('returns undefined when reading the body throws', async () => {
    const stream = new ReadableStream({
      pull: (controller) => {
        controller.error(new Error('pipe broke'));
      },
    });
    const init: StreamingRequestInit = {
      method: 'POST',
      body: stream,
      duplex: 'half',
    };
    const request = new Request('https://x', init);

    const jsonObject = readJsonObject(request);
    await expect(jsonObject).resolves.toBeUndefined();
  });
});

describe('withJsonErrors', () => {
  test('passes successful responses through', async () => {
    const response = await withJsonErrors((): Promise<Response> => {
      const secondJsonOk = jsonOk({ ok: true });
      return Promise.resolve(secondJsonOk);
    });

    expect(response.status).toBe(200);
  });

  test('converts unexpected throws into the JSON error shape', async () => {
    const logged = vi.spyOn(console, 'error')
      .mockImplementation(() => {
        return undefined;
      });
    const cause = new Error('surprise');

    const response = await withJsonErrors((): Promise<Response> => {
      return Promise.reject(cause);
    });

    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toContain('Unexpected server error.');
    expect(logged).toHaveBeenCalledWith('unhandled api error:', cause);

    logged.mockRestore();
  });
});
