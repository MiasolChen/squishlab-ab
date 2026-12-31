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
const webSounds=createSoundPacks({"packs":[{"url":"sound-0d8c0abd8885cb07.bin","bytes":1388176,"clips":[[9,19199,2],[41,3388,2],[146,10925,1],[149,9861,1],[11,8624,2],[13,11794,2],[65,24330,1],[48,15965,1],[31,2702,2],[32,6356,2],[35,3943,2],[86,8843,1],[72,21512,1],[33,4218,2],[68,9200,1],[25,6856,2],[85,7579,1],[51,13214,1],[37,4587,2],[18,3115,2],[66,22259,1],[121,27032,1],[83,7832,1],[4,5279,2],[5,4648,2],[90,22159,1],[15,16173,2],[24,2926,2],[2,5231,2],[56,11462,1],[50,14185,1],[171,14724,1],[23,4007,2],[17,6606,2],[7,3407,2],[12,5024,2],[0,4750,2],[3,6095,2],[19,7325,2],[29,2351,2],[39,3736,2],[69,11943,1],[52,13160,1],[55,10286,1],[70,9715,1],[67,10858,1],[8,2495,2],[20,5034,2],[27,2543,2],[133,20250,1],[45,16000,2],[54,8425,1],[142,12152,1],[113,28295,1],[159,4747,1],[28,4973,2],[16,16339,2],[36,2351,2],[84,8590,1],[6,5118,2],[47,14185,1],[44,2158,2],[53,15048,1],[46,13861,1],[38,2158,2],[109,30253,1],[75,21867,1],[110,28864,1],[89,20428,1],[10,9014,2],[1,4031,2],[14,24332,2],[43,4249,2],[62,26730,1],[63,25883,1],[125,18524,1],[174,10527,1],[154,9191,1],[77,12686,1],[30,5489,2],[21,2702,2],[42,2351,2],[26,3333,2],[34,2543,2],[22,6355,2],[139,9164,1],[40,2543,2],[49,12621,1],[57,10531,1],[64,23765,1]]},{"url":"sound-7741f8cb93a33b32.bin","bytes":435848,"clips":[[136,26025,1],[126,15508,1],[160,4640,1],[155,11181,1],[143,9357,1],[157,9893,1],[74,22993,1],[112,32274,1],[79,14515,1],[161,6347,1],[78,13543,1],[128,21600,1],[135,24825,1],[147,11035,1],[175,14316,1],[145,15798,1],[176,14316,1],[111,26843,1],[80,14229,1],[151,7879,1],[148,10152,1],[173,14131,1],[91,23163,1],[152,8714,1],[92,21824,1],[127,15877,1],[150,10905,1],[172,12621,1],[134,27300,1],[156,11240,1],[73,22163,1],[144,11059,1],[140,9546,1],[141,8237,1],[162,5387,1]]},{"url":"sound-fa4afb83811e890f.bin","bytes":749893,"clips":[[170,7040,1],[58,10139,1],[60,7641,1],[123,31769,1],[132,24616,1],[100,21880,1],[164,6400,1],[101,22549,1],[93,22828,1],[108,12949,1],[59,11119,1],[131,19385,1],[129,20000,1],[153,7931,1],[137,25200,1],[98,23163,1],[117,28106,1],[102,21656,1],[122,28295,1],[107,14345,1],[116,32716,1],[82,12972,1],[106,15628,1],[166,5974,1],[95,28521,1],[97,20652,1],[87,9045,1],[163,5974,1],[105,15182,1],[104,20261,1],[138,27225,1],[115,25327,1],[119,30064,1],[99,20317,1],[81,15200,1],[71,8686,1],[76,25067,1],[165,6454,1],[124,31453,1],[103,21600,1],[169,7254,1],[114,25579,1],[118,27537,1],[96,25340,1],[167,5707,1],[94,23107,1],[61,10678,1],[120,30253,1],[130,17724,1],[158,8898,1],[168,6560,1],[88,8742,1]]}],"tracks":[{"key":"snap","name":"shell","group":"first","start":28946,"delay":0.0030416666666666665,"pattern":4,"lag":0,"data":0},{"key":"snap","name":"shell","group":"first","start":29281,"delay":0.010020833333333333,"pattern":4,"lag":0,"data":1},{"key":"snap","name":"cascade","group":"first","start":32113,"delay":0.06902083333333334,"pattern":4,"lag":65,"data":2},{"key":"snap","name":"cascade","group":"first","start":33985,"delay":0.10802083333333333,"pattern":4,"lag":104,"data":3},{"key":"snap","name":"cascade","group":"first","start":36241,"delay":0.15502083333333333,"pattern":4,"lag":151,"data":4},{"key":"snap","name":"cascade","group":"first","start":36577,"delay":0.16202083333333334,"pattern":4,"lag":158,"data":5},{"key":"snap","name":"cascade","group":"first","start":42769,"delay":0.29102083333333334,"pattern":4,"lag":287,"data":6},{"key":"snap","name":"hit","group":"first","start":28989,"delay":0.0039375,"pattern":4,"lag":0,"data":7},{"key":"snap","name":"hit","group":"first","start":29136,"delay":0.007,"pattern":4,"lag":0,"data":8},{"key":"snap","name":"hit","group":"first","start":30241,"delay":0.030020833333333333,"hitScales":[0.7498942093324559,0.6683439175686147,0.8128305161640992,0.5308844442309884,1.1220184543019633,1],"data":9},{"key":"snap","name":"gel","group":"first","start":33841,"delay":0.10502083333333333,"pattern":4,"lag":0,"data":10},{"key":"snap","name":"peel","group":"first","start":39937,"delay":0.23202083333333334,"pattern":4,"lag":0,"data":11},{"key":"snap","name":"detach","group":"first","start":47617,"delay":0.3920208333333333,"pattern":4,"lag":0,"data":12},{"key":"film","name":"bag","group":"first","start":20002,"delay":0.000041666666666666665,"data":13},{"key":"snap","name":"sand","group":"first","start":30433,"delay":0.034020833333333333,"data":14},{"key":"snap","name":"clay","group":"first","start":29285,"delay":0.010104166666666666,"data":15},{"key":"snap","name":"dry","group":"first","start":29169,"delay":0.0076875,"data":16},{"key":"chip0","name":"wax","group":"wax","start":223345,"delay":0.0030208333333333333,"data":17},{"key":"chip0","name":"wax","group":"wax","start":223201,"delay":0.000020833333333333333,"data":18},{"key":"chip0","name":"wax","group":"wax","start":224545,"delay":0.02802083333333333,"data":19},{"key":"chip1","name":"wax","group":"wax","start":228945,"delay":0.0030208333333333333,"data":20},{"key":"chip1","name":"wax","group":"wax","start":228801,"delay":0.000020833333333333333,"data":21},{"key":"chip1","name":"wax","group":"wax","start":230385,"delay":0.03302083333333333,"data":22},{"key":"chip2","name":"wax","group":"wax","start":239345,"delay":0.0030208333333333333,"data":23},{"key":"chip2","name":"wax","group":"wax","start":239201,"delay":0.000020833333333333333,"data":24},{"key":"chip2","name":"wax","group":"wax","start":240257,"delay":0.022020833333333333,"data":25},{"key":"chip3","name":"wax","group":"wax","start":242545,"delay":0.0030208333333333333,"data":26},{"key":"chip3","name":"wax","group":"wax","start":242401,"delay":0.000020833333333333333,"data":27},{"key":"chip4","name":"wax","group":"wax","start":245745,"delay":0.0030208333333333333,"data":28},{"key":"chip4","name":"wax","group":"wax","start":245601,"delay":0.000020833333333333333,"data":29},{"key":"chip5","name":"wax","group":"wax","start":252145,"delay":0.0030208333333333333,"data":30},{"key":"chip5","name":"wax","group":"wax","start":252001,"delay":0.000020833333333333333,"data":31},{"key":"chip5","name":"wax","group":"wax","start":253585,"delay":0.03302083333333333,"data":32},{"key":"chip6","name":"wax","group":"wax","start":256945,"delay":0.0030208333333333333,"data":33},{"key":"chip6","name":"wax","group":"wax","start":256801,"delay":0.000020833333333333333,"data":34},{"key":"chip7","name":"wax","group":"wax","start":260946,"delay":0.0030416666666666665,"data":35},{"key":"chip7","name":"wax","group":"wax","start":260801,"delay":0.000020833333333333333,"data":36},{"key":"chip8","name":"wax","group":"wax","start":264945,"delay":0.0030208333333333333,"data":37},{"key":"chip8","name":"wax","group":"wax","start":264801,"delay":0.000020833333333333333,"data":38},{"key":"chip9","name":"wax","group":"wax","start":284145,"delay":0.0030208333333333333,"data":39},{"key":"chip9","name":"wax","group":"wax","start":284001,"delay":0.000020833333333333333,"data":40},{"key":"chip10","name":"wax","group":"wax","start":287345,"delay":0.0030208333333333333,"data":41},{"key":"chip10","name":"wax","group":"wax","start":287201,"delay":0.000020833333333333333,"data":42},{"key":"chip11","name":"wax","group":"wax","start":292945,"delay":0.0030208333333333333,"data":43},{"key":"chip11","name":"wax","group":"wax","start":292801,"delay":0.000020833333333333333,"data":44},{"key":"snap","name":"sustain","group":"first","start":34400,"delay":0.11666666666666667,"presses":[0],"data":45}],"rub":{"film":[46,47,48,49,50,51,52,53],"rustle":[54,55,56,57,58,59,60,61],"tension":[62,63,64,65,66],"give":[67,68,69,70,71],"press":[72,73,74,75,76],"pull":[77,78,79,80,81,82],"release":[83,84,85,86,87,88],"grain":[89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108],"paste":[109,110,111,112,113,114,115,116,117,118,119,120,121,122,123,124],"fold":[125,126,127,128,129,130,131,132],"bubble":[133,134,135,136,137,138],"shell":[139,140,141],"crumble":[142,143,144,145],"fissure":[146,147,148],"split":[149,150,151,152,153],"plate":[154,155,156,157,158],"grit":[159,160,161,162,163,164,165,166,167,168,169,170],"fall":[171,172,173],"flakes":[174,175,176]},"other":{}})
;
const LIVE_STEMS=[],FOLEY_TAKES=webSounds.rub
;
const [filmSrc,claySrc]=["assets/46e55a545467480c.webp"]