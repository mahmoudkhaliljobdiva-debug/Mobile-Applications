export type CropMode =
  | 'none' | 'free' | 'square' | 'rectangle' | 'circle' | 'oval'
  | 'rounded' | 'triangle' | 'diamond' | 'hexagon' | 'star' | 'heart' | 'custom';

export type Point = { x: number; y: number };
export type Bounds = { x: number; y: number; width: number; height: number };
export const INITIAL_BOUNDS: Bounds = { x: 0.1, y: 0.1, width: 0.8, height: 0.8 };
export const SHAPE_MODES: CropMode[] = [
  'none', 'free', 'square', 'rectangle', 'circle', 'oval', 'rounded',
  'triangle', 'diamond', 'hexagon', 'star', 'heart', 'custom',
];
export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
export function point(x: number, y: number): Point {
  return { x: clamp(x, 0, 1), y: clamp(y, 0, 1) };
}
export function adjustedBounds(previous: Bounds, dx: number, dy: number, scale = 1): Bounds {
  const width = clamp(previous.width * scale, 0.12, 1);
  const height = clamp(previous.height * scale, 0.12, 1);
  return {
    x: clamp(previous.x + dx + (previous.width - width) / 2, 0, 1 - width),
    y: clamp(previous.y + dy + (previous.height - height) / 2, 0, 1 - height),
    width, height,
  };
}
export function resizeSelection(previous: Bounds, axis: 'width' | 'height', amount: number): Bounds {
  const width = axis === 'width' ? clamp(previous.width + amount, 0.12, 1) : previous.width;
  const height = axis === 'height' ? clamp(previous.height + amount, 0.12, 1) : previous.height;
  return {
    x: clamp(previous.x + (previous.width - width) / 2, 0, 1 - width),
    y: clamp(previous.y + (previous.height - height) / 2, 0, 1 - height),
    width, height,
  };
}
export function selectionBounds(mode: CropMode, chosen: Bounds, imgW: number, imgH: number, points: Point[]): Bounds {
  if (mode === 'none') return { x: 0, y: 0, width: 1, height: 1 };
  if (mode === 'custom') {
    if (points.length < 3) throw new Error('Draw a closed outline around the area you want.');
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const x = clamp(Math.min(...xs), 0, 1), y = clamp(Math.min(...ys), 0, 1);
    const width = clamp(Math.max(...xs) - x, 0.001, 1 - x);
    const height = clamp(Math.max(...ys) - y, 0.001, 1 - y);
    if (width * imgW < 12 || height * imgH < 12) throw new Error('Outline is too small. Draw around a larger area.');
    return { x, y, width, height };
  }
  if (mode === 'circle' || mode === 'square') {
    const sidePx = Math.min(chosen.width * imgW, chosen.height * imgH);
    const width = sidePx / imgW, height = sidePx / imgH;
    return { x: clamp(chosen.x + (chosen.width - width) / 2, 0, 1 - width),
      y: clamp(chosen.y + (chosen.height - height) / 2, 0, 1 - height), width, height };
  }
  return chosen;
}
const n = (v: number) => Number((v * 1000).toFixed(2));
const coordinates = (p: Point) => String(n(p.x)) + ' ' + String(n(p.y));
function polygon(vertices: Point[]): string {
  return 'M ' + vertices.map(coordinates).join(' L ') + ' Z';
}
function shapeVertices(bounds: Bounds, count: number, offset: number, innerRatio = 1): Point[] {
  const result: Point[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count + offset;
    const radius = i % 2 ? innerRatio : 1;
    result.push({
      x: bounds.x + bounds.width / 2 + Math.cos(a) * bounds.width * 0.5 * radius,
      y: bounds.y + bounds.height / 2 + Math.sin(a) * bounds.height * 0.5 * radius,
    });
  }
  return result;
}
export function shapePath(mode: CropMode, box: Bounds, points: Point[] = []): string {
  const x = n(box.x), y = n(box.y), w = n(box.width), h = n(box.height);
  const X = x + w, Y = y + h, cx = x + w / 2, cy = y + h / 2;
  if (mode === 'none' || mode === 'free' || mode === 'square' || mode === 'rectangle')
    return 'M '+x+' '+y+' H '+X+' V '+Y+' H '+x+' Z';
  if (mode === 'custom') return points.length > 2 ? polygon(points) : '';
  if (mode === 'circle' || mode === 'oval')
    return 'M '+(cx+w/2)+' '+cy+' A '+w/2+' '+h/2+' 0 1 0 '+(cx-w/2)+' '+cy+
      ' A '+w/2+' '+h/2+' 0 1 0 '+(cx+w/2)+' '+cy+' Z';
  if (mode === 'rounded') {
    const r = Math.min(w, h) * 0.16;
    return 'M '+(x+r)+' '+y+' H '+(X-r)+' Q '+X+' '+y+' '+X+' '+(y+r)+
      ' V '+(Y-r)+' Q '+X+' '+Y+' '+(X-r)+' '+Y+' H '+(x+r)+
      ' Q '+x+' '+Y+' '+x+' '+(Y-r)+' V '+(y+r)+' Q '+x+' '+y+' '+(x+r)+' '+y+' Z';
  }
  if (mode === 'triangle') return 'M '+cx+' '+y+' L '+X+' '+Y+' L '+x+' '+Y+' Z';
  if (mode === 'diamond') return 'M '+cx+' '+y+' L '+X+' '+cy+' L '+cx+' '+Y+' L '+x+' '+cy+' Z';
  if (mode === 'hexagon') return polygon(shapeVertices(box, 6, -Math.PI/2));
  if (mode === 'star') return polygon(shapeVertices(box, 10, -Math.PI/2, 0.45));
  if (mode === 'heart') {
    return 'M '+cx+' '+(y+h*0.26)+' C '+(x+w*0.22)+' '+(y-h*0.05)+' '+x+' '+(y+h*0.18)+' '+x+' '+(y+h*0.40)+
      ' C '+x+' '+(y+h*0.68)+' '+(x+w*0.33)+' '+(y+h*0.85)+' '+cx+' '+Y+
      ' C '+(x+w*0.67)+' '+(y+h*0.85)+' '+X+' '+(y+h*0.68)+' '+X+' '+(y+h*0.40)+
      ' C '+X+' '+(y+h*0.18)+' '+(x+w*0.78)+' '+(y-h*0.05)+' '+cx+' '+(y+h*0.26)+' Z';
  }
  return '';
}
export function pathClosed(points: Point[]): boolean {
  if (points.length < 8) return false;
  const first = points[0], last = points[points.length - 1];
  return Math.hypot(first.x-last.x, first.y-last.y) < 0.055;
}
export function outputDimensions(
  box: Bounds, imageWidth: number, imageHeight: number, desiredWidth: number, maxPixels = 12_000_000,
) {
  if (![box.width, box.height, imageWidth, imageHeight, desiredWidth].every(Number.isFinite)) return null;
  const fullCropWidth = box.width * imageWidth, fullCropHeight = box.height * imageHeight;
  if (fullCropWidth < 1 || fullCropHeight < 1 || desiredWidth < 1 || desiredWidth > 4096) return null;
  const width = Math.min(Math.round(desiredWidth), Math.round(fullCropWidth));
  const height = Math.max(1, Math.round(width * fullCropHeight / fullCropWidth));
  if (width * height > maxPixels || height > 4096) return null;
  return { width, height };
}
export function formatBytes(bytes?: number | null): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return 'Unknown';
  return bytes < 1024 ? Math.round(bytes) + ' B'
    : bytes < 1024**2 ? (bytes/1024).toFixed(1) + ' KB'
      : (bytes/1024**2).toFixed(2) + ' MB';
}
export function normalizedInput(input: string): number | null {
  if (!/^\d{1,4}$/.test(input.trim())) return null;
  const n = Number(input.trim());
  return n > 0 && n <= 4096 ? n : null;
}

/** Find the largest requested full-image width that fits the native export bounds. */
export function safeFullWidth(imageWidth:number,imageHeight:number,requested:number,maxPixels=12_000_000):number|null {
  if (![imageWidth,imageHeight,requested,maxPixels].every(Number.isFinite) || imageWidth<1 || imageHeight<1 || requested<1 || maxPixels<1) return null;
  let lo=1,hi=Math.floor(Math.min(4096,imageWidth,requested)),best=0;
  while(lo<=hi){
    const mid=Math.floor((lo+hi)/2);
    const height=Math.max(1,Math.round(mid*imageHeight/imageWidth));
    if(height<=4096 && mid*height<=maxPixels){best=mid;lo=mid+1;}else{hi=mid-1;}
  }
  return best||null;
}
