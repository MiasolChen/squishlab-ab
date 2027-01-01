const STRAWBERRY_TAKES=webSounds.rub({})
;
const [filmSrc,claySrc]=[]
;
const STRAWBERRY_IMAGES = ["assets/8c559496fbb9e53d.png", "assets/07c734f31a5859ec.png"]

;
function strawberryAtlas(img,x,y,angle,scale,ox,oy){
 const a=strawberryTools.layer(660,400);a.translate(40+ox,200+oy);a.rotate(angle);a.scale(scale,scale);a.drawImage(img,-x,-y);a.resetTransform();return a
}

async function loadStrawberryImages(){
 const {rand,clamp}=strawberryTools
 const [b,w]=await Promise.all(STRAWBERRY_IMAGES.map(src=>LabPlayer.decodeImage(src)))
 const bare=strawberryAtlas(b,26,452,Math.PI/4,1,0,0)
 const wrap=strawberryAtlas(w,311,299,.606,.84,287,8)
 // Texture atlases are aligned to the skewer axis. Separate paper from the
 // underlying berries so that tears can expose any amount of damage.
 for(let a of [bare,wrap]){
  let im=a.getImageData(0,0,660,400),d=im.data
  for(let i=0;i<d.length;i+=4){
   let x=i/4%660,y=Math.floor(i/2640)-200,r=d[i],g=d[i+1],blue=d[i+2]
   let alpha=clamp(Math.max((r-56)/22,(g-37)/20))
   if(a===wrap){
    if(x<209||Math.abs(y)>102)alpha=0
    if(x>=209&&x<246&&Math.abs(y)<12){blue=rand(57,90);alpha=.75}
    {
     // Suppress baked-in fruit colour in favour of a translucent fibre layer.
     const white=clamp((blue-8)/245,.11,.72)*(.94+rand(-.07,.07))
     alpha*=white;d[i]=255;d[i+1]=241;d[i+2]=232
    }
   }else if(x>635||Math.abs(y)>100||x<235&&Math.abs(y)>30)alpha=0
   d[i+3]=Math.round(255*alpha)
  }
  a.putImageData(im,0,0)
 }
 return {bare,wrap,photo:b}
}

;
// Candy IDs track the recording behind each cut, including the Navat lead.
// “eating Rock candy Navat 2” by bogenseeberg, excerpted, EQ'd, retimed and mixed.
// https://freesound.org/people/bogenseeberg/sounds/638424/ (CC BY 4.0)
// https://creativecommons.org/licenses/by/4.0/
function strawberryAudio(state){
 const bank=STRAWBERRY_TAKES,{clamp,dist}=strawberryTools
 const candySources={"caramel":[638424,638424,638424],"glaze":[639845,639845,639845,734545,734545,638424,638424,638424,638424,638424,638424,639845,639845,639845,639845,639845,639845,734545,734545,734545],"crunch":[392883,428937,428937,428937,638424,638424,638424,638424,638424,638424,639845,639845,639845,639845,667515,667515,667515,667515,667515,667515,667515,667515,667515,667515,667515,667515,667515,667515,734545,734545,734545,392883,392883,392883,428937,428937,428937,428937,428937,428937,688679,688679,392883,428937,428937,428937,428937,428937,428937,667515,667515,667515,667515,667515,667515,667515,667515,667515,667515,667515],"sugarDust":[392883,428937,428937,428937,428937,428937,428937,428937,428937,428937,428937,638424,638424,639845,639845,667515],"crumb":[392883,428937,428937,428937,428937,428937,428937,428937,428937,638424,638424,638424,638424,639845,639845,639845,667515,667515,667515,667515,667515,667515,667515,688679,688679,734545]}
 let ac,master,filter,pressFilter,pulpFilter,dragFilter,shellFilter,mute=false
 const last={},voices={},decks={}
 const fleshKeys=new Set(['wet','juice','pulp','squeeze','rub','beads','fold'])
 const compressedKeys=new Set(['pulp','wet','squeeze'])
 const sugarKeys=new Set(['caramel','glaze','crunch','crumb','sugarDust'])
 const coatCutoff=wrapped=>wrapped?10300:15700
 // Sound selection must not change the path of the cracks and droplets.
 let audioSeed=crypto.getRandomValues(new Uint32Array(1))[0]
 function vary(a,b){
  audioSeed=(Math.imul(audioSeed,1664525)+1013904223)>>>0
  return a+(b-a)*audioSeed/4294967296
 }
 // Both first cracks are Navat. For every eight follow-up cracks, keep
 // six Navat takes and space the caramel and coated-sweet accents apart.
 // Derive their positions from the existing seed without consuming draws
 // from the flesh, paper or wood.
 const navat=638424
 const glazeRun=[]
 let leadCandy
 function nextGlaze(){
  if(!glazeRun.length){
   const order=(audioSeed>>>8)%18
   const accents=order<9?[639845,734545]:[734545,639845]
   glazeRun.push(...Array(8).fill(navat))
   glazeRun[1+order%3]=accents[0]
   glazeRun[5+Math.floor(order/3)%3]=accents[1]
  }
  return glazeRun.shift()
 }
 function candyPool(key,available){
  const origins=candySources[key]
  const recent=[leadCandy,origins[last[key]]]
  for(let n=recent.length;n>0;n--){
   const options=available.filter(i=>!recent.slice(0,n).includes(origins[i]))
   if(options.length)return options
  }
  return available
 }

 // Keep separate shuffle bags for the three lead colours. Each source
 // exhausts its own cuts before refilling, also across bag changes.
 function pick(key,count){
  const lead=key==='caramel'||key==='glaze'
  const source=key==='glaze'?nextGlaze():key==='caramel'?navat:null
  const id=lead?key+source:key
  const deck=decks[id]??={pool:[],recent:[]}
  if(!deck.pool.length){
   deck.pool=Array.from({length:count},(_,i)=>i)
   if(lead)deck.pool=deck.pool.filter(i=>candySources[key][i]===source)
   deck.size=deck.pool.length
  }
  const available=deck.pool.filter(i=>!deck.recent.includes(i))
  const options=!lead&&sugarKeys.has(key)?candyPool(key,available):available
  const i=options[Math.floor(vary(0,options.length))]
  if(lead)leadCandy=source
  deck.pool.splice(deck.pool.indexOf(i),1)
  deck.recent.push(i)
  const avoid=key==='wet'||key==='crunch'?2*strawberryPortions.length-1:
   lead?Math.max(1,deck.size-2):
   sugarKeys.has(key)?7:fleshKeys.has(key)?5:key.startsWith('wood')?4:2
  if(deck.recent.length>Math.min(avoid,deck.size-1))deck.recent.shift()
  return last[key]=i
 }
 function createMix(context){
  const {wrapped}=state
  ac=context;master=ac.createGain();master.gain.value=.82
  const comp=ac.createDynamicsCompressor();comp.threshold.value=-11;comp.ratio.value=5;comp.attack.value=.002
  master.connect(comp).connect(ac.destination)
  // One gentle roll-off for the sheet; keep the upper detail of the juice.
  const cut=ac.createBiquadFilter();cut.type='highpass';cut.frequency.value=168;cut.Q.value=-3
  const shelf=ac.createBiquadFilter();shelf.type='lowshelf';shelf.frequency.value=470;shelf.gain.value=-4.5
  filter=ac.createBiquadFilter();filter.frequency.value=wrapped?9400:17500;filter.Q.value=-3
  filter.connect(cut).connect(shelf).connect(master)
  // Keep the flesh and damp compression close together. The spray, droplets
  // and small grains keep their own attacks.
  pulpFilter=ac.createBiquadFilter();pulpFilter.frequency.value=7450;pulpFilter.Q.value=-3
  pulpFilter.connect(filter)
  // The wet, pulp and squeeze takes share a 150–240 Hz puff. Use
  // two gentle high-pass stages on these only. Drag already has its own
  // roll-off, and droplets and spray go straight to the sheet filter.
  function highpass(hz){
   const node=ac.createBiquadFilter()
   node.type='highpass';node.frequency.value=hz;node.Q.value=-3
   return node
  }
  pressFilter=highpass(350)
  pressFilter.connect(highpass(390)).connect(pulpFilter)
  dragFilter=highpass(355)
  dragFilter.connect(pulpFilter)
  // Rice paper takes the edge off the candy without muffling the split.
  shellFilter=ac.createBiquadFilter();shellFilter.frequency.value=coatCutoff(wrapped)
  shellFilter.Q.value=-3
  shellFilter.connect(highpass(385)).connect(master)
 }
 const active=new Set()
 function prepareAudio(device){
  if(!ac){
   const Context=window.AudioContext||window.webkitAudioContext
   if(!Context)return
   for(const [key,clips] of Object.entries(bank)){
    clips.forEach((clip,i)=>{if(clip)sampleBuffer(key,i)})
   }
   if(!device){
    try{device=new Context({latencyHint:'interactive'})}catch{return}
   }
   createMix(device)
  }
  return {context:ac,input:master}
 }
 function unlock(){
  if(mute)return
  if(!ac)prepareAudio()
  return LabPlayer.resumeAudio(ac)
 }
 function startVoice(source,when){
  active.add(source)
  source.onended=()=>active.delete(source)
  source.start(when)
 }
 function stop(){
  for(const voice of active)voice.stop()
  active.clear()
 }
 function setMuted(value){
  mute=value
  if(master)master.gain.setTargetAtTime(mute?0:.82,ac.currentTime,.009)
 }
 function setWrapped(wrapped){
  unlock()
  if(filter)filter.frequency.setTargetAtTime(wrapped?9400:17500,ac.currentTime,.06)
  if(shellFilter)shellFilter.frequency.setTargetAtTime(coatCutoff(wrapped),ac.currentTime,.035)
  play('paper',337,.46,wrapped?.88:1.03)
 }
 function dispose(){
  stop()
  if(ac)ac.close().catch(()=>{})
 }
 function sampleBuffer(k,i){
  const clip=bank[k][i]
  if(clip.buffer)return clip.buffer
  const key=k+i
  if(!voices[key]){
   // The paper was recorded at 32 kHz. Preserve the original PCM16
   // frames and interleaved stereo without allocating a JS byte array.
   const data=atob(clip),channels=k==='paper'?1:2
   const b=new AudioBuffer({numberOfChannels:channels,length:data.length/(2*channels),
    sampleRate:k==='paper'?32000:48000})
   for(let ch=0;ch<channels;ch++){
    const samples=b.getChannelData(ch)
    for(let j=0,n=2*ch;j<samples.length;j++,n+=2*channels){
     const word=data.charCodeAt(n)|(data.charCodeAt(n+1)<<8)
     samples[j]=(word<<16>>16)/32768
    }
   }
   voices[key]=b
  }
  return voices[key]
 }
 function play(k,x,g=1,rate=1,delay=0,side=0){
  if(!ac||mute)return
  const sugar=sugarKeys.has(k)
  const i=pick(k,bank[k].length)
  const s=ac.createBufferSource(),gain=ac.createGain(),pan=ac.createStereoPanner()
  s.buffer=sampleBuffer(k,i);s.playbackRate.value=rate*vary(.94,1.06);gain.gain.value=g
  pan.pan.value=['wet','pulp','squeeze','caramel','crunch','woodSplit','woodCore'].includes(k)?0:clamp(side/135,-1,1)*.21
  s.connect(gain).connect(pan)
  if(k==='rub'||k==='fold')pan.connect(dragFilter)
  else if(compressedKeys.has(k))pan.connect(pressFilter)
  else pan.connect(fleshKeys.has(k)?filter:sugar?shellFilter:master)
  const start=ac.currentTime+delay
  // Leave a gap for the next crack and the wet release. Fade only the
  // trailing chew of the secondary candy clips, never the flesh.
  if(k==='crunch')gain.gain.setTargetAtTime(0,start+.046,.016)
  // A short fruit take sits inside the main squeeze. Pairing it with
  // the same index and speed keeps the fibres aligned without extra draws.
  const body=k+'Body'
  if(bank[body]?.[i]){
   const flesh=ac.createBufferSource(),level=ac.createGain()
   flesh.buffer=sampleBuffer(body,i)
   flesh.playbackRate.value=s.playbackRate.value
   level.gain.value=g
   flesh.connect(level).connect(filter)
   startVoice(flesh,start)
  }
  startVoice(s,start)
 }

 // Let each take land before the next. Fine chips stay near the first
 // contact, the two larger plates crack at different, irregular intervals.
 // [lead level, speed, second level, gap range (ms), last level, last gap (ms)]
 const crustPatterns=[
  [.78,1.04,.64,  84,106,.53, 94,118],
  [.71,1.02,.74, 121,143,.47, 60, 78],
  [.76,1.09,.62,  69, 86,.61, 90,110],
  [.74,1.03,.67,  98,120,.53, 72, 90],
  [.68,1.01,.76,  75, 94,.48,114,132],
  [.77,1.09,.58, 102,127,.59, 82,104]
 ]
 function sugarBreak(x,y,hits){
  const first=hits===0,weight=first?1:.93-.028*hits
  const [lead,rate,second,lo,hi,third,minGap,maxGap]=crustPatterns[pick('crustPattern',crustPatterns.length)]
  play(first?'caramel':'glaze',x,lead*weight,first?rate:rate+.04,0,y)
  const speed=vary(.96,1.12),gap=vary(lo,hi)/1000
  play('crunch',x,second*weight,speed,gap,y)
  const ripple=pick('crustRhythm',5)
  const start=[.022,.032,gap+.023,.013,.04][ripple]*vary(.87,1.09)
  play('sugarDust',x,vary(.28,.39)*weight,vary(1.02,1.18),start,y+vary(-14,14))
  if(first||ripple!==3){
   // Once the first plate is gone the seam buckles sooner. Pull the
   // third strike forward to keep it separate from that pressure cue.
   const gain=third*weight*vary(.93,1.09),pitch=vary(1.02,1.21)
   const interval=vary(minGap,maxGap)/1000
   play('crunch',x,gain,pitch,gap+interval*(first?1:.71),y)
  }
  if(ripple===0||ripple===3){
   play('crumb',x,.25*weight,vary(.97,1.13),gap+vary(.032,.062),y)
  }
 }

 const flakePatterns=[
  [1.03,.19,.13,.13,.045,.077],
  [1.21,.12,.23,.08,.012,.026],
  [1.10,.21,.10,.15,.022,.055],
  [1.16,.13,.17,.14,.050,.083]
 ]
 function sugarPinch(x,y,loose=false){
  const [rate,dust,lead,second,lo,hi]=flakePatterns[pick('flakePattern',flakePatterns.length)]
  // Keep loose shards light. When a seam buckles, scatter the grains
  // around a final dry snap ahead of the wet compression.
  play('sugarDust',x,loose?dust*.72:.16+dust,rate,0,y)
  const span=vary(lo,hi)
  play('crumb',x,lead*(loose?.72:1.48),vary(.97,1.10),vary(0,.023),y)
  if(loose)play('crumb',x,second*.72,vary(.99,1.16),span,y+vary(-11,11))
  else play('crunch',x,.32+second,vary(.99,1.16),.051+span*.36,y+vary(-11,11))
  if(!loose&&vary(0,1)>.5)play('crumb',x,.16,vary(.9,1.14),span+vary(.022,.048),y)
 }

 // Fibres give way under the finger. Only visible jets add a short spray.
 // Whole pockets still compress distinctly as they get smaller, while the
 // liquid part falls away faster with the remaining volume.
 function burstSound(x,y,amount,spray){
  const power=Math.sqrt(amount/.083),g=.25+.75*power
  if(spray){
   const early=vary(0,1)<.5
   play('wet',x,.725*g,vary(.90,1.02),early?0:vary(.012,.031),y)
   play('pulp',x,vary(.40,.53)*g,vary(.94,1.04),early?vary(.008,.026):0,y)
   play('juice',x,.525*power*power,vary(.98,1.10),vary(.057,.102),y)
   if(power>.79||vary(0,1)<.46)play('beads',x,.154*power,vary(.97,1.11),vary(.119,.181),y+vary(-18,18))
   return
  }
  const style=pick('seepGesture',7)
  const early=style===1||style===4
  play('wet',x,(style===6?.765:.678)*g,vary(.89,1.02),early?vary(.023,.055):0,y)
  if(style<=2){
   play('pulp',x,vary(.39,.50)*g,vary(.91,1.06),early?0:style===0?vary(.006,.018):vary(.028,.056),y)
  }else if(style<=4){
   play('pulp',x,.48*g,vary(.87,.98),early?0:vary(.018,.037),y)
  }else if(style===5){
   play('pulp',x,.43*g,vary(1.01,1.09),vary(.022,.062),y)
  }
 }
 function pressSound(p){
  const {x,y}=p
  const contact=pick('softContact',5)
  play('squeeze',x,.53,vary(.87,.99),0,y)
  if(contact<2)play('pulp',x,.30,vary(.90,1.02),vary(.022,.072),y)
  else if(contact===2)play('fold',x,.31,vary(.92,1.06),vary(.049,.091),y)
  p.nextWet=performance.now()+105
 }
 // Schedule one short pass per length of travel. A reversal folds a lump
 // over itself. Idle time, hovering and an empty swipe produce no sound.
 function dragSound(p,dx,dy,pulp,wet){
  if(!pulp&&!wet){p.rub=0;p.turn=false;return}
  const d=dist(dx,dy),now=performance.now()
  if(!d)return
  if(p.ux*dx+p.uy*dy<-.46*d)p.turn=true
  p.ux=dx/d;p.uy=dy/d
  p.rub=(p.rub||0)+d
  if(p.rub<(p.turn?10:p.stride||21)||now<(p.nextWet||0))return
  const speed=clamp(p.rub/Math.max(45,now-(p.sound||now-100)),.08,.9)
  const {x,y}=p
  if(pulp){
   play('rub',x,.239+.157*speed,vary(.83,.96)+.135*speed,0,y)
   if(p.turn)play('fold',x,.22+.096*speed,vary(.91,1.04),vary(.008,.032),y)
   else if(wet&&vary(0,1)<.31)play('pulp',x,.125,.94,vary(.018,.052),y)
  }else{
   play('beads',x,.11+.075*speed,vary(.91,1.09),0,y)
  }
  p.stride=vary(17,31);p.nextWet=now+vary(121,170)-speed*23
  p.turn=false;p.rub=0;p.sound=now
 }
 return {play,pick,vary,pressSound,dragSound,burstSound,sugarBreak,sugarPinch,
  prepareAudio,unlock,stop,setMuted,setWrapped,dispose}
}

