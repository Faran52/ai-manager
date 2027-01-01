import { useTranslation } from 'react-i18next';

import { ContextMenu } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { agentBadgeLabel, agentOption } from '@config/agents';

import {
  type ProjectSummary,
  sessionLabel,
  type SessionSummary,
} from '@services/history/historyService';
import { copyTextToClipboard } from '@utils/browserFilesUtils';
import { browserPlatform } from '@utils/platformUtils';
import { resumeCommandOf } from '@utils/resumeCommandUtils';

import {
  CheckCircleIcon,
  CopyIcon,
  DocumentIcon,
  FolderIcon,
  FolderMissingIcon,
  type MenuRow,
  PencilIcon,
  PlayIcon,
  runMenuRow,
  TrashIcon,
} from '@ui/index';

import type {
  FC,
  MouseEvent,
  ReactNode,
} from 'react';
import type { ProjectDeletion } from '../utils/projectDeletionUtils';
import type { SessionRow } from '../utils/sessionThreadUtils';

interface ProjectMenuTarget {
  readonly kind: 'project';
  readonly project: ProjectSummary;
  readonly deletion: ProjectDeletion;
}

interface SessionMenuTarget {
  readonly kind: 'session';
  readonly row: SessionRow;
}

export type SidebarMenuTarget = ProjectMenuTarget | SessionMenuTarget;

export interface SidebarContextMenuProps {
  // Holds the rows a menu belongs to, each marked with `data-menu-row`.
  readonly children: ReactNode;
  // What the last row right clicked stands for.
  readonly target: SidebarMenuTarget | null;
  readonly onCopied: (label: string) => void;
  readonly onDeleteProject: (deletion: ProjectDeletion) => void;
  readonly onRenameSession: (session: SessionSummary) => void;
  readonly onSelectSession: (row: SessionRow) => void;
  readonly onDeleteSessions: (sessions: readonly SessionSummary[]) => void;
}

interface TargetMenu {
  readonly label: string;
  readonly title: string;
  readonly rows: readonly MenuRow[];
}

const styles = stylex.create({
  bare: {
    display: 'contents',
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
});

const NO_MENU: TargetMenu = {
  label: '',
  title: '',
  rows: [],
};

const REVEAL_LABELS = {
  mac: 'revealInFinder',
  windows: 'revealInExplorer',
  linux: 'revealInFiles',
} as const;

// Only a row has a menu; the space around the rows has nothing to act on.
const keepToRows = (event: MouseEvent): void => {
  const onRow = event.nativeEvent
    .composedPath()
    .some((node) => {
      return node instanceof Element && node.matches('[data-menu-row]');
    });

  if (!onRow) {
    event.preventDefault();
  }
};

export const SidebarContextMenu: FC<SidebarContextMenuProps> = ({
  children,
  target,
  onCopied,
  onDeleteProject,
  onRenameSession,
  onSelectSession,
  onDeleteSessions,
}) => {
  const { t } = useTranslation('sidebar');

  const copy = async (value: string, announcement: string): Promise<void> => {
    const copied = await copyTextToClipboard(value);

    if (copied) {
      onCopied(t(announcement));
    }
  };

  const projectMenu = ({ project, deletion }: ProjectMenuTarget): TargetMenu => {
    const { actualPath } = project;

    const menu: TargetMenu = {
      label: t('projectActions'),
      title: project.name,
      rows: [
        ...(actualPath == null
          ? []
          : [{
              value: 'copy-path',
              label: t('copyProjectPath'),
              icon: <FolderIcon {...stylex.props(styles.icon)} />,
              run: () => {
                void copy(actualPath, 'projectPathCopied');
              },
            }]),
        {
          value: 'copy-id',
          label: t('copyProjectId'),
          icon: <CopyIcon {...stylex.props(styles.icon)} />,
          run: () => {
            void copy(project.id, 'projectIdCopied');
          },
        },
        ...(actualPath == null
          ? []
          : [{
              value: 'reveal',
              label: t(REVEAL_LABELS[browserPlatform()]),
              icon: <FolderIcon {...stylex.props(styles.icon)} />,
              run: () => {
                void window.bindings.revealInFolder(actualPath);
              },
            }]),
        {
          value: 'delete',
          label: t('deleteProjectHistory'),
          icon: <FolderMissingIcon {...stylex.props(styles.icon)} />,
          intent: 'destructive',
          run: () => {
            onDeleteProject(deletion);
          },
        },
      ],
    };
    return menu;
  };

  const sessionMenu = (row: SessionRow): TargetMenu => {
    const { session } = row;
    const { canRename } = agentOption(session.agent);
    const resumeCommand = resumeCommandOf(session);

    const menu: TargetMenu = {
      label: t('sessionActions'),
      title: sessionLabel(session),
      rows: [
        {
          value: 'select',
          label: t('select'),
          icon: <CheckCircleIcon {...stylex.props(styles.icon)} />,
          run: () => {
            onSelectSession(row);
          },
        },
        {
          value: 'copy-id',
          label: t('copySessionId'),
          icon: <CopyIcon {...stylex.props(styles.icon)} />,
          run: () => {
            void copy(session.actualSessionId, 'sessionIdCopied');
          },
        },
        ...(resumeCommand == null
          ? []
          : [{
              value: 'copy-resume',
              label: t('copyResumeCommand'),
              icon: <PlayIcon {...stylex.props(styles.icon)} />,
              run: () => {
                void copy(resumeCommand, 'resumeCommandCopied');
              },
            }]),
        {
          value: 'copy-path',
          label: t('copySessionPath'),
          icon: <DocumentIcon {...stylex.props(styles.icon)} />,
          run: () => {
            void copy(session.filePath, 'sessionPathCopied');
          },
        },
        ...(canRename
          ? [{
              value: 'rename',
              label: t('renameSessionIn', { agent: agentBadgeLabel(session.agent, session.profile) }),
              icon: <PencilIcon {...stylex.props(styles.icon)} />,
              run: () => {
                onRenameSession(session);
              },
            }]
          : []),
        {
          value: 'delete',
          label: t('deleteSession'),
          icon: <TrashIcon {...stylex.props(styles.icon)} />,
          intent: 'destructive',
          run: () => {
            onDeleteSessions(row.sessions);
          },
        },
      ],
    };
    return menu;
  };

  const menuFor = (chosen: SidebarMenuTarget): TargetMenu => {
    return chosen.kind === 'project' ? projectMenu(chosen) : sessionMenu(chosen.row);
  };

  const {
    label,
    title,
    rows,
  } = target == null ? NO_MENU : menuFor(target);

  // The heading of the menu says which row it belongs to.
  const items = rows
    .map((row) => {
      const item: MenuRow = {
        ...row,
        group: title,
      };
      return item;
    });

  return (
    <ContextMenu
      {...stylex.props(styles.bare)}
      label={label}
      items={items}
      onSelect={(value) => {
        runMenuRow(items, value);
      }}
    >
      <div {...stylex.props(styles.bare)} onContextMenu={keepToRows}>{children}</div>
    </ContextMenu>
  );
};
