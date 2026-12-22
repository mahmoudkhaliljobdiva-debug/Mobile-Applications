import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing } from '@mobile-apps/core';
import {
  documentDetails, editPages, imagesToPdf, mergeDocuments, saveToFolder,
  shareDocument, textToPdf, type PdfDetails, type PdfMode, type PdfSource
} from '../lib/pdf';

const TOOLS: Array<{ id: PdfMode; icon: string; title: string; summary: string; hint: string }> = [
  { id: 'images', icon: '▧', title: 'Photos to PDF', summary: 'Combine pictures', hint: 'Select up to 20 photos and create a PDF.' },
  { id: 'merge', icon: '▤', title: 'Merge PDFs', summary: 'One tidy document', hint: 'Choose two or more PDFs, in the order you want.' },
  { id: 'extract', icon: '⌗', title: 'Extract pages', summary: 'Keep specific pages', hint: 'Example: 1-3,5 keeps pages 1,2,3 and 5.' },
  { id: 'remove', icon: '⊖', title: 'Remove pages', summary: 'Delete extra pages', hint: 'Example: 2,4 removes pages 2 and 4.' },
  { id: 'reorder', icon: '⇅', title: 'Reorder', summary: 'Custom page order', hint: 'List all pages once. Example: 3,1,2.' },
  { id: 'rotate', icon: '↻', title: 'Rotate pages', summary: 'Turn 90° clockwise', hint: 'Specify pages to rotate 90° clockwise.' },
  { id: 'text', icon: '✎', title: 'Text to PDF', summary: 'Create a document', hint: 'Add a title and text; Arabic and other scripts work via system print.' },
  { id: 'inspect', icon: 'ⓘ', title: 'PDF details', summary: 'Pages & file size', hint: 'Read page count and file size without uploading.' },
];

const darkPalette = {
  base: ['#080E21', '#14244A', '#3A225E'] as const,
  text: '#F8FAFF', muted: '#B5C0E1', edge: 'rgba(255,255,255,0.20)',
  surface: 'rgba(255,255,255,0.085)', input: 'rgba(255,255,255,0.08)',
  accent: '#A4C4FF', positive: '#9BF6D2',
};
const lightPalette = {
  base: ['#E6EDFF', '#D7E4FF', '#F7EAFE'] as const,
  text: '#1A2541', muted: '#526581', edge: 'rgba(255,255,255,0.79)',
  surface: 'rgba(255,255,255,0.49)', input: 'rgba(255,255,255,0.57)',
  accent: '#315DAD', positive: '#146955',
};
type Palette = typeof darkPalette | typeof lightPalette;

function Glass({ children, style, palette, intensity = 28 }: {
  children: React.ReactNode; style?: object; palette: Palette; intensity?: number;
}) {
  return (
    <View style={[styles.glass, { borderColor: palette.edge, backgroundColor: palette.surface }, style]}>
      <BlurView pointerEvents="none" intensity={intensity} tint={palette === darkPalette ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      <View style={styles.glassContent}>{children}</View>
    </View>
  );
}

function Action({ label, onPress, palette, primary = false, disabled = false }: {
  label: string; onPress: () => void; palette: Palette; primary?: boolean; disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.action, primary ? styles.actionPrimary : { backgroundColor: palette.input, borderColor: palette.edge, borderWidth: 1 }, { opacity: disabled ? 0.48 : pressed ? 0.72 : 1 }]}>
      <Text style={[styles.actionText, { color: primary ? '#102142' : palette.text }]}>{label}</Text>
    </Pressable>
  );
}