;
// All tears, creases and absorbed juice live on the sheet, in its resting coordinates.
// index() and local() invert the displacement used to draw it so a second touch finds the rip.
function strawberryPaper(state,{play}){
 const {rand,clamp,dist,PI,layer}=strawberryTools
 const {hands}=state
 const X=164,Y=-144,W=528,H=288,step=4,N=W/step,M=H/step
 // Only the permanent tear map needs pixel readback. Let the browser
 // accelerate the many narrow strips used to bend the visible sheet.
 const base=layer(W,H),sheet=layer(W,H,false),moist=layer(N,M,false)
 const bent=layer(W,384,false),facets=layer(W,H,false),mask=layer(W,H,false)
 const alpha=new Uint8Array(W*H),cut=new Uint8Array(W*H),wetness=new Float32Array(N*M)
 const target=new Float32Array(N*M),capacity=new Float32Array(N*M)
 const wetImage=moist.createImageData(N,M)
 const axial=new Float32Array(W+1),width=new Float32Array(W+1),offset=new Float32Array(W+1)
 const folds=[],rips=[],flakes=[]
 let dirty=true,creases=true,bending=false,soaking=false,lastSound=-1000
 function reset(){
  folds.length=rips.length=flakes.length=0
  cut.fill(0);wetness.fill(0);target.fill(0);lastSound=-1000
  wetImage.data.fill(0);moist.clearRect(0,0,N,M)
  for(let i=0;i<N*M;i++){wetImage.data[i*4]=248;wetImage.data[i*4+1]=84;wetImage.data[i*4+2]=69}
  for(let i=0;i<N*M;i++)capacity[i]=rand(.79,1.18)
  base.clearRect(0,0,W,H)
  base.drawImage(state.wrap.canvas,-X,-216-Y,660,435)
  let physical=base.getImageData(0,0,W,H),d=physical.data
  for(let i=0;i<W*H;i++){alpha[i]=d[i*4+3];d[i*4+3]=Math.min(255,alpha[i]*10)}
  mask.putImageData(physical,0,0)
  for(let i=0;i<=W;i++){axial[i]=i;width[i]=1;offset[i]=0}
  dirty=creases=true;bending=soaking=false
 }
 function index(x,y){
  let u=Math.round(x-X)
  if(u<0||u>=W)return -1
  let v=Math.round((y-offset[u])/width[u]-Y)
  return v>=0&&v<H?v*W+Math.round(axial[u]):-1
 }
 function local(x,y){
  let i=clamp(Math.round(x-X),0,W)
  return {x:axial[i],y:(y-offset[i])/width[i]-Y}
 }
 function open(x,y){return (cut[index(x,y)]||0)/255}
 function fragment(x,y){
  for(let i=flakes.length-1;i>=0;i--){
   let b=flakes[i]
   if(dist(x-b.x,y-b.y)<b.size+3)return b
  }
 }
 function hit(x,y){
  if(!state.wrapped||state.cover<.88)return false
  let i=index(x,y)
  return (alpha[i]>9&&cut[i]<175)||!!fragment(x,y)
 }
 // Each point in the sheet wicks juice independently. A moving droplet
 // deposits moisture once; repeated readings of that droplet cannot dry it.
 function wet(x,y,r=13){
  if(!state.wrapped||state.cover<.8||x<182||x>679||Math.abs(y)>154)return
  let i=clamp(Math.round(x-X),0,W),u=axial[i]/step,v=((y-offset[i])/width[i]-Y)/step
  let rad=(r+7)/step
  for(let b=Math.max(0,Math.floor(v-rad));b<=Math.min(M-1,v+rad);b++){
   let dy=(b-v)**2
   for(let a=Math.max(0,Math.floor(u-rad));a<=Math.min(N-1,u+rad);a++){
    let k=a+b*N
    if(target[k]>=1)continue
    let f=Math.min(1,(1-((a-u)**2+dy)/(rad*rad))*capacity[k]*1.82)
    if(f>target[k]+.006){target[k]=f;soaking=true}
   }
  }
 }
 function rustle(x,y,g,pitch){
  if(performance.now()-lastSound<63)return
  lastSound=performance.now();play('paper',x,g,pitch,0,y)
 }
 function pleat(x,y,depth,drag=false){
  const fan=[]
  let start=rand(-PI,PI),count=drag?4:10
  for(let i=0;i<count;i++){
   let a=start+i*PI*2/count+rand(-.24,.24)
   let r=drag?rand(15,38):rand(38,98),w=rand(2.2,6),bend=rand(-10,10)
   let edge=new Path2D()
   edge.moveTo(7,0);edge.quadraticCurveTo(r*.56,bend,r,bend*.53)
   edge.quadraticCurveTo(r*.54,bend+w,7,0)
   fan.push({a,edge,w})
  }
  let f={x,y,fan,depth,drag}
  folds.push(f);if(folds.length>24)folds.shift()
  dirty=creases=true
  return f
 }
 function scrap(x,y,t,size){
  if(flakes.length>=65||size<2.4)return
  let path=new Path2D(),stretch=rand(.35,.75)
  for(let i=0;i<19;i++){
   let a=i*PI*2/19,r=rand(.63,1)
   path.lineTo(Math.cos(a)*r,(Math.sin(a)*stretch+.2*Math.sin(a*3))*r)
  }
  path.closePath()
  let speed=rand(70,219)
  flakes.push({x,y,size,path,t,damp:0,v:speed*Math.cos(t),w:speed*Math.sin(t),spin:rand(-7,7)})
 }
 function split(b){
  let i=flakes.indexOf(b)
  if(i<0)return
  flakes.splice(i,1)
  for(let j=0;j<3;j++)scrap(b.x,b.y,b.t+j*2.09,b.size*rand(.42,.64))
  rustle(b.x,b.y,.24,1.3)
 }
 // The jagged front propagates along the fibre grain, leaving curled edges.
 function tear(x,y,angle,length,gap){
  const src=local(x,y),u=Math.cos(angle),v=Math.sin(angle)
  let sides=[[],[]],bend=rand(-.28,.28),steps=Math.ceil(length/3.3)
  for(let j=0;j<=steps;j++){
   let a=j/steps,h=(a-.5)*length
   let center=Math.sin(a*PI*2)*bend*length*.22+rand(-1.9,1.9)
   let span=Math.pow(Math.sin(PI*a),.75)*gap*rand(.65,1.27)
   for(let dir of [-1,1]){
    let w=center+span*dir
    sides[dir===1?1:0].push([src.x+h*u-w*v,src.y+h*v+w*u])
   }
  }
  let path=new Path2D()
  for(let p of [...sides[0],...sides[1].slice().reverse()])path.lineTo(...p)
  path.closePath()
  // Stamp once into the permanent sheet and read back only the affected area.
  let r=Math.ceil(length*.54+gap+6)
  let left=Math.max(0,Math.floor(src.x-r)),top=Math.max(0,Math.floor(src.y-r))
  let w=Math.min(2*r,W-left),h=Math.min(2*r,H-top)
  if(w<=0||h<=0)return
  base.save();base.globalCompositeOperation='source-atop'
  base.strokeStyle='#7822135b';base.lineWidth=8;base.stroke(path)
  base.strokeStyle='#fff9e8d0';base.lineWidth=4;base.stroke(path)
  base.globalCompositeOperation='destination-out';base.fillStyle='#000';base.fill(path)
  base.restore()
  mask.save();mask.globalCompositeOperation='destination-out';mask.fill(path);mask.restore()
  creases=true
  let d=base.getImageData(left,top,w,h).data
  let removed=0
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   let id=(top+j)*W+left+i
   if(!alpha[id])continue
   let loss=255-Math.round(d[(j*w+i)*4+3]*255/alpha[id])
   if(loss>cut[id]){removed+=loss-cut[id];cut[id]=loss}
  }
  if(removed>255*35){
   let t=angle+(Math.random()<.5?-1:1)*PI*.5
   scrap(x,y,t,clamp(Math.sqrt(removed/255)*.42,3,16))
   if(removed>255*430)scrap(x,y,t+PI,rand(5,10))
   rustle(x,y,.34,rand(.79,1.08))
  }
  dirty=true
 }
 function press(p){
  if(!hit(p.x,p.y))return
  let b=fragment(p.x,p.y)
  if(b){split(b);if(p.kind==='paper')return}
  let pos=local(p.x,p.y)
  p.rice={x:p.x,y:p.y,d:0,age:0,fold:pleat(pos.x,pos.y,.09)}
  rustle(p.x,p.y,p.kind==='paper'?.31:.19,1.13)
 }
 function drag(p,dx,dy){
  if(!state.wrapped||state.cover<.88)return
  let q=p.rice
  if(!q){if(hit(p.x,p.y))press(p);return}
  let d=dist(dx,dy)
  for(let b of flakes){
   let f=clamp(1-dist(b.x-p.x,b.y-p.y)/39)
   b.x+=dx*f*.83;b.y+=dy*f*.83;b.v+=dx*f*6;b.w+=dy*f*6
  }
  q.d+=d
  if(q.d<(p.kind==='paper'?12:23))return
  let x=(q.x+p.x)/2,y=(q.y+p.y)/2
  if(hit(x,y)||hit(p.x,p.y)){
   let t=Math.atan2(p.y-q.y,p.x-q.x)
   tear(x,y,t,q.d+rand(8,21),p.kind==='paper'?rand(8,17):rand(6,12))
   let pos=local(p.x,p.y)
   q.fold=pleat(pos.x,pos.y,.5,true)
  }
  q.d=0;q.x=p.x;q.y=p.y
 }
 function burst(x,y,intensity=1){
  if(!state.wrapped||state.cover<.9)return
  let a=rand(-PI,PI)
  wet(x,y,59*intensity)
  for(let j=0;j<3;j++){
   let t=a+j*2.09+rand(-.29,.29),len=rand(42,75)*intensity
   rips.push({x:x+Math.cos(t)*len*.32,y:y+Math.sin(t)*len*.32,t,len,age:-j*.04})
  }
 }
 function update(dt){
  let moving=false
  for(let i=rips.length-1;i>=0;i--){
   let r=rips[i];r.age+=dt
   if(r.age>=0){
    tear(r.x,r.y,r.t,r.len,rand(11,19));rips.splice(i,1)
   }else moving=true
  }
  for(let b of flakes){
   if(state.wrapped){
    let pos=local(b.x,b.y)
    let level=target[Math.floor(pos.y/step)*N+Math.floor(pos.x/step)]||0
    if(level>b.damp+.01){b.damp+=(level-b.damp)*dt*2;moving=true}
   }
   if(Math.abs(b.v)+Math.abs(b.w)+Math.abs(b.spin)<.52)continue
   let damping=Math.exp(-dt*8)
   b.x+=b.v*dt;b.y+=b.w*dt;b.t+=b.spin*dt
   b.v*=damping;b.w*=damping;b.spin*=damping
   moving=true
  }
  if(soaking){
   soaking=false
   for(let k=0;k<N*M;k++){
    if(target[k]<=wetness[k])continue
    let d=target[k]-wetness[k]
    if(d>.004){wetness[k]+=d*dt*2.24*capacity[k];soaking=true}
    else wetness[k]=target[k]
    wetImage.data[k*4+3]=Math.round(245*wetness[k])
   }
   moist.putImageData(wetImage,0,0)
   moving=moving||soaking;dirty=true
  }
  let presses=[]
  if(state.wrapped)for(let p of hands.values()){
   let q=p.rice
   if(!q||Math.abs(p.y)>178||p.x<175||p.x>676)continue
   q.age+=dt
   let paperOnly=p.kind==='paper'
   if(paperOnly&&!q.torn&&(p.travel||0)<14){
    if(q.age>.26){
     q.torn=true
     let t=rand(-PI,PI)
     tear(p.x,p.y,t,rand(44,63),rand(10,15))
     tear(p.x,p.y,t+1.42,rand(24,38),rand(4,8))
    }else moving=true
   }
   let f=paperOnly?clamp(q.age*5):clamp(p.depth??q.age*4)
   if(f>q.fold.depth+.02){q.fold.depth=f;dirty=creases=true}
   presses.push({x:p.x,y:p.y,s:f*(paperOnly?.4:1)})
  }
  if(!presses.length&&!bending)return moving
  bending=false
  let response=1-Math.exp(-dt*(presses.length?29:13))
  for(let i=0;i<=W;i++){
   let ax=i,wide=1,off=0
   for(let p of presses){
    let dx=i+X-p.x,k=Math.max(0,1-dx*dx/20164)**2*p.s
    ax+=dx*k*.083;wide+=k*.084;off+=p.y*k*.047
   }
   ax=clamp(ax,0,W);wide=Math.min(1.4,wide)
   let d=Math.abs(axial[i]-ax)+Math.abs(width[i]-wide)*100+Math.abs(offset[i]-off)
   if(d>.09){
    bending=true
    axial[i]+=(ax-axial[i])*response;width[i]+=(wide-width[i])*response;offset[i]+=(off-offset[i])*response
    moving=true
   }else{axial[i]=ax;width[i]=wide;offset[i]=off;if(wide!==1)bending=true}
  }
  return moving
 }
 function paint(){
  sheet.clearRect(0,0,W,H);sheet.drawImage(base.canvas,0,0)
  if(creases){
   facets.clearRect(0,0,W,H)
   for(let f of folds){
    let strength=f.depth*(f.drag?.34:.48)
    for(let beam of f.fan){
     facets.save();facets.translate(f.x,f.y);facets.rotate(beam.a)
     facets.globalAlpha=strength;facets.fillStyle='#67332b86';facets.fill(beam.edge)
     facets.translate(0,-beam.w*.48);facets.fillStyle='#fffbf0';facets.fill(beam.edge)
     facets.restore()
    }
   }
   facets.save();facets.globalCompositeOperation='destination-in';facets.drawImage(mask.canvas,0,0);facets.restore()
   creases=false
  }
  sheet.drawImage(facets.canvas,0,0)
  sheet.save();sheet.globalCompositeOperation='source-atop'
  sheet.globalAlpha=.62;sheet.drawImage(moist.canvas,0,0,W,H)
  sheet.globalAlpha=1;sheet.globalCompositeOperation='destination-out'
  sheet.drawImage(moist.canvas,0,0,W,H)
  sheet.restore()
  dirty=false
 }
 function draw(ctx){
  if(!state.cover)return
  if(dirty)paint()
  ctx.save()
  let slide=(1-state.cover)**2,lift=Math.sin((1-state.cover)*PI)
  ctx.translate(slide*543,-slide*58)
  ctx.globalAlpha*=clamp(state.cover*2.75)
  // Narrow strips allow the fold near a fingertip to move while the far end rests.
  if(!bending&&!lift)ctx.drawImage(sheet.canvas,X,Y)
  else{
   bent.clearRect(0,0,W,384)
   for(let i=0;i<W;){
    let k=lift*clamp((670-i-X)/400),wide=width[i]+k*.19
    let next=i+3
    if(wide===1&&lift===0)while(next<W&&width[next]===1)next+=3
    bent.drawImage(sheet.canvas,axial[i],0,axial[next]-axial[i],H,i,192+Y*wide+offset[i]-k*18,next-i,H*wide)
    i=next
   }
   ctx.drawImage(bent.canvas,X,-192)
  }
  for(let b of flakes){
   ctx.save();ctx.globalAlpha*=1-b.damp*.75;ctx.translate(b.x,b.y);ctx.rotate(b.t);ctx.scale(b.size,b.size)
   ctx.fillStyle='#fff3df8b';ctx.fill(b.path);ctx.lineWidth=.046;ctx.strokeStyle='#fffaf25a';ctx.stroke(b.path)
   ctx.clip(b.path);ctx.fillStyle='#fffaf263'
   ctx.beginPath();ctx.moveTo(-1,-.28);ctx.quadraticCurveTo(-.4,.3,.65,.05);ctx.lineTo(.62,-.6);ctx.fill()
   ctx.restore()
  }
  ctx.restore()
 }
 return {reset,press,drag,update,hit,open,wet,draw,burst}
}

