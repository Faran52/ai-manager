import { useTranslation } from 'react-i18next';

import { NativeSelect } from '@burni-ui/react';

import { languages } from '@i18n/index';

import { useSystemLanguage } from './hooks/useSystemLanguage';

import type { FC } from 'react';

const SYSTEM = 'system';

const LANGUAGE_OPTIONS = languages
  .map((language) => {
    const option = {
      value: language.id,
      label: language.label,
    };
    return option;
  });

// Native: the system's own list is keyboard-navigable and searchable in every locale.
export const LanguagePicker: FC = () => {
  const { t, i18n } = useTranslation('common');
  const {
    following,
    follow,
    choose,
  } = useSystemLanguage();

  const system = {
    value: SYSTEM,
    label: t('languageSystem'),
  };
  const options = [system, ...LANGUAGE_OPTIONS];

  return (
    <NativeSelect
      hideLabel
      size="sm"
      label={t('languageChange')}
      options={options}
      value={following ? SYSTEM : i18n.language}
      onValueChange={(next) => {
        if (next === SYSTEM) {
          follow();

          return;
        }

        choose(next);
      }}
    />
  );
};
