import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';

import { useRawText } from './useRawText';

test('remembers the choice of a turn that scrolled away', () => {
  const first = renderHook(() => {
    return useRawText('turn-1');
  });

  act(() => {
    first.result.current.toggleRaw();
  });

  first.unmount();

  const again = renderHook(() => {
    return useRawText('turn-1');
  });
  expect(again.result.current.raw).toBe(true);

  act(() => {
    again.result.current.toggleRaw();
  });

  again.unmount();

  const last = renderHook(() => {
    return useRawText('turn-1');
  });
  expect(last.result.current.raw).toBe(false);
});
