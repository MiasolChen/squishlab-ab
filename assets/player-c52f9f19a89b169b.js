// A pack contains planar PCM for both choices, encoded losslessly as mono
// FLAC. No network or decode work is initiated by a touch or A/B selection.
function createSoundPacks({packs,tracks,rub,other,rate=48000},installFallbacks){
 const Context=window.OfflineAudioContext||window.webkitOfflineAudioContext
 if(!Context)throw Error('Audio')
 const decoder=new Context(1,1,rate)
 const embedded=document.getElementById(packs[0].url)?.type==='application/octet-stream'
 const buffers=[],groups=new Map(),waiting=new Set(packs.slice(1))
 const lifetime=new AbortController()
 const {signal}=lifetime
 let monitorPCM
 let loading=false,unbindRetry
 for(const {data,...track} of tracks){
  if(!groups.has(track.key))groups.set(track.key,[])
  groups.get(track.key).push({data,track})
 }

 async function readPack(pack,progress,refresh){
  signal.throwIfAborted()
  if(embedded){
   const resource=document.getElementById(pack.url)
   const raw=atob(resource.textContent)
   if(raw.length!==pack.bytes)throw Error('size')
   const bytes=new Uint8Array(raw.length)
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
   progress?.(100)
   return bytes.buffer
  }
  const controller=new AbortController()
  let timer
  function abort(){
   clearTimeout(timer)
   controller.abort()
  }
  signal.addEventListener('abort',abort,{once:true})
  function restart(){
   clearTimeout(timer)
   timer=setTimeout(()=>controller.abort(),15000)
  }
  restart()
  try{
   const response=await fetch(pack.url,{
    signal:controller.signal,cache:refresh?'reload':'default',
    priority:progress?'high':'low'
   })
   signal.throwIfAborted()
   if(!response.ok)throw Error('load')
   if(!response.body?.getReader){
    const data=await response.arrayBuffer()
    if(data.byteLength!==pack.bytes)throw Error('size')
    return data
   }
   const reader=response.body.getReader(), bytes=new Uint8Array(pack.bytes)
   let size=0,pct=-1
   while(true){
    const {value,done}=await reader.read()
    signal.throwIfAborted()
    if(done)break
    restart()
    bytes.set(value,size)
    size+=value.length
    const next=Math.floor(100*size/pack.bytes)
    if(progress&&pct!==next){pct=next;progress(pct)}
   }
   if(size!==pack.bytes)throw Error('size')
   return bytes.buffer
  }finally{
   clearTimeout(timer)
   signal.removeEventListener('abort',abort)
  }
 }

 async function decode(pack,progress,refresh){
  const encoded=await readPack(pack,progress,refresh)
  signal.throwIfAborted()
  const audio=await decoder.decodeAudioData(encoded)
  // The browser cannot cancel an in-flight decode. Ignore its result on exit.
  signal.throwIfAborted()
  const frames=pack.clips.reduce((n,[,length,channels])=>n+length*channels,0)
  if(audio.length!==frames||audio.numberOfChannels!==1||audio.sampleRate!==rate)throw Error('Audio')
  const samples=audio.getChannelData(0)
  let offset=0
  // A pack can carry native-rate clips (e.g. 32 kHz rice paper) without resampling.
  const staged=pack.clips.map(([id,length,numberOfChannels,sampleRate=rate])=>{
   const buffer=new AudioBuffer({length,numberOfChannels,sampleRate})
   for(let i=0;i<numberOfChannels;i++){
    buffer.copyToChannel(samples.subarray(offset,offset+length),i)
    offset+=length
   }
   return [id,buffer]
  })
  for(const [id,buffer] of staged)buffers[id]=buffer
  monitorPCM?.(staged.map(([,buffer])=>buffer))
 }

 async function load(pack,progress){
  for(let attempt=0;;attempt++){
   try{
    await decode(pack,progress,attempt>0)
    signal.throwIfAborted()
    return
   }catch(error){
    signal.throwIfAborted()
    if(attempt>=2||navigator.onLine===false)throw error
    await new Promise((resolve,reject)=>{
     function cancel(){
      clearTimeout(timer)
      reject(signal.reason)
     }
     const timer=setTimeout(()=>{
      signal.removeEventListener('abort',cancel)
      resolve()
     },500*3**attempt)
     signal.addEventListener('abort',cancel,{once:true})
    })
   }
  }
 }

 // Public play waits for every take. Keep the standalone blind test's
 // first/background API separate so it can still exercise streaming.
 async function preload(progress){
  const total=packs.reduce((sum,p)=>sum+p.bytes,0)
  let done=0,shown=-1
  for(const pack of packs){
   await load(pack,pct=>{
    const value=Math.min(99,Math.floor((done*100+pct*pack.bytes)/total))
    if(value>shown){shown=value;progress(value)}
   })
   done+=pack.bytes
   waiting.delete(pack)
  }
  signal.throwIfAborted()
  progress(100)
 }

 // Preserve the engine's take sequence. If a variant is still arriving, use
 // a ready take of that material, never a sample from the other choice.
 function pools(table){
  return strips=>{
   const result={}
   for(const [part,ids] of Object.entries(table)){
    const seed=buffers[ids[0]]?ids:table[installFallbacks?.takes?.[part]]
    if(!seed||!buffers[seed[0]])throw Error('Missing initial take')
    // Keep intentional gaps in optional layers aligned with their primary takes.
    result[part]=ids.map((id,i)=>id===null?null:({
     part,key:part+i,name:strips[part]?.[0],
     get buffer(){return buffers[id]||buffers[seed[i%seed.length]]||buffers[seed[0]]}
    }))
   }
   return result
  }
 }

 // Replace only complete cues. A running source already owns its AudioBuffer,
 // so a new pack cannot interrupt or replay a gesture in progress.
 function commit(bank){
  for(const [key,layers] of groups){
   if(!layers.every(({data})=>buffers[data]))continue
   bank[key]=layers.map(({data,track})=>({...track,buffer:buffers[data]}))
   groups.delete(key)
  }
 }
 function install(bank){
  signal.throwIfAborted()
  commit(bank)
  installFallbacks?.(bank,{groups,buffers,rub})
 }

 async function background(bank,retry){
  if(signal.aborted||loading)return
  if(!waiting.size){document.body.dataset.audio='complete';return}
  loading=true
  document.body.dataset.audio='loading'
  unbindRetry?.()
  unbindRetry=undefined
  retry.hidden=true
  const queue=[...waiting]
  async function worker(){
   while(!signal.aborted&&queue.length&&(embedded||navigator.onLine!==false)){
    const pack=queue.shift()
    try{await load(pack)}catch{continue}
    if(signal.aborted)return
    commit(bank)
    waiting.delete(pack)
   }
  }
  // Avoid concurrent decode/copy bursts while a phone is drawing a gesture.
  if(navigator.maxTouchPoints>0)await worker()
  else await Promise.all([worker(),worker()])
  if(signal.aborted)return
  loading=false
  const pending=waiting.size>0
  document.body.dataset.audio=pending?'partial':'complete'
  retry.hidden=!pending
  if(pending){
   const resume=()=>background(bank,retry)
   retry.onclick=resume
   window.addEventListener('online',resume,{once:true})
   unbindRetry=()=>{
    window.removeEventListener('online',resume)
    if(retry.onclick===resume)retry.onclick=null
   }
  }
 }

 function dispose(){
  if(signal.aborted)return
  lifetime.abort()
  unbindRetry?.()
  unbindRetry=undefined
  waiting.clear()
  groups.clear()
  monitorPCM=undefined
  buffers.length=0
 }

 return {
  watchPCM(listener){
   monitorPCM=listener
   listener(buffers)
   return ()=>{if(monitorPCM===listener)monitorPCM=undefined}
  },
  preload,hasLayers:tracks.length>0,
  get pending(){return waiting.size>0},
  first:progress=>load(packs[0],progress),
  rub:pools(rub),other:pools(other),install,background,dispose
 }
}

