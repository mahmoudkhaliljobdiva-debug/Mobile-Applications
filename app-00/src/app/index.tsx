import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Application from 'expo-application';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing } from '@mobile-apps/core';
import { APP_CATALOG, RELEASE_PAGE_URL, type AppInfo, type InstalledAppId } from '../lib/app-catalog';
import { emptyRelease, fetchLatestRelease, type AvailableApp } from '../lib/release-service';
import { clearOldUpdateFiles, openSystemInstaller, prepareUpdate, type UpdatePackage, type UpdateProgress } from '../lib/update-download';
import { isNewerVersion, safeVersionCode, type UpdatableId } from '../lib/update-utils';

const themes = {
  dark: {
    gradient: ['#070D22', '#122448', '#23173F'] as const,
    text: '#FAFCFF', secondary: '#B2C1DE', accent: '#B3D3FF',
    surface: 'rgba(255,255,255,0.085)', border: 'rgba(255,255,255,0.16)',
    subtle: 'rgba(255,255,255,0.065)', topGlow: '#3566C0', bottomGlow: '#7947AC',
  },
  light: {
    gradient: ['#EAF0FF', '#DCE7FB', '#F4EAFC'] as const,
    text: '#182640', secondary: '#51657F', accent: '#2658A8',
    surface: 'rgba(255,255,255,0.55)', border: 'rgba(255,255,255,0.85)',
    subtle: 'rgba(255,255,255,0.42)', topGlow: '#B0CEFF', bottomGlow: '#E1C3F7',
  },
} as const;
type Palette = (typeof themes)[keyof typeof themes];

