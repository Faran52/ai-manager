import {
  type FC,
  type ReactNode,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { DisclosureCard } from '@burni-ui/react';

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

  const label = (
    <span className="scope-row-label" title={path}>
      <span className="scope-row-name">{name}</span>
      {active && <span className="sr-only">{t('selected')}</span>}
      {showPath && path != null && (
        <span
          dir="auto"
          className="scope-row-path foreign-line"
        >
          {path}
        </span>
      )}
    </span>
  );
  const count = sessionCount == null
    ? undefined
    : (
        <span className="scope-row-count">
          <span aria-hidden="true">{sessionCount}</span>
          <span className="sr-only">{t('sessionCount', { count: sessionCount })}</span>
        </span>
      );

  if (children == null) {
    return (
      <button
        type="button"
        className="scope-row-plain"
        onClick={onSelect}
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
      open={active && !folded}
      onOpenChange={(open) => {
        setFolded(settled && !open);

        if (!settled) {
          onSelect();
        }
      }}
    >
      {children}
    </DisclosureCard>
  );
};
