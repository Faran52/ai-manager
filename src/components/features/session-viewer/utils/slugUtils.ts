const MAX_SLUG = 40;

export const slugOf = (title: string): string => {
  const dashed = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .slice(0, MAX_SLUG);
  const trimmed = dashed.replace(/^-|-$/gu, '');

  return trimmed.length > 0 ? trimmed : 'session';
};
