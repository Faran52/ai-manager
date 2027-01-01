import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { MessageHeader } from './MessageHeader';

test('names the role and shows a readable clock with the full date behind it', () => {
  render(<MessageHeader roleKey="user" timestamp="2026-06-01T14:32:00Z" />);

  const userText = screen.getByText('User');
  expect(userText).toBeDefined();

  const time = document.querySelector('time');

  expect(time?.textContent).toMatch(/^\d{2}:\d{2}$/u);
  const attribute = time?.getAttribute('datetime');
  expect(attribute).toBe('2026-06-01T14:32:00Z');
  const titleAttribute = time?.getAttribute('title');
  expect(titleAttribute).toContain('2026');
});

test('omits the clock for a timestamp it cannot read', () => {
  render(<MessageHeader roleKey="user" timestamp="whenever" />);

  const userText = screen.getByText('User');
  expect(userText).toBeDefined();
  const timeElement = document.querySelector('time');
  expect(timeElement).toBeNull();
});

test('shows a given name in place of the bare role', () => {
  render(
    <MessageHeader
      roleKey="assistant"
      name="Claude Code"
      timestamp="whenever"
    />,
  );

  const claudeCodeText = screen.getByText('Claude Code');
  expect(claudeCodeText).toBeDefined();
  const assistantText = screen.queryByText('Assistant');
  expect(assistantText).toBeNull();
});

test('marks a sidechain turn as a branch', () => {
  render(
    <MessageHeader
      roleKey="assistant"
      timestamp="2026-06-01T14:32:00Z"
      sidechain
    />,
  );

  const branchText = screen.getByText('branch');
  expect(branchText).toBeDefined();
});

test('shortens the model and puts its usage in the title', () => {
  const usage = {
    inputTokens: 11,
    outputTokens: 22,
    cacheCreationTokens: 0,
    cacheReadTokens: 33,
  };

  render(
    <MessageHeader
      roleKey="assistant"
      agent="claude"
      timestamp="2026-06-01T14:32:00Z"
      model="openrouter/anthropic/claude-opus-5"
      usage={usage}
      costUsd={0.25}
    />,
  );

  const model = screen.getByText('claude-opus-5');
  const title = model.getAttribute('title') ?? '';

  expect(title).toContain('openrouter/anthropic/claude-opus-5');
  expect(title).toContain('11 in');
  expect(title).toContain('22 out');
  expect(title).toContain('33 cached');
  expect(title).toContain('$0.25');
});

test('titles a model with no usage by its own name alone', () => {
  render(
    <MessageHeader
      roleKey="assistant"
      agent="claude"
      timestamp="2026-06-01T14:32:00Z"
      model="opus"
    />,
  );

  const attribute = screen.getByText('opus').getAttribute('title');
  expect(attribute).toBe('opus');
});

test('leaves out a cost and cache that were never recorded', () => {
  const usage = {
    inputTokens: 1,
    outputTokens: 2,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
  };

  render(
    <MessageHeader
      roleKey="assistant"
      agent="claude"
      timestamp="2026-06-01T14:32:00Z"
      model="opus"
      usage={usage}
      costUsd={0}
    />,
  );

  const title = screen.getByText('opus').getAttribute('title') ?? '';

  expect(title).not.toContain('cached');
  expect(title).not.toContain('$');
});

test('marks the agent of a reply, and nothing on your own message', () => {
  const { rerender } = render(
    <MessageHeader
      roleKey="assistant"
      agent="claude"
      timestamp="whenever"
    />,
  );
  const dot = document.querySelector('[data-message-header] [data-provider-dot]');
  expect(dot?.getAttribute('data-agent')).toBe('claude');

  rerender(<MessageHeader roleKey="user" timestamp="whenever" />);

  const header = document.querySelector('[data-message-header]');
  expect(header).toBeNull();
});
