import {
  APP_CATALOG, RELEASE_API_URL, type InstalledAppId, type RemoteVersion, validateManifest,
} from './app-catalog';
import { safeUpdateUrl, safeVersionCode } from './update-utils';

type GitHubAsset = { name: string; browser_download_url: string; size: number };
type GitHubRelease = { published_at: string | null; assets: GitHubAsset[] };

export type AvailableApp = {
  id: InstalledAppId;
  version: string;
  versionCode: number;
  downloadUrl: string | null;
  fileSize: number | null;
};
export type HubUpdate = {
  version: string | null;
  versionCode: number | null;
  downloadUrl: string | null;
  fileSize: number | null;
};
export type ReleaseState = {
  hub: HubUpdate;
  apps: Record<InstalledAppId, AvailableApp>;
  publishedAt: string | null;
};

export function emptyRelease(): ReleaseState {
  return {
    hub: { version: null, versionCode: null, downloadUrl: null, fileSize: null },
    apps: {
      'app-01': { id: 'app-01', version: APP_CATALOG[0].version, versionCode: APP_CATALOG[0].versionCode, downloadUrl: null, fileSize: null },
      'app-02': { id: 'app-02', version: APP_CATALOG[1].version, versionCode: APP_CATALOG[1].versionCode, downloadUrl: null, fileSize: null },
    },
    publishedAt: null,
  };
}

export async function fetchLatestRelease(): Promise<ReleaseState> {
  const response = await fetch(RELEASE_API_URL, { headers: { Accept: 'application/vnd.github+json' } });
  if (!response.ok) throw new Error(response.status === 404
    ? 'Test APKs have not been published yet.' : 'Could not check the release server.');
  const release: GitHubRelease = await response.json();
  if (!Array.isArray(release.assets)) throw new Error('Release data was invalid.');
  const known = emptyRelease();
  const catalogFile = release.assets.find(a => a.name === 'app-catalog.json');
  let versionRecords: RemoteVersion[] = [];
  let hubRecord: { version: string; versionCode: number } | null = null;

  if (catalogFile) {
    try {
      const catalogResponse = await fetch(catalogFile.browser_download_url);
      if (catalogResponse.ok) {
        const data: unknown = await catalogResponse.json();
        versionRecords = validateManifest(data);
        if (data && typeof data === 'object' && 'apps' in data && Array.isArray(data.apps)) {
          const record = data.apps.find((value: unknown) => value !== null && typeof value === 'object'
            && 'id' in value && value.id === 'app-00');
          if (record?.apkAsset === 'app-00-hub.apk' &&
              typeof record.version === 'string' && /^\d+\.\d+\.\d+$/.test(record.version) &&
              safeVersionCode(record.versionCode) !== null) {
            hubRecord = { version: record.version, versionCode: record.versionCode };
          }
        }
      }
    } catch { /* Leave self-update unavailable if registry cannot be validated. */ }
  }

  const hubAsset = release.assets.find(a => a.name === 'app-00-hub.apk');
  if (hubRecord && hubAsset && safeUpdateUrl('app-00', hubAsset.browser_download_url)) {
    known.hub = { ...hubRecord, downloadUrl: hubAsset.browser_download_url, fileSize: hubAsset.size };
  }

  for (const app of APP_CATALOG) {
    const asset = release.assets.find(a => a.name === app.apkAsset);
    const external = asset?.browser_download_url ?? null;
    const valid = external !== null && safeUpdateUrl(app.id, external);
    const remote = versionRecords.find(record => record.id === app.id);
    known.apps[app.id] = {
      id: app.id, version: remote?.version ?? app.version,
      versionCode: remote?.versionCode ?? app.versionCode,
      downloadUrl: valid ? external : null, fileSize: valid ? asset?.size ?? null : null,
    };
  }

  known.publishedAt = release.published_at ?? null;
  return known;
}
