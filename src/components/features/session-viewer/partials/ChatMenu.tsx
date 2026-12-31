import { useTranslation } from 'react-i18next';

import { Menu } from '@burni-ui/react';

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
            icon: <PencilIcon className="size-3.5" />,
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
            icon: <PlayIcon className="size-3.5" />,
            run: () => {
              output.copyText(resumeCommand, t('resumeCommandCopied', { ns: 'sidebar' }));
            },
          }]),
      {
        value: 'delete',
        label: t('deleteChat'),
        icon: <TrashIcon className="size-3.5" />,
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
      icon: <CopyIcon className="size-3.5" />,
      run: output.copyMarkdown,
    },
    {
      value: 'export',
      label: t('exportAction'),
      icon: <ExportIcon className="size-3.5" />,
      items: [
        {
          value: 'markdown',
          label: t('exportMarkdown'),
          icon: <DocumentIcon className="size-3.5" />,
          run: () => {
            output.save('markdown');
          },
        },
        {
          value: 'html',
          label: t('exportHtml'),
          icon: <CodeIcon className="size-3.5" />,
          run: () => {
            output.save('html');
          },
        },
        {
          value: 'json',
          label: t('exportJson'),
          icon: <ListIndentIcon className="size-3.5" />,
          run: () => {
            output.save('json');
          },
        },
      ],
    },
    ...(session == null ? [] : rowsFor(session)),
  ];

  return (
    <div className="shrink-0" data-chat-menu>
      <Menu
        align="end"
        variant="ghost"
        label={t('chatActions')}
        trigger={<EllipsisIcon className="size-3.5" />}
        items={rows}
        onSelect={(value) => {
          runMenuRow(rows, value);
        }}
      />
    </div>
  );
};
