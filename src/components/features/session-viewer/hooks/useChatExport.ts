import { useTranslation } from 'react-i18next';

import { useToast } from '@burni-ui/react';

import {
  entriesToHtml,
  entriesToJson,
  entriesToMarkdown,
  type ExportMeta,
} from '@services/export/exportService';
import { copyTextToClipboard, saveTextFile } from '@utils/browserFilesUtils';

import { useMutationRunner } from '@ui/index';

import { readWholeSession, type WholeSessionRequest } from '../../history-data';
import { slugOf } from '../utils/slugUtils';

export type ChatFormat = 'markdown' | 'html' | 'json';

export interface ChatExportSource {
  readonly chat: WholeSessionRequest;
  readonly project: string;
  readonly title: string;
}

export interface ChatExport {
  readonly copyMarkdown: () => void;
  readonly copyText: (text: string, announcement: string) => void;
  readonly save: (format: ChatFormat) => void;
}

const FORMATS = {
  markdown: {
    extension: 'md',
    mime: 'text/markdown',
    write: entriesToMarkdown,
  },
  html: {
    extension: 'html',
    mime: 'text/html',
    write: entriesToHtml,
  },
  json: {
    extension: 'json',
    mime: 'application/json',
    write: (_meta: ExportMeta, entries: Parameters<typeof entriesToJson>[0]) => {
      return entriesToJson(entries);
    },
  },
};

// Reads the chat again rather than taking what is on screen, which is only the pages loaded so far.
export const useChatExport = ({
  chat,
  project,
  title,
}: ChatExportSource): ChatExport => {
  const { t } = useTranslation('session');
  const { push } = useToast();
  const mutation = useMutationRunner((message) => {
    push({
      text: message,
      tone: 'error',
    });
  });

  const written = async (format: ChatFormat): Promise<string> => {
    const entries = await readWholeSession(chat);
    const meta: ExportMeta = {
      title,
      project,
      exportedAtMs: Date.now(),
    };
    return FORMATS[format].write(meta, entries);
  };

  const copy = async (text: string, announcement: string): Promise<void> => {
    const copied = await copyTextToClipboard(text);

    if (copied) {
      push({ text: announcement });
    }
    else {
      push({
        text: t('copyFailed'),
        tone: 'error',
      });
    }
  };

  const chatExport: ChatExport = {
    copyMarkdown: () => {
      void mutation
        .run(async () => {
          const markdown = await written('markdown');
          await copy(markdown, t('copiedMarkdown'));
        });
    },
    copyText: (text, announcement) => {
      void copy(text, announcement);
    },
    save: (format) => {
      void mutation
        .run(async () => {
          const text = await written(format);
          const { extension, mime } = FORMATS[format];
          saveTextFile(`${slugOf(title)}.${extension}`, text, mime);
        });
    },
  };
  return chatExport;
};
