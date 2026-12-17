import { CONFIG } from './config.js';

const STORAGE_KEY = `${CONFIG.STORAGE_PREFIX}theme`;
const THEMES = { DARK: 'dark', LIGHT: 'light' };

export const ThemeManager = {
  current: THEMES.DARK,

  init() {
    const saved = localStorage.getItem(STORAGE_KEY);
    const prefersLight = window.matchMedia?.('(prefers-color-scheme: light)').matches;
    this.current = saved || (prefersLight ? THEMES.LIGHT : THEMES.DARK);
    this.apply(this.current);
    this.bindToggle();
    return this.current;
  },

  apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    this.current = theme;
    localStorage.setItem(STORAGE_KEY, theme);
  },

  toggle() {
    const next = this.current === THEMES.DARK ? THEMES.LIGHT : THEMES.DARK;
    this.apply(next);
    return next;
  },

  bindToggle() {
    const btn = document.getElementById('themeToggle');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const next = this.toggle();
      window.dispatchEvent(new CustomEvent('theme:change', { detail: { theme: next } }));
    });
  }
};