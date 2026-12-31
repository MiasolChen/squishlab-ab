// A pack contains planar PCM for both choices, encoded losslessly as mono
// FLAC. No network or decode work is initiated by a touch or A/B selection.
function createSoundPacks({packs,tracks,rub,other},installFallbacks){
 const Context=window.OfflineAudioContext||window.webkitOfflineAudioContext
 if(!Context)throw Error('Audio')
 const decoder=new Context(1,1,48000)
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
  if(audio.length!==frames||audio.numberOfChannels!==1||audio.sampleRate!==48000)throw Error('Audio')
  const samples=audio.getChannelData(0)
  let offset=0
  const staged=pack.clips.map(([id,length,numberOfChannels])=>{
   const buffer=new AudioBuffer({length,numberOfChannels,sampleRate:48000})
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

 // Preserve the engine's take sequence. If a variant is still arriving, use
 // a ready take of that material, never a sample from the other choice.
 function pools(table){
  return strips=>{
   const result={}
   for(const [part,ids] of Object.entries(table)){
    const seed=buffers[ids[0]]?ids:table[installFallbacks?.takes?.[part]]
    if(!seed||!buffers[seed[0]])throw Error('Missing initial take')
    result[part]=ids.map((id,i)=>({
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
  hasLayers:tracks.length>0,
  first:progress=>load(packs[0],progress),
  rub:pools(rub),other:pools(other),install,background,dispose
 }
}

;

;
const webSounds=createSoundPacks({"packs":[{"url":"sound-2ecb4a60d0e1497b.bin","bytes":361470,"clips":[[10,11462,1],[8,8425,1],[82,18524,1],[118,16040,1],[11,10531,1],[90,134569,1],[0,13861,1],[46,20428,1],[34,12686,1],[113,9191,1],[9,10286,1],[121,9861,1],[41,8590,1],[67,28864,1],[92,9164,1],[24,10858,1],[98,10527,1],[101,4747,1],[21,10526,1],[29,21512,1],[16,26730,1],[95,10925,1],[40,7832,1],[42,7579,1],[47,22159,1],[66,30253,1]]},{"url":"sound-b07ccd336e57c50e.bin","bytes":593993,"clips":[[122,10905,1],[3,12621,1],[30,22163,1],[93,9546,1],[48,23163,1],[25,9200,1],[23,12550,1],[31,22993,1],[36,14515,1],[19,24330,1],[120,15103,1],[124,8714,1],[116,9893,1],[103,6347,1],[102,4640,1],[1,14185,1],[2,15965,1],[26,11943,1],[94,8237,1],[91,138718,1],[119,17035,1],[104,5387,1],[17,25883,1],[123,7879,1],[18,23765,1],[100,14316,1],[32,21867,1],[69,32274,1],[83,15508,1],[85,21600,1],[43,8843,1],[27,9715,1],[96,11035,1],[37,14229,1],[35,13543,1],[22,10931,1],[84,15877,1],[49,21824,1],[99,14316,1],[115,11240,1],[114,11181,1],[97,10152,1],[68,26843,1]]},{"url":"sound-a8470746040f3d29.bin","bytes":805139,"clips":[[107,6454,1],[87,17724,1],[77,30253,1],[74,28106,1],[52,28521,1],[62,15182,1],[5,13214,1],[20,22259,1],[109,5707,1],[64,14345,1],[6,13160,1],[38,15200,1],[86,20000,1],[55,23163,1],[72,25327,1],[75,27537,1],[73,32716,1],[108,5974,1],[12,10139,1],[58,22549,1],[78,27032,1],[71,25579,1],[106,6400,1],[59,21656,1],[14,7641,1],[81,31453,1],[57,21880,1],[70,28295,1],[39,12972,1],[61,20261,1],[79,28295,1],[53,25340,1],[89,24616,1],[80,31769,1],[110,6560,1],[60,21600,1],[54,20652,1],[7,15048,1],[63,15628,1],[111,7254,1],[4,14185,1],[105,5974,1],[33,25067,1],[44,9045,1],[28,8686,1],[65,12949,1],[50,22828,1],[125,7931,1],[13,11119,1],[45,8742,1],[15,10678,1],[76,30064,1],[88,19385,1],[56,20317,1],[112,7040,1],[117,8898,1],[51,23107,1]]}],"tracks":[],"rub":{"film":[0,1,2,3,4,5,6,7],"rustle":[8,9,10,11,12,13,14,15],"tension":[16,17,18,19,20],"core":[21,22,23],"give":[24,25,26,27,28],"press":[29,30,31,32,33],"pull":[34,35,36,37,38,39],"release":[40,41,42,43,44,45],"grain":[46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65],"paste":[66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81],"fold":[82,83,84,85,86,87,88,89],"slide":[90,91],"shell":[92,93,94],"fissure":[95,96,97],"flakes":[98,99,100],"grit":[101,102,103,104,105,106,107,108,109,110,111,112],"plate":[113,114,115,116,117],"scatter":[118,119,120],"split":[121,122,123,124,125]},"other":{}})
;
const LIVE_STEMS=[],FOLEY_TAKES=webSounds.rub
;
const [filmSrc,claySrc]=["assets/46e55a545467480c.webp"]