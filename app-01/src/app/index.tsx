import { useRef, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat, type ImageResult } from 'expo-image-manipulator';
import * as Sharing from 'expo-sharing';
import { AppButton, AppCard, AppScreen, ThemedText, useTheme } from '@mobile-apps/core';
import { targetSize } from '@/utils/resize';

export default function HomeScreen() {
  const theme = useTheme();
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [output, setOutput] = useState<ImageResult | null>(null);
  const [width, setWidth] = useState('1080');
  const [quality, setQuality] = useState(0.8);
  const [format, setFormat] = useState<'jpeg' | 'png'>('jpeg');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const working = useRef(false);

  async function perform(action: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setMessage('');
    try { await action(); }
    catch { setMessage('Unable to complete this action. Try another photo or a smaller width.'); }
    finally { working.current = false; setBusy(false); }
  }
  function choosePhoto() {
    void perform(async () => {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: false });
      if (result.canceled) return;
      const selected = result.assets[0];
      if (!selected || !selected.uri || !Number.isFinite(selected.width) || !Number.isFinite(selected.height) || selected.width < 1 || selected.height < 1) {
        setMessage('This image could not be read. Choose a different photo.'); return;
      }
      setPhoto(selected);
      setWidth(String(Math.min(1080, selected.width)));
      setOutput(null);
    });
  }
  function resize() {
    if (!photo) return;
    void perform(async () => {
      const size = targetSize(width, photo.width, photo.height);
      if (!size) { setMessage('Enter a whole width from 1 to 4096 pixels. Output must be at most 16 megapixels.'); return; }
      const context = ImageManipulator.manipulate(photo.uri);
      try {
        context.resize(size);
        const rendered = await context.renderAsync();
        try {
          setOutput(await rendered.saveAsync({ format: format === 'png' ? SaveFormat.PNG : SaveFormat.JPEG, compress: quality }));
          setMessage('Ready to export. Your original photo is unchanged.');
        } finally { rendered.release(); }
      } finally { context.release(); }
    });
  }
  function share() {
    if (!output) return;
    void perform(async () => {
      if (!(await Sharing.isAvailableAsync())) { setMessage('Sharing is unavailable on this device.'); return; }
      await Sharing.shareAsync(output.uri, { mimeType: format === 'png' ? 'image/png' : 'image/jpeg', dialogTitle: 'Export resized photo' });
    });
  }
  const size = photo ? targetSize(width, photo.width, photo.height) : null;
  return <AppScreen>
          <ThemedText type="smallBold" themeColor="textSecondary">PHOTO TOOLS / 01</ThemedText>
          <ThemedText type="title" style={styles.title}>Photo Resizer</ThemedText>
          <ThemedText themeColor="textSecondary">Smaller photos. Same memories.</ThemedText>
          <AppButton label={photo ? "Choose another photo" : "Choose a photo"} onPress={choosePhoto} selected disabled={busy} />
          {!photo && <AppCard>
            <ThemedText type="subtitle">Make room for more.</ThemedText>
            <ThemedText themeColor="textSecondary">Choose a photo, set its width, then export a smaller copy. Everything is processed on your device.</ThemedText>
          </AppCard>}
          {photo && <>
            <Image source={{ uri: output?.uri ?? photo.uri }} style={[styles.preview, { backgroundColor: theme.backgroundElement }]} accessibilityLabel={output ? 'Resized photo preview' : 'Original photo preview'} resizeMode="contain" />
            <ThemedText type="small" themeColor="textSecondary">Original: {photo.width} × {photo.height} px</ThemedText>
            <AppCard>
              <ThemedText type="smallBold">Width in pixels · proportions preserved</ThemedText>
              <TextInput accessibilityLabel="Width in pixels" value={width} editable={!busy} onChangeText={(value) => { setWidth(value); setOutput(null); setMessage(''); }} keyboardType="number-pad" maxLength={5} selectTextOnFocus style={[styles.input, { color: theme.text, borderColor: theme.textSecondary }]} />
              <View style={styles.row}>{[640, 1080, 1920].map((value) => <AppButton key={value} label={String(value)} onPress={() => { setWidth(String(value)); setOutput(null); setMessage(''); }} selected={width === String(value)} disabled={busy} />)}</View>
              <ThemedText type="small" themeColor="textSecondary">{size ? `Output: ${size.width} × ${size.height} px` : 'Enter a valid width to continue.'}</ThemedText>
              <ThemedText type="smallBold">File format</ThemedText>
              <View style={styles.row}>{(['jpeg', 'png'] as const).map((value) => <AppButton key={value} label={value.toUpperCase()} onPress={() => { setFormat(value); setOutput(null); setMessage(''); }} selected={format === value} disabled={busy} />)}</View>
              {format === 'jpeg' ? <>
                <ThemedText type="smallBold">JPEG quality</ThemedText>
                <View style={styles.row}>{[0.6, 0.8, 1].map((value) => <AppButton key={value} label={`${Math.round(value * 100)}%`} onPress={() => { setQuality(value); setOutput(null); setMessage(''); }} selected={quality === value} disabled={busy} />)}</View>
                <ThemedText type="small" themeColor="textSecondary">Lower quality usually produces a smaller file. JPEG does not preserve transparency.</ThemedText>
              </> : <ThemedText type="small" themeColor="textSecondary">PNG preserves transparency. Its file size may be larger.</ThemedText>}
            </AppCard>
            <AppButton label="Resize photo" onPress={resize} selected disabled={busy} />
            {output && <AppCard>
              <ThemedText type="smallBold">Resized: {output.width} × {output.height} px · {format.toUpperCase()}</ThemedText>
              <AppButton label="Export / share photo" onPress={share} selected disabled={busy} />
              <ThemedText type="small" themeColor="textSecondary">Choose a destination in the Android share sheet to keep your copy. Previews are temporary until exported.</ThemedText>
            </AppCard>}
          </>}
          {busy && <ActivityIndicator size="large" color="#2563EB" accessibilityLabel="Processing photo" />}
          {!!message && <ThemedText accessibilityLiveRegion="polite">{message}</ThemedText>}
          <ThemedText type="small" themeColor="textSecondary">Private by design. No uploads, accounts, or ads.</ThemedText>
  </AppScreen>;
}
const styles = StyleSheet.create({
  title: { fontSize: 36, lineHeight: 44 },
  preview: { width: '100%', height: 240, borderRadius: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 20, minHeight: 48 },
});
