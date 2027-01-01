import {
  type FC,
  type ReactNode,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { DisclosureCard } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { ScreenReaderText } from '@ui/index';

export interface ScopeRowProps {
  readonly name: string;
  // The folder it reads, told on hover, and in the row only where the name is not enough.
  readonly path?: string | undefined;
  readonly showPath?: boolean;
  readonly sessionCount?: number | undefined;
  readonly active: boolean;
  // Already showing exactly this, so a click has nothing to select and folds instead.
  readonly settled: boolean;
  readonly onSelect: () => void;
  // The agents under it. Left out when there is no choice to offer.
  readonly children?: ReactNode;
}

const styles = stylex.create({
  surface: {
    '--burni-surface-ring': colors.border,
  },
  activeSurface: {
    '--burni-surface-ring': `color-mix(in srgb, ${colors.primary} 55%, ${colors.border})`,
  },
  // A closed or plain card fills when it is where you are; an open one is told by its agents.
  filledSurface: {
    '--burni-surface-tint': colors.accent,
  },
  plain: {
    display: 'flex',
    gap: '0.5625rem',
    alignItems: 'center',
    borderRadius: radii.md,
    outlineColor: {
      'default': null,
      ':focus-visible': colors.ring,
    },
    outlineOffset: {
      'default': null,
      ':focus-visible': '2px',
    },
    outlineStyle: {
      'default': null,
      ':focus-visible': 'solid',
    },
    outlineWidth: {
      'default': null,
      ':focus-visible': '2px',
    },
    paddingBlock: '0.5rem',
    paddingInlineStart: '0.625rem',
    paddingInlineEnd: '2.0625rem',
    color: {
      'default': colors.foreground2,
      ':hover': colors.foreground,
    },
    fontSize: textSizes.body,
    fontWeight: 500,
    textAlign: 'start',
    backgroundColor: `var(--burni-surface-tint, ${colors.muted})`,
    boxShadow: 'inset 0 0 0 1px var(--burni-surface-ring)',
    width: '100%',
  },
  label: {
    display: 'grid',
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
  name: {
    overflow: 'hidden',
    fontSize: textSizes.ui,
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  activeName: {
    color: colors.foreground,
    fontWeight: 600,
  },
  path: {
    overflow: 'hidden',
    color: colors.mutedForeground,
    fontWeight: 400,
    textAlign: '-webkit-match-parent',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  // The bin of a row that has one takes the count's place, so a row at rest shows one figure.
  count: {
    color: colors.mutedForeground,
    fontFamily: fonts.sans,
    fontSize: textSizes.body,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: 400,
    visibility: {
      default: null,
      [stylex.when.ancestor(':focus-within')]: 'hidden',
      [stylex.when.ancestor(':hover')]: 'hidden',
    },
  },
  agents: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
  },
});

export const ScopeRow: FC<ScopeRowProps> = ({
  name,
  path,
  showPath = false,
  sessionCount,
  active,
  settled,
  onSelect,
  children,
}) => {
  const { t } = useTranslation('sidebar');
  const [folded, setFolded] = useState(false);

  const open = active && !folded;
  const surface = [
    styles.surface,
    active && styles.activeSurface,
    active && (children == null || !open) && styles.filledSurface,
  ];

  const label = (
    <span title={path} {...stylex.props(styles.label)}>
      <span {...stylex.props(styles.name, active && styles.activeName)}>{name}</span>
      {active && <ScreenReaderText>{t('selected')}</ScreenReaderText>}
      {showPath && path != null && (
        <span
          dir="auto"
          {...stylex.props(styles.path)}
        >
          {path}
        </span>
      )}
    </span>
  );
  const count = sessionCount == null
    ? undefined
    : (
        <span {...stylex.props(styles.count)}>
          <span aria-hidden="true">{sessionCount}</span>
          <ScreenReaderText>{t('sessionCount', { count: sessionCount })}</ScreenReaderText>
        </span>
      );

  if (children == null) {
    return (
      <button
        type="button"
        onClick={onSelect}
        {...stylex.props(styles.plain, surface)}
      >
        {label}
        {count}
      </button>
    );
  }

  return (
    <DisclosureCard
      summary={label}
      meta={count}
      open={open}
      onOpenChange={(opened) => {
        setFolded(settled && !opened);

        if (!settled) {
          onSelect();
        }
      }}
      {...stylex.props(surface)}
    >
      <div {...stylex.props(styles.agents)}>{children}</div>
    </DisclosureCard>
  );
};
