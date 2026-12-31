export type InstalledAppId = 'app-01' | 'app-02';
export type AppInfo = {
  id: InstalledAppId;
  name: string;
  subtitle: string;
  icon: string;
  scheme: string;
  apkAsset: string;
  version: string;
  versionCode: number;
  details: string;
};
export const TEST_RELEASE_TAG = 'mobile-apps-testing-v1';
export const REPOSITORY = 'mahmoudkhaliljobdiva-debug/Mobile-Applications';
export const RELEASE_API_URL = 'https://api.github.com/repos/' + REPOSITORY + '/releases/tags/' + TEST_RELEASE_TAG;
export const RELEASE_PAGE_URL = 'https://github.com/' + REPOSITORY + '/releases/tag/' + TEST_RELEASE_TAG;
export const APP_CATALOG: AppInfo[] = [
  {
    id: 'app-01', name: 'Photo Resizer & Compressor', subtitle: 'Photos · Private & offline',
    icon: '◈', scheme: 'app01://', apkAsset: 'app-01-photo-resizer.apk',
    version: '1.0.0', versionCode: 1, details: 'Resize, compress, crop and convert photos.',
  },
  {
    id: 'app-02', name: 'PDF Studio', subtitle: 'Documents · PDF tools',
    icon: '▤', scheme: 'pdfstudio02://', apkAsset: 'app-02-pdf-studio.apk',
    version: '1.0.0', versionCode: 1, details: 'Merge, edit and create PDFs.',
  },
];
export type RemoteVersion = { id: InstalledAppId; version: string; versionCode: number; apkAsset: string };
export function validateManifest(input: unknown): RemoteVersion[] {
  if (!input || typeof input !== 'object' || !('apps' in input) || !Array.isArray(input.apps)) throw new Error('Invalid update catalog.');
  const result: RemoteVersion[] = [];
  for (const app of input.apps) {
    const known = APP_CATALOG.find(k => k.id === app?.id);
    if (!known) continue;
    if (typeof app.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(app.version) || !Number.isInteger(app.versionCode) || app.versionCode < 1 || app.apkAsset !== known.apkAsset) continue;
    result.push({ id: known.id, version: app.version, versionCode: app.versionCode, apkAsset: known.apkAsset });
  }
  return result;
}
