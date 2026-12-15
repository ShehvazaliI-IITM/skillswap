import { APP_CONFIG } from '../config';
import { createSeedState } from '../data/seedData';
import type { AppState } from '../types';

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.storageKey);
    if (!raw) {
      const fresh = createSeedState();
      saveAppState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as AppState;
    if (
      !parsed ||
      !Array.isArray(parsed.members) ||
      !Array.isArray(parsed.offers) ||
      !Array.isArray(parsed.bookings) ||
      !Array.isArray(parsed.ledger)
    ) {
      const fresh = createSeedState();
      saveAppState(fresh);
      return fresh;
    }
    return parsed;
  } catch {
    const fresh = createSeedState();
    saveAppState(fresh);
    return fresh;
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(state));
  } catch {
    // Ignore quota errors in constrained environments
  }
}

export function resetAppState(): AppState {
  const fresh = createSeedState();
  saveAppState(fresh);
  return fresh;
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(APP_CONFIG.themeStorageKey);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    window.localStorage.setItem(APP_CONFIG.themeStorageKey, theme);
  } catch {
    // ignore
  }
}
