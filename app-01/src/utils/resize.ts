/** Bound output allocation and preserve the original aspect ratio. */
export function targetSize(input: string, sourceWidth: number, sourceHeight: number) {
  if (!/^\d+$/.test(input) || !Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight) || sourceWidth <= 0 || sourceHeight <= 0) return null;
  const width = Number(input);
  const height = Math.max(1, Math.round(width * sourceHeight / sourceWidth));
  if (!Number.isInteger(width) || width < 1 || width > 4096 || width * height > 16_000_000) return null;
  return { width, height };
}