;
// Juice released by each fruit pocket shares a continuous film. The surface,
// its reflections and its hit area come from the same height field.
function strawberryJuice(state,rice){
 const {rand,clamp,dist,PI,layer}=strawberryTools
 const {c}=state
 const drops=[], grid=new Map(), offsets=[-65537,-65536,-65535,-1,0,1,65535,65536,65537]
 const pool=layer(1,1), light=new Float32Array(256*256)
 let image,depth,haze,cache,ox,oy,px,busy=0,prior=0,lastStyle=-1
 // A stationary, uneven reflection of the tabletop and the window.
 for(let pitch of [32,8,2,1]){
  const n=256/pitch, grain=Float32Array.from({length:n*n},()=>rand(-1,1))
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   let u=x/pitch|0,v=y/pitch|0,i=(u+1)%n,j=(v+1)%n,tx=x/pitch-u,ty=y/pitch-v
   light[y*256+x]+=(1-ty)*((1-tx)*grain[v*n+u]+tx*grain[v*n+i])+ty*((1-tx)*grain[j*n+u]+tx*grain[j*n+i])
  }
 }
 function reset(){
  drops.length=0;busy=0;cache=null;prior=state.cover;grid.clear()
 }
 function add(x,y,mass,a,v,vz,jet,prev){
  let size=Math.sqrt(mass*100),r=34*size
  let d={x,y,r,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz,z:vz>0?1:0,age:0,
   seed:r>18&&Math.random()<.12,foam:r>13&&Math.random()<.25?Math.ceil(rand(0,3)):0,turn:rand(0,6.28),grain:rand(.71,1.29),
   face:patch(),film:prev?patch():null,landed:0,wick:0,ax:Math.cos(a),ay:Math.sin(a),stain:.07+.00046*v,stretch:0,
   jet,prev,pigment:null,spread:vz?0:.36,wx:1e6,wy:1e6}
  if(!vz)footprint(d)
  drops.push(d)
  return d
 }
 function emit(x,y,amount,dir,spray,pigment){
  if(!(amount>0))return
  busy=1.7;cache=null
  let left=amount
  if(spray){
   // Split each dose into connected tendrils, a fine spray and the juice
   // draining into the pulp. Smaller secondary openings have fewer jets.
   let style=(lastStyle+1+Math.floor(rand(0,3)))%4;lastStyle=style
   let power=clamp(amount/.13),main=power>.6
   let lanes=main?[3,2,3,3][style]:2,span=[.51,.69,.78,1.04][style]
   let v=rand(690,895)*(.75+.25*power)
   let root={x,y,free:state.cover<.6},per=main?11:8
   for(let j=0;j<lanes;j++){
    let heading=dir+(j-.5*(lanes-1))*span+rand(-.10,.10)
    let curve=rand(-.45,.45),pace=v*(j===0?1:rand(.66,.99))
    let phase=rand(0,PI*2),lift=rand(212,274),prev=null
    for(let i=0;i<per;i++){
     let t=(i+1)/per,pulse=Math.sin(phase+t*11)
     let mass=amount*.36/(per*lanes)*(1.49-.98*t+.28*pulse)
     prev=add(x,y,mass,heading+curve*t+rand(-.025,.025),pace*t*(1+.046*pulse),134+(lift-134)*t,true,prev)
     prev.root=root
     prev.neck=rand(.19,.25)-t*.047
     // Surface tension pinches an uneven string of beads off the jet.
     prev.pinch=rand(-1,1)
     left-=mass
    }
   }
   let n=main?15:7
   for(let i=0;i<n;i++){
    let mass=amount*rand(.00077,.0057)
    let bead=add(x,y,mass,dir+rand(-1.46,1.46),v*rand(.27,1.18),rand(112,294),false,null)
    bead.root=root
    left-=mass
   }
  }
  let n=Math.max(1,Math.round(left*131)),m=left/n
  for(let i=0;i<n;i++){
   let a=rand(-PI,PI),b=rand(1,18),heading=dir+rand(-1.24,1.24)
   const p=add(x+b*Math.cos(a),y+b*Math.sin(a),m,heading,spray?rand(127,418):rand(70,215),0,false,null)
   p.pigment=pigment
  }
 }
 // Even on the dry side of a clump the moving pulp can tug its wet
 // outer edge. Share only a fraction of that motion through the fibres.
 function pull(x,y,dx,dy){
  if(!drops.length||hit(x,y))return
  push(x,y,dx*.46,dy*.46,0)
 }
 function push(x,y,dx,dy,force){
  let amount=dist(dx,dy)
  for(let d of drops){
   if(d.z>0)continue
   let u=d.x-x,v=d.y-y,r=Math.sqrt(u*u+v*v)+.01,k=1-r/(76+d.r*.64)
   if(k<=0)continue
   // Move the leading meniscus and split the water around the finger.
   let f=k*(amount?amount*1.9+3.6*force:force*174)/r
   // Transfer the stroke to the surrounding film, with more momentum at
   // the leading edge than behind the passing finger. No home position.
   let flow=k*(.64+.34*d.grain+.24*(dx*u+dy*v)/(r*(amount+.1)))
   d.vx+=f*u+dx*flow*2.72;d.vy+=f*v+dy*flow*2.72
   d.x+=dx*flow*.66;d.y+=dy*flow*.66
   if(amount){
    const a=1-Math.exp(-amount*k*.14)
    let u=d.ax*(1-a)+a*dx/amount,v=d.ay*(1-a)+a*dy/amount
    const len=Math.sqrt(u*u+v*v)
    if(len>.05){d.ax=u/len;d.ay=v/len}
    d.stretch=Math.min(1.08,d.stretch+amount*k*.037)
    d.stain+=(.31+.36*(1-k)-d.stain)*a
   }
   d.wick=Math.max(d.wick,k)
   d.turn+=.014*k*(dx-dy)
   footprint(d)
   busy=1.27;cache=null
  }
 }
 // Each deposited patch has a local frame. The long axis follows the
 // impact or the stroke. A lighter film spreads past its thicker centre.
 function patch(){
  return {x:0,y:0,ux:0,uy:0,vx:0,vy:0,bend:0,taper:0,weight:0,w:0,h:0}
 }
 function setPatch(f,x,y,ax,ay,width,height,weight,bend=0,taper=0){
  f.x=x;f.y=y
  f.ux=ax/width;f.uy=ay/width;f.vx=-ay/height;f.vy=ax/height
  f.bend=bend;f.taper=taper;f.weight=weight
  const pad=bend||taper?1.73:1.42
  f.w=pad*Math.sqrt((ax*width)**2+(ay*height)**2)
  f.h=pad*Math.sqrt((ay*width)**2+(ax*height)**2)
 }
 function footprint(p){
  const tail=p.stain+p.stretch,rx=1+tail,ry=1/(1+.31*tail)
  const r=p.r*p.spread
  setPatch(p.face,p.x,p.y,p.ax,p.ay,r*rx,r*ry,1/(rx*ry),
           .16*Math.sin(p.turn)*Math.min(1,.54+tail),.19*Math.min(1,tail*1.3))
  // Neighbouring parts of the same jet lay down a continuous streak
  // as they land. Take its volume from the head. A receding neck thins
  // out, then breaks permanently instead of trailing behind the finger.
  const q=p.prev
  if(!q)return
  const film=p.film
  film.weight=0
  if(q.z>0)return
  const dx=q.x-p.x,dy=q.y-p.y,len=Math.sqrt(dx*dx+dy*dy)
  const reach=1.99*(p.r+q.r)
  if(len>reach){p.prev=null;return}
  const contact=clamp((reach-len)/(.33*reach))*clamp(len/(p.r+q.r))
  const join=contact*clamp((p.age-p.landed)*9)*clamp((q.age-q.landed)*9)
  if(join<=0)return
  const l=.65*len+.36*p.r,w=Math.min(q.r,p.r)*(.45+.55*join)
  const share=join*.57
  p.face.weight*=1-share
  setPatch(film,p.x+dx*.46,p.y+dy*.46,dx/len,dy/len,l,w,share*r*r/(l*w))
 }
 // Project both touch and colour through the same tapered footprint.
 function kernel(u,v,bend,taper){
  const uu=u*u
  if(uu>=2)return 0
  v=(v+bend*uu)*(1-taper*u)
  const q=uu+v*v
  if(q>=2)return 0
  const rim=1-q*.5,core=Math.max(0,1-q)
  return .64*core*core*core+.18*rim*rim*rim
 }
 function heightAt(f,x,y){
  const u=x-f.x,v=y-f.y
  if(Math.abs(u)>f.w||Math.abs(v)>f.h)return 0
  return f.weight*kernel(u*f.ux+v*f.uy,u*f.vx+v*f.vy,f.bend,f.taper)
 }
 function hit(x,y){
  let h=0
  for(let p of drops){
   if(p.z>0)continue
   h+=heightAt(p.face,x,y)
   if(p.film&&p.film.weight)h+=heightAt(p.film,x,y)
   if(h>.061)return true
  }
  return false
 }
 // Share momentum across the wet rim. Surface tension is strongest on
 // little splashes. A large pool should neither chase nor swallow a
 // distant bead. The paired impulses preserve their combined momentum.
 function relax(dt){
  grid.clear()
  for(let p of drops){
   if(p.z>0)continue
   let key=Math.floor(p.x/54)+65536*Math.floor(p.y/54)
   for(let off of offsets){
    for(let q=grid.get(key+off);q;q=q.next){
     const x=p.x-q.x,y=p.y-q.y,dd=x*x+y*y
     const sum=p.r+q.r,reach=Math.min(54,sum*1.2+6)
     if(dd>=reach*reach)continue
     const d=Math.sqrt(dd)+.001,w=1-dd/(reach*reach)
     const small=Math.min(p.r,q.r),fine=clamp((16-small)/11)
     const gap=sum*(.193+.052*(p.grain+q.grain)-.14*fine)
     const pressure=Math.max(0,gap-d)*87
     const fresh=Math.max(p.wick,q.wick)
     const tension=Math.max(0,d-.65*sum)*w*fresh*(.09+7*fine)
     const push=(pressure-tension)*dt/d,mix=dt*w*.62
     const ax=push*x+mix*(q.vx-p.vx),ay=push*y+mix*(q.vy-p.vy)
     const share=2*q.r*q.r/(p.r*p.r+q.r*q.r)
     p.vx+=ax*share;p.vy+=ay*share
     q.vx-=ax*(2-share);q.vy-=ay*(2-share)
    }
   }
   p.next=grid.get(key);grid.set(key,p)
  }
 }
 function sleeve(p,dt){
  // The paper opens under pressure, often a frame after ejection. A jet
  // that passed through this tear is outside the sheet until rewrapping.
  if(p.root){
   let q=p.root
   if(!q.free&&p.age<.105&&rice.open(q.x,q.y)>.35)q.free=true
   if(q.free)return
  }
  // Test the actual paper inside the seam before letting liquid escape.
  let ax=clamp(p.x,240,615),ay=clamp(p.y,-78,65)
  if(rice.open(ax,ay)>.5){
   if(p.root&&p.z>0)p.root.free=true
   return
  }
  let pad=p.r*.55
  let edge=Math.max(0,Math.abs(ax-430)-136)
  pad+=.007*edge*edge+2.8*Math.sin(ax*.053)+2*Math.cos(ay*.076)
  let tx=clamp(p.x,219+pad,634-pad),ty=clamp(p.y,-93+pad,81-pad)
  let damping=1-Math.exp(-dt*state.cover*31)
  if(p.x!==tx){p.x+=(tx-p.x)*damping;p.vx*=1-damping}
  if(p.y!==ty){p.y+=(ty-p.y)*damping;p.vy*=1-damping}
  if(p.z>0&&state.cover>.75&&p.age>.07){p.z*=1-damping;p.vz*=1-damping}
  if(state.cover>.6&&Math.abs(ax-p.x)+Math.abs(ay-p.y)<20&&
     Math.abs(p.wx-p.x)+Math.abs(p.wy-p.y)>28){
   rice.wet(ax,ay,Math.max(4,p.r*.7));p.wx=p.x;p.wy=p.y
  }
 }
 function step(dt){
  if(!drops.length){prior=state.cover;return false}
  if(state.cover!==prior){
   busy=1.35
   if(state.cover<prior){
    for(let d of drops){
     d.root=null
     d.vy+=clamp(d.y/63,-1,1)*145*d.grain*(prior-state.cover)
     d.vx+=(d.grain-.87)*90*(prior-state.cover)
    }
   }
   if(state.cover>prior)for(let d of drops)d.root=null
   prior=state.cover
  }
  if(busy<=0)return false
  busy-=dt;cache=null
  let count=Math.ceil(dt*75),t=dt/count,loss=Math.exp(-t*6.36),air=Math.exp(-t*1.45)
  for(let i=0;i<count;i++){
   relax(t)
   for(let d of drops){
    d.age+=t
    if(d.z>0){
     if(d.jet&&d.pinch!==0&&d.age>d.neck){
      let impulse=d.pinch,relief=rand(.58,1.03)
      d.vx=relief*d.vx+impulse*95
      d.vy=relief*d.vy+impulse*68
      d.vz+=rand(-58,22)
      d.pinch=0
     }
     d.vz-=t*1340;d.z+=d.vz*t
     if(d.z<=0){
      const speed=Math.hypot(d.vx,d.vy)||1
      d.ax=d.vx/speed;d.ay=d.vy/speed
      const run=clamp(speed/490)
      d.stain=(d.jet?.08:.04)+run*(d.jet?.22:.12)
      d.stretch=run*.88
      d.z=0;d.vz=0;d.spread=.37;d.vx*=.36;d.vy*=.36
      d.landed=d.age
     }
    }else d.spread+=(1-d.spread)*(1-loss*loss)
    d.x+=d.vx*t;d.y+=d.vy*t
    let decay=d.z?air:loss
    d.vx*=decay;d.vy*=decay
    if(state.cover>0)sleeve(d,t)
    if(!d.z){
     d.stretch*=Math.exp(-t*4.7)
     d.wick=Math.max(d.wick*loss,1-(d.age-d.landed)*2.2)
    }
   }
  }
  for(let p of drops)if(!p.z)footprint(p)
  return busy>0
 }
 // Splat compact C2 kernels into one height field. Compute a single thin wet
 // rim where the field ends, never an outline around each particle.
 function surface(airborne){
  let a=c.getTransform()
  if(!airborne&&cache&&cache.e===a.e&&cache.f===a.f&&cache.b===a.b&&cache.c===a.c){
   let {w,h}=cache
   c.drawImage(pool.canvas,0,0,w,h,ox/px,oy/px,w/px,h/px)
   return
  }
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
  for(let p of drops){
   if(!!p.z!==airborne)continue
   let x=p.x+.51*p.z,y=p.y-.29*p.z
   const w=airborne?p.r*2.5:p.face.w,h=airborne?w:p.face.h
   x0=Math.min(x0,x-w);x1=Math.max(x1,x+w)
   y0=Math.min(y0,y-h);y1=Math.max(y1,y+h)
   if(!airborne&&p.film&&p.film.weight){
    const f=p.film
    x0=Math.min(x0,f.x-f.w);x1=Math.max(x1,f.x+f.w)
    y0=Math.min(y0,f.y-f.h);y1=Math.max(y1,f.y+f.h)
   }
  }
  if(x0===Infinity)return
  let b=a.inverse(),xs=b.c*c.canvas.height,ys=b.b*c.canvas.width
  x0=Math.max(x0,b.e+Math.min(xs,0)-4);x1=Math.min(x1,b.e+Math.max(xs,0)+4)
  y0=Math.max(y0,b.f+Math.min(ys,0)-4);y1=Math.min(y1,b.f+Math.max(ys,0)+4)
  if(x0>=x1||y0>=y1)return
  let area=(x1-x0)*(y1-y0)
  const density=Math.min(1.5,Math.max(1,Math.abs(a.b)),area>270000?.68:area>140000?.85:area>86000?1:1.5)
  px=Math.max(.6,density*state.view.detail)
  ox=Math.floor(x0*px)-3;oy=Math.floor(y0*px)-3
  let w=Math.ceil(x1*px)-ox+4,h=Math.ceil(y1*px)-oy+4
  if(pool.canvas.width<w||pool.canvas.height<h){
   pool.canvas.width=Math.max(pool.canvas.width,Math.ceil(w/128)*128)
   pool.canvas.height=Math.max(pool.canvas.height,Math.ceil(h/128)*128)
   image=pool.createImageData(pool.canvas.width,pool.canvas.height)
   depth=new Float32Array(image.width*image.height);haze=new Float32Array(depth.length)
  }
  let stride=image.width,rgba=image.data,H=depth
  H.fill(0,0,h*stride);rgba.fill(0,0,h*stride*4)
  if(!airborne)haze.fill(0,0,h*stride)
  const stream=patch()
  function deposit(f,pigment){
   const x=f.x*px-ox,y=f.y*px-oy
   const l=Math.max(1,Math.floor(x-f.w*px)),r=Math.min(w-2,Math.ceil(x+f.w*px))
   const top=Math.max(1,Math.floor(y-f.h*px)),bottom=Math.min(h-2,Math.ceil(y+f.h*px))
   const ux=f.ux/px,uy=f.uy/px,vx=f.vx/px,vy=f.vy/px
   const bend=f.bend,taper=f.taper,weight=f.weight
   for(let j=top;j<=bottom;j++){
    let u=(l-x)*ux+(j-y)*uy,v=(l-x)*vx+(j-y)*vy
    for(let i=l,k=j*stride+l;i<=r;i++,k++,u+=ux,v+=vx){
     const z=kernel(u,v,bend,taper)
     if(z<=0)continue
     const amount=z*weight
     H[k]+=amount
     // Juice wrung from the flesh carries suspended fibres. Read their
     // colour in the moving drop's own coordinates, even after separation.
     if(pigment){
      const a=(32+u*22)|0,b=(32+v*22)|0
      haze[k]+=amount*pigment[(b<<6)+a]
     }
    }
   }
  }
  for(let p of drops){
   if(!!p.z!==airborne)continue
   if(!airborne){
    deposit(p.face,p.pigment)
    if(p.film&&p.film.weight)deposit(p.film)
    continue
   }
   // Let the flying spray share a tapered sheet until its neck pinches
   // off. Stretch free tips along their projected travel, including lift.
   const vx=p.vx+.51*p.vz,vy=p.vy-.29*p.vz,speed=Math.sqrt(vx*vx+vy*vy)||1
   const ax=vx/speed,ay=vy/speed,x=p.x+.51*p.z,y=p.y-.29*p.z
   const stretch=Math.min(.92,speed*(p.jet?.00134:.00072))
   const r=p.r*(p.jet?.58:.79)
   setPatch(p.face,x,y,ax,ay,r*(1+stretch),r/(1+.32*stretch),.94/(1+.42*stretch),0,stretch*.22)
   deposit(p.face)
   if(!p.jet||p.age>=p.neck+.021)continue
   const q=p.prev||p.root
   if(!q||q.z===0)continue
   const u=q.x+.51*(q.z||0)-x,v=q.y-.29*(q.z||0)-y,len=Math.sqrt(u*u+v*v)
   if(len<.01)continue
   const fade=clamp((p.neck+.021-p.age)/.071)*clamp(1.9-len/(r*6.5))
   if(fade<=.08)continue
   const width=(r+(q.r||p.r)*.58)*(.40+.10*fade)*fade
   setPatch(stream,x+.5*u,y+.5*v,u/len,v/len,.78*len+.52*r,width,.87*fade,0,.12)
   deposit(stream)
  }
  for(let y=1;y<h-1;y++){
   let row=(((y+oy)/px|0)&255)*256
   for(let x=1,i=y*stride+1;x<w-1;x++,i++){
    let z=H[i];if(z<(airborne?.045:.026))continue
    let dx=(H[i-1]-H[i+1])*px,dy=(H[i-stride]-H[i+stride])*px
    let slope=Math.sqrt(dx*dx+dy*dy)+.0001
    let noise=light[row+(((x+ox)/px|0)&255)]
    let facing=(dx*.73-dy*.68)/slope
    if(!airborne){
     const depth=z/(z+1.35),slopeLight=slope/(.054+z*.22)
     const edge=Math.max(0,1-Math.abs(z-.086-.009*noise)/(.021+.37*slope))
     const sky=Math.max(0,facing+.086*noise)
     const shine=Math.max(0,1-Math.abs(slopeLight-1.06)*2.6)
     const glint=shine*sky*sky*sky*Math.max(0,1-z*1.8)
     const glow=(.08+.79*sky*sky)*edge+.86*glint+Math.max(0,1-3*Math.abs(z-.38))*Math.max(0,1-5*(1-sky))*Math.min(1,slopeLight)*.79
     const tone=6*noise+14*facing*Math.min(1,slopeLight)
     let j=i*4
     const pulp=haze[i]/(.16+z)
     rgba[j]=219+13*depth+tone+98*glow+13*pulp
     rgba[j+1]=39-24*depth+tone*.38+189*glow+31*pulp
     rgba[j+2]=32-18*depth+tone*.36+173*glow+24*pulp
     rgba[j+3]=Math.min(1,(z-.026)/(.03+slope*.5))*(34+112*depth+145*glow+88*pulp)
     continue
    }
    let thickness=z/(1.45+z),tilt=slope/(.09+.095*z)
    let edge=Math.max(0,1-Math.abs(z-.118)/(.02+.7*slope))
    let spec=Math.max(0,1-6*Math.abs(tilt-.93)-3.6*(1-facing)+noise*.12)
    let rim=edge*(.14+.66*Math.max(0,facing)+.15*noise)
    let gleam=Math.max(0,1-15*Math.abs(facing+.47))*Math.min(.38,tilt*.21)
    let bead=Math.min(1,Math.max(0,(slope-.16)*7))
    let sparkle=bead*Math.max(0,1-6*(1-facing)-2.3*Math.abs(z-.57))
    let glimmer=.42*Math.max(0,1.13-9*(1-facing)-1.6*Math.abs(z-.49))
    let reflect=Math.max(0,spec*.62+rim*.79+.41*gleam+sparkle*.88+glimmer)
    let tone=31+5*noise+23*facing*Math.min(tilt,1)
    let j=i*4
    rgba[j]=207+thickness*23+tone+130*reflect
    rgba[j+1]=38-thickness*26+tone*.4+12*thickness+219*reflect
    rgba[j+2]=26-thickness*13+tone*.36+23*thickness+227*reflect
    rgba[j+3]=Math.min(1,(z-.045)/(.047+slope*.42))*(142+94*thickness+18*Math.min(1,tilt)+190*reflect)
   }
  }
  cache=airborne?null:{e:a.e,f:a.f,b:a.b,c:a.c,w,h,depth,ox,oy,px,stride}
  pool.putImageData(image,0,0,0,0,w,h)
  // Bilinear filtering samples one texel beyond a moving crop.
  pool.clearRect(w,0,2,h+2);pool.clearRect(0,h,w+2,2)
  c.drawImage(pool.canvas,0,0,w,h,ox/px,oy/px,w/px,h/px)
 }
 function draw(){
  if(!drops.length)return
  surface(false)
  for(let p of drops){
   if(p.z||(!p.seed&&!p.foam))continue
   let x=p.x,y=p.y,s=p.grain
   if(p.seed){
    c.save();c.translate(x,y);c.rotate(p.turn);c.scale(s,s)
    c.fillStyle='#651006a9';c.beginPath();c.ellipse(-.7,.4,3.5,1.9,0,0,7);c.fill()
    c.fillStyle='#d18a36';c.beginPath();c.ellipse(0,0,2.85,1.44,0,0,7);c.fill()
    c.fillStyle='#ffdf89';c.beginPath();c.ellipse(.7,-.54,1.44,.55,0,0,7);c.fill()
    c.restore()
   }
   if(p.foam){
    for(let i=0;i<p.foam;i++){
     let r=(2.4-.77*i)*s,u=x+Math.sin(p.turn+i*.6)*10,v=y+Math.cos(p.turn+i*.44)*9
     c.fillStyle='#73190f55';c.beginPath();c.arc(u,v,r,0,7);c.fill()
     c.strokeStyle='#ffd9ad66';c.lineWidth=.66;c.stroke()
     c.fillStyle='#fff4dce0';c.beginPath();c.arc(u+.43*r,v-.46*r,r*.36,0,7);c.fill()
    }
   }
  }
 }
 function front(){
  if(busy>0)surface(true)
 }
 // Borrowed by the pulp pass between draw() and front().
 return {reset,emit,push,pull,hit,step,draw,front,film:()=>cache}
}

