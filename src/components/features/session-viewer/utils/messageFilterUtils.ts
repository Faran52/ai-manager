import {
  type AssistantBlock,
  type HistoryEntry,
  pairToolOutcomes,
  type ToolOutcome,
  type UserTurnEntry,
} from '@services/history/historyService';

export interface MessageRoleFilters {
  readonly human: boolean;
  readonly ai: boolean;
}

export interface MessageContentFilters {
  readonly text: boolean;
  readonly thinking: boolean;
  readonly tools: boolean;
  readonly commands: boolean;
}

export interface MessageFilters {
  readonly roles: MessageRoleFilters;
  readonly content: MessageContentFilters;
}

export type MessageFilterKey = keyof MessageRoleFilters | keyof MessageContentFilters;

export interface VisibleAssistantBlocks {
  readonly blocks: readonly AssistantBlock[];
  readonly hiddenCount: number;
}

const FILTER_COUNT = 6;

export const defaultMessageFilters = (): MessageFilters => {
  const messageFilters: MessageFilters = {
    roles: {
      human: true,
      ai: true,
    },
    content: {
      text: true,
      thinking: true,
      tools: true,
      commands: true,
    },
  };
  return messageFilters;
};

export const encodeMessageFilters = (filters: MessageFilters): string => {
  const text: string = [
    filters.roles.human,
    filters.roles.ai,
    filters.content.text,
    filters.content.thinking,
    filters.content.tools,
    filters.content.commands,
  ]
    .map((enabled) => {
      return enabled ? '1' : '0';
    })
    .join('');
  return text;
};

export const decodeMessageFilters = (value: string | null): MessageFilters => {
  if (value?.length !== FILTER_COUNT || /[^01]/u.test(value)) {
    return defaultMessageFilters();
  }

  const messageFilters: MessageFilters = {
    roles: {
      human: value.startsWith('1'),
      ai: value[1] === '1',
    },
    content: {
      text: value[2] === '1',
      thinking: value[3] === '1',
      tools: value[4] === '1',
      commands: value[5] === '1',
    },
  };
  return messageFilters;
};

export const hasActiveMessageFilters = (filters: MessageFilters): boolean => {
  return Object.values(filters.roles).includes(false) || Object.values(filters.content).includes(false);
};

export const blockIsVisible = (block: AssistantBlock, filters: MessageFilters): boolean => {
  switch (block.blockType) {
    case 'text':
      return filters.content.text;
    case 'thinking':
    case 'redacted':
      return filters.content.thinking;
    case 'tool-use':
      return filters.content.tools;
  }
};

// One pass over a turn's blocks: the ones a filter keeps, and how many it drops.
// The timeline was filtering the same array twice to get both numbers.
export const visibleAssistantBlocks = (
  blocks: readonly AssistantBlock[],
  filters: MessageFilters,
): VisibleAssistantBlocks => {
  const shown = blocks
    .filter((block) => {
      return blockIsVisible(block, filters);
    });

  const assistantBlocks: VisibleAssistantBlocks = {
    blocks: shown,
    hiddenCount: blocks.length - shown.length,
  };
  return assistantBlocks;
};

// A turn that only carries tool results already shown on their calls.
const isPairedOutcomeOnly = (entry: UserTurnEntry, pairs?: ReadonlyMap<string, ToolOutcome>): boolean => {
  if (pairs == null || entry.outcomes.length === 0) {
    return false;
  }

  const speaks = entry.text.length > 0 || entry.injectedText != null || entry.command != null;

  return !speaks && entry.outcomes
    .every((outcome) => {
      return pairs.has(outcome.toolUseId);
    });
};

const userPartIsVisible = (entry: UserTurnEntry, content: MessageContentFilters): boolean => {
  const hasText = entry.text.length > 0 || entry.injectedText != null;
  const showsCommand = content.commands && entry.command != null;
  const showsTools = content.tools && entry.outcomes.length > 0;

  return (content.text && hasText) || showsCommand || showsTools;
};

export const entryIsVisible = (
  entry: HistoryEntry,
  filters: MessageFilters,
  pairs?: ReadonlyMap<string, ToolOutcome>,
): boolean => {
  switch (entry.kind) {
    case 'user': {
      return filters.roles.human
        && !isPairedOutcomeOnly(entry, pairs)
        && userPartIsVisible(entry, filters.content);
    }

    case 'assistant':
      return filters.roles.ai && entry.blocks
        .some((block) => {
          return blockIsVisible(block, filters);
        });
    case 'system':
    case 'summary':
      return filters.content.text;
  }
};

export const countVisibleEntries = (entries: readonly HistoryEntry[], filters: MessageFilters): number => {
  const pairs = pairToolOutcomes(entries);

  return entries
    .filter((entry) => {
      return entryIsVisible(entry, filters, pairs);
    }).length;
};

export const toggleMessageFilter = (filters: MessageFilters, key: MessageFilterKey): MessageFilters => {
  if (key === 'human' || key === 'ai') {
    const messageFilters: MessageFilters = {
      ...filters,
      roles: {
        ...filters.roles,
        [key]: !filters.roles[key],
      },
    };
    return messageFilters;
  }

  const toggled: MessageFilters = {
    ...filters,
    content: {
      ...filters.content,
      [key]: !filters.content[key],
    },
  };
  return toggled;
};
