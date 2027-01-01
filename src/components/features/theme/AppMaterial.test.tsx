import {
  act,
  render,
  screen,
} from '@testing-library/react';
import i18next from 'i18next';
import {
  afterEach,
  describe,
  expect,
  test,
} from 'vitest';

import { accentStorageKey, fontSizeStorageKey } from '@config/storageKeys';

import { AppMaterial } from './AppMaterial';
import { useLook } from './hooks/useLook';

import type { FC } from 'react';

const GlassButton: FC = () => {
  const { setLook } = useLook();

  return (
    <button
      type="button"
      onClick={() => {
        setLook('glass');
      }}
    >
      Glass
    </button>
  );
};

afterEach(async () => {
  localStorage.clear();
  await i18next.changeLanguage('en');
});

describe('AppMaterial', () => {
  test('draws the kit flat until the reader picks glass', () => {
    const { container } = render(<AppMaterial><GlassButton /></AppMaterial>);
    const material = container.querySelector('[data-material]');

    expect(material?.getAttribute('data-material')).toBe('flat');

    act(() => {
      screen.getByRole('button', { name: 'Glass' }).click();
    });

    expect(material?.getAttribute('data-material')).toBe('chrome');
  });

  test('turns the kit with the language', async () => {
    const { container } = render(<AppMaterial>text</AppMaterial>);
    const material = container.querySelector('[data-material]');

    expect(material?.getAttribute('dir')).toBe('ltr');

    await act(async () => {
      await i18next.changeLanguage('ar');
    });

    expect(material?.getAttribute('dir')).toBe('rtl');
  });

  test('follows an accent and a text size changed in another window', () => {
    render(<AppMaterial>text</AppMaterial>);

    localStorage.setItem(accentStorageKey, 'rose');
    localStorage.setItem(fontSizeStorageKey, 'large');

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: accentStorageKey }));
      window.dispatchEvent(new StorageEvent('storage', { key: fontSizeStorageKey }));
    });

    const { accent, fontSize } = document.documentElement.dataset;
    expect(accent).toBe('rose');
    expect(fontSize).toBe('large');
  });
});
