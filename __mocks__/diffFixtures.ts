// The changed rows on the page as a unified diff writes them. The kit draws the
// sign and the highlighted tokens apart, so no one element holds the whole line.
export const changedRows = (): readonly string[] => {
  const lines = [...document.querySelectorAll<HTMLElement>('.burni-diff__line[data-mark]')];

  return lines
    .map((row) => {
      const text = row.querySelector('.burni-diff__text')?.textContent ?? '';
      const sign = row.dataset.mark === 'added' ? '+' : '-';
      return `${sign}${text}`;
    });
};
