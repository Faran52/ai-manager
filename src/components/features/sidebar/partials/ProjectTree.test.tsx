import {
  fireEvent,
  render,
  screen,
  waitFor,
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
  onDelete: () => {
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

    const card = screen.getByRole('button', { name: /^Workspace.*selected/u });

    await userEvent.click(card);
    expect(onSelectProject).not.toHaveBeenCalled();

    await waitFor(() => {
      const folded = card.getAttribute('aria-expanded');
      expect(folded).toBe('false');
    });

    await userEvent.click(card);

    await waitFor(() => {
      const opened = card.getAttribute('aria-expanded');
      expect(opened).toBe('true');
    });

    const claude = screen.getByRole('button', { name: 'Workspace, Claude Code, 1 chat' });
    await userEvent.click(claude);
    expect(onSelectProject).toHaveBeenLastCalledWith(PROJECT);
    const attribute = claude.getAttribute('aria-pressed');
    expect(attribute).toBe('true');
    const sessionsText = screen.getByText('3 chats');
    expect(sessionsText).toBeDefined();
    const whole = {
      name: 'Workspace',
      path: '/repo/workspace',
      projects: [codexProject, PROJECT],
      everything: true,
    };
    const part = {
      ...whole,
      projects: [PROJECT],
      everything: false,
    };
    const sidecarText = screen.getByText('Sidecar');
    expect(sidecarText).toBeDefined();

    fireEvent.contextMenu(card);
    fireEvent.contextMenu(claude);
    expect(onOpenMenu).toHaveBeenNthCalledWith(1, expect.anything(), codexProject, whole);
    expect(onOpenMenu).toHaveBeenNthCalledWith(2, expect.anything(), PROJECT, part);
  });

  test('adds a profile qualifier to the badge when the project carries one', () => {
    const personalProject: ProjectSummary = {
      ...PROJECT,
      id: 'personal-project',
      name: 'Side Project',
      actualPath: '/repo/side-project',
      profile: 'Personal',
    };
    const codexProject: ProjectSummary = {
      ...personalProject,
      agent: 'codex',
      id: 'codex-project',
      profile: undefined,
    };

    const projects = [personalProject, codexProject];

    render(
      <ProjectTree
        {...base}
        projects={projects}
        selectedProject={personalProject}
      />,
    );

    const sideProject = screen.getByRole('button', { name: 'Side Project, Claude Code Personal, 1 chat' });
    expect(sideProject).toBeDefined();
  });

  test('selects a project on the first press, and tells two of one name apart by their folders', async () => {
    const onSelectProject = vi.fn();
    const twin: ProjectSummary = {
      ...PROJECT,
      id: 'twin',
      actualPath: '/elsewhere/workspace',
    };
    const both = [PROJECT, twin];

    render(
      <ProjectTree
        {...base}
        projects={both}
        onSelectProject={onSelectProject}
      />,
    );

    const folder = screen.getByText('/elsewhere/workspace');
    expect(folder).toBeDefined();

    await userEvent.click(folder);
    expect(onSelectProject).toHaveBeenCalledWith(twin);
  });

  test('says which project is the one in view', () => {
    const other: ProjectSummary = {
      ...PROJECT,
      id: 'other',
      name: 'Other',
      actualPath: '/repo/other',
    };
    const both = [PROJECT, other];

    render(
      <ProjectTree
        {...base}
        projects={both}
        selectedProject={PROJECT}
      />,
    );

    const inView = screen.getByRole('button', { name: /^Workspace ?selected/u });
    expect(inView).toBeDefined();
    const rest = screen.getByRole('button', { name: /^Other/u });
    expect(rest.textContent).not.toContain('selected');
  });

  test('lists the agents of the selected project, a single one included', async () => {
    const codexProject: ProjectSummary = {
      ...PROJECT,
      agent: 'codex',
      id: 'codex-project',
    };
    const both = [PROJECT, codexProject];
    const { rerender } = render(<ProjectTree {...base} projects={both} />);

    const idle = document.querySelector('[data-project-navigator] [data-open]');
    expect(idle).toBeNull();

    rerender(
      <ProjectTree
        {...base}
        projects={both}
        selectedProject={PROJECT}
      />,
    );

    await waitFor(() => {
      const agents = document.querySelectorAll('[data-project-navigator] [data-open] button[aria-pressed]');
      expect(agents).toHaveLength(2);
    });

    const chosen = screen.getByRole('button', {
      name: /Workspace, Claude Code/u,
      pressed: true,
    });
    expect(chosen).toBeDefined();
    const other = screen.getByRole('button', {
      name: /Workspace, Codex CLI/u,
      pressed: false,
    });
    expect(other).toBeDefined();

    rerender(<ProjectTree {...base} selectedProject={PROJECT} />);

    await waitFor(() => {
      const single = document.querySelectorAll('[data-project-navigator] [data-open] button[aria-pressed]');
      expect(single).toHaveLength(1);
    });
  });

  test('the bin asks about every agent shown, and says when a filter hides some', async () => {
    const onDelete = vi.fn();
    const codexProject: ProjectSummary = {
      ...PROJECT,
      agent: 'codex',
      id: 'codex-project',
    };
    const both = [PROJECT, codexProject];
    const { rerender } = render(
      <ProjectTree
        {...base}
        projects={both}
        onDelete={onDelete}
      />,
    );
    const codexOnly = ['codex'] as const;
    const bin = screen.getByRole('button', { name: 'Delete the chats of Workspace' });

    await userEvent.click(bin);

    expect(onDelete).toHaveBeenLastCalledWith(expect.objectContaining({
      projects: both,
      everything: true,
    }));

    rerender(
      <ProjectTree
        {...base}
        projects={both}
        agentFilter={codexOnly}
        onDelete={onDelete}
      />,
    );

    await userEvent.click(bin);

    expect(onDelete).toHaveBeenLastCalledWith(expect.objectContaining({
      projects: [codexProject],
      everything: false,
    }));
  });

  test('says that the filters match nothing when there are projects', () => {
    render(<ProjectTree {...base} textFilter="missing" />);

    const nothing = screen.getByText('No projects match');
    expect(nothing).toBeDefined();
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