;
// Short strawberry fibres share shear only between neighbouring lobes.
// Released material is simulated in tabletop space, not in berry coordinates.
function strawberryPulp(state,rice,Juice){
 const {rand,clamp,dist,PI,layer}=strawberryTools
 const {c}=state
 const pieces=[],links=[],textures=[],field=layer(1,1)
 const span=84
 let busy=0,prevCover,dirty=true,raster,depth,red,green,blue,veil,ox,oy,w,h,lastFilm
 function prepare(photo){
  for(let i=0;i<48;i++){
   const tex=layer(span,span),angle=2.4*i,r=rand(27,94)
   const x=1300+Math.cos(angle)*r,y=701+Math.sin(angle)*r
   tex.drawImage(photo,x-43,y-43,86,86,0,0,span,span)
   const colour=tex.getImageData(0,0,span,span).data
   // The same small pigment map follows fibres both in the mash and in the juice.
   const pigment=new Float32Array(64*64)
   for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    let k=((x+10)+(y+10)*span)*4
    pigment[y*64+x]=.13+colour[k+1]/118+colour[k+2]/189
   }
   textures.push({colour,pigment})
  }
 }
 function reset(){
  pieces.length=links.length=0;busy=0;dirty=true;prevCover=state.cover;lastFilm=null
 }
 function wakeFor(time){busy=Math.max(busy,time);dirty=true}
 function fill(b,pigment){
  let weight=0
  b.slip=rand(-1,1);b.relaxed=0;b.drainWeight=0
  function place(u,v,core){
   const r=core?rand(13,20):rand(15,26)
   // Stable shapes travel with each piece, even when it folds into another.
   const f={b,u,v,x:b.x+.85*u,y:b.y+.94*v,vx:0,vy:0,r,base:r,core,angle:rand(-PI,PI),
    oval:rand(.62,.92),roll:rand(-1,1),spin:0,wear:0,exposed:0,
    texture:textures[Math.floor(rand(0,textures.length))],weight:r*r,
    fold:rand(.12,.39),seed:!core&&Math.random()<.23}
   // Sample the berry once. Each little strand keeps its own orientation
   // and shear history as the original lobe breaks down.
   f.strands=[];f.swipeX=0;f.swipeY=0
   let turn=f.angle+f.roll*8
   for(let i=0;i<7;i++){
    turn+=2.4
    let jitter=Math.sin(turn*13+i*8),radius=Math.sqrt((i+.4)/7)
    f.strands.push({u:Math.cos(turn)*radius,v:Math.sin(turn)*radius,
     a:turn*1.38,slip:.27*jitter,dx:0,dy:0})
   }
   b.loose.push(f);pieces.push(f);weight+=f.weight
  }
  for(let i=-89;i<97;i+=17)for(let j=-88;j<91;j+=17){
   let x=i+rand(-5,5),y=j+rand(-5,5)
   if(pigment(b,x,y)&&pigment(b,x*1.01,y*1.07))place(x,y,false)
  }
  for(let i=-73;i<=76;i+=14)place(i,rand(-5,5),true)
  for(let f of b.loose){
   f.weight/=weight
   let near=b.loose.filter(g=>g!==f&&dist(g.u-f.u,g.v-f.v)<26)
   if(!near.length)continue
   let g=near[Math.floor(rand(0,near.length))]
   if(links.some(link=>link.a===g&&link.b===f))continue
   links.push({a:f,b:g,rest:dist(f.x-g.x,f.y-g.y)+rand(2,6),reach:rand(18,39),flex:rand(-.19,.19)})
  }
 }
 function expose(b){
  // Release lateral pressure as the last supporting caps give way.
  // This impulse is spent once. The slumped fruit has no rest shape.
  const load=Math.max(0,b.spent-.23)/.77
  const collapse=Math.max(0,load-b.relaxed)
  b.relaxed=load
  for(let f of b.loose){
   if(collapse>0&&f.exposed>.2){
    let roll=collapse*(.4+.6*f.exposed)
    f.vx+=roll*((429-b.x)*1.55+f.v*1.18*b.slip+44*f.roll)
    f.vy+=roll*(f.v*2.1+f.u*1.38+111*b.slip+55*f.roll)
    f.spin+=f.roll*roll*3
    wakeFor(1.14)
   }
   if(f.exposed===1)continue
   let cost=b.stress[(108+f.u|0)+(108+f.v|0)*216]
   let lift=b.spent>=.99?1:clamp((b.edge+19-cost)/18)*b.open
   if(lift<=f.exposed)continue
   let jump=lift-f.exposed
   f.exposed=lift
   // Fruit close to the opened slit moves first. No juice or pulp is
   // created by moving a finger across a previously emptied position.
   let force=jump*(f.core?14:rand(28,109))
   let t=Math.atan2(f.v-b.ay,f.u-b.ax)+.4*f.roll
   f.vx+=force*Math.cos(t);f.vy+=force*Math.sin(t)
   f.spin+=f.roll*jump*2
   wakeFor(.97)
  }
 }
 function at(x,y){
  for(let i=pieces.length-1;i>=0;i--){
   const f=pieces[i],r=f.r*.94+1
   if(f.exposed>.22&&(x-f.x)**2+(y-f.y)**2<r*r)return f.b
  }
 }
 function work(x,y,dx,dy,amount){
  let d=dist(dx,dy),any=false
  for(const f of pieces){
   if(f.exposed<.18)continue
   let u=f.x-x,v=f.y-y,l=Math.sqrt(u*u+v*v)+.01
   let k=1-l/(f.r+56)
   if(k<=0)continue
   any=true
   let touch=k*f.exposed
   let worn=Math.min(1-f.wear,(amount*.77+d*.0048)*touch)
   f.wear+=worn
   f.r=f.base*(1-.26*f.wear)
   const b=f.b
   let m=.205*worn*f.weight
   if(m>b.drainWeight){b.drainWeight=m;b.pigment=f.texture.pigment}
   b.drip+=m;b.mx+=m*f.x;b.my+=m*f.y
   if(d>0){
    // The leading edge travels with the finger. The thin part of the
    // smear trails it and relaxes without restoring the torn fibres.
    const pull=1-Math.exp(-touch*d*.045)
    f.swipeX+=(dx/d-f.swipeX)*pull;f.swipeY+=(dy/d-f.swipeY)*pull
    for(let s of f.strands){
     let slip=touch*(s.slip-.075-.12*(s.u*dx+s.v*dy)/d)
     let u=s.dx+dx*slip,v=s.dy+dy*slip
     let t=Math.min(1,.85*f.r/(Math.sqrt(u*u+v*v)+.01))
     s.dx=u*t;s.dy=v*t
    }
   }
   const shift=touch*(.92-.19*state.cover)
   const spread=(amount*285+d*1.25)*touch/l
   f.x+=dx*shift;f.y+=dy*shift
   f.vx+=dx*shift*3.1+u*spread;f.vy+=dy*shift*3.1+v*spread
   f.spin+=touch*(dx-dy)*f.roll*.108
   if(b.drip>=.016)drain(b)
  }
  if(any&&d)Juice.pull(x,y,dx,dy)
  if(any)wakeFor(1.18)
  return any
 }
 function drain(b){
  if(!b.drip)return
  let x=b.mx/b.drip,y=b.my/b.drip
  Juice.emit(x,y,b.drip,rand(-PI,PI),false,b.pigment)
  rice.wet(x,y,19+110*Math.sqrt(b.drip))
  b.paid+=b.drip;b.drip=b.mx=b.my=b.drainWeight=0
 }
 function relax(dt){
  // Distribute pressure over the actual pile. No force points back to
  // the two original centres. Fibre bonds stretch, then irreversibly tear.
  for(let link of links){
   let {a,b}=link
   if(link.broken||a.exposed<.4||b.exposed<.4)continue
   let u=b.x-a.x,v=b.y-a.y,l=Math.sqrt(u*u+v*v)+.01
   let strain=l-link.rest
   if(strain<=0)continue
   if(strain>link.reach*(1-.27*(a.wear+b.wear))){link.broken=true;continue}
   let p=dt*strain*34/l
   a.vx+=u*p;a.vy+=v*p;b.vx-=u*p;b.vy-=v*p
  }
  for(let i=0;i<pieces.length;i++){
   let f=pieces[i]
   if(f.exposed<.33)continue
   for(let j=0;j<i;j++){
    let g=pieces[j],u=f.x-g.x,v=f.y-g.y
    if(g.exposed<.33||Math.abs(u)>41||Math.abs(v)>41)continue
    let d2=u*u+v*v
    if(d2>1560)continue
    let l=Math.sqrt(d2)+.01,r=(f.r+g.r)*(.43-.085*state.cover)
    let push=dt*143*Math.max(0,r-l)/l
    let damp=dt*1.8*(1-d2/1560)
    let dx=u*push+(g.vx-f.vx)*damp,dy=v*push+(g.vy-f.vy)*damp
    f.vx+=dx;g.vx-=dx;f.vy+=dy;g.vy-=dy
   }
  }
 }
 function step(dt){
  if(!pieces.length){prevCover=state.cover;return false}
  if(state.cover!==prevCover){
   let unload=Math.max(0,prevCover-state.cover)
   for(let f of pieces)if(f.exposed>.33){
    f.vy+=unload*clamp(f.y/34,-1,1)*(90+36*f.roll)
    f.vx+=unload*((f.x-427)*.27+31*f.roll)
   }
   prevCover=state.cover;wakeFor(1)
  }
  if(busy<=0)return false
  busy-=dt;dirty=true
  let n=Math.ceil(dt*50),h=dt/n,decay=Math.exp(-h*7.8)
  for(let i=0;i<n;i++){
   relax(h)
   for(let f of pieces){
    if(f.exposed<.01)continue
    f.swipeX*=1-h*3.9;f.swipeY*=1-h*3.9
    f.x+=h*f.vx;f.y+=h*f.vy;f.angle+=h*f.spin
    f.vx*=decay;f.vy*=decay;f.spin*=decay
    if(state.cover>0&&rice.open(clamp(f.x,234,613),clamp(f.y,-76,64))<.5){
     const margin=f.r*.5
     let blend=1-Math.exp(-h*state.cover*24)
     f.x+=(clamp(f.x,219+margin,637-margin)-f.x)*blend
     f.y+=(clamp(f.y,-93+margin,81-margin)-f.y)*blend
    }
   }
  }
  return busy>0
 }
 // Move pigment from the thick centre into torn fibres and the thin
 // film between them. Photo detail stays in each fibre's local frame.
 function crush(f){
  return 1-Math.exp(-.09-.11*f.b.spent-2.97*f.wear)
 }
 function shade(film){
  lastFilm=film
  dirty=false
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity
  for(let f of pieces){
   if(f.exposed<.01)continue
   minX=Math.min(minX,f.x);maxX=Math.max(maxX,f.x)
   minY=Math.min(minY,f.y);maxY=Math.max(maxY,f.y)
  }
  const {W,H,scale,detail}=state.view
  let halfX=H/(2*scale),halfY=W/(2*scale)
  ox=Math.max(Math.floor(minX-60),Math.floor(342-halfX-40))
  oy=Math.max(Math.floor(minY-60),Math.floor(-3-halfY-40))
  w=Math.min(Math.ceil(maxX+60),Math.ceil(342+halfX+40))-ox
  h=Math.min(Math.ceil(maxY+60),Math.ceil(-3+halfY+40))-oy
  if(w<=0||h<=0)return
  // Keep the crop origin in tabletop units. Only sample spacing changes
  // while under load, so the film and the strands stay registered.
  w=Math.ceil(w*detail);h=Math.ceil(h*detail)
  if(!raster||raster.width<w+2||raster.height<h+2){
   field.canvas.width=Math.ceil((w+2)/128)*128;field.canvas.height=Math.ceil((h+2)/128)*128
   raster=field.createImageData(field.canvas.width,field.canvas.height)
   const size=raster.width*raster.height
   depth=new Float32Array(size);red=new Float32Array(size);green=new Float32Array(size);blue=new Float32Array(size);veil=new Float32Array(size)
  }
  const stride=raster.width,area=stride*(h+1)
  for(const data of [depth,red,green,blue,veil])data.fill(0,0,area)
  const rgba=raster.data
  rgba.fill(0,0,area*4)
  function flesh(f,cx,cy,angle,rx,ry,lift,shred){
   const T=f.texture.colour,cs=Math.cos(angle),sn=Math.sin(angle)
   const maxX=1.22*Math.sqrt((rx*cs)**2+(ry*sn)**2),maxY=1.22*Math.sqrt((ry*cs)**2+(rx*sn)**2)
   const ax=Math.max(1,cx-maxX|0),bx=Math.min(w-1,cx+maxX|0)
   const ay=Math.max(1,cy-maxY|0),by=Math.min(h-1,cy+maxY|0)
   const ux=cs/rx,uy=sn/rx,vx=-sn/ry,vy=cs/ry
   // Sample a small area of the source lobe on a torn strand. This keeps
   // the scale of the seeds and mottling consistent through the tear.
   const tx=shred?42+shred.u*22:42,ty=shred?42+shred.v*23:42
   const sx=shred?12:33,sy=shred?8:30
   const arch=f.fold*f.roll,fold=f.fold
   for(let y=ay;y<=by;y++){
    let u=(ax-cx)*ux+(y-cy)*uy,v=(ax-cx)*vx+(y-cy)*vy
    for(let x=ax,k=stride*y+x;x<=bx;x++,k++,u+=ux,v+=vx){
     let t=v+u*u*arch,q=1-u*u-t*t*(1+u*fold)
     if(q<=0)continue
     let a=(tx+u*sx)|0,b=(ty+t*sy)|0,j=(a+b*span)*4
     let grain=(T[j]+T[j+1]-226)/166
     if(shred)veil[k]+=lift*q*.11
     let z=Math.max(0,q+grain*.13)
     z=z*z*lift*(.62+T[j]*.002)
     depth[k]+=z
     red[k]+=z*(T[j]+(f.core?17:0))
     green[k]+=z*(T[j+1]+(f.core?20:0))
     blue[k]+=z*(T[j+2]+(f.core?10:0))
    }
   }
  }
  for(let f of pieces){
   if(f.exposed<.01)continue
   const cx=(f.x-ox)*detail,cy=(f.y-oy)*detail,t=crush(f),r=f.base*detail
   const mass=f.exposed*f.exposed
   // Soft transition between intact flesh, pulp and the strained juice.
   const size=r*(1-.65*t)
   flesh(f,cx,cy,f.angle,size,size*f.oval,mass*(1-.86*t))
   const cs=Math.cos(f.angle),sn=Math.sin(f.angle)
   const spread=r*(.51+.59*t)
   const a=r*(.5-.212*t),lift=mass*t*(1-.41*t)
   for(let s of f.strands){
    let u=s.u*spread,v=s.v*spread*f.oval
    let x=cx+u*cs-v*sn+s.dx*t*detail,y=cy+v*cs+u*sn+s.dy*t*detail
    // Thin out the tips that slip past the dense part of the smear.
    const fade=clamp(1.5-((x-cx)**2+(y-cy)**2)/(r*r)*.63,.12,1)
    const rr=a*(1+s.slip)
    flesh(f,x,y,f.angle+s.a,rr,rr*(.5+s.slip*.41)*(.67+.33*fade),lift*fade,s)
   }
   // Broken cells form a thin layer of puree between the strands.
   const px=f.swipeX,py=f.swipeY,swipe=Math.sqrt(px*px+py*py)
   const x0=cx-px*r*.38,y0=cy-py*r*.38
   const radius=r*(1.04+.18*t)
   const width=radius*(1+.49*swipe),narrow=1-.14*swipe
   // Inverse stretch along the stroke, then sample in the fruit's frame.
   const shear=(narrow/(1+.49*swipe)-1)/(swipe*swipe||1)
   const along=shear*(px*cs+py*sn),across=shear*(py*cs-px*sn)
   const rx=radius*narrow,ry=rx*(1-.17*f.fold-.063*f.roll)
   const ux=(cs+px*along)/rx,uy=(sn+py*along)/rx
   const vx=(-sn+px*across)/ry,vy=(cs+py*across)/ry
   const alpha=mass*t*.28/(1+.23*swipe),tissue=f.texture.pigment
   const start=Math.max(1,Math.ceil(y0-width)),end=Math.min(h-1,Math.floor(y0+width))
   for(let y=start;y<=end;y++){
    const reach=Math.sqrt(width*width-(y-y0)*(y-y0))
    const left=Math.max(1,Math.ceil(x0-reach)),right=Math.min(w-1,x0+reach|0)
    let u=(left-x0)*ux+(y-y0)*uy,v=(left-x0)*vx+(y-y0)*vy
    for(let x=left,k=y*stride+x;x<=right;x++,k++,u+=ux,v+=vx){
     let d=1-u*u-v*v
     if(d<=0)continue
     const fibre=tissue[((32+v*31|0)<<6)+(32+u*31|0)]
     veil[k]+=alpha*d*d*(.30+.9*fibre)
    }
   }
  }
  for(let y=1;y<h;y++){
   const row=film?Math.round((y/detail+oy)*film.px-film.oy):-1
   const wet=row>=0&&row<film.h
   for(let x=1,k=stride*y+1;x<w;x++,k++){
    const core=depth[k],thin=veil[k],z=core+thin
    if(z<.008)continue
    const col=wet?Math.round((x/detail+ox)*film.px-film.ox):-1
    const juice=wet&&col>=0&&col<film.w?film.depth[row*film.stride+col]:0
    const soak=juice/(juice+.28),fine=thin/z
    const dx=(depth[k-1]-depth[k+1]+.34*(veil[k-1]-veil[k+1]))*detail
    const dy=(depth[k-stride]-depth[k+stride]+.34*(veil[k-stride]-veil[k+stride]))*detail
    const slope=Math.sqrt(dx*dx+dy*dy)+.0001
    const light=(dx-dy)*.707/slope
    const glint=Math.max(0,1-Math.abs(slope-.225)*4.4-2.5*(1-light))
    const rim=clamp(1-Math.abs(z-.062)/.068)*Math.max(0,light)*(1-.95*soak)
    const spec=glint*glint*(92+45*soak)+rim*30
    const lum=(.91+.108*light*Math.min(1,slope*9)+.044*Math.min(1,core))/z
    const tint=.05+.12*soak,ratio=(1-tint)*lum
    const colour=tint+(1-tint)*fine
    let i=k*4
    rgba[i]=red[k]*ratio+202*colour+spec
    rgba[i+1]=green[k]*ratio*.91+27*colour+spec
    rgba[i+2]=blue[k]*ratio*.91+23*colour+spec
    const volume=z-.008
    rgba[i+3]=255*volume/(volume+.023+fine*.084)*(1-.24*fine*soak)
   }
  }
  field.putImageData(raster,0,0,0,0,w+1,h+1)
 }
 function draw(){
  if(!pieces.length)return
  const film=Juice.film()
  if(dirty||lastFilm!==film)shade(film)
  for(let l of links){
   let {a,b}=l
   if(l.broken||a.exposed<.52||b.exposed<.52)continue
   let dx=b.x-a.x,dy=b.y-a.y,len=dist(dx,dy)
   if(len<(a.r+b.r)*.57)continue
   let cx=(a.x+b.x)*.5+dy*l.flex,cy=(a.y+b.y)*.5-dx*l.flex
   let width=Math.min(a.r,b.r)*.41*(1-(len-l.rest)/l.reach)*(1-Math.max(crush(a),crush(b)))
   if(width<.55)continue
   c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo(cx,cy,b.x,b.y)
   c.strokeStyle='#b62b1caf';c.lineWidth=width;c.stroke()
   c.strokeStyle='#ffb69570';c.lineWidth=width*.24;c.stroke()
   if(width>2.2){
    c.beginPath();c.moveTo(a.x,a.y)
    c.quadraticCurveTo(cx+dy*.13,cy-dx*.13,b.x,b.y)
    c.strokeStyle='#ffc4a775';c.lineWidth=.7;c.stroke()
   }
  }
  const {detail}=state.view
  if(w>0&&h>0)c.drawImage(field.canvas,0,0,w,h,ox,oy,w/detail,h/detail)
  for(const f of pieces){
   if(!f.seed||f.exposed<.55)continue
   c.save();c.translate(f.x,f.y);c.rotate(f.angle)
   c.fillStyle='#7e160d';c.beginPath();c.ellipse(0,0,3.2,1.65,0,0,7);c.fill()
   c.fillStyle='#efaa56';c.beginPath();c.ellipse(.5,-.42,2.52,1.25,0,0,7);c.fill()
   c.fillStyle='#ffebbd';c.beginPath();c.ellipse(1,-.82,1.22,.54,0,0,7);c.fill()
   c.restore()
  }
 }
 return {prepare,reset,fill,expose,work,drain,step,draw,at,pieces,links,resize:()=>{dirty=true}}
}

