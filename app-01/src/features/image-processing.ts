import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat, type ImageResult } from 'expo-image-manipulator';
import { captureRef } from 'react-native-view-shot';
import type { RefObject } from 'react';
import type { View } from 'react-native';
import { outputDimensions, selectionBounds, type Bounds, type CropMode, type Point } from '../utils/crop';

export type Photo = { uri: string; width: number; height: number; fileSize?: number };
export type PhotoFormat = 'jpeg' | 'png' | 'webp';
export type ExportPhoto = { uri: string; width: number; height: number; bytes: number; format: PhotoFormat; targetReached?: boolean };
export type EditSettings = {
  source: Photo;
  mode: CropMode;
  chosen: Bounds;
  points: Point[];
  desiredWidth: number;
  quality: number;
  format: PhotoFormat;
  targetBytes: number | null;
};
const formatFor = (f: PhotoFormat) => f === 'png' ? SaveFormat.PNG : f === 'webp' ? SaveFormat.WEBP : SaveFormat.JPEG;
export function bytesAt(uri: string): number {
  try { return new File(uri).size ?? 0; } catch { return 0; }
}
function ensureFile(result: ImageResult, format: PhotoFormat, targetReached?: boolean): ExportPhoto {
  return { uri: result.uri, width: result.width, height: result.height,
    bytes: bytesAt(result.uri), format, targetReached };
}
export async function rotateFromOriginal(original: Photo, angle: 0 | 90 | 180 | 270): Promise<Photo> {
  if (!angle) return original;
  const context = ImageManipulator.manipulate(original.uri);
  try {
    context.rotate(angle);
    const rendered = await context.renderAsync();
    try {
      const output = await rendered.saveAsync({ format: SaveFormat.PNG });
      return { uri: output.uri, width: output.width, height: output.height, fileSize: bytesAt(output.uri) };
    } finally { rendered.release(); }
  } finally { context.release(); }
}
async function renderRectangle(input: EditSettings): Promise<ExportPhoto> {
  const { source, mode, chosen, points, desiredWidth, format, targetBytes, quality } = input;
  const box = selectionBounds(mode, chosen, source.width, source.height, points);
  const dimensions = outputDimensions(box, source.width, source.height, desiredWidth);
  if (!dimensions) throw new Error('Choose a valid width (1–4096 px). Maximum output is 12 MP.');
  const left = Math.round(box.x * source.width);
  const top = Math.round(box.y * source.height);
  const cropWidth = Math.max(1, Math.min(source.width - left, Math.round(box.width * source.width)));
  const cropHeight = Math.max(1, Math.min(source.height - top, Math.round(box.height * source.height)));
  const context = ImageManipulator.manipulate(source.uri);
  try {
    if (mode !== 'none') context.crop({ originX: left, originY: top, width: cropWidth, height: cropHeight });
    context.resize(dimensions);
    const rendered = await context.renderAsync();
    try {
      if (!targetBytes || format === 'png') return ensureFile(await rendered.saveAsync({format:formatFor(format),compress:quality}), format);
      // Every candidate is encoded independently from one already-rendered bitmap.
      // Avoid repeatedly re-encoding a compressed candidate.
      let best: ExportPhoto | null = null;
      let low = 0.36, high = Math.max(0.36, quality);
      for (let i = 0; i < 7; i++) {
        const q = i === 0 ? high : (low + high) / 2;
        const candidate = ensureFile(await rendered.saveAsync({format:formatFor(format),compress:q}), format);
        if (!best || (candidate.bytes < best.bytes && best.bytes > targetBytes) ||
          (candidate.bytes <= targetBytes && (best.bytes > targetBytes || candidate.bytes > best.bytes))) best = candidate;
        if (candidate.bytes > targetBytes) high = q; else low = q;
      }
      if (best?.bytes && best.bytes <= targetBytes) return { ...best, targetReached: true };
    } finally { rendered.release(); }
  } finally { context.release(); }
  // Reducing dimensions is more effective than overly aggressive JPEG/WebP quality.
  // All candidates below start from source rather than lossy intermediates.
  let scaledWidth = dimensions.width;
  let smallest: ExportPhoto | null = null;
  for (let pass = 0; pass < 5; pass++) {
    scaledWidth = Math.max(100, Math.round(scaledWidth * 0.76));
    const resized = ImageManipulator.manipulate(source.uri);
    try {
      if (mode !== 'none') resized.crop({originX:left,originY:top,width:cropWidth,height:cropHeight});
      resized.resize({width:scaledWidth});
      const raster = await resized.renderAsync();
      try {
        const candidate = ensureFile(await raster.saveAsync({format:formatFor(format),compress:Math.max(0.38,Math.min(quality,0.72))}), format);
        if (!smallest || (smallest.bytes > targetBytes && candidate.bytes < smallest.bytes)) smallest = candidate;
        if (candidate.bytes <= targetBytes) return { ...candidate, targetReached: true };
      } finally { raster.release(); }
    } finally { resized.release(); }
    if (scaledWidth <= 100) break;
  }
  if (smallest) return { ...smallest, targetReached: false };
  throw new Error('Could not create a compressed photo.');
}

/**
 * The ref points to a transparent SVG-only view (without guides or background).
 * Capture is raster-based and limited to 12 MP for memory safety; PNG keeps alpha.
 */
async function renderMasked(input: EditSettings, captureView: RefObject<View | null>): Promise<ExportPhoto> {
  const box = selectionBounds(input.mode, input.chosen, input.source.width, input.source.height, input.points);
  const dimensions = outputDimensions(box,input.source.width,input.source.height,input.desiredWidth);
  if (!dimensions) throw new Error('Choose a width under 4096 px and 12 MP.');
  if (!captureView.current) throw new Error('The mask canvas is not ready. Try again.');
  // SVG masks render to a transparent PNG. JPEG does not retain transparency.
  const uri = await captureRef(captureView.current, {
    result: 'tmpfile', format: 'png', quality: 1,
    width: dimensions.width, height: dimensions.height,
  });
  return { uri, width: dimensions.width, height: dimensions.height, bytes: bytesAt(uri), format: 'png' };
}
export async function exportPhoto(input: EditSettings, maskRef: RefObject<View | null>): Promise<ExportPhoto> {
  const transparent = input.mode !== 'none' && input.mode !== 'free' &&
    input.mode !== 'rectangle' && input.mode !== 'square';
  if (transparent) return renderMasked(input, maskRef);
  return renderRectangle(input);
}
