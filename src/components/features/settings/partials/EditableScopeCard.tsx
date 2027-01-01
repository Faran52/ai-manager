import { useTranslation } from 'react-i18next';

import {
  Alert,
  Button,
  Disclosure,
  Eyebrow,
  Panel,
} from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { colors, radii } from '@styles/tokens.stylex';

import {
  CheckIcon,
  SaveIcon,
  useMutationRunner,
} from '@ui/index';

import { EnvEditor } from './EnvEditor';
import { KeyChips } from './KeyChips';
import { RuleListEditor } from './RuleListEditor';
import { SettingsFilePath } from './SettingsFilePath';

import type { ScopeSettings } from '@services/settings/settingsService';
import type { FC } from 'react';
import type { Draft } from '../utils/settingsDraftUtils';

export interface EditableScopeCardProps {
  readonly scope: ScopeSettings;
  readonly draft: Draft;
  readonly mutation: ReturnType<typeof useMutationRunner>;
  readonly dirty: boolean;
  readonly saved: boolean;
  readonly onPatch: (next: Partial<Draft>) => void;
  readonly onSave: () => void;
}

const styles = stylex.create({
  card: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: '1rem',
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
  actions: {
    position: 'sticky',
    bottom: '-1rem',
    display: 'flex',
    gap: '0.75rem',
    alignItems: 'center',
    marginInline: '-0.9375rem',
    marginBottom: '-0.9375rem',
    paddingBlock: '0.75rem',
    paddingInline: '0.9375rem',
    borderBottomLeftRadius: radii.lg,
    borderBottomRightRadius: radii.lg,
    borderTopColor: colors.border,
    borderTopStyle: 'solid',
    borderTopWidth: '1px',
    backgroundColor: colors.card,
  },
  unsaved: {
    display: 'flex',
    gap: '0.375rem',
    alignItems: 'center',
    fontSize: '0.75rem',
    lineHeight: '1rem',
    color: colors.warn,
  },
  dot: {
    borderRadius: '9999px',
    width: '0.375rem',
    height: '0.375rem',
    backgroundColor: colors.warn,
  },
});

// A placeholder each, because one shared example rendered allow, deny and ask
// as the same field repeated three times.
const RULE_LISTS = [
  {
    list: 'allow',
    tone: 'allow',
    placeholder: 'Bash(git status:*)',
  },
  {
    list: 'deny',
    tone: 'deny',
    placeholder: 'Read(./.env)',
  },
  {
    list: 'ask',
    tone: 'ask',
    placeholder: 'Bash(git push:*)',
  },
] as const;

export const EditableScopeCard: FC<EditableScopeCardProps> = ({
  scope,
  draft,
  mutation,
  dirty,
  saved,
  onPatch,
  onSave,
}) => {
  const { t } = useTranslation('settings');

  return (
    <Panel {...stylex.props(styles.card)}>
      <SettingsFilePath scope={scope} />

      {!scope.readable && (
        <Alert tone="warn">{t('unreadable')}</Alert>
      )}

      <Eyebrow size="figure">{t('groupPermissions')}</Eyebrow>
      {RULE_LISTS
        .map(({
          list,
          tone,
          placeholder,
        }) => {
          return (
            <RuleListEditor
              key={list}
              label={t(`permission_${list}`)}
              hint={t(`permissionHint_${list}`)}
              placeholder={placeholder}
              tone={tone}
              rules={draft.permissions[list]}
              onChange={(rules) => {
                onPatch({
                  permissions: {
                    ...draft.permissions,
                    [list]: rules,
                  },
                });
              }}
            />
          );
        })}

      <Eyebrow size="figure">{t('groupDirectories')}</Eyebrow>
      <RuleListEditor
        label={t('permission_additionalDirectories')}
        hint={t('permissionHint_additionalDirectories')}
        placeholder="../shared-library"
        rules={draft.permissions.additionalDirectories}
        onChange={(rules) => {
          onPatch({
            permissions: {
              ...draft.permissions,
              additionalDirectories: rules,
            },
          });
        }}
      />

      <Eyebrow size="figure">{t('groupEnvironment')}</Eyebrow>
      <EnvEditor
        entries={draft.env}
        onChange={(entries) => {
          onPatch({ env: entries });
        }}
      />

      {/* Folded away: the keys this screen will not touch are the least actionable block. */}
      {scope.preservedKeys.length > 0 && (
        <Disclosure
          lazy
          summary={t('preservedCount', { count: scope.preservedKeys.length })}
          data-preserved-keys
        >
          <KeyChips keys={scope.preservedKeys} />
        </Disclosure>
      )}

      {mutation.error.length > 0 && (
        <Alert tone="error">{mutation.error}</Alert>
      )}

      {/*
        Sticky so a rule added at the top can be saved without a scroll.
        The negative bottom cancels the scroller's padding so the bar reaches the true edge.
      */}
      <div {...stylex.props(styles.actions)}>
        {scope.readable && (
          <Button
            variant="primary"
            busy={mutation.busy}
            onClick={onSave}
          >
            {saved
              ? <CheckIcon {...stylex.props(styles.icon)} />
              : (
                  <SaveIcon {...stylex.props(styles.icon)} />
                )}
            {saved ? t('saved') : t('save')}
          </Button>
        )}
        {dirty && !mutation.busy && (
          <span
            {...stylex.props(styles.unsaved)}
            data-unsaved
          >
            <span {...stylex.props(styles.dot)} />
            {t('unsaved')}
          </span>
        )}
      </div>
    </Panel>
  );
};
