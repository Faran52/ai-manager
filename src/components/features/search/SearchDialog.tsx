import {
  type FC,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@burni-ui/react';
import { Search as SearchIcon } from 'lucide-react';
import { motion } from 'motion/react';

import { projectKeyOf } from '@services/history/historyService';

import {
  arriveInSequence,
  Eyebrow,
  Modal,
} from '@ui/index';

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
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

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
    <Modal
      open={open}
      onClose={onClose}
      title={t('searchAllChatsLabel')}
      widthClass="max-w-2xl"
    >
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <SearchIcon className="size-4 text-muted-foreground" />
          <input
            ref={inputRef}
            data-search-input
            value={term}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchHistory')}
            onChange={(event) => {
              setTerm(event.currentTarget.value);
            }}
            className="
              w-full min-w-0 bg-transparent text-sm text-foreground outline-none
              placeholder:text-muted-foreground
            "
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

      <div className="max-h-[55vh] overflow-y-auto p-2" data-search-results>
        {!hasQuery && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            {t('typeTwoCharacters')}
          </p>
        )}
        {hasQuery && search.phase === 'loading' && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t('searching')}</p>
        )}
        {hasQuery && search.phase === 'error' && (
          <p className="px-3 py-6 text-center text-sm text-destructive">{search.error}</p>
        )}
        {groups
          .map((group) => {
            const projectKey = projectKeyOf(group.first.agent, group.first.projectId);
            const projectName = projectNames.get(projectKey)
              ?? group.first.projectId;

            return (
              <div key={group.filePath} className="mb-2">
                <Eyebrow as="p" className="truncate px-2 py-1">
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
                        className="
                          w-full rounded-md px-2 py-1.5 text-start
                          hover:bg-accent
                        "
                      >
                        <span className="
                          mb-0.5 block text-figure tracking-wide
                          text-muted-foreground uppercase
                        "
                        >
                          {hit.role}
                        </span>
                        <span
                          dir="auto"
                          className="
                            block truncate foreign-line text-xs
                            text-muted-foreground
                          "
                        >
                          {hit.before}
                          <mark className="bg-primary/25 text-inherit">{hit.match}</mark>
                          {hit.after}
                        </span>
                      </motion.button>
                    );
                  })}
              </div>
            );
          })}
        {hasQuery && search.phase === 'ready' && groups.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t('noMatches')}</p>
        )}
      </div>
    </Modal>
  );
};
