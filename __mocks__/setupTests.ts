// Global test setup, wired from `vitest.config.ts`. Every global mock belongs here.

import { MotionGlobalConfig } from 'motion/react';
import { beforeEach } from 'vitest';

import { initI18n } from '@i18n/index';

import { installBindings } from './desktopBindings';
import { installIntersectionObserver } from './intersectionObserver';
import { DEFAULT_WINDOW_WIDTH, resizeWindow } from './windowSize';

interface AnimationCancel {
  cancel: (this: Animation) => void;
}

/*
 * Motion animates over real time even in a headless run, so an exit transition
 * keeps a node mounted for a few frames after it is removed and a `toBeNull`
 * assertion right after the click fails. Skipping animations lands every
 * transition on its final frame at once, which is what a test wants to see.
 */
MotionGlobalConfig.skipAnimations = true;

// Components call useTranslation directly, so the runtime has to exist before
// any of them render or they would only ever show raw keys.
initI18n();

installIntersectionObserver();

beforeEach(() => {
  installBindings();
  resizeWindow(DEFAULT_WINDOW_WIDTH);
});

/**
 * happy-dom builds `Animation.finished` eagerly and rejects it from `cancel()`.
 *
 * Motion cancels every animation it owns on unmount and never reads that
 * promise, so each cancel became an unhandled rejection and Vitest failed the
 * run on stderr alone. A browser creates the promise lazily, so nothing
 * surfaces there. Claiming the rejection restores that.
 */
const claim = async (finished: Promise<Animation>): Promise<void> => {
  try {
    await finished;
  }
  catch {
    // The cancel is the point; only the unclaimed rejection was the problem.
  }
};

const animationPrototype: AnimationCancel = Animation.prototype;
const cancelAnimation = animationPrototype.cancel;

animationPrototype.cancel = function cancel(this: Animation): void {
  void claim(this.finished);

  cancelAnimation.call(this);
};

/**
 * happy-dom performs no layout, so every element measures zero.
 *
 * A virtualized list asks the DOM how tall its viewport and rows are, reads
 * zeroes, and concludes nothing is on screen, which would make every timeline
 * test assert against an empty container. These give layout a plausible answer.
 */
const VIEWPORT_PX = 900;
const ROW_PX = 200;

Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
  configurable: true,
  get(this: HTMLElement) {
    return this.hasAttribute('data-index') ? ROW_PX : VIEWPORT_PX;
  },
});

Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
  configurable: true,
  get: () => {
    return VIEWPORT_PX;
  },
});

Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
  configurable: true,
  get: () => {
    return VIEWPORT_PX;
  },
});

Element.prototype.getBoundingClientRect = function getBoundingClientRect(this: Element): DOMRect {
  const height = this.hasAttribute('data-index') ? ROW_PX : VIEWPORT_PX;

  const dOMRect: DOMRect = {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: VIEWPORT_PX,
    bottom: height,
    width: VIEWPORT_PX,
    height,
    toJSON: () => {
      return {};
    },
  };
  return dOMRect;
};

export {};
