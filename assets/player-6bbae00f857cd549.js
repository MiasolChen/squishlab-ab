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
const webSounds=createSoundPacks({"packs":[{"url":"sound-b3228a2d119e2463.bin","bytes":1100684,"clips":[[29,11943,1],[158,9367,2],[112,4054,1],[106,9191,1],[69,30253,1],[135,7879,1],[30,9715,1],[32,21512,1],[115,11035,1],[2,11794,2],[121,5974,1],[129,15669,1],[147,13277,2],[105,8237,1],[11,8425,1],[144,7864,2],[28,9200,1],[97,25200,1],[37,12686,1],[3,13861,1],[96,26025,1],[134,10905,1],[1,3549,2],[24,10526,1],[117,4747,1],[111,4054,1],[133,9861,1],[104,9546,1],[34,22993,1],[122,6400,1],[70,28864,1],[157,9072,2],[99,134569,1],[19,26730,1],[118,4640,1],[86,15508,1],[146,7814,2],[27,10858,1],[87,15877,1],[33,22163,1],[113,4054,1],[31,8686,1],[13,11462,1],[50,22159,1],[43,7832,1],[136,8714,1],[131,18097,1],[123,6454,1],[130,17325,1],[138,10000,2],[119,6347,1],[44,8590,1],[93,20250,1],[120,5387,1],[132,18373,1],[108,11240,1],[101,87880,1],[12,10286,1],[103,9164,1],[114,10925,1],[0,3839,2],[128,7040,1],[14,10531,1],[110,8898,1],[125,5707,1],[126,6560,1],[137,7931,1],[159,7461,2],[151,13272,2],[94,27300,1],[45,7579,1],[109,9893,1],[85,18524,1],[100,138718,1],[49,20428,1],[107,11181,1],[116,10152,1],[124,5974,1],[127,7254,1]]},{"url":"sound-2aec310be27d9907.bin","bytes":514311,"clips":[[40,14229,1],[153,10643,2],[141,8732,2],[95,24825,1],[6,12621,1],[145,7864,2],[72,32274,1],[148,14400,2],[140,9662,2],[51,23163,1],[102,91480,1],[20,25883,1],[88,21600,1],[150,13274,2],[139,10015,2],[152,10434,2],[46,8843,1],[38,13543,1],[5,15965,1],[52,21824,1],[39,14515,1],[4,14185,1],[154,10691,2],[22,24330,1],[25,10931,1],[149,15764,2],[21,23765,1],[71,26843,1],[26,12550,1],[35,21867,1]]},{"url":"sound-c5209014d008f4d0.bin","bytes":806043,"clips":[[56,25340,1],[62,21656,1],[42,12972,1],[59,20317,1],[7,14185,1],[10,15048,1],[82,28295,1],[18,10678,1],[142,8891,2],[156,10869,2],[76,32716,1],[81,27032,1],[64,20261,1],[83,31769,1],[53,22828,1],[90,17724,1],[67,14345,1],[41,15200,1],[66,15628,1],[78,27537,1],[80,30253,1],[17,7641,1],[84,31453,1],[16,11119,1],[92,24616,1],[55,28521,1],[57,20652,1],[75,25327,1],[63,21600,1],[15,10139,1],[77,28106,1],[60,21880,1],[155,12613,2],[58,23163,1],[68,12949,1],[48,8742,1],[91,19385,1],[98,27225,1],[79,30064,1],[61,22549,1],[36,25067,1],[89,20000,1],[65,15182,1],[9,13160,1],[143,10643,2],[8,13214,1],[54,23107,1],[23,22259,1],[47,9045,1],[74,25579,1]]},{"url":"sound-ce272fe70b66629a.bin","bytes":19410,"clips":[[73,28295,1]]}],"tracks":[{"key":"snap","name":"shell","group":"first","start":28945,"delay":0.0030208333333333333,"pattern":3,"lag":0,"data":0},{"key":"snap","name":"shell","group":"first","start":29330,"delay":0.011041666666666667,"pattern":3,"lag":0,"data":1},{"key":"film","name":"bag","group":"first","start":20002,"delay":0.000041666666666666665,"data":2}],"rub":{"film":[3,4,5,6,7,8,9,10],"rustle":[11,12,13,14,15,16,17,18],"tension":[19,20,21,22,23],"core":[24,25,26],"give":[27,28,29,30,31],"press":[32,33,34,35,36],"pull":[37,38,39,40,41,42],"release":[43,44,45,46,47,48],"grain":[49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68],"paste":[69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84],"fold":[85,86,87,88,89,90,91,92],"bubble":[93,94,95,96,97,98],"slide":[99,100],"dust":[101,102],"shell":[103,104,105],"plate":[106,107,108,109,110],"impact":[111,112,113],"fissure":[114,115,116],"grit":[117,118,119,120,121,122,123,124,125,126,127,128],"crack":[129,130,131,132],"split":[133,134,135,136,137],"kiwiPulp":[138,139,140,141,142,143],"kiwiCrease":[144,145],"kiwiBead":[146],"kiwiTurn":[147,148,149,150],"kiwiPip":[151,152,153,154,155,156],"kiwiPop":[157,158,159]},"other":{}})