import { CONFIG } from '../core/config.js';

export const Storage = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(`${CONFIG.STORAGE_PREFIX}${key}`);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  },
  set(key, value) {
    try {
      localStorage.setItem(`${CONFIG.STORAGE_PREFIX}${key}`, JSON.stringify(value));
    } catch (e) { console.warn('Storage set error', e); }
  },
  remove(key) {
    localStorage.removeItem(`${CONFIG.STORAGE_PREFIX}${key}`);
  }
};