import type { PersistentRecords } from './types';

const STORAGE_KEY = 'rasta_rush_records_v1';

const DEFAULT_RECORDS: PersistentRecords = {
  bestScore: 0,
  bestLevel: 1,
  muted: false,
};

export function loadRecords(): PersistentRecords {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECORDS };
    const parsed = JSON.parse(raw) as Partial<PersistentRecords>;
    return {
      bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? Math.max(0, Math.floor(parsed.bestScore)) : 0,
      bestLevel: typeof parsed.bestLevel === 'number' && Number.isFinite(parsed.bestLevel) ? Math.max(1, Math.floor(parsed.bestLevel)) : 1,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
    };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
}

export function saveRecords(records: PersistentRecords): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}
