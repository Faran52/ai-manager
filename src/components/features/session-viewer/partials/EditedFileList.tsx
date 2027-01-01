import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Disclosure } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { formatTimeAgo } from '@utils/formatUtils';

import { CompareIcon, DocumentIcon } from '@ui/index';

import { splitPath } from '../utils/sessionEditsUtils';

import { FileDiffPanel } from './FileDiffPanel';

import type { EditedFile, FileEdit } from '@services/edits/editsService';

export interface EditedFileListProps {
  readonly files: readonly EditedFile[];
  readonly projectPath: string | undefined;
  readonly nowMs: number;
  /*
   * Absent inside a session's own edits panel: the row would jump to the session
   * already on screen, so it is plain there rather than a control that does nothing.
   */
  readonly onOpenEdit?: ((edit: FileEdit) => void)
    | undefined;
}

const styles = stylex.create({
  files: {
    gap: '1px',
    display: 'grid',
  },
  file: {
    borderRadius: radii.md,
    minWidth: 0,
  },
  icon: {
    height: '0.875rem',
    width: '0.875rem',
  },
  document: {
    flexShrink: 0,
    color: colors.faint,
  },
  path: {
    display: 'grid',
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
  foreignLine: {
    overflow: 'hidden',
    textAlign: '-webkit-match-parent',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  name: {
    color: colors.foreground,
    fontFamily: fonts.mono,
    fontSize: textSizes.body,
  },
  directory: {
    color: colors.dim,
    fontFamily: fonts.mono,
    fontSize: textSizes.figure,
  },
  edits: {
    gap: '0.125rem',
    paddingBlock: '0.5rem',
    paddingInline: '0.75rem',
    borderTopColor: colors.border,
    borderTopStyle: 'solid',
    borderTopWidth: '1px',
    display: 'grid',
  },
  edit: {
    gap: '0.25rem',
    alignItems: 'center',
    display: 'flex',
    minWidth: 0,
  },
  session: {
    gap: '0.5rem',
    borderRadius: radii.md,
    flexBasis: '0%',
    flexGrow: 1,
    paddingBlock: '0.25rem',
    paddingInline: '0.5rem',
    alignItems: 'center',
    display: 'flex',
    textAlign: 'start',
    minWidth: 0,
  },
  openable: {
    backgroundColor: {
      'default': null,
      ':hover': { 'default': null, '@media (hover: hover)': colors.accent },
    },
  },
  fact: {
    flexShrink: 0,
    color: colors.mutedForeground,
    fontSize: textSizes.figure,
  },
  kind: {
    fontFamily: fonts.mono,
  },
  title: {
    flexBasis: '0%',
    flexGrow: 1,
    color: colors.foreground,
    fontSize: '0.75rem',
    lineHeight: '1rem',
    minWidth: 0,
  },
  compare: {
    padding: '0.25rem',
    borderRadius: radii.md,
    flexShrink: 0,
    backgroundColor: {
      'default': null,
      ':hover': { 'default': null, '@media (hover: hover)': colors.accent },
    },
    color: {
      'default': colors.mutedForeground,
      ':hover': { 'default': null, '@media (hover: hover)': colors.foreground },
    },
  },
  comparing: {
    color: {
      'default': colors.primary,
      ':hover': { 'default': null, '@media (hover: hover)': colors.foreground },
    },
  },
  diff: {
    paddingBlock: '0.5rem',
    paddingInline: '0.75rem',
    borderTopColor: colors.border,
    borderTopStyle: 'solid',
    borderTopWidth: '1px',
  },
});

export const EditedFileList: FC<EditedFileListProps> = ({
  files,
  projectPath,
  nowMs,
  onOpenEdit,
}) => {
  const { t } = useTranslation('session');
  const [openPath, setOpenPath] = useState<string>();
  const [diffSession, setDiffSession] = useState<string>();

  return (
    <ul {...stylex.props(styles.files)} data-edited-files>
      {files
        .map((file) => {
          const open = file.path === openPath;
          const { name, directory } = splitPath(file.path, projectPath);

          return (
            <li key={file.path} {...stylex.props(styles.file)}>
              <Disclosure
                lazy
                size="sm"
                open={open}
                onOpenChange={(next) => {
                  setDiffSession(undefined);
                  setOpenPath(next ? file.path : undefined);
                }}
                summary={(
                  <>
                    <DocumentIcon {...stylex.props(styles.icon, styles.document)} />
                    <span {...stylex.props(styles.path)} title={file.path}>
                      <span
                        dir="auto"
                        {...stylex.props(styles.foreignLine, styles.name)}
                      >
                        {name}
                      </span>
                      {directory !== '' && (
                        <span
                          dir="auto"
                          {...stylex.props(styles.foreignLine, styles.directory)}
                        >
                          {directory}
                        </span>
                      )}
                    </span>
                  </>
                )}
                meta={(
                  <>
                    <span>
                      {t('editCount', { count: file.edits + file.writes })}
                    </span>
                    {' · '}
                    <span>{formatTimeAgo(file.lastEditedMs, nowMs)}</span>
                  </>
                )}
              >
                <ul {...stylex.props(styles.edits)}>
                  {file.recent
                    .map((edit) => {
                      return (
                        <li
                          key={`${edit.sessionId}-${String(edit.timestampMs)}`}
                          {...stylex.props(styles.edit)}
                        >
                          <button
                            type="button"
                            disabled={onOpenEdit == null}
                            onClick={() => {
                              onOpenEdit?.(edit);
                            }}
                            {...stylex.props(styles.session, onOpenEdit != null && styles.openable)}
                          >
                            <span {...stylex.props(styles.fact, styles.kind)}>
                              {t(edit.kind === 'write' ? 'written' : 'edited')}
                            </span>
                            <span
                              dir="auto"
                              {...stylex.props(styles.foreignLine, styles.title)}
                            >
                              {edit.sessionTitle}
                            </span>
                            <span {...stylex.props(styles.fact)}>
                              {formatTimeAgo(edit.timestampMs, nowMs)}
                            </span>
                          </button>
                          <button
                            type="button"
                            aria-label={t('showDiff')}
                            aria-pressed={diffSession === edit.sessionId}
                            data-show-diff={edit.sessionId}
                            onClick={() => {
                              setDiffSession(diffSession === edit.sessionId
                                ? undefined
                                : edit.sessionId);
                            }}
                            {...stylex.props(styles.compare, diffSession === edit.sessionId && styles.comparing)}
                          >
                            <CompareIcon {...stylex.props(styles.icon)} />
                          </button>
                        </li>
                      );
                    })}
                </ul>
              </Disclosure>
              {/* Outside the row's collapse: the diff loads a spinner first and
                then a tall PatchView, and a height-animated parent would clip
                the growth. */}
              {open && diffSession != null && (
                <div {...stylex.props(styles.diff)}>
                  <FileDiffPanel sessionId={diffSession} path={file.path} />
                </div>
              )}
            </li>
          );
        })}
    </ul>
  );
};
