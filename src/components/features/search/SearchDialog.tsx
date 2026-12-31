import {
  type FC,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  Eyebrow,
} from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import { motion } from 'motion/react';

import {
  colors,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { projectKeyOf } from '@services/history/historyService';

import { arriveInSequence, SearchIcon } from '@ui/index';

import { groupBySession } from './utils/hitGroupUtils';

import type { SearchHit } from '@services/search/searchService';
import type { SearchController } from '../history-data';

export interface SearchDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly search: SearchController;
  readonly projectNames: ReadonlyMap<string, string>;
  readonly onJump: (hit: SearchHit) => void;
}

const SEARCH_DELAY_MS = 250;

const styles = stylex.create({
  bar: {
    paddingBlockEnd: '0.75rem',
    borderBottomColor: colors.border,
    borderBottomStyle: 'solid',
    borderBottomWidth: '1px',
  },
  query: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
  },
  icon: {
    width: '1rem',
    height: '1rem',
    color: colors.mutedForeground,
  },
  input: {
    'outlineStyle': 'none',
    'width': '100%',
    'minWidth': 0,
    'fontSize': '0.875rem',
    'lineHeight': '1.25rem',
    'color': colors.foreground,
    'backgroundColor': 'transparent',
    '::placeholder': {
      color: colors.mutedForeground,
    },
  },
  results: {
    paddingBlockStart: '0.5rem',
    maxHeight: '55vh',
    overflowY: 'auto',
  },
  note: {
    paddingBlock: '1.5rem',
    paddingInline: '0.75rem',
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    color: colors.mutedForeground,
    textAlign: 'center',
  },
  failed: {
    color: colors.destructive,
  },
  group: {
    marginBlockEnd: '0.5rem',
  },
  groupName: {
    paddingBlock: '0.25rem',
    paddingInline: '0.5rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  hit: {
    paddingBlock: '0.375rem',
    paddingInline: '0.5rem',
    borderRadius: radii.md,
    width: '100%',
    textAlign: 'start',
    backgroundColor: {
      'default': null,
      ':hover': {
        'default': null,
        '@media (hover: hover)': colors.accent,
      },
    },
  },
  role: {
    display: 'block',
    marginBlockEnd: '0.125rem',
    fontSize: textSizes.figure,
    color: colors.mutedForeground,
    textTransform: 'uppercase',
    letterSpacing: '0.025em',
  },
  line: {
    display: 'block',
    fontSize: '0.75rem',
    lineHeight: '1rem',
    color: colors.mutedForeground,
    textAlign: '-webkit-match-parent',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },
  match: {
    color: 'inherit',
    backgroundColor: `color-mix(in oklab, ${colors.primary} 25%, transparent)`,
  },
});

export const SearchDialog: FC<SearchDialogProps> = ({
  open,
  onClose,
  search,
  projectNames,
  onJump,
}) => {
  const { t } = useTranslation('common');
  const [term, setTerm] = useState('');
  const [promptsOnly, setPromptsOnly] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);
  const debounceRef = useRef<number | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  const runSearch = search.run;

  if (open !== prevOpen) {
    setPrevOpen(open);

    if (!open) {
      setTerm('');
    }
  }

  useEffect(() => {
    window.clearTimeout(debounceRef.current);

    const trimmed = term.trim();

    if (trimmed.length < 2) {
      return undefined;
    }

    debounceRef.current = window.setTimeout(() => {
      runSearch(trimmed, null);
    }, SEARCH_DELAY_MS);

    return () => {
      window.clearTimeout(debounceRef.current);
    };
  }, [runSearch, term]);

  /*
   * A prompt history is a search over what the person typed, so it is this
   * filter rather than a panel of its own listing every prompt ever sent.
   */
  const hits = (search.outcome?.hits ?? [])
    .filter((hit) => {
      return !promptsOnly || hit.role === 'user';
    });
  const groups = search.phase === 'ready' ? groupBySession(hits) : [];
  const hasQuery = term.trim().length >= 2;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('searchAllChatsLabel')}
      hideTitle
      size="lg"
      initialFocusEl={() => {
        return inputRef.current;
      }}
    >
      <div {...stylex.props(styles.bar)}>
        <div {...stylex.props(styles.query)}>
          <SearchIcon {...stylex.props(styles.icon)} />
          <input
            ref={inputRef}
            data-search-input
            value={term}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchHistory')}
            onChange={(event) => {
              setTerm(event.currentTarget.value);
            }}
            {...stylex.props(styles.input)}
          />
          <Button
            size="sm"
            variant={promptsOnly ? 'primary' : 'ghost'}
            aria-pressed={promptsOnly}
            onClick={() => {
              setPromptsOnly((value) => {
                return !value;
              });
            }}
          >
            {t('promptsOnly')}
          </Button>
        </div>
      </div>

      <div {...stylex.props(styles.results)} data-search-results>
        {!hasQuery && (
          <p {...stylex.props(styles.note)}>
            {t('typeTwoCharacters')}
          </p>
        )}
        {hasQuery && search.phase === 'loading' && (
          <p {...stylex.props(styles.note)}>{t('searching')}</p>
        )}
        {hasQuery && search.phase === 'error' && (
          <p {...stylex.props(styles.note, styles.failed)}>{search.error}</p>
        )}
        {groups
          .map((group) => {
            const projectKey = projectKeyOf(group.first.agent, group.first.projectId);
            const projectName = projectNames.get(projectKey)
              ?? group.first.projectId;

            return (
              <div key={group.filePath} {...stylex.props(styles.group)}>
                <Eyebrow as="p" {...stylex.props(styles.groupName)}>
                  {`${projectName} · ${new Date(group.first.timestampMs).toLocaleDateString('en-GB')}`}
                </Eyebrow>
                {group.hits
                  .map((hit, index) => {
                    return (
                      <motion.button
                        key={`${group.filePath}-${String(index)}`}
                        type="button"
                        onClick={() => {
                          onJump(hit);
                          onClose();
                        }}
                        data-search-hit
                        {...arriveInSequence(index)}
                        {...stylex.props(styles.hit)}
                      >
                        <span {...stylex.props(styles.role)}>
                          {hit.role}
                        </span>
                        <span
                          dir="auto"
                          {...stylex.props(styles.line)}
                        >
                          {hit.before}
                          <mark {...stylex.props(styles.match)}>{hit.match}</mark>
                          {hit.after}
                        </span>
                      </motion.button>
                    );
                  })}
              </div>
            );
          })}
        {hasQuery && search.phase === 'ready' && groups.length === 0 && (
          <p {...stylex.props(styles.note)}>{t('noMatches')}</p>
        )}
      </div>
    </Dialog>
  );
};
