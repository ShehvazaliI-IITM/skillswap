import { APP_CONFIG } from '../config';
import { createSeedState } from '../data/seedData';
import type { AppState, ThemeId } from '../types';

const SOUND_KEY = 'skillswap_sound_enabled_v1';
const VALID_THEMES: ThemeId[] = [
  'obsidian-emerald',
  'midnight-sapphire',
  'royal-amethyst',
  'porcelain-light',
];

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.storageKey);
    if (!raw) {
      const fresh = createSeedState();
      saveAppState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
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
    const fallback = createSeedState();
    return {
      ...fallback,
      ...parsed,
      sessionMessages: Array.isArray(parsed.sessionMessages)
        ? parsed.sessionMessages
        : fallback.sessionMessages,
      sessionNotes:
        parsed.sessionNotes && typeof parsed.sessionNotes === 'object'
          ? parsed.sessionNotes
          : fallback.sessionNotes,
      sessionScratchpads:
        parsed.sessionScratchpads && typeof parsed.sessionScratchpads === 'object'
          ? parsed.sessionScratchpads
          : fallback.sessionScratchpads,
      sessionChecklists:
        parsed.sessionChecklists && typeof parsed.sessionChecklists === 'object'
          ? parsed.sessionChecklists
          : fallback.sessionChecklists,
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : fallback.notifications,
      skillRequests: Array.isArray(parsed.skillRequests)
        ? parsed.skillRequests
        : fallback.skillRequests,
      bookmarks:
        parsed.bookmarks && typeof parsed.bookmarks === 'object'
          ? parsed.bookmarks
          : fallback.bookmarks,
      nextRequestSeq: parsed.nextRequestSeq ?? fallback.nextRequestSeq,
      nextMessageSeq: parsed.nextMessageSeq ?? fallback.nextMessageSeq,
      nextNotificationSeq:
        parsed.nextNotificationSeq ?? fallback.nextNotificationSeq,
    };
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

export function loadThemeId(): ThemeId {
  try {
    const saved = window.localStorage.getItem(APP_CONFIG.themeStorageKey);
    if (saved && (VALID_THEMES as string[]).includes(saved)) {
      return saved as ThemeId;
    }
    if (saved === 'light') return 'porcelain-light';
    if (saved === 'dark') return 'obsidian-emerald';
  } catch {
    // ignore
  }
  return 'obsidian-emerald';
}

export function saveThemeId(theme: ThemeId): void {
  try {
    window.localStorage.setItem(APP_CONFIG.themeStorageKey, theme);
  } catch {
    // ignore
  }
}

export function loadSoundEnabled(): boolean {
  try {
    const saved = window.localStorage.getItem(SOUND_KEY);
    if (saved === '0') return false;
  } catch {
    // ignore
  }
  return true;
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}
