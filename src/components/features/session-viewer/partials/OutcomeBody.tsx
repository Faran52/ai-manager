import { useTranslation } from 'react-i18next';

import { CardStack } from './CardStack';
import { OutcomeImages } from './OutcomeImages';
import { ToolOutput } from './ToolOutput';
import { WebOutcomeBody } from './WebOutcomeBody';

import type { ToolOutcome } from '@services/history/historyService';
import type { FC } from 'react';

export interface OutcomeBodyProps {
  readonly outcome: ToolOutcome;
  readonly kind?: 'default' | 'mcp' | 'web-fetch' | 'web-search' | undefined;
}

export const OutcomeBody: FC<OutcomeBodyProps> = ({ outcome, kind = 'default' }) => {
  const { t } = useTranslation('session');
  const hasText = outcome.text != null && outcome.text.length > 0;

  if (!hasText && (outcome.stderr == null || outcome.stderr.length === 0)) {
    return outcome.images.length > 0 ? <OutcomeImages images={outcome.images} /> : null;
  }

  return (
    <CardStack>
      {hasText && (kind === 'web-search' || kind === 'web-fetch'
        ? (
            <WebOutcomeBody
              label={kind === 'web-search' ? t('result') : t('contentHeading')}
              text={outcome.text}
            />
          )
        : (
            <ToolOutput
              label={kind === 'mcp' ? t('result') : t('output')}
              text={outcome.text}
            />
          ))}
      {outcome.stderr != null && outcome.stderr.length > 0 && (
        <ToolOutput label={t('stderr')} text={outcome.stderr} />
      )}
      {outcome.images.length > 0 && <OutcomeImages images={outcome.images} />}
    </CardStack>
  );
};
