import { useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View, type LayoutChangeEvent, type GestureResponderEvent } from 'react-native';
import Svg, { ClipPath, Defs, Image as SvgImage, Path } from 'react-native-svg';
import type { Photo } from '../features/image-processing';
import { INITIAL_BOUNDS, adjustedBounds, point, selectionBounds, shapePath,
  type Bounds, type CropMode, type Point } from '../utils/crop';

type Props = {
  photo: Photo;
  mode: CropMode;
  chosen: Bounds;
  setChosen: (value: Bounds) => void;
  points: Point[];
  setPoints: (points: Point[] | ((points: Point[]) => Point[])) => void;
  closed: boolean;
  setClosed: (value: boolean) => void;
  maskRef: React.RefObject<View | null>;
  accent: string;
};
function isMask(mode: CropMode) {
  return !['none','free','square','rectangle'].includes(mode);
}
export function ShapeCanvas(props: Props) {
  const { photo, mode, chosen, setChosen, points, setPoints, closed, setClosed, maskRef, accent } = props;
  const [w, setW] = useState(320);
  const maxWidth = Math.min(w, 380);
  const showWidth = Math.min(maxWidth, 400 * photo.width / photo.height);
  const showHeight = showWidth * photo.height / photo.width;
  const imageSize = useMemo(() => ({ width: photo.width, height: photo.height }), [photo.height, photo.width]);
  const selection = useMemo(() => {
    try { return selectionBounds(mode, chosen, imageSize.width, imageSize.height, points); }
    catch { return INITIAL_BOUNDS; }
  }, [mode, chosen, imageSize, points]);
  const outline = shapePath(mode, selection, mode === 'custom' && !closed ? [] : points);
  const drawingLine = mode === 'custom' && points.length > 1 && !closed
    ? 'M '+points.map(p => (p.x*1000).toFixed(2)+' '+(p.y*1000).toFixed(2)).join(' L ')
    : '';
  const gesture = useRef<{ x: number; y: number; initial: Bounds; gap?: number } | null>(null);
  function layout(event: LayoutChangeEvent) {
    setW(event.nativeEvent.layout.width);
  }
  function coordinates(event: GestureResponderEvent): Point {
    return point(event.nativeEvent.locationX / showWidth, event.nativeEvent.locationY / showHeight);
  }
  function grant(event: GestureResponderEvent) {
    const p = coordinates(event);
    gesture.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, initial: chosen };
    if (mode === 'custom') { setPoints([p]); setClosed(false); }
  }
  function move(event: GestureResponderEvent) {
    if (mode === 'custom') {
      const p = coordinates(event);
      setPoints(previous => {
        if (previous.length >= 350) return previous;
        const last = previous[previous.length - 1];
        if (last && Math.hypot(last.x - p.x, last.y - p.y) < 0.004) return previous;
        return [...previous,p];
      });
      return;
    }
    if (mode === 'none' || !gesture.current) return;
    const touches = event.nativeEvent.touches;
    if (touches && touches.length >= 2) {
      const distance = Math.hypot(touches[0].pageX-touches[1].pageX, touches[0].pageY-touches[1].pageY);
      const previous = gesture.current.gap;
      gesture.current.gap = distance;
      if (previous && distance > 0) setChosen(adjustedBounds(chosen,0,0,previous/distance));
      return;
    }
    const dx = (event.nativeEvent.pageX-gesture.current.x)/showWidth;
    const dy = (event.nativeEvent.pageY-gesture.current.y)/showHeight;
    setChosen(adjustedBounds(gesture.current.initial,dx,dy));
  }
  const exportBounds = selection;
  const viewBox = [exportBounds.x*1000,exportBounds.y*1000,exportBounds.width*1000,exportBounds.height*1000].join(' ');
  // Keep the image canvas at actual image proportions to make the touch coordinates
  // map directly to the original pixel coordinates.
  return (
    <View onLayout={layout} style={styles.container}>
      <View style={[styles.stage, { width: showWidth, height: showHeight }]}>
        <Image source={{ uri: photo.uri }} resizeMode="stretch" style={[StyleSheet.absoluteFill,{ opacity: mode === 'none' ? 1 : 0.30 }]} />
        {mode !== 'none' && (
          <Svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
            <Defs><ClipPath id="photo-preview-clip"><Path d={outline || 'M 0 0 H 1000 V 1000 Z'}/></ClipPath></Defs>
            <SvgImage href={{ uri: photo.uri }} x={0} y={0} width={1000} height={1000}
              preserveAspectRatio="none" clipPath={closed || mode !== 'custom' ? 'url(#photo-preview-clip)' : undefined}
              opacity={closed || mode !== 'custom' ? 1 : 0.6}/>
            {outline && <Path d={outline} fill="none" stroke={accent} strokeWidth={5} strokeDasharray="12 8" />}
            {drawingLine && <Path d={drawingLine} fill="none" stroke={accent} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"/>}
          </Svg>
        )}
        {mode !== 'none' && <View style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={grant} onResponderMove={move} onResponderRelease={() => { gesture.current = null; }} />}
        {mode === 'custom' && !closed && <View pointerEvents="none" style={styles.hint}>
          <Text style={styles.hintText}>Draw around the subject, then tap Close path</Text>
        </View>}
      </View>
      {isMask(mode) && (
        <View pointerEvents="none" style={[styles.hiddenCapture, { width: Math.max(50,showWidth*selection.width), height: Math.max(50,showHeight*selection.height) }]}>
          <View ref={maskRef} collapsable={false} style={[styles.captureImage,{ width:'100%',height:'100%' }]}>
            <Svg width="100%" height="100%" viewBox={viewBox} preserveAspectRatio="none">
              <Defs><ClipPath id="photo-output-clip"><Path d={outline || 'M 0 0 H 1000 V 1000 Z'}/></ClipPath></Defs>
              <SvgImage href={{ uri: photo.uri }} x={0} y={0} width={1000} height={1000}
                preserveAspectRatio="none" clipPath="url(#photo-output-clip)"/>
            </Svg>
          </View>
        </View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  container: { width:'100%',alignItems:'center',justifyContent:'center', minHeight:120 },
  stage: { position:'relative',overflow:'hidden',borderRadius:15,backgroundColor:'#17203A' },
  hint:{ position:'absolute',bottom:7,alignSelf:'center',paddingHorizontal:9,paddingVertical:5,borderRadius:10,backgroundColor:'rgba(10,20,40,.8)' },
  hintText:{ color:'#FFFFFF',fontSize:11,fontWeight:'600' },
  hiddenCapture:{ position:'absolute',left:-10000,top:0 },
  captureImage:{ backgroundColor:'transparent',overflow:'hidden' },
});
