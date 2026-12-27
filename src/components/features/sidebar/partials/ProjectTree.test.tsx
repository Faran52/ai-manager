import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { initI18n } from '@i18n/index';

import { ProjectTree } from './ProjectTree';

import type { ProjectSummary } from '@services/history/historyService';
import type { ComponentProps } from 'react';

initI18n();

const PROJECT: ProjectSummary = {
  agent: 'claude',
  id: 'project',
  name: 'Workspace',
  actualPath: '/repo/workspace',
  sessionCount: 1,
  messageCount: 4,
  lastActivityMs: 4,
};

const base = {
  projects: [PROJECT],
  projectsStatus: 'ready',
  agentFilter: [],
  textFilter: '',
  dateFilter: 'all',
  order: 'newest',
  selectedProject: null,
  nowMs: 5,
  onSelectProject: () => {
    return undefined;
  },
  onOpenMenu: () => {
    return undefined;
  },
} satisfies ComponentProps<typeof ProjectTree>;

beforeEach(async () => {
  await initI18n().changeLanguage('en');
});

describe('ProjectTree', () => {
  test('renders loading and empty states', () => {
    const { rerender } = render(<ProjectTree {...base} projectsStatus="loading" />);

    const projectsLoading = document.querySelector('[data-projects-loading]');
    expect(projectsLoading).not.toBeNull();

    rerender(<ProjectTree {...base} projects={[]} />);

    const noProjectSelectedText = screen.getByText('No project selected');
    expect(noProjectSelectedText).toBeDefined();
  });

  test('selects the first provider from the card and exact providers from pills', async () => {
    const onSelectProject = vi.fn();
    const onOpenMenu = vi.fn();
    const codexProject: ProjectSummary = {
      ...PROJECT,
      agent: 'codex',
      id: 'codex-project',
      sessionCount: 2,
      lastActivityMs: 8,
    };
    const pathlessProject: ProjectSummary = {
      ...PROJECT,
      id: 'pathless-project',
      name: 'Sidecar',
      actualPath: undefined,
    };

    const projects = [
      PROJECT,
      codexProject,
      pathlessProject,
    ];

    render(
      <ProjectTree
        {...base}
        projects={projects}
        selectedProject={PROJECT}
        onSelectProject={onSelectProject}
        onOpenMenu={onOpenMenu}
      />,
    );

    const card = screen.getByRole('button', { name: 'Select a project: Workspace' });
    const claude = screen.getByRole('button', { name: 'Workspace, Claude Code, 1 session' });

    await userEvent.click(card);
    expect(onSelectProject).toHaveBeenLastCalledWith(codexProject);

    await userEvent.click(claude);
    expect(onSelectProject).toHaveBeenLastCalledWith(PROJECT);
    const attribute = claude.getAttribute('aria-pressed');
    expect(attribute).toBe('true');
    const sessionsText = screen.getByText('3 sessions');
    expect(sessionsText).toBeDefined();
    const sidecarText = screen.getByText('Sidecar');
    expect(sidecarText).toBeDefined();

    fireEvent.contextMenu(card);
    fireEvent.contextMenu(claude);
    expect(onOpenMenu).toHaveBeenNthCalledWith(1, expect.anything(), codexProject);
    expect(onOpenMenu).toHaveBeenNthCalledWith(2, expect.anything(), PROJECT);
  });

  test('adds a profile qualifier to the badge when the project carries one', () => {
    const personalProject: ProjectSummary = {
      ...PROJECT,
      id: 'personal-project',
      name: 'Side Project',
      actualPath: '/repo/side-project',
      profile: 'Personal',
    };

    const projects = [personalProject];

    render(
      <ProjectTree
        {...base}
        projects={projects}
        selectedProject={personalProject}
      />,
    );

    const sideProject = screen.getByRole('button', { name: 'Side Project, Claude Code Personal, 1 session' });
    expect(sideProject).toBeDefined();
  });

  test('shows the agents of the selected project only', () => {
    const { rerender } = render(<ProjectTree {...base} />);

    const projectProvider = document.querySelector('.project-provider');
    expect(projectProvider).toBeNull();

    rerender(<ProjectTree {...base} selectedProject={PROJECT} />);

    const projectProviders = document.querySelectorAll('.project-provider');
    expect(projectProviders).toHaveLength(1);
  });

  test('shows the empty state when navigation filters have no match', () => {
    render(<ProjectTree {...base} textFilter="missing" />);

    const noProjectSelectedText = screen.getByText('No project selected');
    expect(noProjectSelectedText).toBeDefined();
  });

  test('names the branch beside the agent that read a worktree', async () => {
    const onSelectProject = vi.fn();
    const worktree: ProjectSummary = {
      ...PROJECT,
      id: 'worktree',
      name: 'workspace-feature-x',
      actualPath: '/repo/workspace-feature-x',
      repoPath: '/repo/workspace',
      sessionCount: 2,
    };

    const projects = [PROJECT, worktree];

    render(
      <ProjectTree
        {...base}
        projects={projects}
        selectedProject={PROJECT}
        onSelectProject={onSelectProject}
      />,
    );

    const workspaceFeatureXText = screen.getByText('workspace-feature-x');
    expect(workspaceFeatureXText).toBeDefined();
    const claudeCodeButtons = screen.getAllByRole('button', { name: /Claude Code/u });
    expect(claudeCodeButtons).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', {
      name: /Claude Code · workspace-feature-x/u,
    }));

    expect(onSelectProject).toHaveBeenLastCalledWith(worktree);
  });
});
