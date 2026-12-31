import { useTranslation } from 'react-i18next';

import { Menu } from '@burni-ui/react';
import {
  FileCode,
  FileJson,
  FileText,
  MoreHorizontal,
} from 'lucide-react';

import {
  entriesToHtml,
  entriesToJson,
  entriesToMarkdown,
  type ExportMeta,
} from '@services/export/exportService';
import { saveTextFile } from '@utils/browserFilesUtils';

import { slugOf } from '../utils/slugUtils';

import type { HistoryEntry } from '@services/history/historyService';
import type { FC } from 'react';

export interface ExportMenuProps {
  readonly entries: readonly HistoryEntry[];
  readonly project: string;
  readonly title: string;
}

/*
 * The command bar's overflow: the transcript exports that are not the one-click
 * copy sitting promoted beside it. A downloaded file per format.
 */
export const ExportMenu: FC<ExportMenuProps> = ({
  entries,
  project,
  title,
}) => {
  const { t } = useTranslation('session');

  // Both writers take the same header, so the meta is built once per action.
  const meta = (): ExportMeta => {
    const exportMeta: ExportMeta = {
      title,
      project,
      exportedAtMs: Date.now(),
    };
    return exportMeta;
  };

  const formats = [
    {
      value: 'markdown',
      label: t('exportMarkdown'),
      icon: <FileText className="size-3.5" />,
      save: () => {
        const exportMeta = meta();
        saveTextFile(`${slugOf(title)}.md`, entriesToMarkdown(exportMeta, entries), 'text/markdown');
      },
    },
    {
      value: 'html',
      label: t('exportHtml'),
      icon: <FileCode className="size-3.5" />,
      save: () => {
        const exportMeta = meta();
        saveTextFile(`${slugOf(title)}.html`, entriesToHtml(exportMeta, entries), 'text/html');
      },
    },
    {
      value: 'json',
      label: t('exportJson'),
      icon: <FileJson className="size-3.5" />,
      save: () => {
        saveTextFile(`${slugOf(title)}.json`, entriesToJson(entries), 'application/json');
      },
    },
  ];

  return (
    <div data-export-menu>
      <Menu
        align="end"
        size="sm"
        variant="ghost"
        label={t('export')}
        trigger={<MoreHorizontal className="size-3.5" />}
        items={formats}
        onSelect={(value) => {
          formats
            .filter((format) => {
              return format.value === value;
            })
            .forEach((format) => {
              format.save();
            });
        }}
      />
    </div>
  );
};
