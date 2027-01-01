import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Input } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import { EditorHeader } from './EditorHeader';
import { RemoveButton } from './RemoveButton';

import type { EnvEntry } from '@services/settings/settingsService';

export interface EnvEditorProps {
  readonly entries: readonly EnvEntry[];
  readonly onChange: (entries: readonly EnvEntry[]) => void;
}

const styles = stylex.create({
  section: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: '0.5rem',
  },
  entries: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: '0.25rem',
  },
  row: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
  },
  name: {
    flexShrink: 0,
    width: '10rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    fontFamily: fonts.mono,
    fontSize: textSizes.body,
    fontWeight: 500,
    color: colors.foreground,
    textAlign: '-webkit-match-parent',
    whiteSpace: 'nowrap',
  },
  nameField: {
    flexShrink: 0,
    width: '10rem',
  },
  value: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
});

export const EnvEditor: FC<EnvEditorProps> = ({ entries, onChange }) => {
  const { t } = useTranslation(['settings', 'common']);
  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [adding, setAdding] = useState(false);
  const trimmed = name.trim();
  const canAdd = trimmed.length > 0 && !entries
    .some((entry) => {
      return entry.name === trimmed;
    });

  const close = (): void => {
    setAdding(false);
    setName('');
    setValue('');
  };

  const add = (): void => {
    if (!canAdd) {
      return;
    }

    onChange([...entries, {
      name: trimmed,
      value,
    }]);

    close();
  };

  return (
    <section {...stylex.props(styles.section)} data-env-editor>
      <EditorHeader
        title={t('envHeading')}
        hint={t('envHint')}
        count={entries.length}
        adding={adding}
        addLabel={t('addEnv')}
        addTitle={t('addEnvAction')}
        onAdd={() => {
          setAdding(true);
        }}
      />
      {entries.length > 0 && (
        <ul {...stylex.props(styles.entries)}>
          {entries
            .map((entry) => {
              return (
                <li key={entry.name} {...stylex.props(styles.row)}>
                  <span
                    dir="ltr"
                    title={entry.name}
                    {...stylex.props(styles.name)}
                  >
                    {entry.name}
                  </span>
                  <Input
                    value={entry.value}
                    onValueChange={(next) => {
                      onChange(entries
                        .map((current) => {
                          const nextEntry = current.name === entry.name
                            ? {
                                name: current.name,
                                value: next,
                              }
                            : current;
                          return nextEntry;
                        }));
                    }}
                    label={t('envValueFor', { name: entry.name })}
                    hideLabel
                    {...stylex.props(styles.value)}
                  />
                  <RemoveButton
                    label={t('removeEnv', { name: entry.name })}
                    onRemove={() => {
                      onChange(entries
                        .filter((current) => {
                          return current.name !== entry.name;
                        }));
                    }}
                  />
                </li>
              );
            })}
        </ul>
      )}
      {adding && (
        <div {...stylex.props(styles.row)}>
          <Input
            value={name}
            onValueChange={setName}
            onEnter={add}
            label={t('envName')}
            hideLabel
            placeholder="ANTHROPIC_MODEL"
            {...stylex.props(styles.nameField)}
          />
          <Input
            value={value}
            onValueChange={setValue}
            onEnter={add}
            label={t('envValue')}
            hideLabel
            placeholder={t('envValuePlaceholder')}
            {...stylex.props(styles.value)}
          />
          {canAdd && (
            <Button
              size="sm"
              variant="primary"
              onClick={add}
            >
              {t('addEnv')}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={close}
          >
            {t('cancel', { ns: 'common' })}
          </Button>
        </div>
      )}
    </section>
  );
};
