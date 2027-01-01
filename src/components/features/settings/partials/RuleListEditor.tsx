import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Input } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { EditorHeader } from './EditorHeader';
import { RemoveButton } from './RemoveButton';

export type RuleTone = 'neutral' | 'allow' | 'deny' | 'ask';

export interface RuleListEditorProps {
  readonly label: string;
  readonly hint: string;
  readonly placeholder: string;
  readonly rules: readonly string[];
  readonly tone?: RuleTone;
  readonly onChange: (rules: readonly string[]) => void;
}

const styles = stylex.create({
  section: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: '0.5rem',
  },
  mark: {
    flexShrink: 0,
    borderRadius: '9999px',
    width: '0.375rem',
    height: '0.375rem',
  },
  rules: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: '0.25rem',
  },
  row: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
    paddingBlock: '0.25rem',
    paddingInline: '0.5rem',
    borderRadius: radii.md,
    borderStyle: 'solid',
    borderWidth: '1px',
  },
  rule: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    fontFamily: fonts.mono,
    fontSize: textSizes.body,
    color: colors.foreground,
    textAlign: '-webkit-match-parent',
    whiteSpace: 'nowrap',
  },
  form: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
  },
  field: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
});

// A denied rule and an allowed one are opposites and used to read identically.
const rowTones = stylex.create({
  neutral: {
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  allow: {
    borderColor: `color-mix(in oklab, ${colors.ok} 30%, transparent)`,
    backgroundColor: `color-mix(in oklab, ${colors.ok} 5%, transparent)`,
  },
  deny: {
    borderColor: `color-mix(in oklab, ${colors.destructive} 30%, transparent)`,
    backgroundColor: `color-mix(in oklab, ${colors.destructive} 5%, transparent)`,
  },
  ask: {
    borderColor: `color-mix(in oklab, ${colors.warn} 30%, transparent)`,
    backgroundColor: `color-mix(in oklab, ${colors.warn} 5%, transparent)`,
  },
});

const markTones = stylex.create({
  neutral: {
    backgroundColor: `color-mix(in oklab, ${colors.mutedForeground} 40%, transparent)`,
  },
  allow: {
    backgroundColor: colors.ok,
  },
  deny: {
    backgroundColor: colors.destructive,
  },
  ask: {
    backgroundColor: colors.warn,
  },
});

export const RuleListEditor: FC<RuleListEditorProps> = ({
  label,
  hint,
  placeholder,
  rules,
  tone = 'neutral',
  onChange,
}) => {
  const { t } = useTranslation(['settings', 'common']);
  const [draft, setDraft] = useState('');
  const [adding, setAdding] = useState(false);
  const trimmed = draft.trim();
  const canAdd = trimmed.length > 0 && !rules.includes(trimmed);

  const close = (): void => {
    setAdding(false);
    setDraft('');
  };

  const add = (): void => {
    if (!canAdd) {
      return;
    }

    onChange([...rules, trimmed]);
    close();
  };

  return (
    <section {...stylex.props(styles.section)} data-rule-list={label}>
      <EditorHeader
        title={label}
        hint={hint}
        count={rules.length}
        mark={<span {...stylex.props(styles.mark, markTones[tone])} />}
        adding={adding}
        addLabel={t('addRule')}
        addTitle={t('addRuleTo', { list: label })}
        onAdd={() => {
          setAdding(true);
        }}
      />
      {rules.length > 0 && (
        <ul {...stylex.props(styles.rules)}>
          {rules
            .map((rule) => {
              return (
                <li
                  key={rule}
                  {...stylex.props(styles.row, rowTones[tone])}
                >
                  <span
                    dir="ltr"
                    title={rule}
                    {...stylex.props(styles.rule)}
                  >
                    {rule}
                  </span>
                  <RemoveButton
                    compact
                    label={t('removeRule', { rule })}
                    onRemove={() => {
                      onChange(rules
                        .filter((entry) => {
                          return entry !== rule;
                        }));
                    }}
                  />
                </li>
              );
            })}
        </ul>
      )}
      {adding && (
        <div {...stylex.props(styles.form)}>
          <Input
            value={draft}
            onValueChange={setDraft}
            onEnter={add}
            label={t('addRuleTo', { list: label })}
            hideLabel
            placeholder={placeholder}
            {...stylex.props(styles.field)}
          />
          {canAdd && (
            <Button
              size="sm"
              variant="primary"
              onClick={add}
            >
              {t('addRule')}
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