;
// Each berry has its own load, projected surface and seam. The same alpha
// map serves rendering and hit testing, including a partly peeled shell.
function strawberryFruit(state,rice,Juice,Pulp,{sugarBreak,sugarPinch,burstSound,pressSound,dragSound},onBurst){
 const {rand,clamp,dist,PI,layer}=strawberryTools
 const {c,hands}=state
 const S=216,R=S/2,D=300,M=D/2
 const shards=[],fruit=[]
 // A small first opening leaves the shoulders intact. Later, larger
 // plates give up more of the remaining surface, never the whole coat.
 const erosion=[0,.075,.158,.253,.357,.475,.598,.728,.858,1]
 const portions=strawberryPortions
 const stages=portions.length
 // Pressure controls how far the fissure opens after initial contact.
 const holdRate=1.4
 const smooth=v=>{v=clamp(v);return v*v*(3-2*v)}
 const lookup=(x,y)=>((x+R)|0)+S*((y+R)|0)
 const pigment=(b,x,y)=>Math.abs(x)<R-1&&Math.abs(y)<R-1&&b.img[4*lookup(x,y)+3]>90
 function berry(x){
  const skin=layer(D,D),src=layer(S,S),fx=layer(S,S)
  src.drawImage(state.bare.canvas,x-R,197-R,S,S,0,0,S,S)
  const pixels=src.getImageData(0,0,S,S),img=pixels.data
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){
   let u=x+i-R,v=j-R,k=(i+j*S)*4
   // Resolve the overlap at the tip of the lower berry.
   const edge=438-.0105*v*v-.18*Math.max(0,Math.abs(v)-31)
   if(x<400){
    if(u<241||u>edge||u>405&&Math.abs(v)>57)img[k+3]=0
    if(u>=241&&u<262&&Math.abs(v+1)<10){
     img[k+3]*=smooth((u-251+Math.abs(v+1)*.93)*.1)
    }
   }else{
    if(u<Math.max(417,edge-1)){
     if(u>=417&&Math.abs(v)<53&&u>=417+.006*v*v+7*Math.max(0,1-Math.abs(v)*.06)){
      const sample=(441-x+R+S*j)*4
      for(let m=0;m<3;m++)img[k+m]=img[sample+m]*clamp((u-412)/29,.43,1)
     }else img[k+3]=0
    }
   }
  }
  src.putImageData(pixels,0,0)
  const b={x,y:-3,skin,src,fx,img,buffer:skin.createImageData(D,D),depth:0,velocity:0,px:0,py:0,dirty:true,
   lines:[],plates:[],cracked:false,pending:null,broken:false,open:0,spent:0,loose:[],stress:new Float32Array(S*S),
   hits:0,edge:0,cool:0,nextJet:1,paid:0,drip:0,mx:0,my:0}
  return b
 }
 function reset(){
  Pulp.reset();shards.length=0
  fruit.splice(0,2,berry(336),berry(520))
  for(let b of fruit)render(b)
 }
 function skinAt(x,y){
  for(let b of fruit){
   let i=Math.floor(x-b.x+M),j=Math.floor(y-b.y+M)
   if(i>=0&&i<D&&j>=0&&j<D&&b.buffer.data[(i+j*D)*4+3]>64)return b
  }
 }
 function chipAt(x,y){return shards.find(s=>s.r>8&&dist(x-s.x,y-s.y)<s.r)}
 function vein(b,u,v,t,len,w,split){
  let pts=[[u,v]],a=t
  for(let j=0;j<len;j++){
   let h=rand(4,11)
   a+=rand(-.35,.35);a+=(t-a)*.24
   u+=Math.cos(a)*h;v+=Math.sin(a)*h
   pts.push([u,v])
   if(split&&j>1&&j<len-2&&Math.random()<.25){
    const branch=vein(b,u,v,a+rand(.42,1.18)*(Math.random()<.5?1:-1),Math.ceil(rand(2,6)),w*.55,false)
    branch.age=-.22*j/len
   }
  }
  const line={pts,w,age:0}
  b.lines.push(line)
  return line
 }
 // Rank only the remaining sugar by distance to the loaded crease.
 // A jagged, elongated patch follows its direction. Previously exposed
 // flesh stays exposed and distant pieces cannot dissolve on their own.
 function yieldPatch(b,x,y,dir){
  const dx=x-b.x,dy=y-b.y,cs=Math.cos(dir),sn=Math.sin(dir)
  const wave=rand(0,6.28),phase=rand(0,6.28)
  const bins=new Uint32Array(600)
  let remaining=0
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){
   const k=i+S*j
   if(b.hits&&b.stress[k]<=b.edge)continue
   const u=i-R-dx,v=j-R-dy
   const across=u*sn-v*cs,along=u*cs+v*sn
   const ridge=across+3.8*Math.sin(.19*along+wave)+2.2*Math.sin(.35*u+.24*v)
   const reach=b.hits?.55:.29
   const cost=Math.sqrt(ridge*ridge+along*along*reach*reach)
     +2.8*Math.sin(.21*u+phase)*Math.cos(.28*v)+rand(-1.5,1.5)
   const resistance=clamp(cost,.3,598)
   b.stress[k]=b.edge+resistance
   if(b.img[4*k+3]>64){bins[resistance|0]++;remaining++}
  }
  let amount=remaining*(erosion[b.hits+1]-erosion[b.hits])/(1-erosion[b.hits])
  let width=0
  while(amount>0&&width<bins.length)amount-=bins[width++]
  b.oldEdge=b.edge;b.nextEdge=b.edge+width
 }
 // At the second pressure threshold the plates lever up around the dent.
 // These fine splinters can come away without puncturing the fruit.
 function buckle(b,x,y,dir){
  b.etching=true
  for(let side of [-1,1]){
   const a=dir+side*rand(.53,1.4)
   vein(b,x-b.x,y-b.y,a,Math.floor(rand(4,8)),rand(.5,.88),true)
   chip(x,y,a,rand(3.5,8),rand(72,135))
  }
  b.spring=.15
  sugarPinch(x,y)
 }
 // The brittle film breaks along the traced branches. Adjacent faces
 // pivot around their far edges while the flesh underneath stays seated.
 function fracture(b,u,v,dir,n){
  let spokes=[]
  for(let i=0;i<n;i++){
   let t=dir+i*2*PI/n+rand(-.19,.19)
   const line=vein(b,u,v,t,i%3===0?10:Math.floor(rand(5,9)),rand(.61,1.14),true)
   // A short white split is visible on the first frame. The tips and
   // side branches keep propagating even after the finger lifts.
   line.age=.082
   spokes.push(line)
  }
  for(let i=0;i<n;i++){
   let a=spokes[i],z=spokes[(i+1)%n]
   b.plates.push({a,z,n:Math.floor(rand(3,6)),tilt:rand(-.42,1),rise:rand(3.6,8.4)})
  }
 }
 function facets(a,b){
  for(let {a:left,z:right,n,tilt,rise} of b.plates){
   let f=smooth((left.age-.085)/.34)
   if(!f)continue
   const [x,y]=left.pts[0],p=left.pts[n],q=right.pts[n]
   const vx=(p[0]+q[0])*.5-x,vy=(p[1]+q[1])*.5-y
   const r=dist(vx,vy)||1
   const curl=rise*f*(.66+.34*b.depth)
   let tx=x+vx/r*curl,ty=y+vy/r*curl
   const path=new Path2D()
   path.moveTo(tx,ty)
   for(let j=1;j<=n;j++){
    let pt=left.pts[j]
    path.lineTo(pt[0]+(tx-x)*(1-j/n),pt[1]+(ty-y)*(1-j/n))
   }
   path.quadraticCurveTo(x+vx*1.13,y+vy*1.13,...q)
   for(let j=n-1;j>0;j--){
    let pt=right.pts[j]
    path.lineTo(pt[0]+(tx-x)*(1-j/n),pt[1]+(ty-y)*(1-j/n))
   }
   path.closePath()
   const light=a.createLinearGradient(tx,ty,x+vx,y+vy)
   light.addColorStop(0,'#fff9dfbe');light.addColorStop(.1,'#ffefe530')
   light.addColorStop(.52,tilt>.36?'#fff5ec60':'#5e18022d')
   light.addColorStop(1,'#fffafa00')
   a.globalAlpha=f*.8;a.fillStyle=light;a.fill(path)
   a.lineWidth=.7;a.strokeStyle='#ffe5c99d';a.stroke(path)
   a.globalAlpha=f*.78
   a.beginPath();a.moveTo(tx,ty)
   a.lineTo(tx+vx*.43-vy*.14,ty+vy*.43+vx*.14)
   a.lineTo(tx+vx*.22-vy*.16,ty+vy*.22+vx*.16)
   a.fillStyle=tilt>0?'#fffdf7':'#fff7de6b';a.fill()
  }
  a.globalAlpha=1
 }
 function etch(b){
  let a=b.fx
  a.clearRect(0,0,S,S);a.save();a.translate(R,R)
  a.lineJoin='round';a.lineCap='round';facets(a,b)

  for(let l of b.lines){
   if(l.age<=0)continue
   const pts=l.pts,end=clamp(l.age/.31)*(pts.length-1)
   const whole=Math.floor(end)
   a.beginPath()
   for(let j=0;j<=whole;j++)a.lineTo(...pts[j])
   if(whole+1<pts.length){
    const [x,y]=pts[whole],[u,v]=pts[whole+1]
    a.lineTo(x+(u-x)*(end-whole),y+(v-y)*(end-whole))
   }
   a.strokeStyle='#511002ac';a.lineWidth=l.w+1.05;a.stroke()
   a.translate(.55,-.6)
   a.strokeStyle=l.w>1?'#fffcf4e5':'#fff1dacc';a.lineWidth=l.w;a.stroke()
   a.translate(-.55,.6)
  }
  a.restore()
  a.globalCompositeOperation='destination-over';a.drawImage(b.src.canvas,0,0)
  a.globalCompositeOperation='destination-in';a.drawImage(b.src.canvas,0,0)
  a.globalCompositeOperation='source-over'
  b.etched=a.getImageData(0,0,S,S).data
 }
 // A shallow dent changes refraction and the direction of the reflection.
 // The outer silhouette and seeds do not scale with the glass deflection.
 function render(b){
  let {depth:q,px,py,open,spent}=b
  let target=b.buffer.data
  b.dirty=false;target.fill(0)
  if(spent>=.999){b.skin.clearRect(0,0,D,D);return}
  if(b.cracked&&(b.etching||!b.etched||Math.abs(b.depth-b.lastDepth)>.045)){etch(b);b.lastDepth=b.depth}
  let source=b.etched||b.img
  const pressure=q*(1-.18*open)*(1-.19*Math.sin(PI*(b.spring||0)/.15))
  const edge=b.edge
  const cup=pressure*.19
  for(let j=0;j<D;j++){
   let y=j-M,dy=y-py
   if(Math.abs(y)>105)continue
   const dy2=dy*dy
   for(let i=32;i<D-32;i++){
    let x=i-M,dx=x-px,r2=dx*dx+dy2
    let f=r2<2809?1-r2/2809:0,press=f*f*cup
    // Only pixels beneath the fingertip refract through the curved coat.
    let u=x+dx*press+px*.021*pressure*f,v=y+dy*press+py*.021*pressure*f
    if(open){
     let side=(u-b.ax)*b.ty-(v-b.ay)*b.tx
     let move=clamp(side*.16,-1,1)*open*clamp(1-Math.abs(side)/67)*(4+spent*4)
     u-=b.ty*move;v+=b.tx*move
    }
    if(u<=-R||u>=R-1||v<=-R||v>=R-1)continue
    let ix=(u+R)|0,iy=(v+R)|0,k=ix+iy*S,z=k*4
    if(!source[z+3])continue
    let rim=0
    if(open){
     let value=b.stress[k]-edge
     if(value<0)continue
     rim=clamp(1-value*.48)*open
    }
    let h=u+R-ix,l=v+R-iy,n=(i+j*D)*4
    let lum=1,shine=0
    if(f>0&&pressure>.002){
     const facing=(dy-dx)*.036
     let bell=1-Math.abs(f-.83+.20*pressure)*10.1
     lum=1+pressure*(-.39*f*f*f+.19*f*facing+.17*f*(1-f))
     if(bell>0)shine=Math.max(0,facing)*bell*bell*pressure*142
    }
    const w0=(1-h)*(1-l),w1=h*(1-l),w2=(1-h)*l,w3=h*l
    for(let m=0;m<3;m++){
     const a=z+m
     target[n+m]=(source[a]*w0+source[a+4]*w1+source[a+S*4]*w2+source[a+S*4+4]*w3)*lum+shine+rim*102
    }
    target[n+3]=source[z+3]
   }
  }
  b.skin.putImageData(b.buffer,0,0)
 }
 function chip(x,y,t,r,v){
  const path=new Path2D(),n=Math.floor(rand(4,8))
  for(let i=0;i<n;i++){
   let a=PI*2*i/n,d=rand(.48,1)
   path.lineTo(d*Math.cos(a),d*Math.sin(a))
  }
  path.closePath()
  shards.push({x,y,r,path,t,spin:rand(-10,10),v:v*Math.cos(t),w:v*Math.sin(t),age:0,scale:rand(.33,.92)})
 }
 function splinter(s){
  if(!s||s.r<7)return
  let i=shards.indexOf(s)
  if(i<0)return
  shards.splice(i,1)
  for(let j=0;j<4;j++)chip(s.x,s.y,s.t+j*1.57,rand(.24,.49)*s.r,rand(70,210))
  sugarPinch(s.x,s.y,true)
 }
 // Search outward from a soft spot to the nearest surviving sugar ridge.
 // Damage and input use the same already-deformed alpha map.
 function rimAt(b,x,y){
  for(let r=0;r<83;r+=5)for(let a=0;a<6.28;a+=.28){
   let u=x+Math.cos(a)*r,v=y+Math.sin(a)*r
   if(skinAt(u,v)===b)return {x:u,y:v}
   if(r===0)break
  }
 }
 function crack(b,p,point){
  if(!point||b.hits>=stages)return
  const {x,y}=point,u=x-b.x,v=y-b.y
  const dir=b.broken?Math.atan2(v,u)+rand(-.63,.63):(v<0?-1:1)*PI/2+rand(-.61,.61)
  b.pending={x,y,dir,age:0,fanned:false}
  p.trace=0
  const first=!b.cracked
  b.cracked=true;b.etching=true
  fracture(b,u,v,dir,first?5:b.broken&&b.hits<=5?4:3)
  sugarBreak(x,y,first?0:Math.max(1,b.hits))
  if(first&&!fruit.some(other=>other!==b&&other.cracked))onBurst?.()
 }
 function burst(b){
  const first=!b.broken
  const {x,y,dir}=b.pending
  if(first){
   b.broken=true;b.burstAge=0
   b.ax=x-b.x;b.ay=y-b.y;b.tx=Math.cos(dir);b.ty=Math.sin(dir)
   Pulp.fill(b,pigment)
  }
  yieldPatch(b,x,y,dir)
  b.hits++;b.pending=null;b.dirty=true;b.cool=.49
  b.from=b.spent;b.chipAge=0
  for(const other of hands.values())if(other.berry===b){
   other.squeezed=true;other.trace=0;other.load=0
  }
  // Pressure escapes through a few isolated pockets. Between them the
  // same juice stays in the mash and soaks the sheet without a new tear.
  const volume=portions[b.hits-1],spray=b.hits===b.nextJet
  if(spray){
   b.nextJet+=Math.random()<.5?3:4
   rice.burst(x,y,first?1:.59)
  }else rice.wet(x,y,21+volume*220)
  burstSound(x,y,volume,spray)
  Juice.emit(x,y,volume,dir,spray);b.paid+=volume
  const count=first?7:b.hits<6?4:3
  for(let i=0;i<count;i++){
   let a=dir+rand(-1.52,1.52)+(i%3?0:PI)
   chip(x,y,a,i===0?rand(15,24):i%3?rand(2.5,8):rand(8,14),rand(178,611))
  }
 }
 function gripping(p,b){
  return p.grip&&p.grip.hits===b.hits&&dist(p.grip.x-p.x,p.grip.y-p.y)<11
 }
 function start(p,b){
  p.grip=skinAt(p.x,p.y)===b?{x:p.x,y:p.y,hits:b.hits}:null
  p.berry=b;p.kind='berry';p.age=0;p.depth=0;p.load=0;p.trace=0;p.squeezed=false
  p.rub=0;p.turn=false;p.ux=p.uy=0
  p.repress=null
  // One finger owns a given seam. Simultaneous touches on the other
  // berry remain independent, even before the first animation frame.
  if(p.grip&&b.hits<stages&&![...hands.values()].some(q=>q!==p&&q.berry===b)){
   b.px=p.x-b.x;b.py=p.y-b.y
   const t=b.pending
   if(!t||dist(p.x-t.x,p.y-t.y)>48)crack(b,p,p.grip)
   else{
    p.repress=t
    if(!t.fanned){t.fanned=true;buckle(b,t.x,t.y,t.dir)}
   }
  }
  if(b.broken&&!p.grip&&Pulp.at(p.x,p.y)){
   pressSound(p)
   Juice.push(p.x,p.y,0,0,.71)
  }
 }
 function release(p){
  const b=p.berry
  if(!b||p.squeezed)return
  if(b.broken&&p.age<=.18)Pulp.work(p.x,p.y,0,0,.12)
  // A first tap leaves a dry crack. Tapping the same seam again can
  // open that plate without requiring a hold. Cancel never calls release.
  if(p.repress&&p.repress===b.pending&&gripping(p,b)){
   if(b.cool>0)b.pending.queued=true
   else burst(b)
  }
  if(p.age>=.13)return
  b.tap=.13-p.age;b.px=clamp(p.x-b.x,-92,92);b.py=clamp(p.y-b.y,-85,85)
  b.velocity=Math.max(b.velocity,4.6)
 }
 function ease(b,p,dt){
  let x=clamp(p.x-b.x,-90,90),y=clamp(p.y-b.y,-88,88)
  let a=1-Math.exp(-dt*(b.depth<.04?185:17))
  b.px+=(x-b.px)*a;b.py+=(y-b.py)*a
 }
 function move(p,dx,dy){
  const d=dist(dx,dy),x=p.x,y=p.y
  let skin=skinAt(x,y),b=skin||Pulp.at(x,y)
  if(b&&p.berry!==b)start(p,b)
  if(b)p.trace+=d
  if(skin&&!gripping(p,skin))p.grip={x,y,hits:skin.hits}
  const wet=Juice.hit(x,y)
  if(wet)Juice.push(x,y,dx,dy,.25)
  const rubbed=Pulp.work(x,y,dx,dy,0)
  if(b||wet||rubbed)for(let s of shards){
   let k=clamp(1-dist(s.x-x,s.y-y)/(29+s.r))
   if(k>0){s.x+=dx*k*.7;s.y+=dy*k*.7;s.v+=k*dx*4;s.w+=k*dy*4;s.spin+=k*(dx-dy)*.15;s.r*=Math.exp(-k*d*.0059)}
  }
  dragSound(p,dx,dy,rubbed,wet)
 }
 function advance(b,work){
  const t=b.pending
  t.age+=work
  if(!t.fanned&&t.age>=(b.broken?.215:.31)){
   t.fanned=true;buckle(b,t.x,t.y,t.dir)
  }
  if(t.age>=(b.broken?.405:.65))burst(b)
 }
 function drive(p,b,dt){
  p.age+=dt
  const contact=dist(p.x-b.x,p.y-b.y)
  if(contact>134&&Pulp.at(p.x,p.y)!==b)return 0
  const held=p.age*holdRate,pressureStep=dt*holdRate
  p.depth=smooth(.13+held/(b.broken?.50:.68))
  if(!b.broken){
   if(!gripping(p,b)&&skinAt(p.x,p.y)!==b)return 0
   const t=b.pending
   if(!t||dist(p.x-t.x,p.y-t.y)>58)crack(b,p,p)
   if(b.depth>.24)advance(b,pressureStep)
  }else{
   p.load+=dt
   if(p.load<.54)Pulp.work(p.x,p.y,0,0,dt*(p.squeezed?.18:.65)*(1.2-p.load))
   if(b.hits<stages&&b.cool<=0&&(!p.squeezed||p.trace>=86)){
    if(b.pending){
     if(dist(p.x-b.pending.x,p.y-b.pending.y)<87)advance(b,pressureStep)
    }else if(gripping(p,b)||skinAt(p.x,p.y)===b||held>.45&&contact<85){
     crack(b,p,gripping(p,b)?p.grip:rimAt(b,p.x,p.y))
    }
   }
  }
  return contact<136?p.depth:0
 }
 function step(dt){
  let moving=false
  for(let b of fruit){
   let goal=0,live=false
   if(b.spring>0){b.spring=Math.max(0,b.spring-dt);b.dirty=true;moving=true}
   if(b.cool>0){b.cool-=dt;moving=true}
   // The previous plate must finish falling away before changing the
   // erosion map. Keep a completed double tap during this short interval.
   if(b.cool<=0&&b.pending?.queued)burst(b)
   for(let p of hands.values())if(p.berry===b&&p.kind==='berry'){
    // Both fingers can knead and drag. The same coat can only build
    // pressure once per frame, even with fingers on opposite shoulders.
    if(goal>0){p.age+=dt;continue}
    let q=drive(p,b,dt)
    if(q>goal){goal=q;ease(b,p,dt)}
    const pressing=b.pending&&dist(p.x-b.pending.x,p.y-b.pending.y)<87
    if(q>0&&(p.age<.69||!b.broken||p.load<.6||pressing))live=true
   }
   if(b.etching){
    for(let l of b.lines)l.age+=dt
    b.dirty=true;moving=true
   }
   if(b.tap>0){
    b.tap=Math.max(0,b.tap-dt);goal=Math.max(goal,.43*b.tap/.13);moving=true
   }
   if(b.broken){
    b.chipAge+=dt
    if(b.chipAge<.51){
     const amount=smooth(b.chipAge/.44)
     if(b.hits===1)b.open=amount
     b.spent=amount===1?erosion[b.hits]:b.from+(erosion[b.hits]-b.from)*amount
     b.edge=b.oldEdge+(b.nextEdge-b.oldEdge)*amount
     Pulp.expose(b)
     b.dirty=true;moving=true
    }
    if(!live)Pulp.drain(b)
   }
   if(goal!==b.depth||Math.abs(b.velocity)>.003){
    const n=Math.ceil(dt/.012),h=dt/n
    for(let i=0;i<n;i++){
     b.velocity+=((goal-b.depth)*590-38*b.velocity)*h
     b.depth=clamp(b.depth+h*b.velocity)
    }
    if(Math.abs(b.depth-goal)<.002&&Math.abs(b.velocity)<.04){b.depth=goal;b.velocity=0}
    b.dirty=true;moving=true
   }
   if(live){b.dirty=true;moving=true}
   if(b.dirty&&b.spent<1)render(b)
   else if(b.spent===1&&b.dirty){b.buffer.data.fill(0);b.dirty=false}
   if(b.etching&&b.lines.every(l=>l.age>.44))b.etching=false
  }
  if(Pulp.step(dt))moving=true
  for(let s of shards){
   if(s.age>1.4&&Math.abs(s.v)+Math.abs(s.w)<.73&&(!state.cover||Math.abs(s.y)<79||rice.open(s.x,clamp(s.y,-74,61))>=.3))continue
   s.age+=dt
   let drag=Math.exp(-dt*6.1)
   s.x+=s.v*dt;s.y+=s.w*dt;s.t+=s.spin*dt
   if(state.cover&&Math.abs(s.y)>78&&rice.open(s.x,clamp(s.y,-74,61))<.3)s.w-=s.y*dt*22*state.cover
   s.v*=drag;s.w*=drag;s.spin*=drag;moving=true
  }
  return moving
 }
 function draw(){
  Pulp.draw()
  for(let i=fruit.length-1;i>=0;i--){
   let b=fruit[i]
   if(b.spent===1)continue
   c.drawImage(b.skin.canvas,b.x-M,b.y-M)
  }
  for(let s of shards){
   if(s.r<1.1)continue
   const r=s.r
   c.save();c.globalAlpha*=1-.51*clamp(s.age*1.2);c.translate(s.x,s.y);c.rotate(s.t);c.scale(r,r*s.scale)
   const g=c.createLinearGradient(-.7,-.8,.5,.7)
   g.addColorStop(0,'#fffcecbd');g.addColorStop(.3,'#ffeedc25');g.addColorStop(.63,'#ffba8e48');g.addColorStop(.78,'#fff7db7a');g.addColorStop(1,'#fff6df1e')
   c.fillStyle=g;c.fill(s.path)
   c.lineWidth=.92/r;c.strokeStyle='#fff1d7c9';c.stroke(s.path)
   c.clip(s.path);c.fillStyle='#ffffffb5'
   c.beginPath();c.moveTo(-.8,-.6);c.lineTo(.56,-.48);c.lineTo(-.44,-.33);c.fill()
   c.restore()
  }
 }
 return {stages,prepare:Pulp.prepare,reset,start,release,move,step,draw,skinAt,fleshAt:Pulp.at,chipAt,splinter,fruit,pieces:Pulp.pieces,shards}
}

