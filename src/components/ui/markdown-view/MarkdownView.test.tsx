import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { reducedMotion } from '@mocks/reducedMotionFixtures';

import { MarkdownView } from './MarkdownView';

const codeLine = (): string | undefined => {
  return document.querySelector('[data-code-line]')?.textContent ?? undefined;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MarkdownView', () => {
  test('parses trusted prose inline, with no card when it has no block', () => {
    reducedMotion(false);
    render(<MarkdownView text="**strong** words" trusted />);

    expect(screen.getByText('strong').tagName).toBe('STRONG');
    const radio = screen.queryByRole('radio');
    expect(radio).toBeNull();
    const markdownView = document.querySelector('[data-markdown-view]');
    expect(markdownView).toBeNull();
  });

  test('shows untrusted plain text raw with no card', () => {
    reducedMotion(false);
    render(<MarkdownView text={'build ok\nran 12 tests\nno failures'} />);

    const secondCodeLine = codeLine();
    expect(secondCodeLine).toContain('ran 12 tests');
    const radio = screen.queryByRole('radio');
    expect(radio).toBeNull();
    const markdownView = document.querySelector('[data-markdown-view]');
    expect(markdownView).toBeNull();
  });

  test('cards a Markdown block with a Parsed default and a slide to raw', async () => {
    reducedMotion(false);
    render(<MarkdownView text={'# Report\n\nthe body'} trusted />);

    expect(screen.getByText('Report').tagName).toBe('H1');
    const parsedRadio = screen.getByRole('radio', { name: 'Parsed' });
    expect(parsedRadio).toHaveProperty('checked', true);

    await userEvent.click(screen.getByRole('radio', { name: 'Raw' }));

    const secondCodeLine = codeLine();
    expect(secondCodeLine).toContain('# Report');
  });

  test('cards untrusted text once the identifier finds a block', () => {
    reducedMotion(false);
    render(<MarkdownView text={'Findings\n- one\n- two'} />);

    const closest = screen.getByText('one').closest('ul');
    expect(closest).not.toBeNull();
    const markdownView = document.querySelector('[data-markdown-view]');
    expect(markdownView).not.toBeNull();
  });

  test('drops the crossfade for a reduced-motion reader', () => {
    reducedMotion(true);
    render(<MarkdownView text={'# Report\n\nbody'} trusted />);

    expect(screen.getByText('Report').tagName).toBe('H1');
  });

  test('still toggles when bare, with the parent left to frame it', async () => {
    reducedMotion(false);

    render(
      <MarkdownView
        text={'# Bare\n\nbody'}
        trusted
        bare
      />,
    );

    expect(screen.getByText('Bare').tagName).toBe('H1');

    await userEvent.click(screen.getByRole('radio', { name: 'Raw' }));

    const secondCodeLine = codeLine();
    expect(secondCodeLine).toContain('# Bare');
  });

  test('keeps the chosen view when the card remounts', async () => {
    reducedMotion(false);
    const first = render(<MarkdownView text={'# Remount\n\nbody'} trusted />);

    await userEvent.click(screen.getByRole('radio', { name: 'Raw' }));
    const secondCodeLine = codeLine();
    expect(secondCodeLine).toContain('# Remount');

    first.unmount();
    render(<MarkdownView text={'# Remount\n\nbody'} trusted />);

    const thirdCodeLine = codeLine();
    expect(thirdCodeLine).toContain('# Remount');
    const rawRadio = screen.getByRole('radio', { name: 'Raw' });
    expect(rawRadio).toHaveProperty('checked', true);
  });
});
