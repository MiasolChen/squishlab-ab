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

;
const webSounds=createSoundPacks({"packs":[{"url":"sound-0e73bc7ed886dab2.bin","bytes":2313253,"clips":[[223,5948,2],[36,6707,2],[7,3407,2],[188,8898,1],[93,25883,1],[99,11943,1],[101,8686,1],[96,22259,1],[70,10400,2],[182,8714,1],[69,16000,2],[192,5387,1],[78,15965,1],[201,14724,1],[187,9893,1],[64,2543,2],[176,10925,1],[66,2351,2],[34,4132,2],[83,15048,1],[151,27032,1],[189,4747,1],[155,18524,1],[49,6856,2],[199,7254,1],[4,5279,2],[10,9014,2],[33,6715,2],[169,9164,1],[113,7832,1],[19,4693,2],[48,2926,2],[60,2351,2],[115,7579,1],[22,4366,2],[92,26730,1],[51,2543,2],[26,4367,2],[2,5231,2],[57,4218,2],[67,4249,2],[59,3943,2],[8,2495,2],[47,4007,2],[98,9200,1],[30,4120,2],[77,14185,1],[139,30253,1],[13,11794,2],[71,10400,2],[44,5034,2],[37,5829,2],[179,9861,1],[52,4973,2],[95,24330,1],[73,10400,2],[54,5489,2],[62,2158,2],[120,22159,1],[100,9715,1],[39,4674,2],[86,11462,1],[116,8843,1],[194,6400,1],[50,3333,2],[105,21867,1],[207,10361,2],[119,20428,1],[184,9191,1],[0,4750,2],[181,7879,1],[21,7915,2],[27,4684,2],[18,4367,2],[196,5974,1],[31,4685,2],[82,13160,1],[11,8624,2],[178,10152,1],[14,24332,2],[74,10400,2],[197,5707,1],[175,15798,1],[5,4648,2],[16,16339,2],[23,4698,2],[114,8590,1],[63,3736,2],[9,19199,2],[65,3388,2],[180,10905,1],[195,6454,1],[46,6355,2],[35,4686,2],[75,10400,2],[177,11035,1],[15,16173,2],[25,7942,2],[1,4031,2],[6,5118,2],[104,22993,1],[38,4364,2],[58,2543,2],[79,12621,1],[198,6560,1],[41,6606,2],[183,7931,1],[174,11059,1],[107,12686,1],[12,5024,2],[143,28295,1],[17,8674,2],[40,6714,2],[55,2702,2],[140,28864,1],[85,10286,1],[157,15877,1],[94,23765,1],[173,9357,1],[200,7040,1],[186,11240,1],[102,21512,1],[56,6356,2],[32,6707,2],[72,10400,2],[190,4640,1],[28,6714,2],[24,6713,2],[97,10858,1],[76,13861,1],[193,5974,1],[185,11181,1],[81,13214,1],[171,8237,1],[20,6710,2],[3,6095,2],[29,7422,2],[87,10531,1],[163,20250,1],[170,9546,1],[42,3115,2],[287,4009,2],[204,10527,1],[191,6347,1],[61,4587,2],[43,7325,2],[84,8425,1],[53,2351,2],[68,2158,2],[45,2702,2],[80,14185,1],[103,22163,1],[156,15508,1],[172,12152,1]]},{"url":"sound-4cc675c8f1d635e0.bin","bytes":314981,"clips":[[110,14229,1],[108,13543,1],[205,14316,1],[202,12621,1],[142,32274,1],[289,4157,2],[166,26025,1],[165,24825,1],[208,8020,2],[109,14515,1],[122,21824,1],[141,26843,1],[290,3761,2],[224,4592,2],[210,7669,2],[209,9483,2],[288,3761,2],[225,4644,2],[158,21600,1],[226,5009,2],[121,23163,1],[203,14131,1],[206,14316,1],[164,27300,1]]},{"url":"sound-9f7c874703edff4d.bin","bytes":871344,"clips":[[246,5427,2],[111,15200,1],[273,6574,2],[262,5687,2],[228,7514,2],[152,28295,1],[221,8898,2],[161,19385,1],[298,4207,2],[124,23107,1],[125,28521,1],[162,24616,1],[266,4957,2],[167,25200,1],[254,6522,2],[126,25340,1],[236,6105,2],[249,7409,2],[240,6574,2],[132,21656,1],[294,4405,2],[211,10361,2],[106,25067,1],[241,6679,2],[279,6105,2],[292,4405,2],[244,5948,2],[160,17724,1],[237,6887,2],[277,6053,2],[286,6314,2],[117,9045,1],[291,4108,2],[282,6000,2],[265,6574,2],[272,6940,2],[149,30064,1],[269,6783,2],[89,11119,1],[234,6470,2],[222,9425,2],[301,3613,2],[231,6574,2],[168,27225,1],[159,20000,1],[243,6314,2],[147,28106,1],[218,7786,2],[285,5948,2],[212,9835,2],[252,4957,2],[233,6366,2],[217,8605,2],[256,6783,2],[247,7305,2],[213,9425,2],[144,25579,1],[128,23163,1],[284,6627,2],[235,6940,2],[245,7148,2],[264,7722,2],[258,5583,2],[145,25327,1],[91,10678,1]]},{"url":"sound-9592d9e3afe668b1.bin","bytes":742405,"clips":[[154,31453,1],[295,4058,2],[296,4306,2],[216,6557,2],[138,12949,1],[251,5896,2],[131,22549,1],[136,15628,1],[239,6000,2],[261,6679,2],[253,6261,2],[276,5374,2],[260,5740,2],[134,20261,1],[255,7357,2],[268,6731,2],[250,6783,2],[274,5270,2],[232,5896,2],[90,7641,1],[300,4058,2],[127,20652,1],[238,4905,2],[215,8664,2],[123,22828,1],[220,8313,2],[281,6522,2],[259,5322,2],[283,5114,2],[137,14345,1],[135,15182,1],[263,7096,2],[230,6470,2],[150,30253,1],[257,6261,2],[133,21600,1],[270,5427,2],[153,31769,1],[219,6557,2],[280,4800,2],[118,8742,1],[242,6418,2],[299,4058,2],[88,10139,1],[214,9659,2],[248,6731,2],[130,21880,1],[129,20317,1],[227,4540,2],[293,3761,2],[302,4157,2],[112,12972,1],[278,7305,2],[267,5322,2],[146,32716,1],[275,6157,2],[148,27537,1],[229,6157,2],[271,4540,2],[297,3761,2]]}],"tracks":[{"key":"snap","name":"shell","group":"first","start":28946,"delay":0.0030416666666666665,"pattern":4,"lag":0,"data":0},{"key":"snap","name":"shell","group":"first","start":29281,"delay":0.010020833333333333,"pattern":4,"lag":0,"data":1},{"key":"snap","name":"cascade","group":"first","start":32113,"delay":0.06902083333333334,"pattern":4,"lag":65,"data":2},{"key":"snap","name":"cascade","group":"first","start":33985,"delay":0.10802083333333333,"pattern":4,"lag":104,"data":3},{"key":"snap","name":"cascade","group":"first","start":36241,"delay":0.15502083333333333,"pattern":4,"lag":151,"data":4},{"key":"snap","name":"cascade","group":"first","start":36577,"delay":0.16202083333333334,"pattern":4,"lag":158,"data":5},{"key":"snap","name":"cascade","group":"first","start":42769,"delay":0.29102083333333334,"pattern":4,"lag":287,"data":6},{"key":"snap","name":"hit","group":"first","start":28989,"delay":0.0039375,"pattern":4,"lag":0,"data":7},{"key":"snap","name":"hit","group":"first","start":29136,"delay":0.007,"pattern":4,"lag":0,"data":8},{"key":"snap","name":"hit","group":"first","start":30241,"delay":0.030020833333333333,"hitScales":[0.7498942093324559,0.6683439175686147,0.8128305161640992,0.5308844442309884,1.1220184543019633,1],"data":9},{"key":"snap","name":"gel","group":"first","start":33841,"delay":0.10502083333333333,"pattern":4,"lag":0,"data":10},{"key":"snap","name":"peel","group":"first","start":39937,"delay":0.23202083333333334,"pattern":4,"lag":0,"data":11},{"key":"snap","name":"detach","group":"first","start":47617,"delay":0.3920208333333333,"pattern":4,"lag":0,"data":12},{"key":"film","name":"bag","group":"first","start":20002,"delay":0.000041666666666666665,"data":13},{"key":"snap","name":"sand","group":"first","start":30433,"delay":0.034020833333333333,"data":14},{"key":"snap","name":"clay","group":"first","start":29285,"delay":0.010104166666666666,"data":15},{"key":"snap","name":"dry","group":"first","start":29169,"delay":0.0076875,"data":16},{"key":"tap0","name":"wax","group":"wax","start":99200,"delay":0,"data":17},{"key":"tap0","name":"clay","group":"wax","start":100207,"delay":0.020979166666666667,"data":18},{"key":"tap0","name":"gel","group":"wax","start":99969,"delay":0.016020833333333335,"data":19},{"key":"tap0","name":"sand","group":"wax","start":100306,"delay":0.023041666666666665,"data":20},{"key":"tap1","name":"wax","group":"wax","start":115200,"delay":0,"data":21},{"key":"tap1","name":"clay","group":"wax","start":116209,"delay":0.021020833333333332,"data":22},{"key":"tap1","name":"gel","group":"wax","start":115969,"delay":0.016020833333333335,"data":23},{"key":"tap1","name":"sand","group":"wax","start":116305,"delay":0.023020833333333334,"data":24},{"key":"tap2","name":"wax","group":"wax","start":130400,"delay":0,"data":25},{"key":"tap2","name":"clay","group":"wax","start":131407,"delay":0.020979166666666667,"data":26},{"key":"tap2","name":"gel","group":"wax","start":131169,"delay":0.016020833333333335,"data":27},{"key":"tap2","name":"sand","group":"wax","start":131505,"delay":0.023020833333333334,"data":28},{"key":"tap3","name":"wax","group":"wax","start":145600,"delay":0,"data":29},{"key":"tap3","name":"clay","group":"wax","start":146608,"delay":0.021,"data":30},{"key":"tap3","name":"gel","group":"wax","start":146369,"delay":0.016020833333333335,"data":31},{"key":"tap3","name":"sand","group":"wax","start":146705,"delay":0.023020833333333334,"data":32},{"key":"tap4","name":"wax","group":"wax","start":160800,"delay":0,"data":33},{"key":"tap4","name":"clay","group":"wax","start":161804,"delay":0.020916666666666667,"data":34},{"key":"tap4","name":"gel","group":"wax","start":161569,"delay":0.016020833333333335,"data":35},{"key":"tap4","name":"sand","group":"wax","start":161905,"delay":0.023020833333333334,"data":36},{"key":"tap5","name":"wax","group":"wax","start":176800,"delay":0,"data":37},{"key":"tap5","name":"clay","group":"wax","start":177809,"delay":0.021020833333333332,"data":38},{"key":"tap5","name":"gel","group":"wax","start":177571,"delay":0.0160625,"data":39},{"key":"tap5","name":"sand","group":"wax","start":177905,"delay":0.023020833333333334,"data":40},{"key":"chip0","name":"wax","group":"wax","start":223345,"delay":0.0030208333333333333,"data":41},{"key":"chip0","name":"wax","group":"wax","start":223201,"delay":0.000020833333333333333,"data":42},{"key":"chip0","name":"wax","group":"wax","start":224545,"delay":0.02802083333333333,"data":43},{"key":"chip1","name":"wax","group":"wax","start":228945,"delay":0.0030208333333333333,"data":44},{"key":"chip1","name":"wax","group":"wax","start":228801,"delay":0.000020833333333333333,"data":45},{"key":"chip1","name":"wax","group":"wax","start":230385,"delay":0.03302083333333333,"data":46},{"key":"chip2","name":"wax","group":"wax","start":239345,"delay":0.0030208333333333333,"data":47},{"key":"chip2","name":"wax","group":"wax","start":239201,"delay":0.000020833333333333333,"data":48},{"key":"chip2","name":"wax","group":"wax","start":240257,"delay":0.022020833333333333,"data":49},{"key":"chip3","name":"wax","group":"wax","start":242545,"delay":0.0030208333333333333,"data":50},{"key":"chip3","name":"wax","group":"wax","start":242401,"delay":0.000020833333333333333,"data":51},{"key":"chip4","name":"wax","group":"wax","start":245745,"delay":0.0030208333333333333,"data":52},{"key":"chip4","name":"wax","group":"wax","start":245601,"delay":0.000020833333333333333,"data":53},{"key":"chip5","name":"wax","group":"wax","start":252145,"delay":0.0030208333333333333,"data":54},{"key":"chip5","name":"wax","group":"wax","start":252001,"delay":0.000020833333333333333,"data":55},{"key":"chip5","name":"wax","group":"wax","start":253585,"delay":0.03302083333333333,"data":56},{"key":"chip6","name":"wax","group":"wax","start":256945,"delay":0.0030208333333333333,"data":57},{"key":"chip6","name":"wax","group":"wax","start":256801,"delay":0.000020833333333333333,"data":58},{"key":"chip7","name":"wax","group":"wax","start":260946,"delay":0.0030416666666666665,"data":59},{"key":"chip7","name":"wax","group":"wax","start":260801,"delay":0.000020833333333333333,"data":60},{"key":"chip8","name":"wax","group":"wax","start":264945,"delay":0.0030208333333333333,"data":61},{"key":"chip8","name":"wax","group":"wax","start":264801,"delay":0.000020833333333333333,"data":62},{"key":"chip9","name":"wax","group":"wax","start":284145,"delay":0.0030208333333333333,"data":63},{"key":"chip9","name":"wax","group":"wax","start":284001,"delay":0.000020833333333333333,"data":64},{"key":"chip10","name":"wax","group":"wax","start":287345,"delay":0.0030208333333333333,"data":65},{"key":"chip10","name":"wax","group":"wax","start":287201,"delay":0.000020833333333333333,"data":66},{"key":"chip11","name":"wax","group":"wax","start":292945,"delay":0.0030208333333333333,"data":67},{"key":"chip11","name":"wax","group":"wax","start":292801,"delay":0.000020833333333333333,"data":68},{"key":"snap","name":"sustain","group":"first","start":34400,"delay":0.11666666666666667,"presses":[0],"data":69},{"key":"tap0","name":"sustain","group":"wax","start":100000,"delay":0.016666666666666666,"presses":[0],"data":70},{"key":"tap1","name":"sustain","group":"wax","start":116000,"delay":0.016666666666666666,"presses":[0],"data":71},{"key":"tap2","name":"sustain","group":"wax","start":131200,"delay":0.016666666666666666,"presses":[0],"data":72},{"key":"tap3","name":"sustain","group":"wax","start":146400,"delay":0.016666666666666666,"presses":[0],"data":73},{"key":"tap4","name":"sustain","group":"wax","start":161600,"delay":0.016666666666666666,"presses":[0],"data":74},{"key":"tap5","name":"sustain","group":"wax","start":177600,"delay":0.016666666666666666,"presses":[0],"data":75}],"rub":{"film":[76,77,78,79,80,81,82,83],"rustle":[84,85,86,87,88,89,90,91],"tension":[92,93,94,95,96],"give":[97,98,99,100,101],"press":[102,103,104,105,106],"pull":[107,108,109,110,111,112],"release":[113,114,115,116,117,118],"grain":[119,120,121,122,123,124,125,126,127,128,129,130,131,132,133,134,135,136,137,138],"paste":[139,140,141,142,143,144,145,146,147,148,149,150,151,152,153,154],"fold":[155,156,157,158,159,160,161,162],"bubble":[163,164,165,166,167,168],"shell":[169,170,171],"crumble":[172,173,174,175],"fissure":[176,177,178],"split":[179,180,181,182,183],"plate":[184,185,186,187,188],"grit":[189,190,191,192,193,194,195,196,197,198,199,200],"fall":[201,202,203],"flakes":[204,205,206],"caramelPlate":[207,208,209,210,211,212,213,214,215,216,217,218,219,220,221,222],"caramelSplit":[223,224,225,226,227,228,229,230,231,232,233,234,235,236,237,238,239,240,241,242,243,244,245,246,247,248,249,250,251,252,253,254,255,256,257,258,259,260,261,262,263,264,265,266,267,268,269,270,271,272,273,274,275,276,277,278,279,280,281,282,283,284,285,286],"caramelGrit":[287,288,289,290,291,292,293,294,295,296,297,298,299,300,301,302]},"other":{}})