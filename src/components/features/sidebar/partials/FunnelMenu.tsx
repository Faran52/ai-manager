import { useTranslation } from 'react-i18next';

import { Menu } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import { sumBy } from 'es-toolkit';

import { type AgentId, agentOptions } from '@config/agents';
import { colors } from '@styles/tokens.stylex';

import {
  AgentDot,
  CalendarIcon,
  FilterIcon,
  type MenuRow,
  PeopleIcon,
  runMenuRow,
} from '@ui/index';

import {
  DATE_FILTER_LABEL,
  DATE_FILTERS,
  type DateFilter,
} from '../utils/dateFilterUtils';

import type { FC } from 'react';

export type FunnelOrder = 'newest' | 'oldest';

export interface FunnelAgents {
  // How many rows each agent holds; the offered list is drawn from its keys.
  readonly counts: ReadonlyMap<AgentId, number>;
  // Empty means every agent, so clearing widens the list rather than emptying it.
  readonly active: readonly AgentId[];
  readonly onToggle: (agent: AgentId) => void;
  readonly onClear: () => void;
}

export interface FunnelMenuProps {
  // Names the trigger and the menu; the two columns each carry their own.
  readonly label: string;
  readonly align?: 'start' | 'end';
  // Left out for the session list: a project's sessions are all one agent, so
  // there is nothing there to narrow by agent and the submenu does not appear.
  readonly agents?: FunnelAgents | undefined;
  readonly dateFilter: DateFilter;
  readonly onDateFilterChange: (filter: DateFilter) => void;
  readonly order: FunnelOrder;
  readonly onOrderChange: (order: FunnelOrder) => void;
}

const styles = stylex.create({
  funnel: {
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

const ORDERS = [
  {
    value: 'newest',
    label: 'newestFirst',
  },
  {
    value: 'oldest',
    label: 'oldestFirst',
  },
] as const;

// The one funnel both sidebar columns hang off. The projects column passes
// `agents` and gets the Agents submenu; the session list does not.
export const FunnelMenu: FC<FunnelMenuProps> = ({
  label,
  align = 'end',
  agents,
  dateFilter,
  onDateFilterChange,
  order,
  onOrderChange,
}) => {
  const { t } = useTranslation('sidebar');
  const active = agents?.active ?? [];
  const allAgents = active.length === 0;
  const narrowed = !allAgents || dateFilter !== 'all';

  /*
   * The whole supported set, so the menu reads as what the app knows about. An
   * agent with no project here is disabled rather than hidden, and sorts last.
   */
  const offered = agents == null
    ? []
    : agentOptions
        .map((option) => {
          const entry = {
            option,
            count: agents.counts.get(option.id) ?? 0,
          };
          return entry;
        })
        .sort((left, right) => {
          return Number(right.count > 0) - Number(left.count > 0);
        });
  const totalCount = sumBy(offered, (entry) => {
    return entry.count;
  });

  const agentRows: readonly MenuRow[] = agents == null
    ? []
    : [
        {
          value: 'agent:all',
          label: t('allAgents'),
          hint: String(totalCount),
          checked: allAgents,
          run: agents.onClear,
        },
        ...offered
          .map(({ option, count }) => {
            const row: MenuRow = {
              value: `agent:${option.id}`,
              label: option.label,
              icon: <AgentDot agent={option.id} />,
              hint: String(count),
              checked: allAgents || active.includes(option.id),
              disabled: count === 0,
              run: () => {
                agents.onToggle(option.id);
              },
            };
            return row;
          }),
      ];

  const dateRows = DATE_FILTERS
    .map((filter) => {
      const row: MenuRow = {
        value: `date:${filter}`,
        label: t(DATE_FILTER_LABEL[filter]),
        checked: filter === dateFilter,
        exclusive: true,
        run: () => {
          onDateFilterChange(filter);
        },
      };
      return row;
    });

  const orderRows = ORDERS
    .map(({ value, label: name }) => {
      const row: MenuRow = {
        value: `order:${value}`,
        label: t(name),
        group: t('orderBy'),
        checked: value === order,
        exclusive: true,
        run: () => {
          onOrderChange(value);
        },
      };
      return row;
    });

  const rows: readonly MenuRow[] = [
    ...(agents == null
      ? []
      : [{
          value: 'agents',
          label: t('agents'),
          hint: allAgents ? t('allAgents') : t('agentCount', { count: active.length }),
          icon: <PeopleIcon {...stylex.props(styles.icon)} />,
          group: t('filterBy'),
          items: agentRows,
        }]),
    {
      value: 'date',
      label: t('dateFilter'),
      hint: t(DATE_FILTER_LABEL[dateFilter]),
      icon: <CalendarIcon {...stylex.props(styles.icon)} />,
      group: t('filterBy'),
      items: dateRows,
    },
    ...orderRows,
  ];

  return (
    <div data-funnel {...stylex.props(styles.funnel)}>
      <Menu
        align={align}
        label={label}
        data-active={narrowed}
        trigger={(
          <FilterIcon {...stylex.props(styles.icon, narrowed && styles.narrowed)} />
        )}
        items={rows}
        onSelect={(value) => {
          runMenuRow(rows, value);
        }}
      />
    </div>
  );
};
