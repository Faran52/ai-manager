import { type FC, Fragment } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge, Eyebrow } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import { CodeIcon } from '@ui/index';

import type { ScopeSettings } from '@services/settings/settingsService';

export interface SettingsFilePathProps {
  readonly scope: ScopeSettings;
}

const styles = stylex.create({
  file: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'flex-start',
    paddingBottom: '0.75rem',
    borderBottomColor: colors.border,
    borderBottomStyle: 'solid',
    borderBottomWidth: '1px',
  },
  icon: {
    flexShrink: 0,
    marginTop: '0.125rem',
    width: '0.875rem',
    height: '0.875rem',
    color: colors.mutedForeground,
  },
  eyebrow: {
    paddingTop: '0.125rem',
  },
  value: {
    display: 'grid',
    flexBasis: '0%',
    flexGrow: 1,
    gap: '0.375rem',
    minWidth: 0,
  },
  path: {
    textAlign: '-webkit-match-parent',
    fontFamily: fonts.mono,
    fontSize: textSizes.body,
    color: colors.foreground,
    overflowWrap: 'break-word',
  },
});

// The file path, above whichever body the scope earns. Both branches showed it,
// and only one of them called it anything.
export const SettingsFilePath: FC<SettingsFilePathProps> = ({ scope }) => {
  const { t } = useTranslation('settings');

  return (
    <div {...stylex.props(styles.file)}>
      <CodeIcon {...stylex.props(styles.icon)} />
      <Eyebrow size="figure" {...stylex.props(styles.eyebrow)}>{t('file')}</Eyebrow>
      <span {...stylex.props(styles.value)}>
        {/* A break opportunity after each slash, so a long path wraps at a
            segment boundary instead of splitting settings.local.json in two. */}
        <span dir="ltr" {...stylex.props(styles.path)}>
          {scope.path
            .split('/')
            .map((segment, index, segments) => {
              return (
                // The path up to this segment is unique per position, unlike the segment.
                <Fragment key={segments
                  .slice(0, index + 1)
                  .join('/')}
                >
                  {segment}
                  {index < segments.length - 1 && '/'}
                  {index < segments.length - 1 && <wbr />}
                </Fragment>
              );
            })}
        </span>
        {/*
          Under the path so the path keeps the whole row. A read-only surface has
          no Save, so it must not promise the file will be created on save.
        */}
        {!scope.exists && (
          <span>
            <Badge tone="warn">
              {scope.editable === true ? t('willBeCreated') : t('notPresent')}
            </Badge>
          </span>
        )}
      </span>
    </div>
  );
};
