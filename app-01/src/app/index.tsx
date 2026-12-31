import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, TextInput,
  View, useColorScheme,
} from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { GlassPalette, Spacing } from '@mobile-apps/core';
import { ShapeCanvas } from '../components/shape-canvas';
import { bytesAt, exportPhoto, rotateFromOriginal, type Photo, type ExportPhoto, type PhotoFormat } from '../features/image-processing';
import {
  INITIAL_BOUNDS, adjustedBounds, formatBytes, normalizedInput, outputDimensions, pathClosed,
  selectionBounds, resizeSelection, safeFullWidth, SHAPE_MODES, type Bounds, type CropMode, type Point,
} from '../utils/crop';

const DARK = GlassPalette.dark;
const LIGHT = GlassPalette.light;
type Palette = typeof DARK | typeof LIGHT;
type Tool = 'resize' | 'compress' | 'crop' | 'convert';
type Appearance = 'system' | 'dark' | 'light';
const TOOLS: { id: Tool; title: string; hint: string; icon: string; tint: string }[] = [
  {id:'resize',title:'Resize',hint:'Change dimensions',icon:'↗',tint:'#A7A5FF'},
  {id:'compress',title:'Compress',hint:'Reduce file size',icon:'⇲',tint:'#67E8F9'},
  {id:'crop',title:'Crop & cut',hint:'Shapes or freehand',icon:'⌗',tint:'#F0ABFC'},
  {id:'convert',title:'Convert',hint:'JPEG, PNG, WebP',icon:'⇄',tint:'#93C5FD'},
];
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
      primary?{backgroundColor:palette.primary,borderColor:palette.primary}: {backgroundColor:palette.control,borderColor:palette.border},
      {opacity:disabled?.4:pressed?.7:1}]}>
    <Text style={[styles.actionLabel,{color:primary?'#FFFFFF':palette.text}]}>{label}</Text>
  </Pressable>;
}
function Chip({label,selected,onPress,palette,disabled=false}:{
  label:string;selected:boolean;onPress:()=>void;palette:Palette;disabled?:boolean;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{selected,disabled}}
    onPress={onPress} style={({pressed})=>[styles.chip,{
      backgroundColor:selected?palette.selected:palette.control,
      borderColor:selected?palette.accent:palette.border,opacity:disabled?.4:pressed?.72:1}]}>
    <Text style={[styles.chipText,{color:selected?palette.accent:palette.text}]}>{label}</Text>
  </Pressable>;
}
function Field({label,value,onChange,palette,placeholder,unit,disabled=false}:{
  label:string;value:string;onChange:(value:string)=>void;palette:Palette;placeholder?:string;unit?:string;disabled?:boolean;
}) {
  return <View style={{gap:8}}>
    <Text style={[styles.fieldLabel,{color:palette.text}]}>{label}</Text>
    <View style={[styles.inputRow,{borderColor:palette.border,backgroundColor:palette.control}]}>
      <TextInput accessibilityLabel={label} editable={!disabled} value={value} onChangeText={onChange} placeholder={placeholder}
        placeholderTextColor={palette.subtext} style={[styles.textInput,{color:palette.text}]}
        selectTextOnFocus keyboardType="numeric" maxLength={8}/>
      {unit && <Text style={[styles.unit,{color:palette.subtext}]}>{unit}</Text>}
    </View>
  </View>;
}
export default function PhotoResizer() {
  const systemTheme=useColorScheme();
  const [appearance,setAppearance]=useState<Appearance>('system');
  const palette=(appearance==='system'?systemTheme:appearance)==='light'?LIGHT:DARK;
  const [page,setPage]=useState<'home'|'editor'|'settings'|'batch'>('home');
  const [tool,setTool]=useState<Tool>('resize');
  const [batchPhotos,setBatchPhotos]=useState<Photo[]>([]);
  const [batchOutputs,setBatchOutputs]=useState<{photo:Photo; result?:ExportPhoto; error?:string; saved?:boolean}[]>([]);
  const [batchWidth,setBatchWidth]=useState('1080');
  const [batchFormat,setBatchFormat]=useState<PhotoFormat>('jpeg');
  const [batchQuality,setBatchQuality]=useState(.9);
  const [batchProgress,setBatchProgress]=useState(0);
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

  useEffect(()=>{
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(busy)return true;
      if(page==='home')return false;
      setPage('home');setNotice('');return true;
    });
    return ()=>subscription.remove();
  },[busy,page]);

  function changed() {setOutput(null);setNotice('');}
  async function perform(action:()=>Promise<void>) {
    if(lock.current) return;
    lock.current=true;setBusy(true);setNotice('');
    try {await action();}
    catch(error) {setNotice(error instanceof Error?error.message:'The operation could not finish. Try a smaller photo.');}
    finally{lock.current=false;setBusy(false);}
  }
  function choosePhoto(nextTool:Tool='resize') {
    void perform(async()=>{
      const selection=await ImagePicker.launchImageLibraryAsync({
        mediaTypes:['images'],allowsEditing:false,quality:1,
      });
      if(selection.canceled) return;
      const asset=selection.assets[0];
      if(!asset?.uri||!asset.width||!asset.height) throw new Error('Could not read that image.');
      const photo:Photo={uri:asset.uri,width:asset.width,height:asset.height,fileSize:asset.fileSize??bytesAt(asset.uri)};
      setOriginal(photo);setWorking(photo);setRotation(0);
      setWidth(String(safeFullWidth(photo.width,photo.height,nextTool==='resize'?1080:4096)??1));
      setMode('none');setChosen(INITIAL_BOUNDS);setPoints([]);setClosed(false);
      setOutput(null);setFormat('jpeg');setTarget(null);setCustomTarget('');setQuality(.9);setBefore(false);
      setTool(nextTool);setPage('editor');setNotice('');
    });
  }
  function openTool(next:Tool) {
    if (lock.current) return;
    if (working) { setTool(next);setPage('editor');changed(); }
    else choosePhoto(next);
  }
  function chooseBatch() {
    void perform(async()=>{
      const picked=await ImagePicker.launchImageLibraryAsync({
        mediaTypes:['images'],allowsMultipleSelection:true,selectionLimit:12,quality:1,
      });
      if(picked.canceled)return;
      const photos=picked.assets.filter(a=>a.uri&&a.width&&a.height).slice(0,12).map(a=>({
        uri:a.uri,width:a.width,height:a.height,fileSize:a.fileSize??bytesAt(a.uri),
      }));
      if(!photos.length)throw new Error('No readable photos were selected.');
      setBatchPhotos(photos);setBatchOutputs([]);setBatchProgress(0);setPage('batch');
    });
  }
  function processBatch() {
    void perform(async()=>{
      if(!normalizedInput(batchWidth)||Number(batchWidth)>4096)throw new Error('Enter a width from 1 to 4096 px.');
      const results:typeof batchOutputs=[];
      setBatchOutputs([]);setBatchProgress(0);
      for(const photo of batchPhotos){
        try{
          // Keep each photo's ratio and avoid accidental upscaling or excessive memory usage.
          const safeWidth=safeFullWidth(photo.width,photo.height,Number(batchWidth));
          if(!safeWidth)throw new Error('Photo exceeds supported proportions.');
          const result=await exportPhoto({
            source:photo,mode:'none',chosen:INITIAL_BOUNDS,points:[],desiredWidth:safeWidth,
            quality:batchQuality,format:batchFormat,targetBytes:null,
          },maskRef);
          results.push({photo,result});
        }catch(error){
          results.push({photo,error:error instanceof Error?error.message:'Could not process photo.'});
        }
        setBatchProgress(results.length);setBatchOutputs([...results]);
      }
      setNotice(results.every(item=>item.result)?'All photos are ready.':'Some photos could not be processed. Review the results.');
    });
  }
  function saveBatch() {
    void perform(async()=>{
      const permission=await requestPermissionsAsync(true,['photo']);
      if(!permission.granted)throw new Error('Gallery save permission was denied.');
      let saved=0;
      for(const [index,item] of batchOutputs.entries()){
        if(!item.result||item.saved)continue;
        try{
          await Asset.create(item.result.uri);saved++;
          setBatchOutputs(current=>current.map((entry,i)=>i===index?{...entry,saved:true}:entry));
        }catch{/* Keep failed items available for a retry. */}
      }
      setNotice('Saved '+saved+' photo(s). Unsaved results can be retried.');
    });
  }
  function switchMode(next:CropMode) {
    setMode(next);setPoints([]);setClosed(false);setChosen(INITIAL_BOUNDS);
    if(isMask(next)) {setFormat('png');setTarget(null);setCustomTarget('');}
    changed();
  }
  function rotate() {
    if(!original)return;
    void perform(async()=>{
      const next=((rotation+90)%360) as 0|90|180|270;
      const photo=await rotateFromOriginal(original,next);
      setRotation(next);setWorking(photo);setWidth(String(safeFullWidth(photo.width,photo.height,1080)??1));
      setMode('none');setChosen(INITIAL_BOUNDS);setPoints([]);setClosed(false);setOutput(null);setBefore(false);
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
    setFormat(f);if(f==='png'){setTarget(null);setCustomTarget('');}changed();
  }
  function changeTarget(value:number|null) {setTarget(value);setCustomTarget('');changed();}
  function setPercent(percent:number) {
    if(!working)return;
    const w=Math.min(4096,Math.max(1,Math.round(working.width*selection.width*percent/100)));
    setWidth(String(w));changed();
  }
  const savedPercent=original?.fileSize&&output?.bytes
    ?Math.round((1-output.bytes/original.fileSize)*100):null;
  const ready=!!dimensions && (mode!=='custom'||closed);
  const activeTool=TOOLS.find(item=>item.id===tool)!;
  const home=()=>{ if(!busy){setPage('home');setNotice('');} };
  const validCustomTarget=customTarget==='' || (/^\d+$/.test(customTarget)&&Number(customTarget)>=20&&Number(customTarget)<=10240);
  return <View style={styles.root}>
    <StatusBar style={palette===DARK?'light':'dark'}/>
    <BlurTargetView ref={blurTargetRef} style={StyleSheet.absoluteFill}>
      <LinearGradient colors={[...palette.gradient]} style={styles.root} start={{x:0,y:0}} end={{x:1,y:1}}>
        <View pointerEvents="none" style={[styles.orb,{top:-130,right:-130,backgroundColor:'#6366F1'}]}/>
        <View pointerEvents="none" style={[styles.orb,{top:470,left:-170,backgroundColor:'#22D3EE',opacity:.12}]}/>
      </LinearGradient>
    </BlurTargetView>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scroll,{paddingTop:insets.top+16,paddingBottom:page==='editor'&&!output?16:insets.bottom+24}]}>
      <View style={styles.sectionRow}>
        {page==='home'?<View style={styles.brand}>
          <View style={[styles.logo,{backgroundColor:palette.primary}]}><Text style={styles.logoText}>↗</Text></View>
          <View style={{flex:1}}><Text style={[styles.brandTitle,{color:palette.text}]}>Photo Resizer</Text>
            <Text style={[styles.muted,{color:palette.subtext}]}>& Compressor</Text></View>
        </View>:<Pressable accessibilityRole="button" accessibilityLabel="Back to tools" onPress={home} disabled={busy}
          style={[styles.iconButton,{backgroundColor:palette.control,borderColor:palette.border}]}><Text style={[styles.iconText,{color:palette.text}]}>‹</Text></Pressable>}
        {page!=='home'&&<Text style={[styles.pageTitle,{color:palette.text}]}>{page==='settings'?'Settings':page==='batch'?'Batch processing':output?'Preview':activeTool.title}</Text>}
        {page==='home'?<Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={()=>setPage('settings')}
          style={[styles.iconButton,{backgroundColor:palette.control,borderColor:palette.border}]}><Text style={[styles.iconText,{color:palette.text}]}>⚙</Text></Pressable>:page==='editor'?<Chip label="Change photo" selected={false} onPress={()=>choosePhoto(tool)} palette={palette} disabled={busy}/>:<View style={{width:44}}/>}
      </View>

      {page==='home'&&<>
        <Glass palette={palette} backgroundRef={blurTargetRef}>
          <View style={styles.hero}>
            <View style={[styles.heroArtwork,{borderColor:palette.border,backgroundColor:palette.control}]}>
              <View style={[styles.artBack,{borderColor:palette.accent}]}/>
              <LinearGradient colors={['#7065E8','#3E9EBB']} style={styles.artFront} start={{x:0,y:0}} end={{x:1,y:1}}>
                <Text style={styles.heroGlyph}>↗</Text>
              </LinearGradient>
            </View>
            <Text style={[styles.heading,{color:palette.text}]}>Make every photo fit.</Text>
            <Text style={[styles.description,{color:palette.subtext,textAlign:'center'}]}>Resize, compress and crop without uploading your images.</Text>
          </View>
          <Action label="＋  Select a photo" primary palette={palette} disabled={busy} onPress={()=>choosePhoto()}/>
        </Glass>
        <Text style={[styles.sectionTitle,{color:palette.text}]}>Photo tools</Text>
        <View style={styles.toolGrid}>
          {TOOLS.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title}
            disabled={busy} onPress={()=>openTool(item.id)}
            style={({pressed})=>[styles.toolCard,{backgroundColor:palette.surface,borderColor:palette.border,opacity:pressed?.7:1}]}>
            <View style={[styles.toolIcon,{backgroundColor:palette.control}]}><Text style={{fontSize:26,color:palette===DARK?item.tint:palette.primary,fontWeight:'700'}}>{item.icon}</Text></View>
            <Text style={[styles.title,{color:palette.text}]}>{item.title}</Text>
            <Text style={[styles.muted,{color:palette.subtext}]}>{item.hint}</Text>
          </Pressable>)}
        </View>
        <Pressable accessibilityRole="button" disabled={busy} onPress={chooseBatch} style={[styles.wideCard,{backgroundColor:palette.surface,borderColor:palette.border}]}>
          <View style={[styles.toolIcon,{backgroundColor:palette.control}]}><Text style={[styles.iconText,{color:palette.accent}]}>▧</Text></View>
          <View style={{flex:1}}><Text style={[styles.title,{color:palette.text}]}>Batch processing</Text><Text style={[styles.muted,{color:palette.subtext}]}>Resize and convert multiple photos</Text></View>
          <Text style={[styles.iconText,{color:palette.accent}]}>›</Text>
        </Pressable>
        {!!working&&<Pressable accessibilityRole="button" disabled={busy} onPress={()=>setPage('editor')} style={[styles.wideCard,{backgroundColor:palette.surface,borderColor:palette.border}]}>
          <Image source={{uri:working.uri}} style={styles.thumbnail}/>
          <View style={{flex:1}}><Text style={[styles.title,{color:palette.text}]}>Continue editing</Text><Text style={[styles.muted,{color:palette.subtext}]}>{working.width} × {working.height} px</Text></View>
          <Text style={[styles.iconText,{color:palette.accent}]}>›</Text>
        </Pressable>}
      </>}

      {page==='settings'&&<Glass palette={palette} backgroundRef={blurTargetRef}>
        <Text style={[styles.title,{color:palette.text}]}>Appearance</Text>
        <View style={styles.row}>{(['system','dark','light'] as Appearance[]).map(value=><Chip key={value} label={value[0].toUpperCase()+value.slice(1)} selected={appearance===value} onPress={()=>setAppearance(value)} palette={palette}/>)}</View>
        <Text style={[styles.muted,{color:palette.subtext}]}>Applies immediately for this session.</Text>
        <Text style={[styles.title,{color:palette.text}]}>Privacy</Text>
        <Text style={[styles.description,{color:palette.subtext}]}>Photo processing happens on your device. Exported copies do not replace your original images.</Text>
      </Glass>}

      {page==='batch'&&<>
        <Glass palette={palette} backgroundRef={blurTargetRef}>
          <View style={styles.sectionRow}><Text style={[styles.title,{color:palette.text}]}>{batchPhotos.length} selected</Text><Chip label="Change" selected={false} onPress={chooseBatch} palette={palette} disabled={busy}/></View>
          <View style={styles.row}>{batchPhotos.map((photo,i)=><Image key={photo.uri+i} source={{uri:photo.uri}} style={styles.thumbnail}/>)}</View>
          <Field label="Maximum width" value={batchWidth} onChange={v=>{setBatchWidth(v);setBatchOutputs([]);}} palette={palette} unit="px" disabled={busy}/>
          <Text style={[styles.muted,{color:palette.subtext}]}>Aspect ratios preserved. Smaller photos are never enlarged.</Text>
          <Text style={[styles.fieldLabel,{color:palette.text}]}>Output format</Text>
          <View style={styles.row}>{(['jpeg','png','webp'] as PhotoFormat[]).map(f=><Chip key={f} label={f.toUpperCase()} selected={batchFormat===f} onPress={()=>{setBatchFormat(f);setBatchOutputs([]);}} palette={palette} disabled={busy}/>)}</View>
          {batchFormat!=='png'&&<QualitySlider quality={batchQuality} onChange={v=>{setBatchQuality(v);setBatchOutputs([]);}} palette={palette} disabled={busy}/>}
          <Action label={busy?'Processing '+batchProgress+' / '+batchPhotos.length:'Process '+batchPhotos.length+' photos'} primary disabled={busy||!normalizedInput(batchWidth)||Number(batchWidth)>4096} onPress={processBatch} palette={palette}/>
          {busy&&<View style={[styles.track,{backgroundColor:palette.control}]}><View style={{height:'100%',width:`${batchPhotos.length?batchProgress/batchPhotos.length*100:0}%`,backgroundColor:palette.accent,borderRadius:4}}/></View>}
        </Glass>
        {batchOutputs.length>0&&<Glass palette={palette} backgroundRef={blurTargetRef}>
          <Text style={[styles.title,{color:palette.text}]}>Results</Text>
          {batchOutputs.map((item,i)=><View key={item.photo.uri+i} style={styles.sectionRow}>
            <Image source={{uri:item.result?.uri??item.photo.uri}} style={styles.thumbnail}/>
            <View style={{flex:1}}><Text style={[styles.fieldLabel,{color:palette.text}]}>{item.result?item.result.width+' × '+item.result.height+' px':item.error??'Failed'}</Text>
              <Text style={[styles.muted,{color:palette.subtext}]}>{item.result?formatBytes(item.result.bytes)+(item.saved?' · Saved':''):'Try a smaller width'}</Text></View>
          </View>)}
          <Action label="Save all to gallery" primary onPress={saveBatch} disabled={busy||!batchOutputs.some(item=>item.result&&!item.saved)} palette={palette}/>
        </Glass>}
      </>}

      {page==='editor'&&working&&<>
        <View style={styles.sectionRow}>
          <Text style={[styles.muted,{color:palette.subtext}]}>{working.width} × {working.height} px · {formatBytes(original?.fileSize)}</Text>
          <Text style={[styles.muted,{color:palette.accent}]}>{rotation}°</Text>
        </View>
        <Glass palette={palette} backgroundRef={blurTargetRef}>
          {output?<>
            <View style={styles.row}>
              <Chip label="Original" selected={before} onPress={()=>setBefore(true)} palette={palette}/>
              <Chip label="Result" selected={!before} onPress={()=>setBefore(false)} palette={palette}/>
            </View>
            <Image source={{uri:before?original!.uri:output.uri}} resizeMode="contain" style={styles.outputImage}/>
            <Text style={[styles.muted,{color:palette.subtext}]}>{before?original!.width+' × '+original!.height+' px · '+formatBytes(original!.fileSize):output.width+' × '+output.height+' px · '+formatBytes(output.bytes)}</Text>
          </>:<>
            <View pointerEvents={busy||tool!=='crop'?'none':'auto'}><ShapeCanvas photo={working} mode={mode} chosen={chosen} setChosen={v=>{setChosen(v);changed();}}
              points={points} setPoints={v=>{setPoints(v);setOutput(null);}}
              closed={closed} setClosed={setClosed} maskRef={maskRef} accent={palette.accent}/></View>
            <View style={styles.sectionRow}>
              <Text style={[styles.muted,{color:palette.subtext,flex:1}]}>{mode==='none'?'Original preview':mode==='custom'?'Draw and close your outline':'Drag to move · pinch to resize'}</Text>
              <Chip label="↻ Rotate" selected={false} palette={palette} onPress={rotate} disabled={busy}/>
            </View>
          </>}
        </Glass>
        {output? <Glass palette={palette} backgroundRef={blurTargetRef}>
          <View style={styles.sectionRow}><Text style={[styles.title,{color:palette.text}]}>Export ready</Text><Text style={[styles.fieldLabel,{color:palette.accent}]}>{output.format.toUpperCase()}</Text></View>
          <View style={styles.stats}>
            <View style={styles.stat}><Text style={[styles.statValue,{color:palette.text}]}>{formatBytes(original?.fileSize)}</Text><Text style={[styles.muted,{color:palette.subtext}]}>Original</Text></View>
            <View style={styles.stat}><Text style={[styles.statValue,{color:palette.text}]}>{formatBytes(output.bytes)}</Text><Text style={[styles.muted,{color:palette.subtext}]}>Result</Text></View>
            {savedPercent!==null&&<View style={styles.stat}><Text style={[styles.statValue,{color:savedPercent>=0?palette.positive:palette.text}]}>{Math.abs(savedPercent)}%</Text><Text style={[styles.muted,{color:palette.subtext}]}>{savedPercent>=0?'Smaller':'Larger'}</Text></View>}
          </View>
          <Action label="Save to gallery" primary palette={palette} disabled={busy} onPress={saveToGallery}/>
          <View style={styles.buttons}><View style={{flex:1}}><Action label="Share file" palette={palette} disabled={busy} onPress={share}/></View>
            <View style={{flex:1}}><Action label="Edit again" palette={palette} disabled={busy} onPress={changed}/></View></View>
        </Glass>:<>
          <View style={[styles.toolbar,{backgroundColor:palette.surface,borderColor:palette.border}]}>
            {TOOLS.map(item=><Pressable key={item.id} accessibilityRole="tab" accessibilityState={{selected:tool===item.id,disabled:busy}} disabled={busy} onPress={()=>setTool(item.id)}
              style={[styles.toolTab,{backgroundColor:tool===item.id?palette.selected:'transparent'}]}>
              <Text style={{fontSize:21,color:tool===item.id?palette.accent:palette.subtext}}>{item.icon}</Text>
              <Text style={[styles.tabLabel,{color:tool===item.id?palette.accent:palette.text}]}>{item.id==='crop'?'Crop':item.title}</Text>
            </Pressable>)}
          </View>
          <View pointerEvents={busy?'none':'auto'} style={{gap:12}}>
          {tool==='crop'&&<>
          <Glass palette={palette} backgroundRef={blurTargetRef}>
            <View style={styles.row}>{SHAPE_MODES.map(value=>
              <Chip key={value} label={icons[value]+' '+LABELS[value]} selected={mode===value}
                palette={palette} disabled={busy} onPress={()=>switchMode(value)}/>)}</View>
            {mode!=='none'&&mode!=='custom'&&<View style={styles.row}>
              <Chip label="− Zoom out" selected={false} palette={palette} disabled={busy}
                onPress={()=>{setChosen(adjustedBounds(chosen,0,0,1.13));changed();}}/>
              <Chip label="＋ Zoom in" selected={false} palette={palette} disabled={busy}
                onPress={()=>{setChosen(adjustedBounds(chosen,0,0,0.87));changed();}}/>
              <Chip label="Center" selected={false} palette={palette} disabled={busy}
                onPress={()=>{setChosen(INITIAL_BOUNDS);changed();}}/>
            </View>}
            {['free','rectangle','oval','rounded'].includes(mode)&&<View style={styles.row}>
              <Chip label="↔ Wider" selected={false} palette={palette} disabled={busy}
                onPress={()=>{setChosen(resizeSelection(chosen,'width',0.1));changed();}}/>
              <Chip label="↔ Narrower" selected={false} palette={palette} disabled={busy}
                onPress={()=>{setChosen(resizeSelection(chosen,'width',-0.1));changed();}}/>
              <Chip label="↕ Taller" selected={false} palette={palette} disabled={busy}
                onPress={()=>{setChosen(resizeSelection(chosen,'height',0.1));changed();}}/>
              <Chip label="↕ Shorter" selected={false} palette={palette} disabled={busy}
                onPress={()=>{setChosen(resizeSelection(chosen,'height',-0.1));changed();}}/>
            </View>}
            {mode==='custom'&&<View style={styles.row}>
              <Chip label={closed?'✓ Path closed':'✓ Close path'} selected={closed} palette={palette} disabled={busy}
                onPress={()=>{
                  if(points.length<8){setNotice('Draw a longer outline around the area you want.');return;}
                  setClosed(true);changed();
                }}/>
              <Chip label="↶ Undo points" selected={false} palette={palette} disabled={busy}
                onPress={()=>{setPoints(p=>p.slice(0,Math.max(0,p.length-20)));setClosed(false);changed();}}/>
              <Chip label="Clear drawing" selected={false} palette={palette} disabled={busy}
                onPress={()=>{setPoints([]);setClosed(false);changed();}}/>
            </View>}
            {mode==='custom'&&points.length>7&&!closed&&pathClosed(points)&&
              <Text style={[styles.muted,{color:palette.accent}]}>Start and end points are close. Tap Close path to confirm.</Text>}
            {maskMode&&<Text style={[styles.muted,{color:palette.subtext}]}>Non-rectangular cuts export a transparent PNG. JPEG and WebP do not preserve this transparency in this editor.</Text>}
          </Glass>


            <Chip label="Reset crop" selected={false} palette={palette} onPress={()=>switchMode('none')} disabled={busy}/>
          </>}
          {tool==='resize'&&<Glass palette={palette} backgroundRef={blurTargetRef}>
            <Text style={[styles.title,{color:palette.text}]}>Dimensions</Text>
            <View style={styles.buttons}>
              <View style={{flex:1}}><Field label="Width" unit="px" value={width} onChange={v=>{setWidth(v);changed();}} palette={palette} disabled={busy}/></View>
              <View style={{flex:1}}><Field label="Height" unit="px" value={dimensions?String(dimensions.height):''} onChange={()=>{}} palette={palette} disabled/></View>
            </View>
            <Text style={[styles.muted,{color:palette.subtext}]}>Aspect ratio locked</Text>
            <View style={styles.row}>{[25,50,75,100].map(p=><Chip key={p} label={p+'%'} selected={Math.round(working.width*selection.width*p/100)===Number(width)} palette={palette} onPress={()=>setPercent(p)} disabled={busy}/>)}</View>
            <View style={styles.row}>{[720,1080,1920,2048].map(px=><Chip key={px} label={px+' px'} selected={Number(width)===px} palette={palette} onPress={()=>{setWidth(String(px));changed();}} disabled={busy}/>)}</View>
            {!dimensions&&<Text style={[styles.muted,{color:palette.accent}]}>Enter 1–4096 px within the output pixel limit.</Text>}
          </Glass>}
          {tool==='compress'&&<Glass palette={palette} backgroundRef={blurTargetRef}>
            <Text style={[styles.title,{color:palette.text}]}>Compression</Text>
            {!maskMode&&format!=='png'?<>
              <QualitySlider quality={quality} onChange={v=>{setQuality(v);changed();}} palette={palette} disabled={busy}/>
              <Text style={[styles.fieldLabel,{color:palette.text}]}>Target file size</Text>
              <View style={styles.row}>{TARGET_OPTIONS.map(v=><Chip key={v??0} label={v===null?'Off':formatBytes(v)} selected={target===v&&customTarget===''} onPress={()=>changeTarget(v)} palette={palette} disabled={busy}/>)}</View>
              <Field label="Custom target (20–10240 KB)" value={customTarget} onChange={v=>{setCustomTarget(v);const kb=Number(v);setTarget(/^\d+$/.test(v)&&kb>=20&&kb<=10240?kb*1024:null);changed();}} palette={palette} unit="KB" disabled={busy}/>
              {!validCustomTarget&&<Text style={[styles.muted,{color:palette.accent}]}>Enter a target between 20 and 10240 KB.</Text>}
              <Text style={[styles.muted,{color:palette.subtext}]}>Target size may require smaller dimensions. Actual size is measured after export.</Text>
            </>:<>
              <Text style={[styles.description,{color:palette.subtext}]}>PNG preserves transparency. Target-size compression is available for JPEG or WebP rectangular edits.</Text>
              {!maskMode&&<Action label="Switch to JPEG" palette={palette} onPress={()=>changeFormat('jpeg')}/>}
            </>}
          </Glass>}
          {tool==='convert'&&<Glass palette={palette} backgroundRef={blurTargetRef}>
            <Text style={[styles.title,{color:palette.text}]}>Output format</Text>
            <View style={styles.row}>{(['jpeg','png','webp'] as PhotoFormat[]).map(f=><Chip key={f} label={f.toUpperCase()} selected={(maskMode?'png':format)===f} palette={palette} disabled={busy||(maskMode&&f!=='png')} onPress={()=>changeFormat(f)}/>)}</View>
            <Text style={[styles.muted,{color:palette.subtext}]}>{maskMode?'Shape cuts use transparent PNG.':format==='jpeg'?'Great for sharing photos.':format==='png'?'Lossless encoding and transparency.':'Efficient modern image format.'}</Text>
          </Glass>}
          </View>
        </>}
      </>}
      {!!notice&&<Text accessibilityLiveRegion="polite" style={[styles.notification,{color:palette.text,backgroundColor:palette.surface,borderColor:palette.border}]}>{notice}</Text>}
      {busy&&page!=='editor'&&<ActivityIndicator color={palette.accent}/>}
    </ScrollView>
    {page==='editor'&&!output&&<View style={[styles.dock,{backgroundColor:palette.dock,borderColor:palette.border,paddingBottom:insets.bottom+12}]}>
      <View style={styles.dockInner}>
        <View style={styles.sectionRow}><Text style={[styles.muted,{color:palette.subtext}]}>{dimensions?dimensions.width+' × '+dimensions.height+' px':'Invalid dimensions'}</Text><Text style={[styles.fieldLabel,{color:palette.accent}]}>{(maskMode?'png':format).toUpperCase()}{target?' · '+formatBytes(target):''}</Text></View>
        <Action label={busy?'Processing…':'Export photo'} primary palette={palette} disabled={busy||!ready||!validCustomTarget} onPress={processPhoto}/>
      </View>
    </View>}
  </View>;
}
function QualitySlider({quality,onChange,palette,disabled=false}:{quality:number;onChange:(value:number)=>void;palette:Palette;disabled?:boolean}) {
  const trackWidth=useRef(1);
  const percent=Math.round(quality*100);
  function update(x:number){onChange(Math.min(1,Math.max(.36,Math.round((36+64*x/trackWidth.current))/100)));}
  return <View style={{gap:8}}>
    <View style={styles.sectionRow}><Text style={[styles.fieldLabel,{color:palette.text}]}>Quality</Text><Text style={[styles.statValue,{color:palette.accent}]}>{percent}%</Text></View>
    <View accessibilityRole="adjustable" accessibilityLabel="Image quality" accessibilityState={{disabled}}
      accessibilityValue={{min:36,max:100,now:percent}}
      accessibilityActions={[{name:'increment'},{name:'decrement'}]}
      onAccessibilityAction={e=>{if(!disabled)onChange(Math.min(1,Math.max(.36,quality+(e.nativeEvent.actionName==='increment'?.05:-.05))));}}
      onLayout={e=>{trackWidth.current=Math.max(1,e.nativeEvent.layout.width);}}
      onStartShouldSetResponder={()=>!disabled} onMoveShouldSetResponder={()=>!disabled}
      onResponderGrant={e=>update(e.nativeEvent.locationX)} onResponderMove={e=>update(e.nativeEvent.locationX)}
      style={styles.slider}>
      <View pointerEvents="none" style={[styles.track,{backgroundColor:palette.control}]}>
        <View style={{height:'100%',width:`${(percent-36)/64*100}%`,backgroundColor:palette.accent,borderRadius:4}}/>
      </View>
      <View pointerEvents="none" style={[styles.thumb,{left:`${(percent-36)/64*100}%`,backgroundColor:palette.accent}]}/>
    </View>
    <View style={styles.sectionRow}><Text style={[styles.muted,{color:palette.subtext}]}>Smaller file</Text><Text style={[styles.muted,{color:palette.subtext}]}>More detail</Text></View>
  </View>;
}
const styles=StyleSheet.create({
  root:{flex:1},
  orb:{position:'absolute',width:340,height:340,borderRadius:170,opacity:.24},
  scroll:{paddingHorizontal:18,gap:16,maxWidth:660,width:'100%',alignSelf:'center'},
  sectionRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  brand:{flexDirection:'row',alignItems:'center',gap:12,flex:1},
  logo:{width:46,height:46,borderRadius:15,alignItems:'center',justifyContent:'center'},
  logoText:{fontSize:28,fontWeight:'800',color:'#FFFFFF'},
  brandTitle:{fontSize:20,fontWeight:'800',letterSpacing:-.6},
  iconButton:{width:44,height:44,borderRadius:15,borderWidth:1,alignItems:'center',justifyContent:'center'},
  iconText:{fontSize:25,fontWeight:'600'},
  pageTitle:{fontSize:19,fontWeight:'800',flex:1,textAlign:'center'},
  hero:{alignItems:'center',gap:12,paddingVertical:8},
  heroArtwork:{width:110,height:104,borderRadius:28,alignItems:'center',justifyContent:'center',borderWidth:1,overflow:'hidden'},
  artBack:{width:63,height:52,position:'absolute',borderRadius:12,borderWidth:2,transform:[{rotate:'-15deg'},{translateX:-8}]},
  artFront:{width:62,height:52,borderRadius:12,alignItems:'center',justifyContent:'center',transform:[{rotate:'10deg'},{translateX:8}]},
  heroGlyph:{fontSize:35,color:'#FFFFFF',fontWeight:'800'},
  heading:{fontSize:28,fontWeight:'800',letterSpacing:-1,textAlign:'center'},
  description:{fontSize:14,lineHeight:21},
  card:{overflow:'hidden',borderRadius:24,borderWidth:1},
  cardBody:{padding:16,gap:Spacing.two+4},
  toolGrid:{flexDirection:'row',flexWrap:'wrap',gap:12},
  toolCard:{flexBasis:'46%',flexGrow:1,borderRadius:22,borderWidth:1,padding:16,gap:8,minHeight:132},
  toolIcon:{width:46,height:46,borderRadius:15,alignItems:'center',justifyContent:'center'},
  wideCard:{flexDirection:'row',alignItems:'center',gap:12,borderRadius:22,borderWidth:1,padding:14},
  thumbnail:{width:62,height:62,borderRadius:12},
  sectionTitle:{fontSize:20,fontWeight:'800',letterSpacing:-.5},
  title:{fontSize:17,fontWeight:'800'},
  muted:{fontSize:12,lineHeight:18},
  row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
  action:{minHeight:52,borderRadius:17,borderWidth:1,alignItems:'center',justifyContent:'center',paddingHorizontal:13,paddingVertical:12},
  actionLabel:{fontWeight:'800',fontSize:14,textAlign:'center'},
  chip:{paddingVertical:10,paddingHorizontal:12,borderWidth:1,borderRadius:12,minHeight:44,alignItems:'center',justifyContent:'center'},
  chipText:{fontSize:12,fontWeight:'700'},
  fieldLabel:{fontSize:13,fontWeight:'800'},
  inputRow:{flexDirection:'row',borderWidth:1,borderRadius:15,alignItems:'center',overflow:'hidden'},
  textInput:{fontSize:17,padding:13,flex:1,minHeight:50},
  unit:{fontSize:12,paddingRight:14,fontWeight:'700'},
  outputImage:{width:'100%',height:300,backgroundColor:'transparent',borderRadius:14},
  stats:{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:8},
  stat:{gap:4},
  statValue:{fontWeight:'800',fontSize:18},
  buttons:{flexDirection:'row',gap:10},
  notification:{borderRadius:15,borderWidth:1,padding:14,fontSize:13,lineHeight:21},
  toolbar:{flexDirection:'row',gap:4,borderRadius:20,borderWidth:1,padding:5},
  toolTab:{flex:1,alignItems:'center',justifyContent:'center',gap:3,minHeight:58,borderRadius:15},
  tabLabel:{fontSize:11,fontWeight:'700'},
  dock:{borderTopWidth:1,paddingTop:12,paddingHorizontal:18},
  dockInner:{maxWidth:624,width:'100%',alignSelf:'center',gap:8},
  slider:{height:44,justifyContent:'center',marginHorizontal:10},
  track:{height:8,borderRadius:4,overflow:'hidden'},
  thumb:{position:'absolute',width:20,height:20,borderRadius:10,transform:[{translateX:-10}]},
});
