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
const webSounds=createSoundPacks({"packs":[{"url":"sound-2db0d8baa9d91725.bin","bytes":313955,"clips":[[0,6240,2],[54,10858,2,48000],[94,6944,2],[105,14080,2],[102,21120,2],[84,30253,2,48000],[6,4096,2,16000],[59,21512,2,48000],[30,1696,2,16000],[64,18524,2,48000],[72,7832,2,48000],[108,5120,2,16000],[78,20250,2,48000]]},{"url":"sound-87af3d803961c355.bin","bytes":1085223,"clips":[[52,1760,2,16000],[32,1584,2,16000],[29,3456,2,16000],[51,1808,2,16000],[97,7232,2],[8,3808,2,16000],[57,9715,2,48000],[21,3520,2,16000],[20,2704,2,16000],[47,1648,2,16000],[36,1616,2,16000],[67,21600,2,48000],[69,17724,2,48000],[88,28295,2,48000],[55,9200,2,48000],[50,1584,2,16000],[86,26843,2,48000],[38,1872,2,16000],[98,5248,2],[48,1968,2,16000],[39,1680,2,16000],[93,27537,2,48000],[37,1920,2,16000],[101,7808,2],[42,1552,2,16000],[24,3504,2,16000],[27,3072,2,16000],[58,8686,2,48000],[56,11943,2,48000],[26,3648,2,16000],[28,4032,2,16000],[71,24616,2,48000],[99,6272,2],[15,3712,2,16000],[11,2800,2,16000],[33,1648,2,16000],[17,3968,2,16000],[111,4912,2,16000],[7,4848,2,16000],[103,21280,2],[70,19385,2,48000],[73,8590,2,48000],[109,4976,2,16000],[18,3072,2,16000],[3,6400,2],[10,3184,2,16000],[13,3408,2,16000],[62,21867,2,48000],[34,1504,2,16000],[5,6688,2],[83,27225,2,48000],[92,28106,2,48000],[90,25327,2,48000],[25,3584,2,16000],[68,20000,2,48000],[85,28864,2,48000],[40,1760,2,16000],[45,1792,2,16000],[9,3936,2,16000]]},{"url":"sound-079f2086d8bd5539.bin","bytes":888152,"clips":[[74,7579,2,48000],[1,7232,2],[4,6976,2],[53,1600,2,16000],[89,25579,2,48000],[106,24640,2],[44,1664,2,16000],[82,25200,2,48000],[87,32274,2,48000],[76,9045,2,48000],[19,3840,2,16000],[95,3840,2],[60,22163,2,48000],[75,8843,2,48000],[22,3232,2,16000],[61,22993,2,48000],[35,1968,2,16000],[80,24825,2,48000],[31,1904,2,16000],[14,3648,2,16000],[49,1680,2,16000],[41,1776,2,16000],[110,5232,2,16000],[100,6432,2],[79,27300,2,48000],[96,5568,2],[43,1904,2,16000],[107,17472,2],[91,32716,2,48000],[77,8742,2,48000],[12,3792,2,16000],[81,26025,2,48000],[2,5696,2],[16,3408,2,16000],[46,1696,2,16000],[63,25067,2,48000],[65,15508,2,48000],[23,3264,2,16000],[66,15877,2,48000],[104,20160,2]]}],"tracks":[],"rub":{"touch":[0,1,2,3,4,5],"crack":[6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29],"chip":[30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53],"soft":[54,55,56,57,58],"press":[59,60,61,62,63],"turn":[64,65,66,67,68,69,70,71],"up":[72,73,74,75,76,77],"pour":[78,79,80,81,82,83],"rub":[84,85,86,87,88,89,90,91,92,93]},"other":{"film":[94,95,96,97,98,99,100,101],"gather":[102,103,104],"loosen":[105,106,107],"tear":[108,109,110,111]},"rate":32000})