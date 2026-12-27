import { useTranslation } from 'react-i18next';

import type { FC } from 'react';

export interface HealthHeaderProps {
  readonly configured: number;
  readonly total: number;
  readonly flagged: number;
}

export const HealthHeader: FC<HealthHeaderProps> = ({
  configured,
  total,
  flagged,
}) => {
  const { t } = useTranslation('setup');

  return (
    <header data-health-header>
      <h2 className={flagged === 0
        ? 'text-lg font-semibold'
        : 'text-lg font-semibold text-warn'}
      >
        {flagged === 0 ? t('healthy') : t('needsAttentionCount', { count: flagged })}
      </h2>
      <p className="mt-0.5 text-body text-muted-foreground">
        {t('setUpCount', {
          configured,
          total,
        })}
      </p>
    </header>
  );
};
