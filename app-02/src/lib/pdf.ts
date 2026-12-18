import { PDFDocument, degrees } from 'pdf-lib';
import { fromByteArray, toByteArray } from 'base64-js';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { ImagePickerAsset } from 'expo-image-picker';
import { isCompleteReorder, parsePages, remainingPages, safeFileName } from './pages';

export type PdfSource = { uri: string; name: string; size?: number };
export type PdfMode = 'merge' | 'extract' | 'remove' | 'reorder' | 'rotate' | 'images' | 'text' | 'inspect';
export type PdfDetails = { name: string; pageCount: number; bytes: number };

const MAX_INPUT_BYTES = 40 * 1024 * 1024;
const MAX_IMAGES = 20;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

async function readBytes(source: PdfSource): Promise<Uint8Array> {
  const info = await FileSystem.getInfoAsync(source.uri);
  if (!info.exists) throw new Error('This file is no longer available.');
  const size = 'size' in info ? info.size : undefined;
  if ((size ?? source.size ?? 0) > MAX_INPUT_BYTES) throw new Error('PDF is over the 40 MB processing limit.');
  return toByteArray(await FileSystem.readAsStringAsync(source.uri, { encoding: FileSystem.EncodingType.Base64 }));
}

async function load(source: PdfSource): Promise<PDFDocument> {
  try { return await PDFDocument.load(await readBytes(source), { updateMetadata: false }); }
  catch { throw new Error('Could not open ' + source.name + '. Protected, damaged, or unsupported PDFs cannot be edited.'); }
}

async function writeBytes(bytes: Uint8Array, label: string): Promise<string> {
  const filename = safeFileName(label) + '-' + Date.now() + '.pdf';
  const target = FileSystem.documentDirectory + filename;
  await FileSystem.writeAsStringAsync(target, fromByteArray(bytes), { encoding: FileSystem.EncodingType.Base64 });
  return target;
}

export async function documentDetails(source: PdfSource): Promise<PdfDetails> {
  const doc = await load(source);
  const info = await FileSystem.getInfoAsync(source.uri);
  return { name: source.name, pageCount: doc.getPageCount(), bytes: info.exists && 'size' in info ? info.size ?? 0 : source.size ?? 0 };
}

export async function mergeDocuments(sources: PdfSource[]): Promise<string> {
  if (sources.length < 2) throw new Error('Select at least two PDFs to merge.');
  const result = await PDFDocument.create();
  for (const source of sources) {
    const original = await load(source);
    const pages = await result.copyPages(original, original.getPageIndices());
    pages.forEach(page => result.addPage(page));
  }
  return writeBytes(await result.save(), 'merged');
}

export async function editPages(mode: 'extract' | 'remove' | 'reorder' | 'rotate', source: PdfSource, expression: string): Promise<string> {
  const original = await load(source);
  const count = original.getPageCount();
  const requested = parsePages(expression, count);
  if (mode === 'reorder' && !isCompleteReorder(requested, count))
    throw new Error('For reordering, enter every page exactly once.');
  if (mode === 'rotate') {
    requested.forEach(index => {
      const page = original.getPage(index);
      page.setRotation(degrees((page.getRotation().angle + 90) % 360));
    });
    return writeBytes(await original.save(), 'rotated');
  }
  const selected = mode === 'remove' ? remainingPages(requested, count) : requested;
  if (!selected.length) throw new Error('You cannot create a document with zero pages.');
  const result = await PDFDocument.create();
  const pages = await result.copyPages(original, selected);
  pages.forEach(page => result.addPage(page));
  return writeBytes(await result.save(), mode + '-pages');
}

export async function imagesToPdf(assets: ImagePickerAsset[]): Promise<string> {
  if (!assets.length) throw new Error('Select at least one photo.');
  if (assets.length > MAX_IMAGES) throw new Error('Select up to 20 images per PDF.');
  const doc = await PDFDocument.create();
  for (const asset of assets) {
    if (asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) throw new Error('Photo exceeds the 12 MB per-image limit.');
    // Normalization supports phone formats such as HEIC and avoids unsupported bitmap codecs.
    const normalized = await ImageManipulator.manipulateAsync(asset.uri, [], {
      format: ImageManipulator.SaveFormat.JPEG,
      compress: 0.88,
    });
    const bytes = toByteArray(await FileSystem.readAsStringAsync(normalized.uri, {
      encoding: FileSystem.EncodingType.Base64,
    }));
    const embedded = await doc.embedJpg(bytes);
    const landscape = embedded.width > embedded.height;
    const width = landscape ? 842 : 595, height = landscape ? 595 : 842;
    const page = doc.addPage([width, height]);
    const margin = 22;
    const scale = Math.min((width - margin * 2) / embedded.width, (height - margin * 2) / embedded.height);
    const imageW = embedded.width * scale, imageH = embedded.height * scale;
    page.drawImage(embedded, { x: (width - imageW) / 2, y: (height - imageH) / 2, width: imageW, height: imageH });
  }
  return writeBytes(await doc.save(), 'photos');
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export async function textToPdf(title: string, content: string): Promise<string> {
  if (!content.trim()) throw new Error('Enter text to convert.');
  const markup = '<!DOCTYPE html><html><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width" />' +
    '<style>body{padding:28px;font-family:sans-serif;color:#151c30;line-height:1.6;overflow-wrap:anywhere}h1{font-size:24px}article{white-space:pre-wrap;font-size:14px}</style></head><body>' +
    '<h1 dir="auto">' + escapeHtml(title || 'Document') + '</h1><article dir="auto">' + escapeHtml(content) + '</article></body></html>';
  const output = await Print.printToFileAsync({ html: markup });
  const target = FileSystem.documentDirectory + 'text-' + Date.now() + '.pdf';
  await FileSystem.copyAsync({ from: output.uri, to: target });
  return target;
}

export async function saveToFolder(uri: string): Promise<boolean> {
  const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!permission.granted) return false;
  const name = uri.split('/').pop() || 'document.pdf';
  const destination = await FileSystem.StorageAccessFramework.createFileAsync(permission.directoryUri, name, 'application/pdf');
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  await FileSystem.writeAsStringAsync(destination, base64, { encoding: FileSystem.EncodingType.Base64 });
  return true;
}

export async function shareDocument(uri: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}
