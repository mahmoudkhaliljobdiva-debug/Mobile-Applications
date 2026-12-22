import { REPOSITORY, type InstalledAppId } from './app-catalog';

export type UpdatableId = InstalledAppId | 'app-00';
const ASSETS: Record<UpdatableId, string> = {
  'app-00': 'app-00-hub.apk',
  'app-01': 'app-01-photo-resizer.apk',
  'app-02': 'app-02-pdf-studio.apk',
};

export function safeUpdateUrl(id: UpdatableId, url: string): boolean {
  // Reject redirects to attacker-controlled, unrecognized or non-release URLs.
  // The download client itself may follow redirects from GitHub's trusted asset endpoint.
  const base = 'https://github.com/' + REPOSITORY + '/releases/download/';
  if (!url.startsWith(base) || url.includes('?') || url.includes('#')) return false;
  const rest = url.slice(base.length);
  const parts = rest.split('/');
  return parts.length === 2 && parts[0] === 'mobile-apps-testing-v1' && parts[1] === ASSETS[id];
}

export function safeVersionCode(value: unknown): number | null {
  const parsed = typeof value === 'string' && /^[1-9]\d*$/.test(value)
    ? Number(value)
    : typeof value === 'number' ? value : NaN;
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
}

export function isNewerVersion(installedCode: unknown, latestCode: unknown): boolean {
  const installed = safeVersionCode(installedCode);
  const latest = safeVersionCode(latestCode);
  return installed !== null && latest !== null && latest > installed;
}