;
// Distances a,b,u follow the grain of the original skewer. They survive each
// split so that the painted fibres and the two sides of a break stay matched.
function strawberryWood(state,Fruit,Juice,{play,vary,pick}){
 const {rand,clamp,dist,PI,layer}=strawberryTools
 const {c,hands}=state
 const base=34, tip=586, mid=-3.5, pad=34
 let texture,soaked,edges,parts,loads,splinters
 function makeTexture(){
  const g=layer(tip+4,pad*2)
  g.drawImage(state.bare.canvas,base,200-pad,232-base,pad*2,base,0,232-base,pad*2)
  // Carry the photographed bamboo grain up both berries. Taper the buried end.
  g.save()
  g.translate(0,pad)
  g.beginPath()
  g.moveTo(232,-12.5);g.lineTo(552,-12.5);g.quadraticCurveTo(572,-9,tip,mid)
  g.quadraticCurveTo(570,1,552,5);g.lineTo(232,5);g.closePath();g.clip()
  g.drawImage(state.bare.canvas,178,186,54,21,232,-14,tip-232,21)
  for(let n=0;n<95;n++){
   const x=rand(232,tip), y=rand(-12,5)
   g.strokeStyle=n%3?'#77310b21':'#fff2b73a';g.lineWidth=rand(.24,.87)
   g.beginPath();g.moveTo(x,y);g.lineTo(x+rand(8,94),y+rand(-.6,.6));g.stroke()
  }
  // Wet wood is darker and catches thin, discontinuous red stains.
  const stain=g.createLinearGradient(232,0,tip,0)
  for(let i=0;i<=12;i++)stain.addColorStop(i/12,'rgba(181,43,7,'+(i?rand(.06,.33):0)+')')
  g.fillStyle=stain;g.fillRect(232,-14,tip-232,21)
  for(let n=0;n<44;n++){
   g.fillStyle=n%4?'#b4140954':'#fff2caa8'
   g.beginPath();g.ellipse(rand(260,tip),rand(-12,5),rand(.6,4),rand(.25,1),0,0,2*PI);g.fill()
  }
  g.restore()
  // Reuse the silhouette for precise picking, including both strips of the loop.
  const alpha=g.getImageData(0,0,tip+1,pad*2).data
  edges=Array.from({length:tip+1},(_,x)=>{
   let bands=[],on=false
   for(let y=-pad;y<pad;y++){
    const ink=alpha[4*((pad+y)*(tip+1)+x)+3]>65
    if(ink!==on){bands.push(y);on=ink}
   }
   return bands
  })
  texture=g.canvas
  // Stains follow the original bamboo grain, including the handle loop.
  const wet=layer(tip+4,pad*2)
  wet.drawImage(texture,0,0)
  wet.globalCompositeOperation='source-atop'
  wet.fillStyle='#a31c098a';wet.fillRect(0,0,tip+4,pad*2)
  for(let n=0;n<430;n++){
   const x=rand(base,tip),y=pad+rand(-14,8)
   wet.fillStyle=n%4?'#a710094d':'#fff6dd7d'
   wet.beginPath();wet.ellipse(x,y,rand(.5,6),rand(.3,1.6),rand(-.28,.28),0,2*PI);wet.fill()
  }
  soaked=wet.canvas
 }
 function reset(){
  if(!texture)makeTexture()
  parts=[{a:base,b:tip,x:(base+tip)/2,y:0,t:0,v:0,w:0,spin:0,left:null,right:null,wet:0}]
  loads=[];splinters=[]
 }
 function at(s,u,h=0){
  const d=u-(s.a+s.b)*.5,cs=Math.cos(s.t),sn=Math.sin(s.t)
  return {x:s.x+d*cs-h*sn,y:s.y+d*sn+h*cs}
 }
 function hit(x,y){
  let best=null,min=Infinity
  for(const s of parts){
   const dx=x-s.x,dy=y-s.y,cs=Math.cos(s.t),sn=Math.sin(s.t)
   const a=dx*cs+dy*sn+(s.a+s.b)*.5,b=dy*cs-dx*sn
   const u=clamp(a,s.a,s.b),bands=edges[Math.round(u)]
   // A narrow tolerance around exposed shaft sections helps aim through juice.
   const tol=u>=241?5:10
   for(let i=0;i<bands.length;i+=2){
    let v=clamp(b,bands[i],bands[i+1]),d=dist(a-u,b-v)
    if(d<=tol&&d<min){min=d;best={s,u,v,d,exposed:d<2&&onTop(s)}}
   }
  }
  return best
 }
 function press(p,h){
  if(!h||loads.some(z=>Math.abs(z.u-h.u)<22))return
  const q={u:h.u,v:h.v,dy:0,age:0,wait:rand(.076,.105),side:Math.random()<.5?-1:1,strain:0,t:h.s.t}
  loads.push(q);p.load=q;p.woodRun=0
 }
 function move(p,dx,dy){
  if(p.load){
   const q=p.load,bend=dy*Math.cos(q.t)-dx*Math.sin(q.t)
   q.dy=clamp(q.dy+bend,-9,9)
   q.strain=clamp(q.strain+Math.abs(bend)/19)
  }
  p.woodRun=(p.woodRun||0)+dist(dx,dy)
  if(p.woodRun>40&&!p.load){
   const h=hit(p.x,p.y)
   if(h&&!Fruit.skinAt(p.x,p.y)&&!Fruit.fleshAt(p.x,p.y))press(p,h)
  }
  stir(p.x,p.y,dx,dy)
 }
 function release(p){p.load=null}
 function onTop(s){return s.wet>0&&s.b-s.a<=115&&!anchored(s)}
 function anchored(s){
  // A still-whole berry grips the wood. A loose end can recoil freely.
  for(let u=s.a+6;u<s.b;u+=25){
   const {x,y}=at(s,u,mid)
   if(Fruit.skinAt(x,y))return true
  }
  return false
 }
 function inJam(x,y){return Fruit.fleshAt(x,y)||Juice.hit(x,y)}
 function stain(s,x,y,amount,u){
  if((s.wet>=1&&u===undefined)||!inJam(x,y))return
  s.wet=Math.min(1,s.wet+amount)
  if(u!==undefined){
   s.lo=Math.max(s.a-4,Math.min(s.lo??s.b,u-38))
   s.hi=Math.min(s.b+4,Math.max(s.hi??s.a,u+38))
  }
 }
 // Transfer the finger's stroke through the mash to nearby broken pieces.
 // Applying the force off-centre pivots a stick around its centre of mass.
 function stir(x,y,dx,dy){
  const length=dist(dx,dy)
  if(!length)return
  for(const s of parts){
   if(!(s.left||s.right)||loads.some(q=>q.u>=s.a&&q.u<=s.b))continue
   const cs=Math.cos(s.t),sn=Math.sin(s.t),half=(s.b-s.a)*.5
   const along=clamp((x-s.x)*cs+(y-s.y)*sn,-half,half)
   const u=along+s.a+half,bands=edges[Math.round(u)]
   const across=(y-s.y)*cs-(x-s.x)*sn
   let gap=Infinity
   for(let i=0;i<bands.length;i+=2)
    gap=Math.min(gap,Math.abs(across-clamp(across,bands[i],bands[i+1])))
   const k=clamp(1-dist((x-s.x)*cs+(y-s.y)*sn-along,gap)/38)
   if(!k)continue
   const p=at(s,u,mid)
   stain(s,p.x,p.y,k*length*.024,u)
   if(anchored(s))continue
   const pull=k*clamp(63/half,.24,.93)
   s.x+=pull*dx*.68;s.y+=pull*dy*.68
   s.v+=pull*dx*1.85;s.w+=pull*dy*1.85
   const turn=pull*(dy*cs-dx*sn)*along/(half*half+340)
   s.t+=turn*.66;s.spin+=turn*1.8
  }
  for(const z of splinters){
   const f=clamp(1-dist(z.x-x,z.y-y)/46)
   if(!f)continue
   z.x+=f*dx*.68;z.y+=f*dy*.68
   z.v+=f*dx*2.2;z.w+=f*dy*2.2;z.spin+=f*(dy-dx)*.09
   stain(z,z.x,z.y,f*length*.036)
  }
 }
 function debris(s,u,crushed){
  const bands=edges[Math.round(u)]
  for(let j=0;j<bands.length;j+=2){
   const n=crushed?10:4
   for(let i=0;i<n;i++){
    const {x,y}=at(s,u,rand(bands[j],bands[j+1]))
    const r=crushed?rand(4,9):rand(2,6)
    splinters.push({x,y,v:rand(-140,140),w:rand(-176,176),t:s.t+rand(-.42,.42),spin:rand(-8,8),r,width:rand(.55,crushed?2.8:1.4),wet:s.wet||0,top:i%3!==1})
   }
  }
 }
 function moisture(s,u,x,y){
  const contact=inJam(x,y)?.78:0
  return Math.max(contact,u>=s.lo&&u<=s.hi?s.wet:0)
 }
 // Let loose fibres lead or overlap the shear. The two ends of a short
 // splinter shed fewer chips. A soaked break still sounds like wood.
 function fractureSound(s,q,u,x,y){
  const len=s.b-s.a,wet=moisture(s,u,x,y)
  const leverage=clamp(2*Math.min(u-s.a,s.b-u)/len)
  const load=.29*leverage+.71*q.strain
  const gain=(.86+.14*load)*(1-wet*.19)
  const pitch=vary(.91,1.04)*(1-wet*.11)
  const long=len>=115,crumb=len<22
  const style=pick('splinterPattern',5)
  const offset=[.008,.023,.04,.002,.056][style]*vary(.82,1.17)
  const spread=long?1:crumb?.52:.79
  if(long){
   play('woodCore',x,(.27+.1*load)*gain,.93*pitch,offset*.5,y)
  }
  if(!crumb){
   play('woodSplit',x,(long?.51:.41)*gain,(long?.76:.86)*pitch,offset,y)
  }
  if(!crumb||style%2===0){
   play('woodFibre',x,(crumb?.23:long?.45:.37)*gain,(long?.84:.97)*pitch,
        offset<.015?vary(.013,.038):0,y)
  }
  let t=crumb?0:vary(.055,.111)*spread
  const count=2+Math.floor(vary(0,long?1.64+load:1.45))
  for(let i=0;i<count;i++){
   const tick=i>0&&(crumb||(style+i)%3===0)
   const g=(crumb?.34:.31)*gain*Math.pow(.68,i)*(1-wet*.25)
   play(tick?'woodTick':'woodCrumb',x,g,pitch*vary(.78,1.12),t,y+vary(-21,21))
   t+=crumb?vary(.032,.074):vary(.025,.063)*spread
  }
 }
 function split(s,q){
  const len=s.b-s.a,crushed=len<22
  const u=crushed?(s.a+s.b)/2:clamp(Math.round(q.u),s.a+8,s.b-8)
  const {x,y}=at(s,u,q.v)
  fractureSound(s,q,u,x,y)
  debris(s,u,crushed)
  if(crushed){parts.splice(parts.indexOf(s),1);return}
  const cut=Array.from({length:pad*2+1},(_,i)=>i%2?rand(-1,2):rand(-4,4))
  const halves=[-1,1].map(dir=>{
   const a=dir<0?s.a:u,b=dir<0?u:s.b,center=at(s,(a+b)/2)
   const piece={a,b,...center,t:s.t,left:dir<0?s.left:cut,right:dir<0?cut:s.right,wet:0}
   if(s.lo<b&&s.hi>a){
    piece.wet=s.wet;piece.lo=Math.max(s.lo,a-4);piece.hi=Math.min(s.hi,b+4)
   }
   // Opposed impulses separate the fracture faces. Long sections rotate less.
   const speed=anchored(piece)?.37:1,axis=dir*rand(48,86)*speed,cross=dir*q.side*rand(74,131)*speed
   piece.v=axis*Math.cos(s.t)-cross*Math.sin(s.t)
   piece.w=axis*Math.sin(s.t)+cross*Math.cos(s.t)+q.dy*speed*3
   piece.spin=rand(.85,2.35)*q.side*dir*speed*clamp(98/(b-a),.28,1.85)
   return piece
  })
  parts.splice(parts.indexOf(s),1,...halves)
 }
 function step(dt){
  let moving=loads.length>0
  for(let i=loads.length-1;i>=0;i--){
   const q=loads[i];q.age+=dt
   const s=parts.find(s=>s.a<=q.u&&q.u<=s.b)
   if(q.age<q.wait){
    if(!q.bent&&s&&q.age>.012&&s.b-s.a>=115){
     const {x,y}=at(s,q.u,q.v)
     const dry=1-.45*moisture(s,q.u,x,y)
     play('woodBend',x,dry*vary(.12,.21)*(1+.32*q.strain),vary(.76,.94),0,y)
     q.bent=true
    }
    continue
   }
   if(s)split(s,q)
   loads.splice(i,1)
   for(const p of hands.values())if(p.load===q)p.load=null
  }
  for(const list of [parts,splinters])for(const s of list){
   if(Math.abs(s.v)+Math.abs(s.w)+Math.abs(s.spin)<.6)continue
   moving=true
   const friction=(list===parts?6.2:8)+s.wet*3,decay=Math.exp(-dt*friction),step=(1-decay)/friction
   s.x+=s.v*step;s.y+=s.w*step;s.t+=s.spin*step
   s.v*=decay;s.w*=decay;s.spin*=decay
   if(list===parts)stain(s,s.x,s.y,dt*1.35,(s.a+s.b)*.5)
   else stain(s,s.x,s.y,dt*1.35)
  }
  return moving
 }
 function drawPart(s){
  const q=loads.find(q=>q.u>=s.a&&q.u<=s.b)
  c.save()
  c.translate(s.x,s.y);c.rotate(s.t);c.translate(-(s.a+s.b)*.5,0)
  // Matched jagged cuts leave fine tapered strips on both fracture faces.
  if(s.left||s.right){
   c.beginPath()
   for(let j=0;j<=pad*2;j++)c.lineTo(s.a+(s.left?s.left[j]:0),j-pad)
   for(let j=pad*2;j>=0;j--)c.lineTo(s.b+(s.right?s.right[j]:0),j-pad)
   c.closePath();c.clip()
  }
  const start=s.a-4,end=s.b+4
  function paint(image){
   if(!q){c.drawImage(image,start,0,end-start,2*pad,start,-pad,end-start,2*pad);return}
   const bend=(q.dy||q.side*5)*Math.sin(clamp(q.age/q.wait)*PI/2)
   // Move short strips by a continuous bend profile only during loading.
   for(let u=start;u<end;u+=4){
    const width=Math.min(4,end-u),z=(u-q.u)/39
    c.drawImage(image,u,0,width,2*pad,u,-pad+bend*Math.exp(-z*z),width,2*pad)
   }
  }
  paint(texture)
  if(s.wet){
   c.save();c.globalAlpha*=s.wet
   c.beginPath();c.rect(s.lo,-pad,s.hi-s.lo,2*pad);c.clip()
   paint(soaked)
   c.restore()
  }
  for(const dir of [-1,1]){
   const cut=dir<0?s.left:s.right
   if(!cut)continue
   const u=dir<0?s.a:s.b, bands=edges[Math.round(u)]
   for(let i=0;i<bands.length;i+=2){
    for(let h=bands[i]+1;h<bands[i+1];h+=2){
     const f=cut[h+pad]
     c.fillStyle=f<0?'#ffffc9a8':'#92470799'
     c.beginPath();c.moveTo(u+f,h);c.lineTo(u+f-dir*(7+f),h+.6);c.lineTo(u+f,h+1.1);c.fill()
    }
   }
  }
  c.restore()
 }
 function drawLayer(front){
  for(const s of parts)if(onTop(s)===front){
   c.save()
   if(front)c.globalAlpha*=1-.28*s.wet
   drawPart(s)
   c.restore()
  }
  for(const z of splinters){
   if(z.top!==front)continue
   c.save();c.translate(z.x,z.y);c.rotate(z.t)
   c.globalAlpha*=1-z.wet*.33
   c.fillStyle=z.wet>.4?'#e99558':z.t>0?'#d8994e':'#f8d490'
   c.beginPath();c.moveTo(-z.r,0);c.lineTo(z.r,-z.width);c.lineTo(.45*z.r,z.width);c.fill()
   c.restore()
  }
 }
 return {reset,hit,press,move,stir,release,cancel:()=>{loads.length=0},step,draw:()=>drawLayer(false),front:()=>drawLayer(true),parts:()=>parts}
}

