import { useTranslation } from 'react-i18next';

import { Menu } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { colors } from '@styles/tokens.stylex';

import {
  BubblesIcon,
  FilterIcon,
  type MenuRow,
  runMenuRow,
  SlidersIcon,
  UndoIcon,
} from '@ui/index';

import {
  defaultMessageFilters,
  hasActiveMessageFilters,
  type MessageFilterKey,
  type MessageFilters,
  toggleMessageFilter,
} from '../utils/messageFilterUtils';

import type { FC } from 'react';

export interface MessageFilterMenuProps {
  readonly filters: MessageFilters;
  readonly onChange: (filters: MessageFilters) => void;
}

const styles = stylex.create({
  menu: {
    flexShrink: 0,
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
  narrowed: {
    color: colors.primary,
  },
});

const ROLE_ROWS = [
  {
    key: 'human',
    label: 'userMessages',
  },
  {
    key: 'ai',
    label: 'assistantMessages',
  },
] as const;

const CONTENT_ROWS = [
  {
    key: 'text',
    label: 'textMessages',
  },
  {
    key: 'thinking',
    label: 'thinking',
  },
  {
    key: 'tools',
    label: 'toolActivity',
  },
  {
    key: 'commands',
    label: 'commands',
  },
] as const;

// Participants and Content each open as a submenu rather than spilling every
// checkbox into the parent. The trigger carries data-active when narrowed.
export const MessageFilterMenu: FC<MessageFilterMenuProps> = ({ filters, onChange }) => {
  const { t } = useTranslation('session');
  const active = hasActiveMessageFilters(filters);

  const group = t('filterBy', { ns: 'sidebar' });

  const rowOf = (key: MessageFilterKey, label: string, checked: boolean): MenuRow => {
    const row: MenuRow = {
      value: key,
      label,
      checked,
      run: () => {
        onChange(toggleMessageFilter(filters, key));
      },
    };
    return row;
  };

  const roleRows = ROLE_ROWS
    .map(({ key, label }) => {
      const name = t(label);
      return rowOf(key, name, filters.roles[key]);
    });
  const contentRows = CONTENT_ROWS
    .map(({ key, label }) => {
      const name = t(label);
      return rowOf(key, name, filters.content[key]);
    });

  const countOn = (rows: readonly MenuRow[]): string => {
    const on = rows
      .filter((row) => {
        return row.checked;
      });
    return `${String(on.length)}/${String(rows.length)}`;
  };

  const rows: readonly MenuRow[] = [
    {
      value: 'participants',
      label: t('participants'),
      hint: countOn(roleRows),
      icon: <BubblesIcon {...stylex.props(styles.icon)} />,
      group,
      items: roleRows,
    },
    {
      value: 'content',
      label: t('contentHeading'),
      hint: countOn(contentRows),
      icon: <SlidersIcon {...stylex.props(styles.icon)} />,
      group,
      items: contentRows,
    },
    ...(active
      ? [{
          value: 'reset',
          label: t('resetFilters'),
          icon: <UndoIcon {...stylex.props(styles.icon)} />,
          run: () => {
            onChange(defaultMessageFilters());
          },
        }]
      : []),
  ];

  return (
    <div {...stylex.props(styles.menu)} data-message-filter-menu>
      <Menu
        align="end"
        variant="ghost"
        label={t('filterMessages')}
        data-active={active}
        trigger={<FilterIcon {...stylex.props(styles.icon, active && styles.narrowed)} />}
        items={rows}
        onSelect={(value) => {
          runMenuRow(rows, value);
        }}
      />
    </div>
  );
};
