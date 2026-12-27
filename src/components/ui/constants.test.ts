import { expect, test } from 'vitest';

import {
  arriveInSequence,
  MOTION_STAGGER,
  staggerDelay,
} from './constants';

test('each sibling arrives a beat after the last, capped for long lists', () => {
  const secondStaggerDelay = staggerDelay(0);
  expect(secondStaggerDelay).toBe(0);
  const thirdStaggerDelay = staggerDelay(3);
  expect(thirdStaggerDelay).toBeCloseTo(3 * MOTION_STAGGER);
  const fourthStaggerDelay = staggerDelay(40);
  expect(fourthStaggerDelay).toBeCloseTo(12 * MOTION_STAGGER);
  expect(arriveInSequence(2).transition.delay).toBeCloseTo(2 * MOTION_STAGGER);
});
