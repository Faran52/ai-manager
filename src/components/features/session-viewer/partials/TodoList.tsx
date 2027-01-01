import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

import type { TodoItem } from '@services/history/historyService';
import type { FC } from 'react';

export interface TodoListProps {
  readonly todos: readonly TodoItem[];
}

const styles = stylex.create({
  list: {
    fontSize: textSizes.body,
  },
  item: {
    gap: '0.5rem',
    alignItems: 'flex-start',
    display: 'flex',
    marginBottom: { 'default': '0.25rem', ':last-child': 0 },
  },
  mark: {
    borderRadius: '9999px',
    borderStyle: 'solid',
    borderWidth: '1px',
    color: colors.mutedForeground,
    flexShrink: 0,
    marginTop: '0.125rem',
    width: '0.875rem',
    height: '0.875rem',
  },
  markDone: {
    color: colors.ok,
  },
  markCurrent: {
    color: colors.primary,
  },
  text: {
    color: colors.foreground,
  },
  textDone: {
    color: colors.mutedForeground,
    textDecorationLine: 'line-through',
  },
});

export const TodoList: FC<TodoListProps> = ({ todos }) => {
  return (
    <ul data-todo-list {...stylex.props(styles.list)}>
      {todos
        .map((todo, index) => {
          const done = todo.status === 'completed';
          const current = todo.status === 'in_progress';

          return (
            <li
              key={`${todo.status}-${todo.content}-${String(index)}`}
              {...stylex.props(styles.item)}
            >
              <span
                aria-hidden="true"
                {...stylex.props(styles.mark, done && styles.markDone, current && styles.markCurrent)}
              >
                {done ? '✓' : ''}
              </span>
              <span {...stylex.props(styles.text, done && styles.textDone)}>
                {current && todo.activeForm != null ? todo.activeForm : todo.content}
              </span>
            </li>
          );
        })}
    </ul>
  );
};
