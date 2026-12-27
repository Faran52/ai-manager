import {
  isTypingTarget,
  matchesShortcut,
  shortcutLabel,
} from './shortcutUtils';

const press = (init: KeyboardEventInit): KeyboardEvent => {
  return new KeyboardEvent('keydown', init);
};

test('matches a bare key only without modifiers', () => {
  const secondMatchesShortcut = matchesShortcut(press({ key: '/' }), { key: '/' });
  expect(secondMatchesShortcut).toBe(true);

  const thirdMatchesShortcut = matchesShortcut(press({
    key: '/',
    metaKey: true,
  }), { key: '/' });
  expect(thirdMatchesShortcut).toBe(false);

  const fourthMatchesShortcut = matchesShortcut(press({
    key: '/',
    altKey: true,
  }), { key: '/' });
  expect(fourthMatchesShortcut).toBe(false);

  const fifthMatchesShortcut = matchesShortcut(press({
    key: '/',
    shiftKey: true,
  }), { key: '/' });
  expect(fifthMatchesShortcut).toBe(false);

  const aMatchesShortcut = matchesShortcut(press({ key: 'a' }), { key: '/' });
  expect(aMatchesShortcut).toBe(false);
});

test('accepts either platform modifier and is case insensitive', () => {
  const spec = {
    key: 'm',
    meta: true,
    shift: true,
  };

  const mMatchesShortcut = matchesShortcut(press({
    key: 'M',
    metaKey: true,
    shiftKey: true,
  }), spec);
  expect(mMatchesShortcut).toBe(true);

  const secondMatchesShortcut = matchesShortcut(press({
    key: 'm',
    ctrlKey: true,
    shiftKey: true,
  }), spec);
  expect(secondMatchesShortcut).toBe(true);

  const thirdMatchesShortcut = matchesShortcut(press({
    key: 'm',
    ctrlKey: true,
  }), spec);
  expect(thirdMatchesShortcut).toBe(false);

  const fourthMatchesShortcut = matchesShortcut(press({
    key: 'm',
    shiftKey: true,
  }), spec);
  expect(fourthMatchesShortcut).toBe(false);
});

test('detects a target the user is typing into', () => {
  const input = document.createElement('input');
  const wrapper = document.createElement('div');
  const nested = document.createElement('span');

  wrapper.setAttribute('contenteditable', 'true');
  wrapper.append(nested);

  const typingTarget = isTypingTarget(input);
  expect(typingTarget).toBe(true);
  const secondTypingTarget = isTypingTarget(nested);
  expect(secondTypingTarget).toBe(true);
  const divTypingTarget = isTypingTarget(document.createElement('div'));
  expect(divTypingTarget).toBe(false);
  const thirdTypingTarget = isTypingTarget(null);
  expect(thirdTypingTarget).toBe(false);
});

test('writes a label for each platform', () => {
  const secondShortcutLabel = shortcutLabel({ key: '/' }, true);
  expect(secondShortcutLabel).toBe('/');

  const mShortcutLabel = shortcutLabel({
    key: 'm',
    meta: true,
    shift: true,
  }, true);
  expect(mShortcutLabel).toBe('⌘⇧M');

  const thirdShortcutLabel = shortcutLabel({
    key: 'm',
    meta: true,
    shift: true,
  }, false);
  expect(thirdShortcutLabel).toBe('Ctrl+Shift+M');

  const escapeShortcutLabel = shortcutLabel({ key: 'Escape' }, false);
  expect(escapeShortcutLabel).toBe('Escape');
});
