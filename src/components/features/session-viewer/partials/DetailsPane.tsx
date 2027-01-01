import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  ResizeHandle,
  Tabs,
  TabsPanel,
} from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import { AnimatePresence, motion } from 'motion/react';

import { drawerTransition } from '@ui/index';

import { DETAILS_WIDTH } from '../hooks/useDetailsPane';

import { ChatAgents } from './ChatAgents';
import { ChatFiles } from './ChatFiles';
import { ChatOutline } from './ChatOutline';

import type { AgentId } from '@config/agents';
import type { EditedFile, FileEdit } from '@services/edits/editsService';
import type { HistoryEntry } from '@services/history/historyService';
import type { AsyncStatus } from '../../history-data';
import type { MessageFilters } from '../utils/messageFilterUtils';

export interface DetailsPaneProps {
  readonly open: boolean;
  readonly width: number;
  readonly agent: AgentId;
  readonly profile?: string | undefined;
  readonly entries: readonly HistoryEntry[];
  readonly filters: MessageFilters;
  readonly includeSidechain: boolean;
  readonly editedFiles: readonly EditedFile[];
  readonly editsStatus: AsyncStatus;
  readonly editsError?: string | undefined;
  readonly projectPath: string | undefined;
  readonly nowMs: number;
  readonly onResize: (width: number) => void;
  readonly onNavigate: (index: number) => void;
  readonly onOpenEdit: ((edit: FileEdit) => void)
    | undefined;
  readonly onToggleSidechain: (() => void)
    | undefined;
}

const styles = stylex.create({
  pane: {
    display: 'flex',
    flexShrink: 0,
    height: '100%',
    overflow: 'hidden',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    paddingInline: '0.75rem',
    paddingTop: '0.75rem',
    height: '100%',
  },
  sized: (width: string) => ({
    width,
  }),
  tabs: {
    flexGrow: 1,
    flexBasis: '0%',
    minHeight: 0,
  },
  panel: {
    display: {
      'default': null,
      ':not([hidden])': 'flex',
    },
    flexDirection: 'column',
    flexGrow: 1,
    flexBasis: '0%',
    minHeight: 0,
  },
});

// The resize handle's own width, added so the slide-in reveals the panel flush.
const HANDLE_WIDTH = 9;

const CLOSED = {
  width: 0,
  opacity: 0,
};

// What the chat holds, beside it: its messages, the files it changed, the agents it started.
export const DetailsPane: FC<DetailsPaneProps> = ({
  open,
  width,
  agent,
  profile,
  entries,
  filters,
  includeSidechain,
  editedFiles,
  editsStatus,
  editsError,
  projectPath,
  nowMs,
  onResize,
  onNavigate,
  onOpenEdit,
  onToggleSidechain,
}) => {
  const { t } = useTranslation('session');
  const [tab, setTab] = useState('outline');

  const tabs = [
    {
      value: 'outline',
      label: t('outline'),
    },
    {
      value: 'files',
      label: t('files'),
    },
    {
      value: 'agents',
      label: t('agents'),
    },
  ];
  const opened = {
    width: width + HANDLE_WIDTH,
    opacity: 1,
  };
  const sized = styles.sized(`${String(width)}px`);

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="details"
          {...stylex.props(styles.pane)}
          initial={CLOSED}
          animate={opened}
          exit={CLOSED}
          transition={drawerTransition}
          data-details-pane
        >
          <ResizeHandle
            label={t('resizeDetails')}
            size={width}
            minSize={DETAILS_WIDTH.min}
            maxSize={DETAILS_WIDTH.max}
            side="end"
            keyboardResizeBy={24}
            onResize={onResize}
          />
          <aside
            {...stylex.props(styles.content, sized)}
            aria-label={t('details')}
          >
            <Tabs
              items={tabs}
              value={tab}
              onValueChange={setTab}
              label={t('details')}
              {...stylex.props(styles.tabs)}
            >
              <TabsPanel value="outline" {...stylex.props(styles.panel)}>
                <ChatOutline
                  entries={entries}
                  agent={agent}
                  profile={profile}
                  filters={filters}
                  onNavigate={onNavigate}
                />
              </TabsPanel>
              <TabsPanel value="files" {...stylex.props(styles.panel)}>
                <ChatFiles
                  files={editedFiles}
                  projectPath={projectPath}
                  nowMs={nowMs}
                  status={editsStatus}
                  error={editsError}
                  onOpenEdit={onOpenEdit}
                />
              </TabsPanel>
              <TabsPanel value="agents" {...stylex.props(styles.panel)}>
                <ChatAgents
                  entries={entries}
                  filters={filters}
                  includeSidechain={includeSidechain}
                  onToggleSidechain={onToggleSidechain}
                  onNavigate={onNavigate}
                />
              </TabsPanel>
            </Tabs>
          </aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