export default function PdfStudioHome() {
  const scheme = useColorScheme();
  const palette = scheme === 'light' ? lightPalette : darkPalette;
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<PdfMode>('images');
  const [docs, setDocs] = useState<PdfSource[]>([]);
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [pageSpec, setPageSpec] = useState('1');
  const [docTitle, setDocTitle] = useState('');
  const [docText, setDocText] = useState('');
  const [details, setDetails] = useState<PdfDetails | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const activeTool = useMemo(() => TOOLS.find(t => t.id === mode) ?? TOOLS[0], [mode]);
  const pageMode = mode === 'extract' || mode === 'remove' || mode === 'reorder' || mode === 'rotate';

  function switchTool(next: PdfMode) {
    setMode(next); setDocs([]); setPhotos([]); setOutput(null);
    setDetails(null); setPageSpec('1');
  }

  async function selectPdfs() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf', multiple: mode === 'merge', copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const selected = result.assets.map(file => ({ uri: file.uri, name: file.name, size: file.size }));
      setDocs(selected); setOutput(null); setDetails(null);
      if (selected.length === 1) {
        try {
          const info = await documentDetails(selected[0]);
          setDetails(info);
          if (mode === 'reorder') setPageSpec(Array.from({ length: info.pageCount }, (_, i) => i + 1).join(','));
        } catch (error) {
          Alert.alert('PDF cannot be opened', error instanceof Error ? error.message : 'Please try another PDF.');
        }
      }
    } catch (error) {
      Alert.alert('Could not choose file', error instanceof Error ? error.message : 'Try again.');
    }
  }

  async function selectPhotos() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 20, quality: 1,
      });
      if (!result.canceled) { setPhotos(result.assets); setOutput(null); }
    } catch (error) {
      Alert.alert('Photo selection failed', error instanceof Error ? error.message : 'Try again.');
    }
  }

  async function generate() {
    setProcessing(true); setOutput(null);
    try {
      let result: string | null = null;
      if (mode === 'images') result = await imagesToPdf(photos);
      else if (mode === 'merge') result = await mergeDocuments(docs);
      else if (mode === 'text') result = await textToPdf(docTitle, docText);
      else if (mode === 'inspect') {
        if (!docs.length) throw new Error('Choose one PDF first.');
        setDetails(await documentDetails(docs[0]));
      } else {
        if (!docs.length) throw new Error('Choose one PDF first.');
        result = await editPages(mode, docs[0], pageSpec);
      }
      if (result) setOutput(result);
    } catch (error) {
      Alert.alert('Could not finish', error instanceof Error ? error.message : 'Please try another file.');
    } finally {
      setProcessing(false);
    }
  }

  async function share() {
    if (!output) return;
    try { await shareDocument(output); }
    catch (error) { Alert.alert('Could not share', error instanceof Error ? error.message : 'Try again.'); }
  }

  async function save() {
    if (!output) return;
    try {
      const saved = await saveToFolder(output);
      if (saved) Alert.alert('Saved', 'A copy of your PDF was saved in the folder you chose.');
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Choose another folder.');
    }
  }

  const textStyle = { color: palette.text };
  const hintStyle = { color: palette.muted };
  return (
    <LinearGradient colors={[...palette.base]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.root}>
      <View pointerEvents="none" style={[styles.orb, { backgroundColor: scheme === 'light' ? '#B4C7FF' : '#395AA7', top: 18, right: -98 }]} />
      <View pointerEvents="none" style={[styles.orb, { backgroundColor: scheme === 'light' ? '#E8BDFB' : '#7142A6', top: 460, left: -145, width: 265, height: 265 }]} />
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 36 }]}>
        <View style={styles.header}>
          <Text style={[styles.eyebrow, { color: palette.accent }]}>MOBILE APPS  /  02</Text>
          <Text style={[styles.heroTitle, textStyle]}>PDF Studio<Text style={{ color: palette.accent }}>.</Text></Text>
          <Text style={[styles.description, hintStyle]}>Your pocket document workshop. Private, offline, beautifully simple.</Text>
        </View>
        <Glass palette={palette} style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={styles.heroMark}><Text style={styles.heroMarkText}>PDF</Text></View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.heroHeading, textStyle]}>Create. Arrange. Share.</Text>
              <Text style={[styles.small, hintStyle]}>8 document tools · No uploads · Made for Android</Text>
            </View>
          </View>
        </Glass>
        <View style={styles.sectionRow}>
          <Text style={[styles.sectionTitle, textStyle]}>Your toolkit</Text>
          <Text style={[styles.sectionCount, { color: palette.accent }]}>08 tools</Text>
        </View>
        <View style={styles.tiles}>
          {TOOLS.map(tool => (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: mode === tool.id }}
              key={tool.id} onPress={() => switchTool(tool.id)} style={styles.tileSlot}>
              <Glass palette={palette} style={[styles.toolGlass, mode === tool.id ? { borderColor: palette.accent, borderWidth: 1.5 } : {}]} intensity={18}>
                <Text style={[styles.tileIcon, { color: mode === tool.id ? palette.accent : palette.text }]}>{tool.icon}</Text>
                <Text style={[styles.tileName, textStyle]}>{tool.title}</Text>
                <Text style={[styles.tileSummary, hintStyle]}>{tool.summary}</Text>
              </Glass>
            </Pressable>
          ))}
        </View>
        <View style={styles.sectionRow}>
          <Text style={[styles.sectionTitle, textStyle]}>{activeTool.title}</Text>
          <Text style={[styles.sectionCount, { color: palette.accent }]}>WORKSPACE</Text>
        </View>
        <Glass palette={palette} style={{ borderRadius: 29 }}>
          <Text style={[styles.description, hintStyle]}>{activeTool.hint}</Text>
          {mode === 'text' ? (
            <>
              <Text style={[styles.fieldLabel, textStyle]}>Document title</Text>
              <TextInput value={docTitle} onChangeText={setDocTitle} placeholder="My document"
                placeholderTextColor={palette.muted} style={[styles.input, { color: palette.text, backgroundColor: palette.input, borderColor: palette.edge }]} />
              <Text style={[styles.fieldLabel, textStyle]}>Content</Text>
              <TextInput value={docText} onChangeText={setDocText} placeholder="Write your text here..."
                placeholderTextColor={palette.muted} multiline textAlignVertical="top"
                style={[styles.input, styles.textArea, { color: palette.text, backgroundColor: palette.input, borderColor: palette.edge }]} />
            </>
          ) : (
            <>
              <Action label={mode === 'images' ? '＋  Choose photos' : '＋  Choose PDF ' + (mode === 'merge' ? 'files' : 'file')}
                palette={palette} onPress={mode === 'images' ? selectPhotos : selectPdfs} />
              {photos.length > 0 && mode === 'images' && (
                <View style={{ gap: Spacing.two }}>
                  <Text style={[styles.fieldLabel, textStyle]}>{photos.length} photo(s) selected</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 104 }}>
                    {photos.map((photo, index) => <Image key={photo.uri + index} source={{ uri: photo.uri }} style={styles.thumbnail} />)}
                  </ScrollView>
                </View>
              )}
              {docs.map((doc, index) => (
                <View key={doc.uri + index} style={[styles.fileRow, { borderColor: palette.edge }]}>
                  <Text style={[styles.fileGlyph, { color: palette.accent }]}>▣</Text>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={[styles.fileName, textStyle]}>{doc.name}</Text>
                    <Text style={[styles.small, hintStyle]}>{doc.size ? (doc.size / 1024 / 1024).toFixed(2) + ' MB' : 'PDF document'}</Text>
                  </View>
                </View>
              ))}
              {pageMode && details && (
                <>
                  <Text style={[styles.fieldLabel, textStyle]}>Page numbers (1–{details.pageCount})</Text>
                  <TextInput value={pageSpec} onChangeText={setPageSpec}
                    placeholder="1-3,5" autoCapitalize="none" placeholderTextColor={palette.muted}
                    style={[styles.input, { color: palette.text, backgroundColor: palette.input, borderColor: palette.edge }]} />
                </>
              )}
              {mode === 'inspect' && details && (
                <View style={[styles.infoRow, { borderColor: palette.edge }]}>
                  <View><Text style={[styles.bigNumber, textStyle]}>{details.pageCount}</Text><Text style={[styles.small, hintStyle]}>pages</Text></View>
                  <View><Text style={[styles.bigNumber, textStyle]}>{(details.bytes / 1024 / 1024).toFixed(2)}</Text><Text style={[styles.small, hintStyle]}>MB</Text></View>
                </View>
              )}
            </>
          )}
          <Action label={processing ? 'Working on your document…' : mode === 'inspect' ? 'Refresh file details' : '✦  Create PDF'}
            primary palette={palette} disabled={processing} onPress={generate} />
          {processing && <ActivityIndicator size="small" color={palette.accent} />}
          {output && (
            <View style={[styles.result, { borderColor: palette.positive }]}>
              <Text style={[styles.resultTitle, { color: palette.positive }]}>✓  PDF ready to use</Text>
              <Text style={[styles.small, hintStyle]} numberOfLines={1}>{output.split('/').pop()}</Text>
              <View style={styles.resultActions}>
                <View style={{ flex: 1 }}><Action label="Save to folder" palette={palette} onPress={save} /></View>
                <View style={{ flex: 1 }}><Action label="Share PDF" palette={palette} onPress={share} /></View>
              </View>
            </View>
          )}
        </Glass>
        <View style={styles.footer}>
          <Text style={[styles.footerTitle, { color: palette.accent }]}>PRIVATE BY DESIGN</Text>
          <Text style={[styles.footerText, hintStyle]}>Documents are processed on this device. Nothing is sent to our servers. Password-protected PDFs and OCR are not supported in this version.</Text>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  orb: { position: 'absolute', width: 280, height: 280, borderRadius: 140, opacity: 0.35 },
  container: { paddingHorizontal: 20, gap: 22, maxWidth: 620, width: '100%', alignSelf: 'center' },
  header: { gap: 9, paddingHorizontal: 5, paddingTop: 6 },
  eyebrow: { fontWeight: '800', fontSize: 11, letterSpacing: 2.7 },
  heroTitle: { fontSize: 43, fontWeight: '800', letterSpacing: -2 },
  description: { fontSize: 14, lineHeight: 21, fontWeight: '500' },
  glass: { borderRadius: 25, borderWidth: 1, overflow: 'hidden' },
  glassContent: { padding: 17, gap: 14 },
  heroCard: { borderRadius: 26 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  heroMark: { width: 64, height: 67, backgroundColor: '#6F78D9', borderRadius: 19, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] },
  heroMarkText: { color: 'white', fontWeight: '900', fontSize: 21, letterSpacing: 1 },
  heroHeading: { fontSize: 19, fontWeight: '800', letterSpacing: -0.4 },
  small: { fontSize: 12, lineHeight: 18 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 5 },
  sectionTitle: { fontSize: 23, fontWeight: '800', letterSpacing: -0.7 },
  sectionCount: { fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, rowGap: 12 },
  tileSlot: { width: '50%', paddingHorizontal: 6 },
  toolGlass: { minHeight: 151, borderRadius: 24, flex: 1 },
  tileIcon: { fontSize: 33, fontWeight: '400', marginBottom: 5 },
  tileName: { fontSize: 15, fontWeight: '800', letterSpacing: -0.35 },
  tileSummary: { fontSize: 12, lineHeight: 17 },
  action: { minHeight: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, paddingHorizontal: 12 },
  actionPrimary: { backgroundColor: '#BFD5FF', borderWidth: 1, borderColor: '#E8F1FF' },
  actionText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.1, textAlign: 'center' },
  fieldLabel: { fontSize: 13, fontWeight: '700' },
  input: { minHeight: 50, borderWidth: 1, borderRadius: 15, padding: 13, fontSize: 15 },
  textArea: { minHeight: 156, paddingTop: 14 },
  thumbnail: { width: 88, height: 96, borderRadius: 13, marginRight: 8, backgroundColor: '#34405C' },
  fileRow: { flexDirection: 'row', gap: 12, borderWidth: 1, padding: 12, borderRadius: 14, alignItems: 'center' },
  fileGlyph: { fontSize: 27 },
  fileName: { fontWeight: '700', fontSize: 13 },
  infoRow: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 15, justifyContent: 'space-around' },
  bigNumber: { fontWeight: '800', fontSize: 28 },
  result: { borderWidth: 1, borderRadius: 20, padding: 14, gap: 9 },
  resultTitle: { fontWeight: '800', fontSize: 16 },
  resultActions: { flexDirection: 'row', gap: 10 },
  footer: { gap: 7, padding: 13 },
  footerTitle: { fontWeight: '800', fontSize: 11, letterSpacing: 2 },
  footerText: { fontSize: 12, lineHeight: 19 },
});