;
// The opening pack must cover each gesture while later takes download.
function installEggFallbacks(bank,{groups,buffers,rub}){
  // A fast second touch can precede the first background response. Use the
  // actual attack/peel, wax and release cuts from this mix during that gap.
  const initial=(key,name)=>{
   if(bank[key])return bank[key].find(layer=>layer.name===name)
   const {track,data}=groups.get(key).find(layer=>layer.track.name===name)
   if(!buffers[data])throw Error('Missing initial contact')
   return {...track,buffer:buffers[data]}
  }
  const wax=initial('tap0','wax')
  function layersWax(key){
   const layer=groups.get(key).find(({track})=>track.name==='wax')
   if(layer&&buffers[layer.data])return {...layer.track,buffer:buffers[layer.data]}
  }
  // In the release, the recorded filling is served directly by pools().
  // Only the blind comparison also needs pre-mixed press layers.
  const hasPress=bank.press||groups.has('press')
  const gel=hasPress&&initial('press','gel'), peel=hasPress&&initial('press','peel')
  const texture=(part,name)=>({key:'friction',name,buffer:buffers[rub[part][0]],delay:0})
  for(const key of groups.keys()){
   if(key==='friction')bank[key]=[texture('paste','gel'),texture('grain','sand')]
   else if(key.startsWith('stir'))bank[key]=[texture('bubble','rubWater')]
   else if(key.startsWith('pull'))bank[key]=bank.pull0
   else if(key.startsWith('chip'))bank[key]=bank.chip10
   else if(key.startsWith('tap'))bank[key]=[layersWax(key) || wax]
   else if(key==='pressFilm')bank[key]=bank.film
   else if(key==='rubLift'||key==='stretchLift')bank[key]=bank.lift
   else if(key==='grip')bank[key]=[gel]
   else if(key==='stretch')bank[key]=[peel,...bank.film]
   else if(key==='press'||key==='stretchGrip'||key.startsWith('fold'))bank[key]=[gel,peel]
   else throw Error('Missing initial cue')
  }
}

