// Settles the stored appearance before first paint. Keys match src/config/storageKeys.ts.
const root = document.documentElement;
const theme = localStorage.getItem('acm-theme');
const accent = localStorage.getItem('acm-accent') || 'cobalt';

const isDark = theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);

root.classList.toggle('dark', isDark);
root.dataset.theme = isDark ? 'dark' : 'light';

// A custom accent is a hex the token file knows nothing about, so it rides an inline --primary.
if (accent.startsWith('#')) {
  root.dataset.accent = 'custom';
  root.style.setProperty('--primary', accent);
}
else {
  root.dataset.accent = accent;
}

root.dataset.fontSize = localStorage.getItem('acm-font-size') || 'normal';
root.dataset.look = localStorage.getItem('acm-look') || 'flat';
