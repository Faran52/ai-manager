import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import { pictureMarker } from '@styles/markers.stylex';
import {
  colors,
  motion,
  radii,
} from '@styles/tokens.stylex';

import { uniqueKeys } from '@utils/reactKeyUtils';

import { ImageViewer } from './ImageViewer';

import type { ResultImage } from '@services/history/historyService';

export interface OutcomeImagesProps {
  readonly images: readonly ResultImage[];
}

const styles = stylex.create({
  images: {
    gap: '0.5rem',
    display: 'flex',
    flexWrap: 'wrap',
  },
  frame: {
    borderColor: {
      'default': colors.border,
      ':hover': {
        'default': null,
        '@media (hover: hover)': `color-mix(in oklab, ${colors.primary} 50%, transparent)`,
      },
    },
    borderRadius: radii.lg,
    borderStyle: 'solid',
    borderWidth: '1px',
    outlineStyle: 'none',
    overflow: 'hidden',
    backgroundColor: `color-mix(in oklab, ${colors.muted} 30%, transparent)`,
    boxShadow: { 'default': null, ':focus-visible': `0 0 0 2px ${colors.ring}` },
    position: 'relative',
    transitionDuration: motion.fast,
    transitionProperty: 'border-color',
    transitionTimingFunction: motion.ease,
  },
  picture: {
    scale: {
      'default': null,
      '@media (hover: hover)': {
        default: null,
        [stylex.when.ancestor(':hover', pictureMarker)]: 1.02,
      },
    },
    transitionDuration: motion.fast,
    transitionProperty: 'scale',
    transitionTimingFunction: motion.ease,
    maxHeight: '12rem',
  },
});

const imageIdentity = (image: ResultImage): string => {
  return image.url ?? `${String(image.mediaType)}:${String(image.data?.length ?? 0)}`;
};

export const OutcomeImages: FC<OutcomeImagesProps> = ({ images }) => {
  const { t } = useTranslation('common');
  const [selectedSrc, setSelectedSrc] = useState<string>();
  const keys = uniqueKeys(images, imageIdentity);
  const keyed = images
    .map((image, index) => {
      const entry = {
        image,
        key: keys[index],
      };
      return entry;
    });

  return (
    <div data-outcome-images {...stylex.props(styles.images)}>
      {keyed
        .map(({ image, key }) => {
          const isEmbedded = image.data != null && image.mediaType != null;
          const src = isEmbedded ? `data:${image.mediaType};base64,${image.data}` : image.url;

          return src != null
            ? (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSelectedSrc(src);
                  }}
                  aria-label={t('openImageViewer')}
                  {...stylex.props(styles.frame, pictureMarker)}
                >
                  <img
                    src={src}
                    alt="tool result"
                    loading="lazy"
                    {...stylex.props(styles.picture)}
                  />
                </button>
              )
            : null;
        })}
      {selectedSrc != null && (
        <ImageViewer
          src={selectedSrc}
          onClose={() => {
            setSelectedSrc(undefined);
          }}
        />
      )}
    </div>
  );
};
