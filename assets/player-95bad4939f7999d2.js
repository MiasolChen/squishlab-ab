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
const webSounds=createSoundPacks({"packs":[{"url":"sound-9da93f6efc448dd7.bin","bytes":359115,"clips":[[84,17664,2],[57,9984,2],[0,13440,2],[126,8880,2],[117,6528,1,32000],[264,8736,2],[22,8064,2],[92,6816,2],[206,4224,2],[289,4176,2],[280,5424,2],[35,8736,2],[274,9216,2],[255,5760,2],[47,3984,2],[109,5376,2],[68,18912,2],[123,7152,2],[146,7104,2],[222,3984,2],[248,6912,2]]},{"url":"sound-aa7b9de8d8a82f77.bin","bytes":1118452,"clips":[[266,8832,2],[269,7776,2],[28,7728,2],[6,15456,2],[181,7296,2],[223,3168,2],[232,3312,2],[192,3792,2],[249,6048,2],[116,6048,2],[169,6816,2],[243,6192,2],[247,4128,2],[292,4080,2],[93,5904,2],[194,4704,2],[8,12624,2],[103,6096,2],[229,3072,2],[56,7392,2],[132,8544,2],[96,7776,2],[276,8016,2],[278,9072,2],[273,8400,2],[88,15792,2],[97,7440,2],[106,6336,2],[195,5232,2],[159,7248,2],[147,7008,2],[242,1632,2],[263,7536,2],[118,6528,1,32000],[43,7968,2],[69,18912,2],[250,5040,2],[253,5328,2],[281,4848,2],[30,7920,2],[296,4752,2],[120,6528,1,32000],[140,7584,2],[127,8016,2],[37,9456,2],[186,3792,2],[162,6720,2],[233,4176,2],[260,10128,2],[62,13056,2],[188,6000,2],[218,4416,2],[102,5856,2],[112,6336,2],[160,4752,2],[2,12000,2],[42,8352,2],[213,3600,2],[82,15600,2],[108,7920,2],[73,18912,2],[177,5760,2],[46,8928,2],[173,7488,2],[286,6336,2],[78,18912,2],[18,12480,2],[236,1824,2],[172,7584,2],[284,4464,2]]},{"url":"sound-874eef83258811d5.bin","bytes":1194330,"clips":[[259,3792,2],[262,6528,2],[86,16032,2],[21,16944,2],[282,4752,2],[130,6432,2],[63,12432,2],[270,10224,2],[220,5088,2],[174,6912,2],[228,3504,2],[49,5280,2],[10,13056,2],[184,7152,2],[137,7104,2],[144,5472,2],[125,6864,2],[164,7536,2],[244,5232,2],[150,8112,2],[90,15936,2],[20,13056,2],[36,10128,2],[193,5808,2],[104,6672,2],[9,13008,2],[154,5712,2],[121,6527,1,32000],[225,3552,2],[48,3984,2],[179,4368,2],[17,13056,2],[291,3600,2],[212,5568,2],[190,5760,2],[156,8304,2],[208,6000,2],[113,8016,2],[101,7488,2],[29,8016,2],[216,7392,2],[241,1824,2],[202,6096,2],[105,7008,2],[25,7776,2],[81,17184,2],[267,5424,2],[168,8544,2],[99,4992,2],[209,6576,2],[149,6816,2],[153,7776,2],[180,7104,2],[15,11904,2],[265,5568,2],[287,4560,2],[131,9600,2],[151,6816,2],[79,16080,2],[203,7056,2],[139,8208,2],[64,11232,2],[207,3552,2],[187,5520,2],[152,7488,2],[275,9168,2],[65,12288,2]]},{"url":"sound-937895bc7600892f.bin","bytes":1166906,"clips":[[268,6288,2],[26,7968,2],[111,7152,2],[129,9600,2],[74,18912,2],[32,7152,2],[119,6528,1,32000],[198,4848,2],[145,4992,2],[148,9600,2],[157,6480,2],[246,6096,2],[27,7344,2],[295,3072,2],[23,7968,2],[16,15360,2],[155,7104,2],[89,16320,2],[171,7152,2],[217,4896,2],[290,3216,2],[58,10368,2],[176,7152,2],[200,4944,2],[271,7056,2],[141,6096,2],[226,3504,2],[39,10272,2],[91,17088,2],[252,4560,2],[85,17664,2],[128,10656,2],[166,6864,2],[230,2928,2],[197,8352,2],[234,3216,2],[257,4176,2],[158,3936,2],[98,4608,2],[41,9168,2],[114,4416,2],[115,6240,2],[11,12480,2],[201,4848,2],[5,12240,2],[211,4704,2],[38,8400,2],[54,4320,2],[136,6432,2],[133,10176,2],[50,5760,2],[288,6912,2],[60,13056,2],[227,3600,2],[191,3792,2],[277,8880,2],[107,8304,2],[7,13968,2],[80,18912,2],[214,3552,2],[66,12480,2],[170,5568,2],[72,21792,2],[185,8448,2],[134,7584,2]]},{"url":"sound-7aa4d466ba749fb0.bin","bytes":1139734,"clips":[[110,5424,2],[204,7152,2],[83,17760,2],[13,12912,2],[122,6528,1,32000],[189,3552,2],[219,5136,2],[94,5664,2],[1,12288,2],[205,7728,2],[224,3600,2],[235,3984,2],[45,9504,2],[59,12048,2],[221,3888,2],[40,9648,2],[135,7536,2],[67,11328,2],[70,18912,2],[24,7632,2],[61,13056,2],[31,7248,2],[161,9600,2],[196,6384,2],[283,4992,2],[95,4656,2],[231,3552,2],[237,4608,2],[240,4848,2],[71,18912,2],[12,13104,2],[34,8640,2],[51,5136,2],[182,3984,2],[138,5952,2],[245,2736,2],[210,5904,2],[19,13488,2],[293,3696,2],[143,4992,2],[77,18912,2],[4,12000,2],[261,6528,2],[100,7920,2],[272,7680,2],[279,10464,2],[163,7776,2],[183,6864,2],[33,7920,2],[55,4608,2],[3,13008,2],[14,11856,2],[215,6240,2],[167,10176,2],[251,5904,2],[178,4032,2],[285,5040,2],[52,5280,2],[76,18912,2],[75,21600,2],[294,5088,2],[238,3696,2]]},{"url":"sound-8c3f340f8cc1f472.bin","bytes":196223,"clips":[[87,15312,2],[239,2928,2],[142,5040,2],[124,6576,2],[53,6576,2],[199,6096,2],[165,6576,2],[258,5088,2],[254,5328,2],[175,5328,2],[256,4320,2],[44,9168,2]]}],"tracks":[],"rub":{"wet":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21],"pulp":[22,23,24,25,26,27,28,29,30,31,32,33,34],"juice":[35,36,37,38,39,40,41,42,43,44,45,46],"beads":[47,48,49,50,51,52,53,54,55,56],"squeeze":[57,58,59,60,61,62,63,64,65,66,67],"rub":[68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83],"fold":[84,85,86,87,88,89,90,91],"wetBody":[92,93,94,95,null,null,96,null,97,98,null,99,100,101,102,103,104,105,106,null,107,108],"squeezeBody":[109,110,null,null,111,112,null,113,114,115,116],"paper":[117,118,119,120,121,122],"caramel":[123,124,125],"glaze":[126,127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145],"crunch":[146,147,148,149,150,151,152,153,154,155,156,157,158,159,160,161,162,163,164,165,166,167,168,169,170,171,172,173,174,175,176,177,178,179,180,181,182,183,184,185,186,187,188,189,190,191,192,193,194,195,196,197,198,199,200,201,202,203,204,205],"sugarDust":[206,207,208,209,210,211,212,213,214,215,216,217,218,219,220,221],"crumb":[222,223,224,225,226,227,228,229,230,231,232,233,234,235,236,237,238,239,240,241,242,243,244,245,246,247],"woodCore":[248,249,250,251,252,253,254],"woodBend":[255,256,257,258,259,260,261,262,263],"woodSplit":[264,265,266,267,268,269,270,271,272,273],"woodFibre":[274,275,276,277,278,279],"woodCrumb":[280,281,282,283,284,285,286,287,288],"woodTick":[289,290,291,292,293,294,295,296]},"other":{}})