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
const webSounds=createSoundPacks({"packs":[{"url":"sound-7dbb916299634f64.bin","bytes":501012,"clips":[[212,20256,2],[8,15984,1],[172,9648,2],[32,35520,1],[204,12624,2],[0,10560,1],[80,18240,2],[124,11280,2],[164,11280,2],[16,15072,1],[64,21120,2],[93,22159,1],[220,14880,2],[180,8256,2],[24,13824,1],[188,15648,2],[196,14352,2],[56,24768,2],[72,16560,2],[48,19200,2],[92,20428,1],[100,14400,2],[140,7241,2],[156,17520,2]]},{"url":"sound-724aea7fabbc3de2.bin","bytes":824419,"clips":[[25,18720,1],[157,15360,2],[66,14640,2],[75,18720,2],[27,11136,1],[34,38400,1],[207,14448,2],[174,9984,2],[95,21824,1],[101,17520,2],[125,11280,2],[199,11280,2],[223,16272,2],[102,13776,2],[215,19872,2],[74,18000,2],[159,15648,2],[182,9168,2],[127,12096,2],[57,20640,2],[213,18528,2],[94,23163,1],[2,13440,1],[10,12288,1],[11,13248,1],[65,15984,2],[49,9600,2],[73,17280,2],[3,14688,1],[197,13200,2],[181,6816,2],[198,12672,2],[67,12432,2],[51,8880,2],[18,13200,1],[33,40320,1],[1,12576,1],[9,13008,1],[58,30000,2],[83,17520,2]]},{"url":"sound-c0265bace5bf8922.bin","bytes":581021,"clips":[[142,6423,2],[221,16560,2],[183,7344,2],[191,16080,2],[222,14496,2],[214,22176,2],[19,17280,1],[59,20976,2],[81,18000,2],[158,16512,2],[166,10656,2],[190,18096,2],[103,12336,2],[26,18720,1],[175,8736,2],[82,20208,2],[50,14160,2],[126,10080,2],[35,39840,1],[17,15360,1],[173,8112,2],[165,10080,2],[189,14496,2],[167,10800,2],[141,8343,2],[206,12096,2],[205,12192,2],[143,7632,2]]},{"url":"sound-c18c54f898f50b77.bin","bytes":881907,"clips":[[131,10416,2],[36,38400,1],[76,19360,2],[216,21024,2],[145,8976,2],[134,10272,2],[193,14880,2],[86,18384,2],[90,17760,2],[147,8014,2],[105,16848,2],[177,8352,2],[5,9456,1],[116,14544,2],[107,16512,2],[225,17328,2],[137,10512,2],[135,11520,2],[171,11712,2],[179,8784,2],[121,13296,2],[53,8688,2],[40,40320,1],[12,14784,1],[218,18096,2],[113,13680,2],[52,11088,2],[203,14064,2],[194,17232,2],[149,7613,2],[4,10560,1],[42,32160,1],[20,15936,1],[88,18720,2],[123,13824,2],[68,15840,2],[70,15744,2],[7,11616,1],[29,13296,1],[104,15360,2]]},{"url":"sound-dd3c0cfd00a99b5d.bin","bytes":859371,"clips":[[79,21280,2],[23,16800,1],[170,11088,2],[160,13680,2],[136,11088,2],[69,12960,2],[152,7921,2],[153,7048,2],[133,10704,2],[118,15984,2],[146,7008,2],[84,19152,2],[150,8425,2],[41,36480,1],[63,22032,2],[162,12864,2],[30,15840,1],[184,8304,2],[87,17280,2],[211,12096,2],[61,18960,2],[161,14544,2],[132,11904,2],[192,17184,2],[117,13536,2],[129,11616,2],[91,19104,2],[154,8463,2],[62,22128,2],[31,13248,1],[98,28521,1],[208,13152,2],[226,14592,2],[115,14112,2],[169,10272,2],[144,6827,2],[60,18192,2],[28,14112,1],[21,15216,1],[22,15408,1],[15,16704,1]]},{"url":"sound-9980043f1f079b3d.bin","bytes":863245,"clips":[[119,12864,2],[130,10800,2],[77,20570,2],[195,16464,2],[185,7440,2],[209,15024,2],[46,37920,1],[176,10128,2],[210,13824,2],[219,21264,2],[112,14976,2],[224,14352,2],[168,11904,2],[38,38400,1],[78,21060,2],[111,12624,2],[71,17808,2],[106,13152,2],[128,10656,2],[47,40800,1],[227,15312,2],[55,8496,2],[139,10848,2],[217,19872,2],[120,15264,2],[85,17088,2],[39,42240,1],[148,6336,2],[96,22828,1],[97,23107,1],[13,11232,1],[44,32640,1],[201,12192,2],[178,9264,2],[6,11856,1],[54,12432,2],[151,6712,2]]},{"url":"sound-1a8f91dd31997b97.bin","bytes":436847,"clips":[[37,40800,1],[163,16224,2],[186,8064,2],[200,13488,2],[45,44160,1],[187,9408,2],[110,15648,2],[108,14784,2],[43,36480,1],[89,19536,2],[99,25340,1],[138,11712,2],[155,7527,2],[14,13632,1],[122,16224,2],[109,13344,2],[114,16272,2],[202,12768,2]]}],"tracks":[],"rub":{"crease":[0,1,2,3,4,5,6,7],"crinkle":[8,9,10,11,12,13,14,15],"snow":[16,17,18,19,20,21,22,23],"compact":[24,25,26,27,28,29,30,31],"settle":[32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47],"slimeTap":[48,49,50,51,52,53,54,55],"slimePress":[56,57,58,59,60,61,62,63],"slimeFold":[64,65,66,67,68,69,70,71],"slimeGlide":[72,73,74,75,76,77,78,79],"slimeDrag":[80,81,82,83,84,85,86,87,88,89,90,91],"grain":[92,93,94,95,96,97,98,99],"chocSnap":[100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,123],"chocTick":[124,125,126,127,128,129,130,131,132,133,134,135,136,137,138,139],"chocCrumb":[140,141,142,143,144,145,146,147,148,149,150,151,152,153,154,155],"chocTravel":[156,157,158,159,160,161,162,163],"chocFlake":[164,165,166,167,168,169,170,171],"mochiDust":[172,173,174,175,176,177,178,179],"mochiLift":[180,181,182,183,184,185,186,187],"mochiPull":[188,189,190,191,192,193,194,195],"mochiFold":[196,197,198,199,200,201,202,203],"mochiCream":[204,205,206,207,208,209,210,211],"mochiPress":[212,213,214,215,216,217,218,219],"mochiClay":[220,221,222,223,224,225,226,227]},"other":{}})