import { useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput,
  View, useColorScheme,
} from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing } from '@mobile-apps/core';
import { ShapeCanvas } from '../components/shape-canvas';
import { bytesAt, exportPhoto, rotateFromOriginal, type Photo, type ExportPhoto, type PhotoFormat } from '../features/image-processing';
import {
  INITIAL_BOUNDS, adjustedBounds, formatBytes, normalizedInput, outputDimensions, pathClosed,
  selectionBounds, resizeSelection, SHAPE_MODES, type Bounds, type CropMode, type Point,
} from '../utils/crop';

const DARK = {
  gradient:['#080E24','#19264F','#35205B'] as const,
  text:'#FCFDFF',subtext:'#BAC7E6',accent:'#BBD4FF',border:'rgba(255,255,255,.19)',
  surface:'rgba(255,255,255,.09)',control:'rgba(255,255,255,.09)',positive:'#A5F5CA',
} as const;
const LIGHT = {
  gradient:['#EDF2FF','#DFEAFF','#F8EAF9'] as const,
  text:'#1A2946',subtext:'#536681',accent:'#3561B0',border:'rgba(255,255,255,.82)',
  surface:'rgba(255,255,255,.48)',control:'rgba(255,255,255,.59)',positive:'#146B4D',
} as const;
type Palette = typeof DARK | typeof LIGHT;
const LABELS: Record<CropMode,string> = {
  none:'Full image',free:'Free Crop',square:'Square',rectangle:'Rectangle',circle:'Circle',
  oval:'Oval',rounded:'Rounded',triangle:'Triangle',diamond:'Diamond',hexagon:'Hexagon',
  star:'Star',heart:'Heart',custom:'✎ Custom Cut',
};
const icons: Record<CropMode,string> = {
  none:'▧',free:'⊞',square:'□',rectangle:'▭',circle:'○',oval:'⬭',rounded:'▢',
  triangle:'△',diamond:'◇',hexagon:'⬡',star:'☆',heart:'♡',custom:'✎',
};
const TARGET_OPTIONS = [null,500*1024,1024*1024,2*1024*1024,5*1024*1024];
const isMask = (mode:CropMode) => !['none','free','rectangle','square'].includes(mode);
function Glass({children,palette,backgroundRef}:{children:React.ReactNode;palette:Palette;backgroundRef:React.RefObject<View|null>}) {
  return (
    <View style={[styles.card,{borderColor:palette.border,backgroundColor:palette.surface}]}>
      <BlurView intensity={30} blurMethod="dimezisBlurViewSdk31Plus" blurTarget={backgroundRef} tint={palette === DARK ? 'dark' : 'light'} pointerEvents="none" style={StyleSheet.absoluteFill}/>
      <View style={styles.cardBody}>{children}</View>
    </View>
  );
}
function Action({label,onPress,palette,primary=false,disabled=false}:{
  label:string;onPress:()=>void;palette:Palette;primary?:boolean;disabled?:boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}}
    onPress={onPress} style={({pressed})=>[styles.action,
      primary?styles.primary:{backgroundColor:palette.control,borderColor:palette.border},
      {opacity:disabled?.4:pressed?.7:1}]}>
    <Text style={[styles.actionLabel,{color:primary?'#112342':palette.text}]}>{label}</Text>
  </Pressable>;
}
function Chip({label,selected,onPress,palette,disabled=false}:{
  label:string;selected:boolean;onPress:()=>void;palette:Palette;disabled?:boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{selected,disabled}}
    onPress={onPress} style={({pressed})=>[styles.chip,{
      backgroundColor:selected?'#BED6FF':palette.control,
      borderColor:selected?'#DFEEFF':palette.border,opacity:disabled?.4:pressed?.72:1}]}>
    <Text style={[styles.chipText,{color:selected?'#10203A':palette.text}]}>{label}</Text>
  </Pressable>;
}
function Field({label,value,onChange,palette,placeholder,unit}:{
  label:string;value:string;onChange:(value:string)=>void;palette:Palette;placeholder?:string;unit?:string;
}) {
  return <View style={{gap:8}}>
    <Text style={[styles.fieldLabel,{color:palette.text}]}>{label}</Text>
    <View style={[styles.inputRow,{borderColor:palette.border,backgroundColor:palette.control}]}>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder}
        placeholderTextColor={palette.subtext} style={[styles.textInput,{color:palette.text}]}
        selectTextOnFocus keyboardType="numeric" maxLength={8}/>
      {unit && <Text style={[styles.unit,{color:palette.subtext}]}>{unit}</Text>}
    </View>
  </View>;
}
export default function PhotoResizer() {
  const palette=useColorScheme()==='light'?LIGHT:DARK;
  const insets=useSafeAreaInsets();
  const [original,setOriginal]=useState<Photo|null>(null);
  const [working,setWorking]=useState<Photo|null>(null);
  const [rotation,setRotation]=useState<0|90|180|270>(0);
  const [mode,setMode]=useState<CropMode>('none');
  const [chosen,setChosen]=useState<Bounds>(INITIAL_BOUNDS);
  const [points,setPoints]=useState<Point[]>([]);
  const [closed,setClosed]=useState(false);
  const [width,setWidth]=useState('1080');
  const [format,setFormat]=useState<PhotoFormat>('jpeg');
  const [quality,setQuality]=useState(.9);
  const [target,setTarget]=useState<number|null>(null);
  const [customTarget,setCustomTarget]=useState('');
  const [output,setOutput]=useState<ExportPhoto|null>(null);
  const [before,setBefore]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const lock=useRef(false);
  const maskRef=useRef<View|null>(null);
  const blurTargetRef=useRef<View|null>(null);

  function changed() {setOutput(null);setNotice('');}
  async function perform(action:()=>Promise<void>) {
    if(lock.current) return;
    lock.current=true;setBusy(true);setNotice('');
    try {await action();}
    catch(error) {setNotice(error instanceof Error?error.message:'The operation could not finish. Try a smaller photo.');}
    finally{lock.current=false;setBusy(false);}
  }
  function choosePhoto() {
    void perform(async()=>{
      const selection=await ImagePicker.launchImageLibraryAsync({
        mediaTypes:['images'],allowsEditing:false,quality:1,
      });
      if(selection.canceled) return;
      const asset=selection.assets[0];
      if(!asset?.uri||!asset.width||!asset.height) throw new Error('Could not read that image.');
      const photo:Photo={uri:asset.uri,width:asset.width,height:asset.height,fileSize:asset.fileSize??bytesAt(asset.uri)};
      setOriginal(photo);setWorking(photo);setRotation(0);
      setWidth(String(Math.min(1080,photo.width)));
      setMode('none');setChosen(INITIAL_BOUNDS);setPoints([]);setClosed(false);
      setOutput(null);setFormat('jpeg');setTarget(null);setBefore(false);
      setNotice('Photo ready. All edits stay on your phone.');
    });
  }
  function switchMode(next:CropMode) {
    setMode(next);setPoints([]);setClosed(false);setChosen(INITIAL_BOUNDS);
    if(isMask(next)) {setFormat('png');setTarget(null);}
    changed();
  }
  function rotate() {
    if(!original)return;
    void perform(async()=>{
      const next=((rotation+90)%360) as 0|90|180|270;
      const photo=await rotateFromOriginal(original,next);
      setRotation(next);setWorking(photo);setWidth(String(Math.min(1080,photo.width)));
      setMode('none');setChosen(INITIAL_BOUNDS);setPoints([]);setClosed(false);setOutput(null);
      setNotice('Rotated 90°. Original photo is unchanged.');
    });
  }
  const maskMode=isMask(mode);
  const selection=working ? (() => {
    try{return selectionBounds(mode,chosen,working.width,working.height,points);}
    catch{return INITIAL_BOUNDS;}
  })() : INITIAL_BOUNDS;
  const dimensions=working&&normalizedInput(width) ?
    outputDimensions(selection,working.width,working.height,Number(width),maskMode?8_000_000:12_000_000):null;
  function processPhoto() {
    if(!working)return;
    void perform(async()=>{
      if(mode==='custom'&&!closed)throw new Error('Complete your drawing with Close path before cutting.');
      if(!dimensions)throw new Error('Enter a valid width up to 4096 px and stay within the pixel limit.');
      const actualFormat=maskMode?'png':format;
      const final=await exportPhoto({
        source:working,mode,chosen,points,desiredWidth:Number(width),quality,
        format:actualFormat,targetBytes:target,
      },maskRef);
      setOutput(final);setBefore(false);
      if(target && final.targetReached===false)
        setNotice('Created the smallest result possible with these settings, but it is larger than your target.');
      else setNotice('Ready! Your original photo was not modified.');
    });
  }
  function saveToGallery() {
    if(!output)return;
    void perform(async()=>{
      const permission=await requestPermissionsAsync(true,['photo']);
      if(!permission.granted)throw new Error('Gallery save permission was denied. You can still Share your photo.');
      await Asset.create(output.uri);
      setNotice('Saved to your photo gallery.');
    });
  }
  function share() {
    if(!output)return;
    void perform(async()=>{
      if(!(await Sharing.isAvailableAsync()))throw new Error('Sharing is not available on this phone.');
      await Sharing.shareAsync(output.uri,{
        mimeType:output.format==='png'?'image/png':output.format==='webp'?'image/webp':'image/jpeg',
        dialogTitle:'Export edited photo',
      });
    });
  }
  function changeFormat(f:PhotoFormat){
    if(maskMode&&f!=='png'){setNotice('Shape and custom cuts require PNG to preserve transparency.');return;}
    setFormat(f);if(f==='png')setTarget(null);changed();
  }
  function changeTarget(value:number|null) {setTarget(value);setCustomTarget('');changed();}
  function setPercent(percent:number) {
    if(!working)return;
    const w=Math.min(4096,Math.max(1,Math.round(working.width*selection.width*percent/100)));
    setWidth(String(w));changed();
  }
  const savedPercent=original?.fileSize&&output?.bytes
    ?Math.round((1-output.bytes/original.fileSize)*100):null;
  return <View style={styles.root}>
    <BlurTargetView ref={blurTargetRef} style={StyleSheet.absoluteFill}>
      <LinearGradient colors={[...palette.gradient]} style={styles.root} start={{x:0,y:0}} end={{x:1,y:1}}>
        <View pointerEvents="none" style={[styles.orb,{top:-90,right:-110,backgroundColor:'#4465B5'}]}/>
        <View pointerEvents="none" style={[styles.orb,{top:470,left:-135,backgroundColor:'#7C4DAC'}]}/>
      </LinearGradient>
    </BlurTargetView>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scroll,{paddingTop:insets.top+22,paddingBottom:insets.bottom+35}]}>
      <View style={styles.heroHeader}>
        <Text style={[styles.overline,{color:palette.accent}]}>PHOTO TOOLS  /  APP 01</Text>
        <Text style={[styles.heading,{color:palette.text}]}>Photo Studio<Text style={{color:palette.accent}}>.</Text></Text>
        <Text style={[styles.description,{color:palette.subtext}]}>Resize beautifully. Cut anything. Keep every memory.</Text>
      </View>

      <Glass palette={palette} backgroundRef={blurTargetRef}>
        <View style={styles.sectionRow}>
          <View style={[styles.bigIcon,{backgroundColor:'#707DDF'}]}><Text style={styles.bigIconText}>◈</Text></View>
          <View style={{flex:1,gap:4}}>
            <Text style={[styles.title,{color:palette.text}]}>{original?'Your selected image':'Your private photo editor'}</Text>
            <Text style={[styles.muted,{color:palette.subtext}]}>{original
              ?original.width+' × '+original.height+' px · '+formatBytes(original.fileSize)
              :'Process images directly on your device. No uploads.'}</Text>
          </View>
        </View>
        <Action label={original?'＋  Change photo':'＋  Choose photo from gallery'} onPress={choosePhoto}
          palette={palette} primary disabled={busy}/>
      </Glass>
      {!working ? (
        <Glass palette={palette} backgroundRef={blurTargetRef}>
          <Text style={[styles.title,{color:palette.text}]}>Everything you need in one place</Text>
          <Text style={[styles.description,{color:palette.subtext}]}>
            Reduce image file size, draw your own cut, use circle or other shapes, rotate, compare, and save a transparent PNG.
          </Text>
        </Glass>
      ):(
        <>
          <View style={styles.sectionRow}>
            <Text style={[styles.sectionTitle,{color:palette.text}]}>Your canvas</Text>
            <Text style={[styles.overline,{color:palette.accent}]}>{rotation}° ROTATION</Text>
          </View>
          <Glass palette={palette} backgroundRef={blurTargetRef}>
            {output && <View style={styles.row}>
              <Chip label="Original" selected={before} onPress={()=>setBefore(true)} palette={palette}/>
              <Chip label="Result" selected={!before} onPress={()=>setBefore(false)} palette={palette}/>
            </View>}
            <ShapeCanvas photo={working} mode={mode} chosen={chosen} setChosen={(v)=>{setChosen(v);changed();}}
              points={points} setPoints={(v)=>{setPoints(v);setOutput(null);}}
              closed={closed} setClosed={setClosed} maskRef={maskRef} accent={palette.accent}/>
            {output&&<Image source={{uri:before?original?.uri:output.uri}} resizeMode="contain" style={styles.outputImage}/>}
            <Text style={[styles.muted,{color:palette.subtext}]}>
              {output&&!before?output.width+' × '+output.height+' px · '+formatBytes(output.bytes):
                output&&before?'Original · '+original?.width+' × '+original?.height+' px':
                mode==='none'?'Full image · choose tools below':
                  mode==='custom'?'Draw with your finger, then close the outline.':
                    'Drag to move crop area · pinch or use + / − to change its size.'}
            </Text>
            <View style={styles.row}>
              <Chip label="↻ Rotate 90°" onPress={rotate} selected={false} palette={palette} disabled={busy}/>
              <Chip label="↺ Reset crop" onPress={()=>{switchMode('none');setBefore(false);}} selected={false} palette={palette} disabled={busy}/>
            </View>
          </Glass>

          <View style={styles.sectionRow}><Text style={[styles.sectionTitle,{color:palette.text}]}>Crop & shapes</Text></View>
          <Glass palette={palette} backgroundRef={blurTargetRef}>
            <Text style={[styles.description,{color:palette.subtext}]}>Choose a shape, then move or resize the selection. Select Custom Cut to draw a freeform outline.</Text>
            <View style={styles.row}>{SHAPE_MODES.map(value=>
              <Chip key={value} label={icons[value]+' '+LABELS[value]} selected={mode===value}
                palette={palette} disabled={busy} onPress={()=>switchMode(value)}/>)}</View>
            {mode!=='none'&&mode!=='custom'&&<View style={styles.row}>
              <Chip label="− Zoom out" selected={false} palette={palette}
                onPress={()=>{setChosen(adjustedBounds(chosen,0,0,1.13));changed();}}/>
              <Chip label="＋ Zoom in" selected={false} palette={palette}
                onPress={()=>{setChosen(adjustedBounds(chosen,0,0,0.87));changed();}}/>
              <Chip label="Center" selected={false} palette={palette}
                onPress={()=>{setChosen(INITIAL_BOUNDS);changed();}}/>
            </View>}
            {['free','rectangle','oval','rounded'].includes(mode)&&<View style={styles.row}>
              <Chip label="↔ Wider" selected={false} palette={palette}
                onPress={()=>{setChosen(resizeSelection(chosen,'width',0.1));changed();}}/>
              <Chip label="↔ Narrower" selected={false} palette={palette}
                onPress={()=>{setChosen(resizeSelection(chosen,'width',-0.1));changed();}}/>
              <Chip label="↕ Taller" selected={false} palette={palette}
                onPress={()=>{setChosen(resizeSelection(chosen,'height',0.1));changed();}}/>
              <Chip label="↕ Shorter" selected={false} palette={palette}
                onPress={()=>{setChosen(resizeSelection(chosen,'height',-0.1));changed();}}/>
            </View>}
            {mode==='custom'&&<View style={styles.row}>
              <Chip label={closed?'✓ Path closed':'✓ Close path'} selected={closed} palette={palette}
                onPress={()=>{
                  if(points.length<8){setNotice('Draw a longer outline around the area you want.');return;}
                  setClosed(true);changed();
                }}/>
              <Chip label="↶ Undo points" selected={false} palette={palette}
                onPress={()=>{setPoints(p=>p.slice(0,Math.max(0,p.length-20)));setClosed(false);changed();}}/>
              <Chip label="Clear drawing" selected={false} palette={palette}
                onPress={()=>{setPoints([]);setClosed(false);changed();}}/>
            </View>}
            {mode==='custom'&&points.length>7&&!closed&&pathClosed(points)&&
              <Text style={[styles.muted,{color:palette.accent}]}>Start and end points are close. Tap Close path to confirm.</Text>}
            {maskMode&&<Text style={[styles.muted,{color:palette.subtext}]}>Non-rectangular cuts export a transparent PNG. JPEG and WebP do not preserve this transparency in this editor.</Text>}
          </Glass>

          <View style={styles.sectionRow}><Text style={[styles.sectionTitle,{color:palette.text}]}>Resize & quality</Text></View>
          <Glass palette={palette} backgroundRef={blurTargetRef}>
            <Field label="Output width" unit="px" value={width} onChange={v=>{setWidth(v);changed();}} palette={palette}/>
            <View style={styles.row}>{[25,50,75,100].map(p=>
              <Chip key={p} label={p+'%'} selected={false} palette={palette}
                onPress={()=>setPercent(p)}/>)}</View>
            <Text style={[styles.muted,{color:palette.subtext}]}>
              {dimensions ?'Output: '+dimensions.width+' × '+dimensions.height+' px · aspect ratio maintained':
                'Enter 1–4096 px. Up to 12 MP for rectangular edits, 8 MP for masks.'}
            </Text>
            <Text style={[styles.fieldLabel,{color:palette.text}]}>Output format</Text>
            <View style={styles.row}>{(['jpeg','png','webp'] as PhotoFormat[]).map(f=>
              <Chip key={f} label={f.toUpperCase()} selected={(maskMode?'png':format)===f}
                palette={palette} onPress={()=>changeFormat(f)}/>)}</View>
            {!maskMode&&format!=='png'&&<>
              <Text style={[styles.fieldLabel,{color:palette.text}]}>Quality preset</Text>
              <View style={styles.row}>{[0.65,0.8,0.9,1].map(q=>
                <Chip key={q} label={q===1?'Best':Math.round(q*100)+'%'} selected={quality===q}
                  palette={palette} onPress={()=>{setQuality(q);changed();}}/>)}</View>
              <Text style={[styles.muted,{color:palette.subtext}]}>Higher quality preserves more detail, but may use more storage.</Text>
            </>}
          </Glass>

          <View style={styles.sectionRow}><Text style={[styles.sectionTitle,{color:palette.text}]}>Smart compression</Text></View>
          <Glass palette={palette} backgroundRef={blurTargetRef}>
            <Text style={[styles.description,{color:palette.subtext}]}>Choose a file-size goal. We balance quality and dimensions, starting fresh from your selected photo.</Text>
            <View style={styles.row}>{TARGET_OPTIONS.map(v=>
              <Chip key={v??0} label={v===null?'Off':formatBytes(v)} selected={target===v}
                onPress={()=>changeTarget(v)} palette={palette} disabled={maskMode||format==='png'}/>)}</View>
            <Field label="Custom target (KB)" value={customTarget} onChange={v=>{
              setCustomTarget(v);
              const kb=Number(v);
              setTarget(/^\d+$/.test(v)&&kb>=20&&kb<=10240?kb*1024:null);changed();
            }} palette={palette} unit="KB"/>
            {(maskMode||format==='png')&&<Text style={[styles.muted,{color:palette.subtext}]}>
              Target-size compression is available for JPEG/WebP rectangular edits. Transparent PNGs use lossless output.
            </Text>}
            {target&&format!=='png'&&!maskMode&&<Text style={[styles.muted,{color:palette.accent}]}>Goal: under {formatBytes(target)} where technically achievable.</Text>}
          </Glass>

          <Action label={busy?'Processing image…':'✦  Generate edited photo'}
            primary palette={palette} disabled={busy||!dimensions} onPress={processPhoto}/>
          {busy&&<ActivityIndicator size="large" color={palette.accent}/>}
          {output&&<Glass palette={palette} backgroundRef={blurTargetRef}>
            <View style={styles.sectionRow}>
              <Text style={[styles.title,{color:palette.text}]}>✓ Your photo is ready</Text>
              <Text style={[styles.muted,{color:palette.accent}]}> {output.format.toUpperCase()}</Text>
            </View>
            <View style={styles.stats}>
              <View style={styles.stat}><Text style={[styles.statValue,{color:palette.text}]}>{formatBytes(original?.fileSize)}</Text>
                <Text style={[styles.muted,{color:palette.subtext}]}>Original</Text></View>
              <View style={styles.stat}><Text style={[styles.statValue,{color:palette.text}]}>{formatBytes(output.bytes)}</Text>
                <Text style={[styles.muted,{color:palette.subtext}]}>Result</Text></View>
              {savedPercent!==null&&<View style={styles.stat}>
                <Text style={[styles.statValue,{color:palette.positive}]}>{savedPercent>0?'−'+savedPercent+'%':Math.abs(savedPercent)+'%'}</Text>
                <Text style={[styles.muted,{color:palette.subtext}]}>{savedPercent>0?'Smaller':'Difference'}</Text>
              </View>}
            </View>
            <View style={styles.buttons}>
              <View style={{flex:1}}><Action label="Save to Gallery" primary palette={palette} disabled={busy} onPress={saveToGallery}/></View>
              <View style={{flex:1}}><Action label="Share file" palette={palette} disabled={busy} onPress={share}/></View>
            </View>
          </Glass>}
        </>
      )}
      {!!notice&&<Text accessibilityLiveRegion="polite" style={[styles.notification,{color:palette.text,backgroundColor:palette.surface,borderColor:palette.border}]}>{notice}</Text>}
      <Text style={[styles.footer,{color:palette.subtext}]}>PRIVACY FIRST · OFFLINE EDITING · YOUR ORIGINAL IS SAFE</Text>
    </ScrollView>
  </View>;
}
const styles=StyleSheet.create({
  root:{flex:1},
  orb:{position:'absolute',width:280,height:280,borderRadius:140,opacity:.3},
  scroll:{paddingHorizontal:17,gap:17,maxWidth:660,width:'100%',alignSelf:'center'},
  heroHeader:{gap:8,paddingHorizontal:7},
  overline:{fontSize:10,fontWeight:'800',letterSpacing:2},
  heading:{fontSize:39,fontWeight:'800',letterSpacing:-1.6},
  description:{fontSize:14,lineHeight:21},
  card:{overflow:'hidden',borderRadius:26,borderWidth:1},
  cardBody:{padding:16,gap:Spacing.two+6},
  bigIcon:{width:64,height:64,borderRadius:19,alignItems:'center',justifyContent:'center'},
  bigIconText:{fontWeight:'800',fontSize:34,color:'#FFF'},
  sectionRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  sectionTitle:{fontSize:22,fontWeight:'800',letterSpacing:-.5},
  title:{fontSize:17,fontWeight:'800'},
  muted:{fontSize:12,lineHeight:18},
  row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
  action:{minHeight:49,borderRadius:16,borderWidth:1,alignItems:'center',justifyContent:'center',paddingHorizontal:13,paddingVertical:12},
  primary:{backgroundColor:'#BCD6FF',borderColor:'#E8F0FF'},
  actionLabel:{fontWeight:'800',fontSize:13,textAlign:'center'},
  chip:{paddingVertical:10,paddingHorizontal:13,borderWidth:1,borderRadius:13,minHeight:40,alignItems:'center',justifyContent:'center'},
  chipText:{fontSize:12,fontWeight:'800'},
  fieldLabel:{fontSize:13,fontWeight:'800'},
  inputRow:{flexDirection:'row',borderWidth:1,borderRadius:15,alignItems:'center',overflow:'hidden'},
  textInput:{fontSize:17,padding:13,flex:1,minHeight:50},
  unit:{fontSize:12,paddingRight:14,fontWeight:'700'},
  outputImage:{width:'100%',height:280,backgroundColor:'transparent'},
  stats:{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:8},
  stat:{gap:4},
  statValue:{fontWeight:'800',fontSize:18},
  buttons:{flexDirection:'row',gap:9},
  notification:{borderRadius:15,borderWidth:1,padding:14,fontSize:13,lineHeight:21},
  footer:{textAlign:'center',fontSize:10,fontWeight:'800',letterSpacing:1.4,paddingTop:10,paddingBottom:10},
});
