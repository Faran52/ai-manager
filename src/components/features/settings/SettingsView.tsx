import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Alert,
  EmptyState,
  Spinner,
} from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { type AgentId, projectScopedSettingsAgents } from '@config/agents';
import { colors } from '@styles/tokens.stylex';

import { writeSettings } from '@lib/apis/apiClient';

import { SlidersIcon, useMutationRunner } from '@ui/index';

import {
  EditableScopeCard,
  ReadOnlyScopeCard,
  ScopeTabs,
} from './partials';
import { type Draft, draftOf } from './utils/settingsDraftUtils';

import type { ScopeSettings, SettingsScope } from '@services/settings/settingsService';
import type { AsyncResource } from '../history-data';

export interface SettingsViewProps {
  readonly settings: AsyncResource<readonly ScopeSettings[]>;
  readonly projectPath: string | null;
  readonly agent: AgentId;
  // Which Claude profile is being edited, so a save lands in that root.
  readonly profile?: string | undefined;
}

const styles = stylex.create({
  sheet: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  },
  top: {
    display: 'grid',
    gap: '1rem',
    marginInline: 'auto',
    paddingInline: '1rem',
    paddingTop: '1rem',
    width: '100%',
    maxWidth: '48rem',
  },
  header: {
    display: 'grid',
    gap: '0.25rem',
  },
  heading: {
    fontSize: '1rem',
    fontWeight: 600,
    lineHeight: '1.5rem',
    color: colors.foreground,
  },
  intro: {
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    color: colors.mutedForeground,
  },
  scroller: {
    flexBasis: '0%',
    flexGrow: 1,
    padding: '1rem',
    minHeight: 0,
    overflowY: 'auto',
  },
  content: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: '1rem',
    marginInline: 'auto',
    maxWidth: '48rem',
  },
  loading: {
    display: 'flex',
    justifyContent: 'center',
    paddingBlock: '2rem',
  },
  projectHint: {
    fontSize: '0.75rem',
    lineHeight: '1rem',
    color: colors.mutedForeground,
  },
});

export const SettingsView: FC<SettingsViewProps> = ({
  settings,
  projectPath,
  agent,
  profile,
}) => {
  const { t } = useTranslation('settings');
  const scopes = settings.data ?? [];
  const [active, setActive] = useState<SettingsScope>('user');
  // Keyed by path, so switching scope parks an edit rather than discarding it. A
  // key present is the definition of unsaved, dropped once the file has it.
  const [drafts, setDrafts] = useState<Readonly<Record<string, Draft>>>({});
  const mutation = useMutationRunner();
  const [savedPath, setSavedPath] = useState<string>();
  const current = scopes
    .find((scope) => {
      return scope.scope === active;
    });
  const { reload } = settings;

  const draft = current == null ? undefined : drafts[current.path] ?? draftOf(current);
  const dirty = current != null && drafts[current.path] != null;
  const saved = current != null && savedPath === current.path && !dirty;

  // Both take the draft rather than reading it: they are only reachable from the
  // block below, where it is known to exist, so neither needs a null branch.
  const patch = (path: string, base: Draft, next: Partial<Draft>): void => {
    setDrafts({
      ...drafts,
      [path]: {
        ...base,
        ...next,
      },
    });
  };

  const save = (path: string, value: Draft): void => {
    void mutation
      .run(async () => {
        await writeSettings({
          projectPath: projectPath ?? '',
          scope: active,
          patch: value,
          agent,
          profile,
        });

        const kept = Object.entries(drafts)
          .filter(([key]) => {
            return key !== path;
          });
        setDrafts(Object.fromEntries(kept));

        setSavedPath(path);
        reload();
      });
  };

  return (
    // The heading and the file tabs stay put; only the file's own content
    // scrolls, so the tab you are on never leaves the top of the sheet.
    <div {...stylex.props(styles.sheet)} data-settings-view>
      <div {...stylex.props(styles.top)}>
        <header {...stylex.props(styles.header)}>
          <h2 {...stylex.props(styles.heading)}>{t('heading')}</h2>
          <p {...stylex.props(styles.intro)}>{t('intro')}</p>
        </header>

        <ScopeTabs
          scopes={scopes}
          active={active}
          drafts={drafts}
          onSelect={(scope) => {
            setActive(scope);
            mutation.clear();
          }}
        />
      </div>

      <div {...stylex.props(styles.scroller)}>
        <div {...stylex.props(styles.content)}>
          {settings.status === 'loading' && (
            <div {...stylex.props(styles.loading)} data-settings-loading>
              <Spinner size="sm" label={t('loading', { ns: 'common' })} />
            </div>
          )}

          {settings.status === 'error' && (
            <Alert tone="error">{settings.error}</Alert>
          )}

          {settings.status === 'ready' && scopes.length === 1
            && projectScopedSettingsAgents.includes(agent) && (
            <p {...stylex.props(styles.projectHint)} data-settings-project-hint>
              {t('projectHint')}
            </p>
          )}

          {current == null && settings.status === 'ready' && (
            <EmptyState
              icon={<SlidersIcon />}
              title={scopes.length === 0 ? t('noSettingsFile') : t('noScope')}
            />
          )}

          {current != null && current.editable !== true && (
            <ReadOnlyScopeCard scope={current} />
          )}

          {current?.editable === true && draft != null && (
            <EditableScopeCard
              scope={current}
              draft={draft}
              mutation={mutation}
              dirty={dirty}
              saved={saved}
              onPatch={(next) => {
                patch(current.path, draft, next);
              }}
              onSave={() => {
                save(current.path, draft);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};
