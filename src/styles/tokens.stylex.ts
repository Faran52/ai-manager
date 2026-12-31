import * as stylex from '@stylexjs/stylex';

export const colors = stylex.defineConsts({
  background: 'var(--background)',
  card: 'var(--card)',
  popover: 'var(--popover)',
  foreground: 'var(--foreground)',
  muted: 'var(--muted)',
  mutedForeground: 'var(--muted-foreground)',
  foreground2: 'var(--foreground-2)',
  faint: 'var(--faint)',
  dim: 'var(--dim)',
  recess: 'var(--recess)',
  sidebar: 'var(--sidebar)',
  chrome: 'var(--chrome)',
  raised: 'var(--raised)',
  border: 'var(--border)',
  hair: 'var(--hair)',
  input: 'var(--input)',
  accent: 'var(--accent)',
  primary: 'var(--primary)',
  primaryForeground: 'var(--primary-foreground)',
  ring: 'var(--ring)',
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  destructive: 'var(--destructive)',
});

export const fonts = stylex.defineConsts({
  sans: 'var(--font-sans)',
  mono: 'var(--font-mono)',
});

export const textSizes = stylex.defineConsts({
  eyebrow: 'var(--text-eyebrow)',
  figure: 'var(--text-figure)',
  body: 'var(--text-body)',
  ui: 'var(--text-ui)',
  value: 'var(--text-value)',
  metric: 'var(--text-metric)',
});

export const radii = stylex.defineConsts({
  xs: 'var(--radius-xs)',
  sm: 'var(--radius-sm)',
  md: 'var(--radius-md)',
  lg: 'var(--radius-lg)',
  xl: 'var(--radius-xl)',
});

export const motion = stylex.defineConsts({
  fast: 'var(--motion-fast)',
  ease: 'var(--motion-ease)',
});