function Frosted({ children, palette }: { children: React.ReactNode; palette: Palette }) {
  return (
    <View style={[styles.glass, { borderColor: palette.border, backgroundColor: palette.surface }]}>
      <BlurView pointerEvents="none" style={StyleSheet.absoluteFill} intensity={36} tint={palette === themes.dark ? 'dark' : 'light'} />
      <View style={styles.glassBody}>{children}</View>
    </View>
  );
}
function Pill({ label, palette, highlight = false }: { label: string; palette: Palette; highlight?: boolean }) {
  return <View style={[styles.pill, { borderColor: highlight ? palette.accent : palette.border, backgroundColor: palette.subtle }]}>
    <Text style={[styles.pillText, { color: highlight ? palette.accent : palette.secondary }]}>{label}</Text>
  </View>;
}
function Action({ label, onPress, palette, primary = false, disabled = false }: {
  label: string; onPress: () => void; palette: Palette; primary?: boolean; disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={onPress}
      style={({ pressed }) => [styles.action, primary ? styles.primary : { backgroundColor: palette.subtle, borderColor: palette.border }, { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}>
      <Text style={[styles.actionText, { color: primary ? '#10213E' : palette.text }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
type UpdatePhase = 'downloading' | 'installing' | 'awaiting';
type UpdateState = { id: UpdatableId; phase: UpdatePhase; progress: UpdateProgress };
function DownloadProgressBar({ progress, phase, palette }: { progress: UpdateProgress; phase: UpdatePhase; palette: Palette }) {
  const progressValue = progress.percent ?? 0;
  const heading = phase === 'downloading'
    ? progress.percent === null ? 'Downloading update…' : 'Downloading… ' + progress.percent + '%'
    : phase === 'installing' ? 'Downloaded. Opening Android installer…'
      : 'Installer opened · approve the update in Android';
  return (
    <View style={styles.progressWrap}>
      <View style={styles.headerRow}>
        <Text style={[styles.progressLabel, { color: palette.text }]}>{heading}</Text>
        <Text style={[styles.small, { color: palette.secondary }]}>
          {progress.total
            ? (progress.written / 1024 / 1024).toFixed(1) + ' / ' + (progress.total / 1024 / 1024).toFixed(1) + ' MB'
            : progress.written > 0 ? (progress.written / 1024 / 1024).toFixed(1) + ' MB' : ''}
        </Text>
      </View>
      <View style={[styles.progressTrack, { backgroundColor: palette.subtle, borderColor: palette.border }]}>
        <View style={[styles.progressFill, { width: progress.percent === null ? '12%' : (progressValue + '%') as `${number}%` }]} />
      </View>
    </View>
  );
}
async function checkScheme(scheme: string) {
  try { return await Linking.canOpenURL(scheme); } catch { return false; }
}

export default function HubScreen() {
  const palette = useColorScheme() === 'light' ? themes.light : themes.dark;
  const insets = useSafeAreaInsets();
  const [release, setRelease] = useState(emptyRelease);
  const [installed, setInstalled] = useState<Record<InstalledAppId, boolean>>({ 'app-01': false, 'app-02': false });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('Checking the latest builds…');
  const [update, setUpdate] = useState<UpdateState | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const updateRunning = useRef(false);
  const installedHubCode = Application.applicationId === 'com.mahmoudkhalil.unitconverter'
    ? safeVersionCode(Application.nativeBuildVersion) : null;
  const hubHasUpdate = isNewerVersion(installedHubCode, release.hub.versionCode)
    && release.hub.downloadUrl !== null;

  const scan = useCallback(async () => {
    const [photo, pdf] = await Promise.all([checkScheme(APP_CATALOG[0].scheme), checkScheme(APP_CATALOG[1].scheme)]);
    setInstalled({ 'app-01': photo, 'app-02': pdf });
  }, []);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const current = await fetchLatestRelease();
      setRelease(current);
      setMessage(current.publishedAt ? 'Test release updated ' + new Date(current.publishedAt).toLocaleDateString() : 'Latest test release available.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to check for the latest builds.');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    void clearOldUpdateFiles().catch(() => undefined);
    void Promise.resolve().then(() => { void scan(); void refresh(); });
    const listener = AppState.addEventListener('change', next => {
      if (next === 'active') { void scan(); void refresh(); }
    });
    return () => listener.remove();
  }, [scan, refresh]);

  async function openApp(item: AppInfo) {
    try { await Linking.openURL(item.scheme); } catch {
      Alert.alert('App not found', 'Download and install ' + item.name + ', then try again.');
    }
  }
  function beginUpdate(item: UpdatePackage) {
    if (updateRunning.current) return;
    updateRunning.current = true;
    setUpdateMessage(null);
    setUpdate({ id: item.id, phase: 'downloading', progress: { written: 0, total: item.sizeBytes, percent: 0 } });
    void (async () => {
      try {
        const uri = await prepareUpdate(item, progress => {
          setUpdate({ id: item.id, phase: 'downloading', progress });
        });
        setUpdate({ id: item.id, phase: 'installing', progress: { written: item.sizeBytes ?? 1, total: item.sizeBytes, percent: 100 } });
        await openSystemInstaller(uri);
        setUpdate({ id: item.id, phase: 'awaiting', progress: { written: item.sizeBytes ?? 1, total: item.sizeBytes, percent: 100 } });
        setUpdateMessage('Android handles installation confirmation. You can return and retry without downloading the APK again.');
      } catch (error) {
        setUpdate(null);
        const message = error instanceof Error ? error.message : 'Could not prepare this update.';
        setUpdateMessage(message);
        Alert.alert('Update could not start', message);
      } finally {
        updateRunning.current = false;
      }
    })();
  }
  function updateHub() {
    if (!release.hub.downloadUrl || release.hub.versionCode === null) {
      Alert.alert('No published hub update', 'Refresh the list or check again after a new APK is published.');
      return;
    }
    if (!isNewerVersion(installedHubCode, release.hub.versionCode)) {
      Alert.alert('App 00 is up to date', 'This installation already has the latest published Android build.');
      return;
    }
    beginUpdate({ id: 'app-00', downloadUrl: release.hub.downloadUrl,
      versionCode: release.hub.versionCode, sizeBytes: release.hub.fileSize });
  }
  function updateApp(item: AvailableApp) {
    if (!item.downloadUrl) return;
    beginUpdate({ id: item.id, downloadUrl: item.downloadUrl,
      versionCode: item.versionCode, sizeBytes: item.fileSize });
  }
  function releasesPage() {
    void Linking.openURL(RELEASE_PAGE_URL).catch(() => Alert.alert('Unavailable', 'Please try again.'));
  }

  const ready = APP_CATALOG.filter(a => release.apps[a.id].downloadUrl !== null).length;
  const isDownloading = update !== null && update.phase !== 'awaiting';
  return (
    <LinearGradient colors={[...palette.gradient]} style={styles.root} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <View pointerEvents="none" style={[styles.orb, { top: -35, right: -95, backgroundColor: palette.topGlow }]} />
      <View pointerEvents="none" style={[styles.orb, { top: 440, left: -170, backgroundColor: palette.bottomGlow, width: 325, height: 325 }]} />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 38 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Text style={[styles.eyebrow, { color: palette.accent }]}>YOUR MOBILE ECOSYSTEM</Text>
            <Pill label="APP 00" palette={palette} />
          </View>
          <Text style={[styles.title, { color: palette.text }]}>Mobile Apps<Text style={{ color: palette.accent }}>.</Text></Text>
          <Text style={[styles.tagline, { color: palette.secondary }]}>All your favorite tools. One beautiful home.</Text>
        </View>

        <Frosted palette={palette}>
          <View style={styles.row}>
            <View style={styles.heroIcon}><Text style={styles.heroGlyph}>✦</Text></View>
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={[styles.heroTitle, { color: palette.text }]}>Your toolkit, together.</Text>
              <Text style={[styles.description, { color: palette.secondary }]}>Explore, open, and get the newest Android test versions.</Text>
            </View>
          </View>
          <View style={[styles.stats, { borderTopColor: palette.border }]}>
            <View><Text style={[styles.statNumber, { color: palette.text }]}>30</Text><Text style={[styles.statLabel, { color: palette.secondary }]}>Planned</Text></View>
            <View><Text style={[styles.statNumber, { color: palette.text }]}>03</Text><Text style={[styles.statLabel, { color: palette.secondary }]}>Created</Text></View>
            <View><Text style={[styles.statNumber, { color: palette.text }]}>{ready.toString().padStart(2, '0')}</Text><Text style={[styles.statLabel, { color: palette.secondary }]}>Downloads</Text></View>
          </View>
        </Frosted>

        <Frosted palette={palette}>
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: '#506FD0' }]}><Text style={styles.iconText}>↻</Text></View>
            <View style={styles.appMeta}>
              <Text style={[styles.appName, { color: palette.text }]}>Update App 00</Text>
              <Text style={[styles.small, { color: palette.secondary }]}>
                Current v{Application.nativeApplicationVersion ?? 'unknown'} ·
                Latest v{release.hub.version ?? 'checking'}
              </Text>
            </View>
            <Pill label={hubHasUpdate ? 'Update' : 'Hub'} palette={palette} highlight={hubHasUpdate} />
          </View>
          <Text style={[styles.description, { color: palette.secondary }]}>
            Check for updates here. When available, the APK downloads privately in app cache with a progress bar,
            then Android opens the installation confirmation automatically.
          </Text>
          <Action label={hubHasUpdate ? '↻ Update App 00' : 'Check App 00 updates'} palette={palette}
            primary disabled={isDownloading} onPress={updateHub} />
          {update?.id === 'app-00' && <DownloadProgressBar progress={update.progress} phase={update.phase} palette={palette} />}
        </Frosted>

        <View style={[styles.headerRow, { paddingHorizontal: 5, marginTop: 10 }]}>
          <View>
            <Text style={[styles.sectionHeading, { color: palette.text }]}>Explore apps</Text>
            <Text style={[styles.small, { color: palette.secondary }]}>Independent apps, shared quality.</Text>
          </View>
          <Pressable onPress={() => { void scan(); void refresh(); }} disabled={loading} accessibilityRole="button"
            style={[styles.refresh, { borderColor: palette.border, backgroundColor: palette.subtle }]}>
            {loading ? <ActivityIndicator color={palette.accent} size="small" /> :
              <Text style={[styles.refreshLabel, { color: palette.accent }]}>↻ Refresh</Text>}
          </Pressable>
        </View>

        <Frosted palette={palette}>
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: '#168F8E' }]}><Text style={styles.iconText}>⇆</Text></View>
            <View style={styles.appMeta}>
              <Text style={[styles.appName, { color: palette.text }]}>Unit Converter</Text>
              <Text style={[styles.small, { color: palette.secondary }]}>Built-in · Works offline</Text>
            </View>
            <Pill label="Included" palette={palette} highlight />
          </View>
          <Text style={[styles.description, { color: palette.secondary }]}>Convert length, mass, temperature, area, volume and more.</Text>
          <Action label="Open Unit Converter  ↗" palette={palette} primary onPress={() => router.push('/converter')} />
        </Frosted>

        {APP_CATALOG.map(app => {
          const latest = release.apps[app.id];
          const available = !!latest.downloadUrl;
          return (
            <Frosted key={app.id} palette={palette}>
              <View style={styles.row}>
                <View style={[styles.icon, { backgroundColor: app.id === 'app-01' ? '#7771DE' : '#E17B90' }]}>
                  <Text style={styles.iconText}>{app.icon}</Text>
                </View>
                <View style={styles.appMeta}>
                  <Text style={[styles.appName, { color: palette.text }]}>{app.name}</Text>
                  <Text style={[styles.small, { color: palette.secondary }]}>{app.subtitle}</Text>
                </View>
                <Pill label={installed[app.id] ? 'Installed' : 'Android'} palette={palette} highlight={installed[app.id]} />
              </View>
              <Text style={[styles.description, { color: palette.secondary }]}>{app.details}</Text>
              <View style={styles.headerRow}>
                <Text style={[styles.latest, { color: palette.accent }]}>Latest v{latest.version}</Text>
                <Text style={[styles.small, { color: palette.secondary }]}>
                  {latest.fileSize ? (latest.fileSize / (1024 * 1024)).toFixed(1) + ' MB' : 'Test build'}
                </Text>
              </View>
              <View style={styles.buttons}>
                {installed[app.id] && <View style={{ flex: 1 }}>
                  <Action label="Open" palette={palette} onPress={() => { void openApp(app); }} />
                </View>}
                <View style={{ flex: 1 }}>
                  <Action label={installed[app.id] ? '↻ Update' : 'Install'} palette={palette}
                    primary disabled={!available || isDownloading}
                    onPress={() => updateApp(latest)} />
                </View>
              </View>
              {update?.id === app.id && <DownloadProgressBar progress={update.progress} phase={update.phase} palette={palette} />}
              {!available && <Text style={[styles.small, { color: palette.secondary }]}>No published APK yet. Refresh after the release is uploaded.</Text>}
            </Frosted>
          );
        })}

        <Frosted palette={palette}>
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: '#607291' }]}><Text style={styles.iconText}>＋</Text></View>
            <View style={styles.appMeta}>
              <Text style={[styles.appName, { color: palette.text }]}>App 03 — App 29</Text>
              <Text style={[styles.small, { color: palette.secondary }]}>27 more applications on the roadmap</Text>
            </View>
            <Pill label="Soon" palette={palette} />
          </View>
        </Frosted>
        <View style={styles.footer}>
          {!!updateMessage && <Text style={[styles.description, { color: palette.text }]}>{updateMessage}</Text>}
          <Text style={[styles.eyebrow, { color: palette.accent }]}>LATEST RELEASES</Text>
          <Text style={[styles.small, { color: palette.secondary }]}>{message}</Text>
          <Text style={[styles.small, { color: palette.secondary }]}>
            APKs are downloaded only into private temporary cache, not Downloads. Android still requires your approval to install. App 01/02 installed versions cannot be reliably read by this Hub yet.
          </Text>
          <Action label="View releases" onPress={releasesPage} palette={palette} />
        </View>
      </ScrollView>
    </LinearGradient>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1 },
  orb: { position: 'absolute', width: 270, height: 270, borderRadius: 165, opacity: 0.3 },
  content: { paddingHorizontal: 18, gap: 16, maxWidth: 650, width: '100%', alignSelf: 'center' },
  header: { paddingHorizontal: 5, gap: 7 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontSize: 10, letterSpacing: 2.3, fontWeight: '800' },
  title: { fontSize: 43, fontWeight: '800', letterSpacing: -1.6 },
  tagline: { fontSize: 14, lineHeight: 22 },
  glass: { borderRadius: 25, borderWidth: 1, overflow: 'hidden', elevation: 3 },
  glassBody: { padding: 17, gap: 14 },
  pill: { borderRadius: 24, paddingVertical: 6, paddingHorizontal: 10, borderWidth: 1 },
  pillText: { fontSize: 10, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  heroIcon: { width: 69, height: 69, backgroundColor: '#5877DE', borderRadius: 19, justifyContent: 'center', alignItems: 'center', transform: [{ rotate: '-7deg' }] },
  heroGlyph: { fontSize: 38, color: '#FFFFFF', fontWeight: '800' },
  heroTitle: { fontSize: 20, fontWeight: '800' },
  description: { fontSize: 13, lineHeight: 20 },
  stats: { flexDirection: 'row', justifyContent: 'space-around', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 13 },
  statNumber: { textAlign: 'center', fontSize: 27, fontWeight: '800' },
  statLabel: { textAlign: 'center', fontSize: 11, fontWeight: '600' },
  sectionHeading: { fontSize: 22, fontWeight: '800' },
  small: { fontSize: 12, lineHeight: 19 },
  refresh: { paddingHorizontal: 13, minWidth: 85, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1 },
  refreshLabel: { fontWeight: '800', fontSize: 12 },
  icon: { width: 56, height: 56, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  iconText: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  appMeta: { flex: 1, gap: 3 },
  appName: { fontWeight: '800', fontSize: 17 },
  latest: { fontSize: 12, fontWeight: '800' },
  buttons: { flexDirection: 'row', gap: 9 },
  action: { borderWidth: 1, borderRadius: 15, minHeight: 49, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 15 },
  primary: { backgroundColor: '#BDD7FF', borderColor: '#E5F0FF' },
  actionText: { fontSize: 13, fontWeight: '800' },
  progressWrap: { gap: 8, paddingTop: 2 },
  progressLabel: { fontWeight: '700', fontSize: 12, flexShrink: 1 },
  progressTrack: { height: 11, borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 8, backgroundColor: '#8DB9FF' },
  footer: { paddingHorizontal: 12, paddingTop: 15, gap: Spacing.two },
});
