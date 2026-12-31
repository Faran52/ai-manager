import { createElement, type FC } from 'react';

export interface IconProps {
  readonly className?: string | undefined;
}

export type IconComponent = FC<IconProps>;

// What it measures where no class gives it a size.
const SIZE = 24;

const contentsOf = (svg: string): string => {
  const start = svg.indexOf('>') + 1;
  const end = svg.lastIndexOf('</svg>');
  // A line break between shapes would count as text in the name of the button around it.
  return svg
    .slice(start, end)
    .replaceAll(/\n */g, '');
};

// Takes the text of a file in assets/svgs. Decorative: the words beside it say what it is.
export const createIcon = (svg: string): IconComponent => {
  const drawing = { __html: contentsOf(svg) };

  const Icon: IconComponent = ({ className }) => {
    return createElement('svg', {
      className,
      'width': SIZE,
      'height': SIZE,
      'viewBox': '0 0 24 24',
      'fill': 'none',
      'stroke': 'currentColor',
      'strokeWidth': 1.7,
      'strokeLinecap': 'round',
      'strokeLinejoin': 'round',
      'aria-hidden': true,
      'dangerouslySetInnerHTML': drawing,
    });
  };

  return Icon;
};
