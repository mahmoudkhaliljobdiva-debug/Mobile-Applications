const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withVisibleApps(config) {
  return withAndroidManifest(config, (configWithManifest) => {
    const manifest = configWithManifest.modResults.manifest;
    const schemes = ['app01', 'pdfstudio02'];
    const queries = manifest.queries?.[0] ?? { intent: [] };
    queries.intent = queries.intent ?? [];
    for (const scheme of schemes) {
      if (queries.intent.some(i => i.data?.some(d => d.$?.['android:scheme'] === scheme))) continue;
      queries.intent.push({
        action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
        data: [{ $: { 'android:scheme': scheme } }],
      });
    }
    manifest.queries = [queries];
    return configWithManifest;
  });
};
