import { useTranslation } from 'react-i18next';

import { SegmentedControl } from '@burni-ui/react';

import {
  type Look,
  looks,
  useLook,
} from './hooks/useLook';

import type { FC } from 'react';

const LABEL_KEYS: Record<Look, string> = {
  flat: 'lookFlat',
  glass: 'lookGlass',
};

export const LookPicker: FC = () => {
  const { t } = useTranslation('common');
  const { look, setLook } = useLook();

  return (
    <SegmentedControl
      label={t('look')}
      value={look}
      options={looks.map((option) => {
        const entry = {
          value: option,
          label: t(LABEL_KEYS[option]),
        };
        return entry;
      })}
      onValueChange={setLook}
    />
  );
};
