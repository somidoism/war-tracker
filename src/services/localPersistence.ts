import type { TrackerState } from '../types/tracker';
import type { WarMapState } from '../types/warMap';

export interface LocalDiskSnapshot {
  bundleVersion: 1;
  savedAt: number;
  tracker: TrackerState;
  warMap: WarMapState;
}

const ENDPOINT = '/api/local-data';

export async function loadLocalDiskSnapshot(): Promise<LocalDiskSnapshot | null> {
  try {
    const res = await fetch(ENDPOINT, { method: 'GET', cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<LocalDiskSnapshot>;
    if (!data || typeof data !== 'object' || !data.tracker || !data.warMap) {
      return null;
    }
    return {
      bundleVersion: 1,
      savedAt: typeof data.savedAt === 'number' ? data.savedAt : Date.now(),
      tracker: data.tracker,
      warMap: data.warMap,
    };
  } catch {
    return null;
  }
}

export async function saveLocalDiskSnapshot(
  tracker: TrackerState,
  warMap: WarMapState,
  keepalive = false
): Promise<boolean> {
  const payload: LocalDiskSnapshot = {
    bundleVersion: 1,
    savedAt: Date.now(),
    tracker,
    warMap,
  };
  try {
    const res = await fetch(ENDPOINT, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive,
    });
    return res.ok;
  } catch {
    return false;
  }
}
