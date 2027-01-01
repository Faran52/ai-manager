import { useTranslation } from 'react-i18next';

import { Menu } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { agentOption } from '@config/agents';

import { resumeCommandOf } from '@utils/resumeCommandUtils';

import {
  CodeIcon,
  CopyIcon,
  DocumentIcon,
  EllipsisIcon,
  ExportIcon,
  ListIndentIcon,
  type MenuRow,
  PencilIcon,
  PlayIcon,
  runMenuRow,
  TrashIcon,
} from '@ui/index';

import { type ChatExportSource, useChatExport } from '../hooks/useChatExport';

import type { SessionSummary } from '@services/history/historyService';
import type { FC } from 'react';

export interface ChatMenuProps extends ChatExportSource {
  // Null while the chat's own list is still being read, or once it is gone from it.
  readonly session: SessionSummary | null;
  readonly onRename: (session: SessionSummary) => void;
  readonly onDelete: (session: SessionSummary) => void;
}

const styles = stylex.create({
  menu: {
    flexShrink: 0,
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
});

export const ChatMenu: FC<ChatMenuProps> = ({
  chat,
  project,
  title,
  session,
  onRename,
  onDelete,
}) => {
  const { t } = useTranslation('session');
  const output = useChatExport({
    chat,
    project,
    title,
  });

  const rowsFor = (target: SessionSummary): readonly MenuRow[] => {
    const resumeCommand = resumeCommandOf(target);
    const own: readonly MenuRow[] = [
      ...(agentOption(target.agent).canRename
        ? [{
            value: 'rename',
            label: t('renameChat'),
            icon: <PencilIcon {...stylex.props(styles.icon)} />,
            run: () => {
              onRename(target);
            },
          }]
        : []),
      ...(resumeCommand == null
        ? []
        : [{
            value: 'copy-resume',
            label: t('copyResumeCommand', { ns: 'sidebar' }),
            icon: <PlayIcon {...stylex.props(styles.icon)} />,
            run: () => {
              output.copyText(resumeCommand, t('resumeCommandCopied', { ns: 'sidebar' }));
            },
          }]),
      {
        value: 'delete',
        label: t('deleteChat'),
        icon: <TrashIcon {...stylex.props(styles.icon)} />,
        intent: 'destructive',
        run: () => {
          onDelete(target);
        },
      },
    ];
    return own;
  };

  const rows: readonly MenuRow[] = [
    {
      value: 'copy-markdown',
      label: t('copyMarkdown'),
      icon: <CopyIcon {...stylex.props(styles.icon)} />,
      run: output.copyMarkdown,
    },
    {
      value: 'export',
      label: t('exportAction'),
      icon: <ExportIcon {...stylex.props(styles.icon)} />,
      items: [
        {
          value: 'markdown',
          label: t('exportMarkdown'),
          icon: <DocumentIcon {...stylex.props(styles.icon)} />,
          run: () => {
            output.save('markdown');
          },
        },
        {
          value: 'html',
          label: t('exportHtml'),
          icon: <CodeIcon {...stylex.props(styles.icon)} />,
          run: () => {
            output.save('html');
          },
        },
        {
          value: 'json',
          label: t('exportJson'),
          icon: <ListIndentIcon {...stylex.props(styles.icon)} />,
          run: () => {
            output.save('json');
          },
        },
      ],
    },
    ...(session == null ? [] : rowsFor(session)),
  ];

  return (
    <div {...stylex.props(styles.menu)} data-chat-menu>
      <Menu
        align="end"
        variant="ghost"
        label={t('chatActions')}
        trigger={<EllipsisIcon {...stylex.props(styles.icon)} />}
        items={rows}
        onSelect={(value) => {
          runMenuRow(rows, value);
        }}
      />
    </div>
  );
};
