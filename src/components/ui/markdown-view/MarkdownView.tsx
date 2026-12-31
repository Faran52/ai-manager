import {
  type FC,
  useCallback,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { SegmentedControl } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import { AnimatePresence, motion } from 'motion/react';

import { colors, radii } from '@styles/tokens.stylex';

import { hasMarkdownMarkup } from '@utils/markdownUtils';

import { CodeLine } from '../code-line/CodeLine';
import { collapseTransition, fadeTransition } from '../constants';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { MarkdownText } from '../markdown-text/MarkdownText';

type View = 'parsed' | 'raw';

export interface MarkdownViewProps {
  readonly text: string;
  /*
   * Prose, reasoning and instruction bodies are Markdown by nature; tool output
   * and a typed message stay raw when they carry none.
   */
  readonly trusted?: boolean;
  /*
   * Drop the card's own border and fill. Set it when a parent already frames this,
   * where the card's border would sit inside the parent's as a second rule.
   */
  readonly bare?: boolean;
}

const VIEWS: readonly View[] = ['parsed', 'raw'];

const LABEL_KEYS: Record<View, string> = {
  parsed: 'viewParsed',
  raw: 'viewRaw',
};

const INSTANT = { duration: 0 };

/*
 * The transcript is virtualised, so a card that scrolls out unmounts and its
 * toggle would snap back to Parsed. Keyed on body text so no id is threaded
 * through. ponytail: plain Map, no eviction. LruCache if a heap snapshot cares.
 */
const rememberedView = new Map<string, View>();

const styles = stylex.create({
  clip: {
    overflow: 'hidden',
  },
  card: {
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderStyle: 'solid',
    borderWidth: '1px',
    backgroundColor: `color-mix(in oklab, ${colors.card} 40%, transparent)`,
  },
  toolbar: {
    display: 'flex',
    justifyContent: 'flex-end',
    paddingBlock: '0.25rem',
    paddingInline: '0.5rem',
    borderBottomColor: colors.border,
    borderBottomStyle: 'solid',
    borderBottomWidth: '1px',
  },
  bareToolbar: {
    display: 'flex',
    paddingBottom: '0.25rem',
  },
  body: {
    paddingBlock: '0.5rem',
    paddingInline: '0.75rem',
  },
});

export const MarkdownView: FC<MarkdownViewProps> = ({
  text,
  trusted = false,
  bare = false,
}) => {
  const { t } = useTranslation('common');
  const [view, setView] = useState<View>(() => {
    return rememberedView.get(text) ?? 'parsed';
  });
  const reduceMotion = useReducedMotion();
  const structured = useMemo(() => {
    return hasMarkdownMarkup(text);
  }, [text]);
  const selectView = useCallback((next: View): void => {
    setView(next);
    rememberedView.set(text, next);
  }, [text]);

  if (!structured) {
    return trusted ? <MarkdownText text={text} /> : <CodeLine text={text} />;
  }

  const initial = { opacity: 0 };
  const animate = { opacity: 1 };
  const exit = { opacity: 0 };
  return (
    <div
      {...stylex.props(styles.clip, !bare && styles.card)}
      data-markdown-view
    >
      <div {...stylex.props(bare ? styles.bareToolbar : styles.toolbar)}>
        <SegmentedControl
          label={t('viewToggle')}
          value={view}
          options={VIEWS
            .map((option) => {
              const entry = {
                value: option,
                label: t(LABEL_KEYS[option]),
              };
              return entry;
            })}
          onValueChange={selectView}
        />
      </div>
      {/*
        popLayout takes the outgoing view out of flow at once, so the box adopts
        the incoming height immediately and layout glides it on collapseTransition.
      */}
      <motion.div
        layout
        transition={reduceMotion ? INSTANT : collapseTransition}
        {...stylex.props(styles.clip, !bare && styles.body)}
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={view}
            initial={initial}
            animate={animate}
            exit={exit}
            transition={reduceMotion ? INSTANT : fadeTransition}
          >
            {view === 'parsed' ? <MarkdownText text={text} /> : <CodeLine text={text} />}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