// Pool decoding can precede install(), so the two substitute takes are
// available as soon as the player receives this policy.
installEggFallbacks.takes = {slide:'paste', dust:'grain'}

;
const webSounds=createSoundPacks({"packs":[{"url":"sound-1335bab4236c6b87.bin","bytes":1439775,"clips":[[2,6863,2],[34,7422,2],[89,8425,1],[105,10858,1],[19,16339,2],[97,26730,1],[6,9983,2],[121,7832,1],[179,87880,1],[81,13861,1],[90,10286,1],[42,5829,2],[177,134569,1],[12,19199,2],[1,5758,2],[16,11794,2],[4,10366,2],[148,28864,1],[127,20428,1],[128,22159,1],[92,10531,1],[14,8625,2],[8,6431,2],[18,16173,2],[102,10526,1],[3,6623,2],[26,7915,2],[22,8674,2],[38,6715,2],[147,30253,1],[9,5567,2],[111,22163,1],[115,12686,1],[112,22993,1],[106,9200,1],[5,6383,2],[0,6431,2],[7,9981,2],[163,18524,1],[107,11943,1],[71,2351,2],[122,8590,1],[181,5088,2],[165,15877,1],[91,11462,1],[15,5029,2],[10,3407,2],[21,19174,2],[13,9014,2],[17,24332,2],[11,2495,2],[110,21512,1],[123,7579,1],[20,15972,2],[164,15508,1],[171,20250,1],[30,7942,2],[70,3388,2],[74,16000,2]]},{"url":"sound-c2c375a83e66a819.bin","bytes":970833,"clips":[[113,21867,1],[149,26843,1],[172,27300,1],[75,10400,2],[180,91480,1],[40,4686,2],[77,10400,2],[27,4366,2],[98,25883,1],[76,10400,2],[99,23765,1],[100,24330,1],[173,24825,1],[183,5568,2],[129,23163,1],[118,14229,1],[84,12621,1],[178,138718,1],[39,4132,2],[35,4120,2],[24,4693,2],[117,14515,1],[79,10400,2],[36,4685,2],[182,3984,2],[82,14185,1],[150,32274,1],[116,13543,1],[31,4367,2],[83,15965,1],[174,26025,1],[103,10931,1],[43,4364,2],[130,21824,1],[29,6713,2],[41,6707,2],[32,4684,2],[124,8843,1],[78,10400,2],[44,4674,2],[25,6710,2],[33,6714,2],[37,6707,2],[166,21600,1],[104,12550,1],[28,4698,2],[108,9715,1],[45,6714,2],[23,4367,2],[80,10400,2],[184,4224,2]]},{"url":"sound-1f77343ab738df30.bin","bytes":275932,"clips":[[56,2543,2],[65,2351,2],[54,6856,2],[60,2702,2],[61,6356,2],[63,2543,2],[67,2158,2],[73,2158,2],[48,7325,2],[51,6355,2],[58,2351,2],[64,3943,2],[62,4218,2],[55,3333,2],[49,5034,2],[68,3736,2],[72,4249,2],[57,4973,2],[50,2702,2],[66,4587,2],[59,5489,2],[47,3115,2],[52,4007,2],[46,6606,2],[53,2926,2],[69,2543,2]]},{"url":"sound-c63c08c60b2b8fe9.bin","bytes":862287,"clips":[[119,15200,1],[201,4608,2],[194,5280,2],[136,23163,1],[144,15628,1],[199,4944,2],[93,10139,1],[191,4656,2],[101,22259,1],[88,15048,1],[85,14185,1],[204,5184,2],[200,4320,2],[87,13160,1],[139,22549,1],[154,32716,1],[170,24616,1],[146,12949,1],[86,13214,1],[152,25579,1],[155,28106,1],[198,4944,2],[94,11119,1],[186,5184,2],[197,4704,2],[125,9045,1],[138,21880,1],[158,30253,1],[188,4416,2],[169,19385,1],[135,20652,1],[160,28295,1],[185,4848,2],[134,25340,1],[137,20317,1],[187,4656,2],[126,8742,1],[140,21656,1],[192,4896,2],[176,27225,1],[196,4320,2],[131,22828,1],[175,25200,1],[95,7641,1],[141,21600,1],[145,14345,1],[133,28521,1],[202,4752,2],[168,17724,1],[167,20000,1],[143,15182,1],[151,28295,1],[203,3648,2],[190,3648,2],[153,25327,1],[156,27537,1],[189,3552,2],[157,30064,1],[132,23107,1],[195,4608,2],[162,31453,1]]},{"url":"sound-cf7d8e69f2292a41.bin","bytes":117677,"clips":[[159,27032,1],[193,4992,2],[120,12972,1],[109,8686,1],[114,25067,1],[96,10678,1],[161,31769,1],[142,20261,1]]}],"tracks":[{"key":"snap","name":"shell","delay":0.0020208333333333332,"pattern":5,"lag":0,"data":0},{"key":"snap","name":"shell","delay":0.011020833333333334,"pattern":5,"lag":0,"data":1},{"key":"snap","name":"cascade","delay":0.04102083333333333,"pattern":5,"lag":37,"data":2},{"key":"snap","name":"cascade","delay":0.08902083333333333,"pattern":5,"lag":85,"data":3},{"key":"snap","name":"cascade","delay":0.12704166666666666,"pattern":5,"lag":123,"data":4},{"key":"snap","name":"cascade","delay":0.16502083333333334,"pattern":5,"lag":161,"data":5},{"key":"snap","name":"cascade","delay":0.21802083333333333,"pattern":5,"lag":214,"data":6},{"key":"snap","name":"cascade","delay":0.2720208333333333,"pattern":5,"lag":268,"data":7},{"key":"snap","name":"cascade","delay":0.3160208333333333,"pattern":5,"lag":312,"data":8},{"key":"snap","name":"cascade","delay":0.34702083333333333,"pattern":5,"lag":343,"data":9},{"key":"snap","name":"hit","delay":0.0039375,"pattern":5,"lag":0,"data":10},{"key":"snap","name":"hit","delay":0.007,"pattern":5,"lag":0,"data":11},{"key":"snap","name":"hit","delay":0.030020833333333333,"hitScales":[0.7498942093324559,0.6683439175686147,0.8128305161640992,0.5308844442309884,1.1220184543019633,1],"data":12},{"key":"snap","name":"gel","delay":0.10502083333333333,"pattern":5,"lag":0,"data":13},{"key":"snap","name":"peel","delay":0.23202083333333334,"pattern":5,"lag":0,"data":14},{"key":"snap","name":"detach","delay":0.3920208333333333,"pattern":5,"lag":0,"data":15},{"key":"film","name":"bag","delay":0.000041666666666666665,"data":16},{"key":"snap","name":"sand","delay":0.034020833333333333,"data":17},{"key":"snap","name":"clay","delay":0.010104166666666666,"data":18},{"key":"snap","name":"dry","delay":0.0076875,"data":19},{"key":"snap","name":"liquid","delay":0.10020833333333333,"data":20},{"key":"snap","name":"tail","group":"62","start":45784,"delay":0.35383333333333333,"data":21},{"key":"tap0","name":"wax","group":"wax","start":99200,"delay":0,"data":22},{"key":"tap0","name":"clay","group":"wax","start":100207,"delay":0.020979166666666667,"data":23},{"key":"tap0","name":"gel","group":"wax","start":99969,"delay":0.016020833333333335,"data":24},{"key":"tap0","name":"sand","group":"wax","start":100306,"delay":0.023041666666666665,"data":25},{"key":"tap1","name":"wax","group":"wax","start":115200,"delay":0,"data":26},{"key":"tap1","name":"clay","group":"wax","start":116209,"delay":0.021020833333333332,"data":27},{"key":"tap1","name":"gel","group":"wax","start":115969,"delay":0.016020833333333335,"data":28},{"key":"tap1","name":"sand","group":"wax","start":116305,"delay":0.023020833333333334,"data":29},{"key":"tap2","name":"wax","group":"wax","start":130400,"delay":0,"data":30},{"key":"tap2","name":"clay","group":"wax","start":131407,"delay":0.020979166666666667,"data":31},{"key":"tap2","name":"gel","group":"wax","start":131169,"delay":0.016020833333333335,"data":32},{"key":"tap2","name":"sand","group":"wax","start":131505,"delay":0.023020833333333334,"data":33},{"key":"tap3","name":"wax","group":"wax","start":145600,"delay":0,"data":34},{"key":"tap3","name":"clay","group":"wax","start":146608,"delay":0.021,"data":35},{"key":"tap3","name":"gel","group":"wax","start":146369,"delay":0.016020833333333335,"data":36},{"key":"tap3","name":"sand","group":"wax","start":146705,"delay":0.023020833333333334,"data":37},{"key":"tap4","name":"wax","group":"wax","start":160800,"delay":0,"data":38},{"key":"tap4","name":"clay","group":"wax","start":161804,"delay":0.020916666666666667,"data":39},{"key":"tap4","name":"gel","group":"wax","start":161569,"delay":0.016020833333333335,"data":40},{"key":"tap4","name":"sand","group":"wax","start":161905,"delay":0.023020833333333334,"data":41},{"key":"tap5","name":"wax","group":"wax","start":176800,"delay":0,"data":42},{"key":"tap5","name":"clay","group":"wax","start":177809,"delay":0.021020833333333332,"data":43},{"key":"tap5","name":"gel","group":"wax","start":177571,"delay":0.0160625,"data":44},{"key":"tap5","name":"sand","group":"wax","start":177905,"delay":0.023020833333333334,"data":45},{"key":"chip0","name":"wax","group":"wax","start":223345,"delay":0.0030208333333333333,"data":46},{"key":"chip0","name":"wax","group":"wax","start":223201,"delay":0.000020833333333333333,"data":47},{"key":"chip0","name":"wax","group":"wax","start":224545,"delay":0.02802083333333333,"data":48},{"key":"chip1","name":"wax","group":"wax","start":228945,"delay":0.0030208333333333333,"data":49},{"key":"chip1","name":"wax","group":"wax","start":228801,"delay":0.000020833333333333333,"data":50},{"key":"chip1","name":"wax","group":"wax","start":230385,"delay":0.03302083333333333,"data":51},{"key":"chip2","name":"wax","group":"wax","start":239345,"delay":0.0030208333333333333,"data":52},{"key":"chip2","name":"wax","group":"wax","start":239201,"delay":0.000020833333333333333,"data":53},{"key":"chip2","name":"wax","group":"wax","start":240257,"delay":0.022020833333333333,"data":54},{"key":"chip3","name":"wax","group":"wax","start":242545,"delay":0.0030208333333333333,"data":55},{"key":"chip3","name":"wax","group":"wax","start":242401,"delay":0.000020833333333333333,"data":56},{"key":"chip4","name":"wax","group":"wax","start":245745,"delay":0.0030208333333333333,"data":57},{"key":"chip4","name":"wax","group":"wax","start":245601,"delay":0.000020833333333333333,"data":58},{"key":"chip5","name":"wax","group":"wax","start":252145,"delay":0.0030208333333333333,"data":59},{"key":"chip5","name":"wax","group":"wax","start":252001,"delay":0.000020833333333333333,"data":60},{"key":"chip5","name":"wax","group":"wax","start":253585,"delay":0.03302083333333333,"data":61},{"key":"chip6","name":"wax","group":"wax","start":256945,"delay":0.0030208333333333333,"data":62},{"key":"chip6","name":"wax","group":"wax","start":256801,"delay":0.000020833333333333333,"data":63},{"key":"chip7","name":"wax","group":"wax","start":260946,"delay":0.0030416666666666665,"data":64},{"key":"chip7","name":"wax","group":"wax","start":260801,"delay":0.000020833333333333333,"data":65},{"key":"chip8","name":"wax","group":"wax","start":264945,"delay":0.0030208333333333333,"data":66},{"key":"chip8","name":"wax","group":"wax","start":264801,"delay":0.000020833333333333333,"data":67},{"key":"chip9","name":"wax","group":"wax","start":284145,"delay":0.0030208333333333333,"data":68},{"key":"chip9","name":"wax","group":"wax","start":284001,"delay":0.000020833333333333333,"data":69},{"key":"chip10","name":"wax","group":"wax","start":287345,"delay":0.0030208333333333333,"data":70},{"key":"chip10","name":"wax","group":"wax","start":287201,"delay":0.000020833333333333333,"data":71},{"key":"chip11","name":"wax","group":"wax","start":292945,"delay":0.0030208333333333333,"data":72},{"key":"chip11","name":"wax","group":"wax","start":292801,"delay":0.000020833333333333333,"data":73},{"key":"snap","name":"sustain","delay":0.11666666666666667,"presses":[0],"data":74},{"key":"tap0","name":"sustain","group":"wax","start":100000,"delay":0.016666666666666666,"presses":[0],"data":75},{"key":"tap1","name":"sustain","group":"wax","start":116000,"delay":0.016666666666666666,"presses":[0],"data":76},{"key":"tap2","name":"sustain","group":"wax","start":131200,"delay":0.016666666666666666,"presses":[0],"data":77},{"key":"tap3","name":"sustain","group":"wax","start":146400,"delay":0.016666666666666666,"presses":[0],"data":78},{"key":"tap4","name":"sustain","group":"wax","start":161600,"delay":0.016666666666666666,"presses":[0],"data":79},{"key":"tap5","name":"sustain","group":"wax","start":177600,"delay":0.016666666666666666,"presses":[0],"data":80}],"rub":{"film":[81,82,83,84,85,86,87,88],"rustle":[89,90,91,92,93,94,95,96],"tension":[97,98,99,100,101],"core":[102,103,104],"give":[105,106,107,108,109],"press":[110,111,112,113,114],"pull":[115,116,117,118,119,120],"release":[121,122,123,124,125,126],"grain":[127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146],"paste":[147,148,149,150,151,152,153,154,155,156,157,158,159,160,161,162],"fold":[163,164,165,166,167,168,169,170],"bubble":[171,172,173,174,175,176],"slide":[177,178],"dust":[179,180],"eggFlake":[181,182,183,184,185,186,187,188,189,190,191,192,193,194,195,196,197,198,199,200,201,202,203,204]},"other":{}},installEggFallbacks)