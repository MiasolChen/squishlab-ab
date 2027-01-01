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
const webSounds=createSoundPacks({"packs":[{"url":"sound-c0fb1241e430ac1b.bin","bytes":440623,"clips":[[0,21120,2],[11,13600,2],[70,11290,2],[104,18720,2],[94,18784,2],[58,2912,2],[3,14080,2],[21,8320,2],[6,26880,2],[27,16320,2],[32,6944,2],[114,21792,2],[40,5440,2]]},{"url":"sound-9ce684e4e6e62551.bin","bytes":1339256,"clips":[[119,18880,2],[34,5568,2],[28,16160,2],[87,14387,2],[77,18475,2],[79,17982,2],[36,5248,2],[123,17824,2],[33,3840,2],[30,15360,2],[42,6400,2],[63,2912,2],[61,3232,2],[29,17376,2],[73,15313,2],[74,11688,2],[99,17760,2],[117,20608,2],[66,3104,2],[90,18035,2],[93,20459,2],[47,4352,2],[23,7040,2],[84,15964,2],[56,4160,2],[101,19296,2],[100,16704,2],[55,3712,2],[41,6400,2],[62,3072,2],[44,6400,2],[88,19701,2],[76,11520,2],[24,7040,2],[5,25280,2],[95,20608,2],[59,3264,2],[72,20712,2],[52,4224,2],[111,15808,2],[17,20608,2],[13,16512,2]]},{"url":"sound-bd4a9635eee088a4.bin","bytes":1292554,"clips":[[37,6272,2],[75,17938,2],[60,3136,2],[8,18080,2],[116,22464,2],[10,24960,2],[45,6400,2],[53,3968,2],[121,21696,2],[20,14880,2],[4,24640,2],[12,16800,2],[15,16480,2],[50,3872,2],[38,6432,2],[57,3616,2],[7,22336,2],[109,21600,2],[85,20963,2],[1,21280,2],[71,13217,2],[102,22720,2],[43,6400,2],[19,15648,2],[31,20320,2],[115,18880,2],[9,28800,2],[98,18304,2],[118,19968,2],[49,4128,2],[89,14944,2],[91,10240,2],[103,15392,2],[86,11537,2]]},{"url":"sound-962043d7c729d620.bin","bytes":1117141,"clips":[[22,7040,2],[113,19968,2],[64,3232,2],[78,16465,2],[25,7360,2],[65,2592,2],[39,7808,2],[82,15543,2],[35,7232,2],[16,15264,2],[54,3872,2],[46,3648,2],[122,19648,2],[112,18784,2],[81,9280,2],[97,18112,2],[96,20000,2],[108,14496,2],[48,4576,2],[120,21280,2],[107,15520,2],[92,18319,2],[80,19323,2],[14,14368,2],[83,19723,2],[106,18048,2],[2,20160,2],[18,14560,2],[51,4320,2],[67,2976,2],[110,25632,2],[68,3328,2],[26,7360,2],[69,3424,2],[105,15680,2]]}],"tracks":[],"rub":{"gather":[0,1,2],"loosen":[3,4,5],"grain":[6,7,8,9,10],"sweep":[11,12,13,14,15,16,17,18,19,20],"juice":[21,22,23,24,25,26],"touch":[27,28,29,30,31],"film":[32,33,34,35,36,37,38,39],"crack":[40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57],"chip":[58,59,60,61,62,63,64,65,66,67,68,69],"break":[70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93],"fold":[94,95,96,97,98,99,100,101,102,103],"soft":[104,105,106,107,108,109,110,111,112,113],"deep":[114,115,116,117,118,119,120,121,122,123]},"other":{},"rate":32000})