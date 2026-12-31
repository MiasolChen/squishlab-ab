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
const webSounds=createSoundPacks({"packs":[{"url":"sound-5421784c5c8f40d1.bin","bytes":825672,"clips":[[94,27300,1],[103,9164,1],[12,10286,1],[101,87880,1],[19,26730,1],[33,22163,1],[13,11462,1],[14,10531,1],[11,8425,1],[44,8590,1],[106,9191,1],[1,3549,2],[117,4747,1],[50,22159,1],[115,11035,1],[114,10925,1],[24,10526,1],[109,9893,1],[96,26025,1],[93,20250,1],[85,18524,1],[108,11240,1],[37,12686,1],[129,15669,1],[107,11181,1],[113,4054,1],[2,11794,2],[49,20428,1],[86,15508,1],[0,3839,2],[3,13861,1],[111,4054,1],[104,9546,1],[99,134569,1],[110,8898,1],[133,9861,1],[116,10152,1],[105,8237,1],[43,7832,1],[27,10858,1],[70,28864,1],[34,22993,1],[45,7579,1],[32,21512,1],[112,4054,1],[69,30253,1],[87,15877,1],[97,25200,1],[100,138718,1]]},{"url":"sound-20cb2041d014f2e3.bin","bytes":458277,"clips":[[38,13543,1],[22,24330,1],[71,26843,1],[51,23163,1],[118,4640,1],[119,6347,1],[39,14515,1],[46,8843,1],[102,91480,1],[6,12621,1],[130,17325,1],[26,12550,1],[134,10905,1],[131,18097,1],[21,23765,1],[88,21600,1],[35,21867,1],[136,8714,1],[135,7879,1],[25,10931,1],[4,14185,1],[5,15965,1],[29,11943,1],[132,18373,1],[72,32274,1],[95,24825,1],[30,9715,1],[52,21824,1],[40,14229,1],[120,5387,1],[20,25883,1],[28,9200,1]]},{"url":"sound-4f480920fc81f0fa.bin","bytes":812996,"clips":[[58,23163,1],[74,25579,1],[79,30064,1],[60,21880,1],[123,6454,1],[23,22259,1],[76,32716,1],[9,13160,1],[16,11119,1],[81,27032,1],[55,28521,1],[67,14345,1],[126,6560,1],[48,8742,1],[89,20000,1],[77,28106,1],[73,28295,1],[64,20261,1],[84,31453,1],[75,25327,1],[78,27537,1],[65,15182,1],[98,27225,1],[18,10678,1],[61,22549,1],[15,10139,1],[83,31769,1],[17,7641,1],[91,19385,1],[82,28295,1],[80,30253,1],[41,15200,1],[42,12972,1],[125,5707,1],[92,24616,1],[62,21656,1],[8,13214,1],[56,25340,1],[128,7040,1],[122,6400,1],[127,7254,1],[63,21600,1],[57,20652,1],[10,15048,1],[66,15628,1],[90,17724,1],[59,20317,1],[7,14185,1],[121,5974,1],[137,7931,1],[36,25067,1],[47,9045,1],[124,5974,1],[31,8686,1],[68,12949,1],[53,22828,1],[54,23107,1]]}],"tracks":[{"key":"snap","name":"shell","group":"first","start":28945,"delay":0.0030208333333333333,"pattern":3,"lag":0,"data":0},{"key":"snap","name":"shell","group":"first","start":29330,"delay":0.011041666666666667,"pattern":3,"lag":0,"data":1},{"key":"film","name":"bag","group":"first","start":20002,"delay":0.000041666666666666665,"data":2}],"rub":{"film":[3,4,5,6,7,8,9,10],"rustle":[11,12,13,14,15,16,17,18],"tension":[19,20,21,22,23],"core":[24,25,26],"give":[27,28,29,30,31],"press":[32,33,34,35,36],"pull":[37,38,39,40,41,42],"release":[43,44,45,46,47,48],"grain":[49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68],"paste":[69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84],"fold":[85,86,87,88,89,90,91,92],"bubble":[93,94,95,96,97,98],"slide":[99,100],"dust":[101,102],"shell":[103,104,105],"plate":[106,107,108,109,110],"impact":[111,112,113],"fissure":[114,115,116],"grit":[117,118,119,120,121,122,123,124,125,126,127,128],"crack":[129,130,131,132],"split":[133,134,135,136,137]},"other":{}})
;
const LIVE_STEMS=[],FOLEY_TAKES=webSounds.rub
;
const [filmSrc,claySrc]=["assets/46e55a545467480c.webp"]