import {
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { AllProjectsCard, type AllProjectsCardProps } from './AllProjectsCard';

import type { ProjectSummary } from '@services/history/historyService';

const PROJECTS: readonly ProjectSummary[] = [
  {
    agent: 'claude',
    id: 'a',
    name: 'alpha',
    actualPath: '/repo/alpha',
    sessionCount: 19,
    messageCount: 40,
    lastActivityMs: 0,
  },
  {
    agent: 'codex',
    id: 'b',
    name: 'beta',
    actualPath: '/repo/beta',
    sessionCount: 13,
    messageCount: 20,
    lastActivityMs: 0,
  },
  {
    agent: 'claude',
    id: 'c',
    name: 'gamma',
    actualPath: '/repo/gamma',
    sessionCount: 3,
    messageCount: 5,
    lastActivityMs: 0,
  },
];

const renderCard = (props: Partial<AllProjectsCardProps> = {}): AllProjectsCardProps => {
  const merged: AllProjectsCardProps = {
    projects: PROJECTS,
    selected: false,
    onSelect: vi.fn(),
    selectedScope: null,
    onSelectAgent: vi.fn(),
    ...props,
  };

  render(<AllProjectsCard {...merged} />);

  return merged;
};

describe('AllProjectsCard', () => {
  test('counts every session', () => {
    renderCard();

    const sessionsText = screen.getByText('35 chats');
    expect(sessionsText).toBeDefined();
  });

  test('tallies each agent across all of them, heaviest first', () => {
    renderCard({ selected: true });

    const agents = screen.getAllByText(/Claude Code|Codex CLI/u);

    expect(agents[0]?.textContent).toContain('Claude Code');
    const text = screen.getByText('22');
    expect(text).toBeDefined();
    const secondText = screen.getByText('13');
    expect(secondText).toBeDefined();
  });

  test('opens on its agents while it is the scope in view, and folds on a second press', async () => {
    const { onSelect } = renderCard({ selected: true });
    const row = screen.getByRole('button', { name: /^All projects/u });
    const opened = row.getAttribute('aria-expanded');
    expect(opened).toBe('true');

    await userEvent.click(row);

    await waitFor(() => {
      const folded = row.getAttribute('aria-expanded');
      expect(folded).toBe('false');
    });

    expect(onSelect).not.toHaveBeenCalled();

    await userEvent.click(row);

    await waitFor(() => {
      const again = row.getAttribute('aria-expanded');
      expect(again).toBe('true');
    });
  });

  test('widens back to every agent while one is chosen, and stays open', async () => {
    const { onSelect } = renderCard({
      selected: true,
      selectedScope: { agent: 'codex' },
    });
    const row = screen.getByRole('button', { name: /^All projects/u });

    await userEvent.click(row);

    expect(onSelect).toHaveBeenCalledTimes(1);
    const expanded = row.getAttribute('aria-expanded');
    expect(expanded).toBe('true');
  });

  test('asks for every project when pressed', async () => {
    const { onSelect } = renderCard();

    await userEvent.click(screen.getByRole('button', { name: /^All projects/u }));

    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  test('selects an agent to scope the report to when its tally is clicked', async () => {
    const { onSelectAgent } = renderCard({
      selected: true,
      selectedScope: { agent: 'codex' },
    });

    const codexCliButton = screen.getByRole('button', {
      name: /Codex CLI/u,
      pressed: true,
    });
    expect(codexCliButton).toBeDefined();

    const claudeCodeButton = screen.getByRole('button', {
      name: /Claude Code/u,
      pressed: false,
    });
    expect(claudeCodeButton).toBeDefined();

    await userEvent.click(screen.getByRole('button', { name: /Claude Code/u }));

    expect(onSelectAgent).toHaveBeenCalledWith('claude', undefined);
  });

  test('says nothing about agents before any project has loaded', () => {
    renderCard({ projects: [] });

    const claudeCodeText = screen.queryByText('Claude Code');
    expect(claudeCodeText).toBeNull();
  });

  test('does not open for a single agent, where there is nothing to choose', () => {
    renderCard({
      projects: PROJECTS.slice(0, 1),
      selected: true,
    });

    const card = screen.getByRole('button', { name: /^All projects/u });
    const expandable = card.getAttribute('aria-expanded');
    expect(expandable).toBeNull();
    const agents = screen.queryByRole('button', { name: /Claude Code/u });
    expect(agents).toBeNull();
  });

  test('tallies a same-agent sibling profile as its own chip, not folded into the default', async () => {
    const projects: readonly ProjectSummary[] = [
      ...PROJECTS,
      {
        agent: 'claude',
        profile: 'Personal',
        id: 'd',
        name: 'delta',
        actualPath: '/repo/delta',
        sessionCount: 5,
        messageCount: 9,
        lastActivityMs: 0,
      },
    ];
    const { onSelectAgent } = renderCard({
      projects,
      selected: true,
      selectedScope: {
        agent: 'claude',
        profile: 'Personal',
      },
    });

    const claudeCodeButton = screen.getByRole('button', {
      name: /^Claude Code,/u,
      pressed: false,
    });
    expect(claudeCodeButton).toBeDefined();

    const claudeCodePersonalButton = screen.getByRole('button', {
      name: /^Claude Code Personal,/u,
      pressed: true,
    });
    expect(claudeCodePersonalButton).toBeDefined();

    const text = screen.getByText('5');
    expect(text).toBeDefined();

    await userEvent.click(screen.getByRole('button', { name: /^Claude Code,/u }));

    expect(onSelectAgent).toHaveBeenCalledWith('claude', undefined);
  });
});