;
const strawberryTools={
 rand:(a,b)=>a+Math.random()*(b-a),
 clamp:(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),
 dist:Math.hypot, PI:Math.PI,
 layer(w,h,willReadFrequently=true){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  return el.getContext('2d',{willReadFrequently})
 }
}
const strawberryPortions=[.083,.053,.047,.041,.037,.033,.029,.026,.022]

LabPlayer.register('frosted-strawberry',async({canvas,tip,onBurst})=>{
 const {clamp,dist}=strawberryTools
 const c=canvas.getContext('2d'),hands=new Map(),view={}
 const state={c,hands,view,wrapped:true,cover:1}
 const sound=strawberryAudio(state),{play,dragSound}=sound
 const rice=strawberryPaper(state,sound)
 const Juice=strawberryJuice(state,rice)
 const Pulp=strawberryPulp(state,rice,Juice)
 const Fruit=strawberryFruit(state,rice,Juice,Pulp,sound,onBurst)
 const Wood=strawberryWood(state,Fruit,Juice,sound)
 const {bare,wrap,photo}=await loadStrawberryImages()
 state.bare=bare;state.wrap=wrap
 Fruit.prepare(photo)
 const budget=LabPlayer.renderBudget()
 let pulse=0,prev=0,frame=0,disposed=false
 function reset(){
  hands.clear();sound.stop()
  Fruit.reset();rice.reset();Wood.reset();Juice.reset()
  pulse=1
  tip('轻点裂糖壳 · 再点或按住捏开果肉')
  wake()
 }
 function buffer(){
  const {W,H,scale}=view,d=budget.density(devicePixelRatio,2.5)
  // The liquid and fibre layers are rasterized before the screen canvas.
  // Follow the same budget there without changing the touch transform.
  view.detail=budget.scale
  canvas.width=W*d;canvas.height=H*d
  c.setTransform(d,0,0,d,0,0);c.translate(W/2,H/2)
  c.rotate(-Math.PI/2);c.scale(scale,scale);c.translate(-342,3)
  Pulp.resize()
 }
 function resize(){
  const {width:W,height:H,left,top}=canvas.getBoundingClientRect()
  const scale=Math.max(.25,Math.min(W/300,(H-(H<520?28:Math.min(259,H*.31)))/624,1.85))
  Object.assign(view,{W,H,left,top,scale})
  buffer();wake()
 }
 function position(e){
  const {W,H,left,top,scale}=view
  const u=(e.clientX-left-W/2)/scale,v=(e.clientY-top-H/2)/scale
  const angle=-Math.PI/2
  return {x:342+u*Math.cos(angle)+v*Math.sin(angle),y:-3+v*Math.cos(angle)-u*Math.sin(angle)}
 }
 function down(id,x,y){
  sound.unlock()
  if(id==='key'){x=342;y=-3}
  const p={x,y,time:0,travel:0,depth:0}
  hands.set(id,p);touch(p)
  if(!p.kind){hands.delete(id);return false}
  wake()
  return true
 }
 function touch(p){
  const {x,y}=p,fruit=Fruit.skinAt(x,y)||Fruit.fleshAt(x,y),wood=Wood.hit(x,y)
  if(fruit&&!(wood?.exposed&&!Fruit.skinAt(x,y)))Fruit.start(p,fruit)
  else if(wood){p.kind='wood';Wood.press(p,wood)}
  else if(rice.hit(x,y)){
   p.kind='paper'
   if(Juice.hit(x,y)){Juice.push(x,y,0,0,.65);play('beads',x,.23,.98,0,y)}
  }
  else if(Fruit.chipAt(x,y)){p.kind='shard';Fruit.splinter(Fruit.chipAt(x,y))}
  else if(Juice.hit(x,y)){p.kind='juice';Juice.push(x,y,0,0,.88);play('beads',x,.33,1,0,y)}
  if(p.kind!=='wood')rice.press(p)
 }
 function move(id,x,y){
  const p=hands.get(id)
  if(!p)return
  const dx=x-p.x,dy=y-p.y,d=dist(dx,dy)
  if(!d)return
  const n=Math.min(64,Math.ceil(d/9))
  for(let j=0;j<n;j++){
   p.x+=dx/n;p.y+=dy/n;p.travel+=d/n
   if(p.kind==='wood'){Wood.move(p,dx/n,dy/n);continue}
   Wood.stir(p.x,p.y,dx/n,dy/n)
   rice.drag(p,dx/n,dy/n)
   if(p.kind==='paper'){
    const wet=Juice.hit(p.x,p.y),pulp=Pulp.work(p.x,p.y,dx/n,dy/n,0)
    dragSound(p,dx/n,dy/n,pulp,wet)
    if(wet)Juice.push(p.x,p.y,dx/n,dy/n,.17)
   }else Fruit.move(p,dx/n,dy/n)
  }
  wake()
 }
 function up(id,interrupted){
  const p=hands.get(id)
  if(p?.kind==='wood')Wood.release(p)
  if(p?.kind==='berry'&&!interrupted)Fruit.release(p)
  hands.delete(id);wake()
 }
 function cancel(){
  hands.clear();Wood.cancel();sound.stop();wake()
 }
 function setUnwrapped(bare){
  if(state.wrapped===!bare)return
  state.wrapped=!bare
  sound.setWrapped(state.wrapped)
  wake()
 }
 function evolve(dt){
  let moving=false
  if(state.cover!==+state.wrapped){state.cover=clamp(state.cover+(state.wrapped?1:-1)*dt*2.45);moving=true}
  pulse=Math.max(0,pulse-dt*4)
  for(let p of hands.values())p.time+=dt
  if(Fruit.step(dt))moving=true
  if(Wood.step(dt))moving=true
  if(Juice.step(dt))moving=true
  if(rice.update(dt))moving=true
  return moving||pulse>0
 }
 function draw(){
  c.save();c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height);c.restore()
  c.save();c.translate(340,0);c.scale(1-.04*pulse,1-.04*pulse);c.translate(-340,0)
  Juice.draw()
  Wood.draw()
  Fruit.draw()
  Wood.front()
  Juice.front()
  rice.draw(c)
  c.restore()
 }
 function tick(now){
  frame=0
  const elapsed=now-prev
  prev=now
  if(budget.sample(elapsed))buffer()
  const moving=evolve(clamp(elapsed/1000,.003,.058))
  if(!moving&&budget.rest())buffer()
  draw()
  if(moving)frame=requestAnimationFrame(tick)
 }
 function wake(){
  if(disposed||frame||!view.scale)return
  prev=performance.now()
  frame=requestAnimationFrame(tick)
 }
 function dispose(){
  disposed=true
  cancelAnimationFrame(frame)
  hands.clear();sound.dispose()
 }
 return {down,move,up,cancel,reset,resize,position,setUnwrapped,dispose,
  setMuted:sound.setMuted,prepareAudio:sound.prepareAudio,resumeAudio:sound.unlock,warmAudio:false}
})
