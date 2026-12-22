import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { safeUpdateUrl, safeVersionCode, type UpdatableId } from './update-utils';

export type UpdatePackage = {
  id: UpdatableId;
  downloadUrl: string;
  versionCode: number;
  sizeBytes: number | null;
};
export type UpdateProgress = { written: number; total: number | null; percent: number | null };

const CACHE_FOLDER = 'mobile-apk-updates/';
const MIN_APK_SIZE = 100_000;
const GRANT_READ_URI_PERMISSION = 1;

function cacheFolder(): string {
  if (!FileSystem.cacheDirectory) throw new Error('Application cache is not available.');
  return FileSystem.cacheDirectory + CACHE_FOLDER;
}
function cachedFile(pkg: UpdatePackage): string {
  return cacheFolder() + pkg.id + '-v' + pkg.versionCode + '.apk';
}
async function validApk(uri: string, sizeBytes: number | null): Promise<boolean> {
  const stat = await FileSystem.getInfoAsync(uri);
  if (!stat.exists || stat.isDirectory || typeof stat.size !== 'number' || stat.size < MIN_APK_SIZE) return false;
  if (sizeBytes !== null && sizeBytes !== stat.size) return false;
  // APKs are ZIP containers. Reject GitHub HTML error pages and partial downloads.
  const prefix = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64, position: 0, length: 4,
  });
  return prefix.startsWith('UEsDB'); // bytes 50 4B 03 04
}

export async function clearOldUpdateFiles(keepId?: string): Promise<void> {
  if (Platform.OS !== 'android' || !FileSystem.cacheDirectory) return;
  const folder = cacheFolder();
  const info = await FileSystem.getInfoAsync(folder);
  if (!info.exists) return;
  for (const entry of await FileSystem.readDirectoryAsync(folder)) {
    if (!/^(app-00|app-01|app-02)-v\d+\.apk$/.test(entry) || entry === keepId) continue;
    try { await FileSystem.deleteAsync(folder + entry, { idempotent: true }); } catch { /* Cache cleanup is best effort. */ }
  }
}

export async function prepareUpdate(
  pkg: UpdatePackage, notify: (progress: UpdateProgress) => void,
): Promise<string> {
  if (Platform.OS !== 'android') throw new Error('APK updates are only available on Android.');
  if (!safeUpdateUrl(pkg.id, pkg.downloadUrl) || safeVersionCode(pkg.versionCode) === null)
    throw new Error('The update URL or version is invalid.');
  if (pkg.sizeBytes !== null && (!Number.isSafeInteger(pkg.sizeBytes) || pkg.sizeBytes < MIN_APK_SIZE))
    throw new Error('Invalid update package metadata.');
  const folder = cacheFolder();
  await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
  const file = cachedFile(pkg);
  // Reuse verified cached downloads after an interrupted installer, avoiding repeated downloads.
  if (await validApk(file, pkg.sizeBytes)) {
    notify({ written: pkg.sizeBytes ?? 1, total: pkg.sizeBytes, percent: 100 });
    return file;
  }
  await FileSystem.deleteAsync(file, { idempotent: true });
  try {
    const download = FileSystem.createDownloadResumable(pkg.downloadUrl, file, {
      headers: { Accept: 'application/octet-stream' },
    }, event => {
      const written = event.totalBytesWritten;
      const total = pkg.sizeBytes ?? (event.totalBytesExpectedToWrite > 0 ? event.totalBytesExpectedToWrite : null);
      const percent = total && total > 0 ? Math.min(99, Math.round(written * 100 / total)) : null;
      notify({ written, total, percent });
    });
    const result = await download.downloadAsync();
    if (!result || result.status < 200 || result.status >= 300) throw new Error('APK download failed.');
    if (!(await validApk(file, pkg.sizeBytes))) throw new Error('The downloaded APK is incomplete or invalid.');
    notify({ written: pkg.sizeBytes ?? 1, total: pkg.sizeBytes, percent: 100 });
    return file;
  } catch (error) {
    await FileSystem.deleteAsync(file, { idempotent: true }).catch(() => undefined);
    throw error;
  }
}

export async function openSystemInstaller(fileUri: string): Promise<void> {
  if (Platform.OS !== 'android') throw new Error('Android installer is unavailable.');
  // A FileProvider content URI grants only temporary read access to Android.
  // This does not add an APK to the phone's Downloads folder.
  const uri = await FileSystem.getContentUriAsync(fileUri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: uri,
    type: 'application/vnd.android.package-archive',
    flags: GRANT_READ_URI_PERMISSION,
  });
}
