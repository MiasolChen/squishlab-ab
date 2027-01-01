const LIVE_STEMS=[],FOLEY_TAKES=webSounds.rub
;
const [filmSrc,claySrc]=["assets/46e55a545467480c.webp"]
;
// The listening deck and touch demo share the same 48 kHz stems, gain
// staging, envelope curves and filters. They differ only in cue timing.
const Mixer=(()=>{
const rate=48000,fps=60
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
// Separate trims for live kneading. The deck's gel, sand and water buses
// also serve the opening and wax cues and must keep their original levels.
const rubControls=[
 ['rubGrain','碎粒细响',-30,9,.5,-8,'dB'],
 ['rubPaste','黏沙摩擦',-30,9,.5,-4,'dB'],
 ['rubFold','折叠压合',-30,9,.5,0,'dB'],
 ['rubBubble','流心气泡',-30,9,.5,-3,'dB'],
 ['rubDensity','颗粒密度',25,160,1,100,'%'],
 ['rubWidth','声场宽度',0,100,1,90,'%'],
 ['rubPan','声像跟随',0,100,1,68,'%']
]
function rubSettings(src){
 const values={naturalRub:src.naturalRub!==false}
 for(const [key,,min,max,,def] of rubControls){
  values[key]=Number.isFinite(src[key])?clamp(src[key],min,max):def
 }
 return values
}
const controls=[
 // section, key, name, lower, upper, step, default, unit, small note
 ['hard','shell','起裂',-36,6,.1,0,'dB'],
 ['hard','cascade','连续碎裂',-36,9,.1,0,'dB'],
 ['hard','spacing','连裂间隔',60,135,1,100,'%'],
 ['hard','hit','首爆低频',-36,9,.1,0,'dB'],
 ['hard','hitHold','低频延音',0,320,1,180,'ms'],
 ['hard','wax','蜡片掰碎',-36,9,.1,0,'dB'],
 ['hard','damp','蜡片低通',300,16500,10,8200,'Hz'],
 ['gelPanel','gel','胶泥压合',-36,9,.1,0,'dB'],
 ['gelPanel','hold','压合时长',80,650,1,420,'ms'],
 ['gelPanel','peel','黏连撕开',-36,9,.1,0,'dB'],
 ['gelPanel','detach','松脱回弹',-36,9,.1,0,'dB'],
 ['gelPanel','body','胶质中频',-12,9,.1,0,'dB','1.2 kHz'],
 ['gelPanel','clay','底泥摩擦',-36,9,.1,0,'dB'],
 ['gelPanel','low','低架',-18,6,.1,-5,'dB','330 Hz'],
 ['moist','sand','细沙增益',-36,9,.1,0,'dB'],
 ['moist','cut','细沙高通',400,16500,10,3200,'Hz'],
 ['moist','bag','袋膜摩擦',-36,9,.1,0,'dB'],
 ['water','waterMix','整体水感',0,100,1,55,'%'],
 ['water','liquid','按压水声',-42,3,.1,-14,'dB'],
 ['water','rubWater','揉动水声',-42,6,.1,-14,'dB'],
 ['water','drops','水声次数',1,6,1,2,'次'],
 ['water','tail','松手水尾',0,300,1,105,'ms'],
 ['timing','first','首爆',-100,100,1,0,'ms'],
 ['timing','second','第二下',-100,100,1,0,'ms'],
 ['timing','waxTime','蜡片断裂',-60,60,1,0,'ms']
]
const isGain=k=>['clay','liquid','rubWater','sand','shell','cascade','hit','wax','bag','gel','peel','detach'].includes(k)
// A 24-bit stereo stem is unpacked only once. Changing a control renders
// from its original samples, never from the previous mix.
function unpack(track){
 const data=atob(track.data)
 const buffer=new AudioBuffer({length:data.length/6,numberOfChannels:2,sampleRate:rate})
 for(let ch=0;ch<2;ch++){
  const out=buffer.getChannelData(ch)
  for(let i=0,k=3*ch;i<out.length;i++,k+=6){
   out[i]=((data.charCodeAt(k)<<8|data.charCodeAt(k+1)<<16|data.charCodeAt(k+2)<<24)>>8)/8388608
  }
 }
 const {data:_,...meta}=track
 return {...meta,buffer}
}
// Follow the finger with a fresh pressure window on every fold. The
// windows share a single continuous recording. Taking the larger weight
// prevents summed gain spikes and preserves the texture between folds.
function pressureCurve(presses,duration,hold){
 const n=Math.ceil(duration*1000),curve=new Float32Array(n+1)
 const attack=Math.min(38,hold*.22)
 for(const frame of presses){
  const start=Math.round(frame*1000/fps)
  for(let ms=0;ms<hold&&start+ms<n;ms++){
   const onset=Math.min(1,ms/attack)
   const fall=Math.max(0,(ms/hold-.30)/.70)
   const weight=onset*(.5+.5*Math.cos(Math.PI*fall))
   curve[start+ms]=Math.max(curve[start+ms],weight)
  }
 }
 const fade=Math.min(55,n/3)
 for(let j=0;j<fade;j++)curve[n-j]*=.5-.5*Math.cos(Math.PI*j/fade)
 return curve
}

function setup(context,output,p){
 const buses={}
 const wet=p.waterMix/100
 const fluid=(wet/.65)**1.8
 function input(track,time,tailLimit=Infinity){
  const {name:stem,group,start,buffer,presses,hitScales}=track
  const name=channel(stem)
  if(!buses[name]){
   const bus=context.createGain();buses[name]=bus
   const gain=controls.find(c=>c[1]===name)
   bus.gain.value=!isGain(name)?1:p[name]===gain[3]?0:10**(p[name]/20)
   if(['liquid','rubWater','tail'].includes(name))bus.gain.value*=fluid
   if(name==='rubWater')bus.gain.value*=10**(-1.5*clamp((wet-.75)/.25,0,1)/20)
   let end=bus
   function eq(type,freq,gain=0,q=-3.0103){
    const f=context.createBiquadFilter()
    f.type=type;f.frequency.value=freq;f.gain.value=gain;f.Q.value=q
    end.connect(f);end=f
   }
   function rolloff(type,hz){
    // Fourth-order Butterworth. Web Audio's HP/LP Q values are in dB.
    for(const q of [.5411961,1.306563])eq(type,hz,0,20*Math.log10(q))
   }
   if(['gel','peel','detach','clay','liquid','rubWater','tail'].includes(name))eq('lowshelf',330,p.low)
   if(['gel','peel','detach'].includes(name))eq('peaking',1200,p.body,.82)
   if(name==='clay')eq('highshelf',4200,-4)
   if(name==='sand'){
    eq('lowshelf',3600,6)
    if(p.cutOn)rolloff('highpass',p.cut)
   }
   if(name==='wax'&&p.dampOn)rolloff('lowpass',p.damp)
   end.connect(output)
  }
  let dest=buses[name]
  if(hitScales){
   // Only the dry body receives this envelope. At 0 ms both original
   // impact layers play alone. The longest release ends before finger lift.
   const env=context.createGain(),level=hitScales[p.pattern]
   const release=Float32Array.from({length:71},(_,i)=>level*(1+Math.cos(Math.PI*i/70))*.5)
   env.gain.setValueAtTime(level,time)
   env.gain.setValueCurveAtTime(release,time+p.hitHold/1000,Math.min(70,p.hitHold*2)/1000)
   env.connect(dest);dest=env
  }
  if(presses){
   const env=context.createGain()
   env.gain.setValueCurveAtTime(pressureCurve(presses,buffer.duration,p.hold),time,buffer.duration)
   env.connect(dest);dest=env
  }
  if(name==='clay'&&group!=='wax'){
   const blend=context.createGain()
   blend.gain.value=stem==='dry'?Math.cos(wet*Math.PI/2):Math.sin(wet*Math.PI/2)
   blend.connect(dest);dest=blend
  }
  if(name==='tail'){
   // The shared wash begins before lift. Start decay at the actual
   // release frame and follow the press offset even when it is negative.
   const lift=time+(Number(group)/fps-start/rate)
   const env=context.createGain(),stop=Math.min(lift+p.tail/1000,tailLimit)
   env.gain.setValueAtTime(1,lift)
   env.gain.linearRampToValueAtTime(0,stop)
   env.connect(dest);dest=env
  }
  return dest
 }
 return input
}
const channel=stem=>stem==='dry'?'clay':stem==='sustain'?'gel':stem
function active(tr,p){
 return (tr.pattern===undefined||tr.pattern===p.pattern)&&(!tr.rank||tr.rank<=p.drops)&&
        (!tr.hitScales||p.hitHold>0)&&(tr.name!=='tail'||p.tail>0)
}
function liveSettings(src){
 const values={...rubSettings(src),pattern:Number.isInteger(src.pattern)?clamp(src.pattern,0,5):5}
 for(const [section,key,,min,max,,def] of controls){
  // Offsets in the deck correct against a fixed recording. Live cues
  // are driven directly by the finger, so they have no timeline offset.
  if(section==='timing')continue
  values[key]=Number.isFinite(src[key])?clamp(src[key],min,max):def
 }
 for(const id of ['cutOn','dampOn'])values[id]=src[id]!==false
 return values
}
return {controls,rubControls,rubSettings,isGain,unpack,setup,channel,active,liveSettings}
})()

;
// Both profiles share the same physical surface and gesture recordings.
// Detail and sheen are material weights. Audio trims are in dB.
const eggModes = {
  wrapped: {
    physics: {sealed:true, reach:.121},
    visual: {film:true, detail:.32, sheen:.60, haze:.085},
    audio: {bag:true, presence:-3.5, texture:-2, release:0}
  },
  bare: {
    physics: {sealed:false, reach:.185},
    visual: {film:false, detail:1, sheen:1.18, haze:0},
    audio: {bag:false, presence:1.5, texture:1.5, release:1.6}
  }
}

// Keep all egg material on its original surface. Only the film expands
// beyond it. A stroke must never peel off a separate trail of particles.
function eggPouch(gather){
 const wrap=moltenWrap(eggModes)
 function guideChip(c){
  if(!wrap.squeeze)return
  c.x+=(limit(c.x,.127,.873)-c.x)*wrap.squeeze
  c.y+=(limit(c.y,.189,.811)-c.y)*wrap.squeeze
 }
 function step(dt){
  if(!wrap.squeeze)return
  const moved=gatherDough(wrap.squeeze)
  const {travel,x}=gatherAtSeal(wrap.squeeze)
  gather(wrap.fit===1?0:travel*16.67/dt,x)
  if(moved)softSurface()
  if(travel)updateFillingTextures()
 }
 return {wrap,guideChip,step}
}

;
const moltenFilm={
  // The free corners unfold ahead of the centre. Keep the full sheet
  // visible beyond the old square while the folds approach the pulp.
  envelope:`
    float slack=1.-filmAmount;
    float tent=4.*slack*filmAmount;
    vec2 biasFold=vec2(.08+uv.y*.18,.32-.14*uv.x);
    vec2 waveFold=sin(uv.yx*vec2(11.,9.)+slack*vec2(4.,-3.)+seed);
    filmUV=.5+(filmUV-.5)/(1.+slack*vec2(.37,.30)+tent*(biasFold*.22+.034*waveFold));
    filmUV+=tent*(.008*waveFold+.017*crumple*outward-.014*load*outward);
    float lay=clamp(.49-.31*uv.y+.16*uv.x+.17*max(wall.x,wall.y)+.052*crumple,.18,.82);
    float contactFilm=smoothstep(lay-.38,lay+.39,filmAmount);
    contactFilm=mix(filmAmount,contactFilm,.7);
  `,
  aperture:'mix(max(edge.x,edge.y),outer,smoothstep(.85,1.,filmAmount))',
}
// The shader writes straight RGBA. Premultiply once at output for Safari.
let gl, program, sprayLocations, viewX=1, viewY=1
const textures = []
let maskBrush
async function initGraphics(canvas, shading = {}) {
 const movingFilm=materialMotion||suspended?.wrap
 // A packed core releases no free liquid in either packaging mode. Its
 // zero-filled depth texture needs no updates or neighbouring samples.
 const dry=pouchProfiles.wrapped.physics.solidCore&&pouchProfiles.bare.physics.solidCore
 gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true})
 if(!gl)throw Error('此浏览器未启用 WebGL 2，请换用支持它的浏览器')
 gl.enable(gl.BLEND)
 gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ZERO,gl.ONE,gl.ZERO)
 layerCache.clear()
 uniformLocations.clear()
 rasterWidth=rasterHeight=0;emptyOutside=false
 program=gl.createProgram()
function attach(type,code){
 const shader=gl.createShader(type)
 gl.shaderSource(shader,code);gl.compileShader(shader)
 gl.attachShader(program,shader);gl.deleteShader(shader)
}
attach(gl.VERTEX_SHADER,`#version 300 es
${suspended?.wrap?'uniform vec2 viewSpan;':''}
out vec2 screenUV;
void main(){vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);vec2 uv=vec2(p.x,1.-p.y);${suspended?.wrap?'uv=.5+(uv-.5)*viewSpan;':''}screenUV=uv;gl_Position=vec4(p*2.-1.,0.,1.);}`)
attach(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
uniform highp sampler2D film,field,liquid,wax,dough,fibers,interfaceMap,yolk;
${suspended?.createBrush||suspended?.mask?'uniform highp sampler2D inclusionMap;':''}
${suspended?.relief?'uniform highp sampler2D reliefMap;':''}
${suspended?.pulp?'uniform highp sampler2D pulpMap;':''}
${suspended?.tear?.pixels?'uniform highp sampler2D tearMap;':''}
${suspended?.pads?'uniform vec4 pads[5];':''}
${suspended?.pose?'uniform vec4 pose['+suspended.pose.length/4+'];':''}
${shellShape?'uniform highp sampler2D contour; uniform vec2 shapeAxis;':''}
uniform bool unwrapped;
${movingFilm?'uniform float filmAmount; uniform vec3 pulls[4],foldView;':''}
uniform float surfaceDetail,oilSheen,filmHaze;
uniform float span;
uniform float shear;
uniform vec3 thumb,rimPressure;
uniform vec4 elastic;
uniform vec2 outlet,grip;
uniform float burst,finish;
uniform vec3 impact;
${shading.spray?'uniform vec4 outlets[3];':''}
${suspended?.tear?.launch?'uniform vec2 jetDirection[3];':''}
uniform float seed;
${suspended?.outside?'uniform vec2 viewSpan; uniform highp sampler2D freeMap;':''}
in vec2 screenUV;
out vec4 frag;
vec2 hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.xx+q.yz)*q.zy);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i).x,hash(i+vec2(1,0)).x,f.x),mix(hash(i+vec2(0,1)).x,hash(i+1.).x,f.x),f.y);
}
float fb(vec2 p){return noise(p)*.57+noise(p*2.23)*.28+noise(p*5.1)*.15;}
vec3 chips(vec2 p){
 vec2 i=floor(p),f=fract(p);
 float a=5.,b=5.,id=0.;
 for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){
 vec2 v=vec2(k,j),h=hash(i+v);
 vec2 d=v+.12+.76*h-f; float r=dot(d,d);
 if(r<a){b=a;a=r;id=h.x;}else b=min(b,r);
 }
 return vec3(sqrt(b)-sqrt(a),id,sqrt(a));
}
void main(){
 vec2 uv=screenUV;
 ${shading.exterior || ''}
 // Resolve material positions before evaluating depth, occlusion and lighting.
 // Stretch along the two contacts, thin the middle and draw in the free sides.
 vec2 along=elastic.xy,side=vec2(-along.y,along.x);
 vec2 rel=uv-.5;
 float freeReach=1.-smoothstep(.395,.49,max(abs(rel.x),abs(rel.y)));
 float heldReach=1.-smoothstep(.34,.423,max(abs(rel.x),abs(rel.y)*1.15));
 float constraint=${movingFilm?'mix(freeReach,heldReach,filmAmount)':'unwrapped?freeReach:heldReach'};
 float strain=(elastic.z+elastic.w*clamp(dot(rel,along)*4.5,-1.,1.))*constraint;
 float neck=exp(-pow(abs(dot(rel,along))/.218,2.));
 vec2 p=uv-along*dot(rel,along)*strain+side*dot(rel,side)*strain*(.47+${shading.neck ?? '.62'}*neck);
 vec4 m=texture(field,p);
 // Smooth the contact ridge where two thumb pads meet.
 vec2 px=1./vec2(textureSize(field,0));
 float press=.50*texture(field,uv).w+.125*(texture(field,uv+px).w+texture(field,uv-px).w+texture(field,uv+vec2(px.x,-px.y)).w+texture(field,uv+vec2(-px.x,px.y)).w);
 ${shading.pressure || ''}
 vec4 fluid=texture(liquid,p);
 float depth=fluid.x;
 vec2 texel=1./vec2(textureSize(liquid,0));
 vec2 slopes=${dry?'vec2(0.)':`.5/texel*vec2(
   texture(liquid,p+vec2(texel.x,0)).x-texture(liquid,p-vec2(texel.x,0)).x,
   texture(liquid,p+vec2(0,texel.y)).x-texture(liquid,p-vec2(0,texel.y)).x)`};
 vec2 flowDir=fluid.yz;
 vec2 deflect=.007*flowDir+.0016*slopes;
 deflect=clamp(deflect,vec2(-.024),vec2(.024));
 vec2 q=m.xy+p+deflect*.35;
 vec4 clayState=texture(dough,p);
 vec2 diff=p-thumb.xy;
 float preload=thumb.z*(1.-burst);
 float bulge=preload*exp(-pow(abs(length(diff)-.22)/.12,2.));
 float co=cos(shear),si=sin(shear);
 vec2 fromHit=mat2(co,-si,si,co)*(p-impact.xy);
 float age=impact.z;
 float radius=length(fromHit*vec2(.84,1.42));
 float wave=exp(-pow(abs(radius-.42*age)/.069,2.))*(1.-age);
 float kick=sin(6.283*age)*exp(-age*4.)*(1.-age);
 q-=(p-impact.xy)*(.24*wave+.35*kick);
 float crumple=fb(p*11.+seed)-.5;
 vec2 filmUV=mix(uv,p,.16)+deflect*.26+clamp(q-p,vec2(-.13),vec2(.13))*.13+vec2(crumple,fb(p*14.)-.5)*(.019+.023*press+.017*burst);

 // The film is pinned at its seal and tensioned by the nearest moving load.
 vec2 stretch=p-grip;
 float filmR=length(stretch);
 float sag=smoothstep(.06,.25,filmR)*(1.-smoothstep(.25,.58,filmR));
 float contact=texture(field,grip).w;
 vec2 foldAxis=normalize(stretch+vec2(.00001));
 float seamPin=1.-smoothstep(.365,.45,max(abs(p.x-.5),1.146*abs(p.y-.5)));
 float pull=sag*contact*seamPin;
 float pleat=fb(vec2(atan(foldAxis.y,foldAxis.x)*11.2,filmR*3.2)+crumple*.61+seed)-.5;
 filmUV+=foldAxis*pull*(.033+.028*pleat);
 // The nearest raised rim pushes on a short section of the seal.
 vec2 wall=abs(uv-.5)*vec2(1.,1.146);
 vec2 outward=wall.x>wall.y?vec2(sign(uv.x-.5),0.):vec2(0.,sign(uv.y-.5));
 vec2 sampleRim=clamp(uv,vec2(.152,.245),vec2(.848,.755));
 float load=smoothstep(.05,.64,texture(dough,sampleRim).g)*burst;
 load*=smoothstep(.30,.435,max(wall.x,wall.y))*(1.-smoothstep(.22,.38,min(wall.x,wall.y)));
 vec2 toRim=uv-rimPressure.xy;
 float brace=unwrapped?0.:rimPressure.z*exp(-dot(toRim,toRim)*56.)*smoothstep(.245,.37,max(wall.x,wall.y));
 filmUV=.5+(filmUV-.5)*vec2(1.062,1.018);
 filmUV-=outward*(load*(.009+.008*wave)+.022*brace);
 filmUV.y=(filmUV.y-.5)*1.146+.5;
 ${shading.envelope || ''}
 vec2 edge=abs(filmUV-.5);
 float plastic=texture(film,filmUV).r;
 float sealed=1.-smoothstep(.39,.437,max(abs(p.x-.5),1.146*abs(p.y-.5)));
 float crease=(1.-smoothstep(.0,.052,abs(pleat-.108)))*smoothstep(-.1,.32,crumple);
 plastic+=pull*(.24*crease+.038*max(0.,pleat))+.09*sealed*wave*crease;
 plastic+=brace*(.23*crease+.17*smoothstep(.36,.43,max(edge.x,edge.y)));
 float bag=1.-smoothstep(.461,.481,max(edge.x,edge.y));
 float grain=hash(gl_FragCoord.xy).x-.5;
 float lump=fb(mix(q,p,.63)*15.+seed)-.5;
 vec2 ds=1.35*texel;
 float pile=clamp((clayState.r*2.+texture(dough,p+ds).r+texture(dough,p-ds).r+texture(dough,p+vec2(ds.x,-ds.y)).r+texture(dough,p+vec2(-ds.x,ds.y)).r)/6.,-.69,.44);
 float a=-1.53+.14*sin(seed);
 mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
 vec2 v=rot*(mix(q,p,.76)-.5)/vec2(.274,.367);
 v.x*=1.-.095*v.y;
 float r=${shellShape?'texture(contour,mix(q,p,.76)).r':'length(v)'}+.011*lump;
 pile*=1.-smoothstep(.76,1.01,r);
 float run=smoothstep(-.095,.125,age+.037-.33*radius);
 float give=burst*run;
 float damage=min(m.z,1.)*give;
 float seam=fromHit.y+.021*sin(31.*fromHit.x+seed)+.031*lump;
 float lipMask=exp(-pow(abs((abs(seam)-.104)/.053),2.))*exp(-pow(abs(fromHit.x/(.313*span)),4.))*give*(1.-smoothstep(.97,1.79,m.z));
 float work=max(clayState.w,3.4*finish);
 float mixed=smoothstep(.08,1.67,work)*give;
 float polished=smoothstep(.21,1.73,work);
 float crushed=smoothstep(.52,.94,damage);
 float rip=fb(mix(q,p,.58)*24.+seed)-.5;
 vec2 grainUV=(p+.48*m.xy+vec2(lump,rip)*.018)*vec2(1.42,1.68)+seed*.237;
 vec3 fibersRGB=texture(fibers,grainUV).rgb;
 float pulp=fibersRGB.g-.821;
 float rough=fb(vec2(fromHit.x*7.,fromHit.y*15.)+seed)-.5;
 damage=clamp(damage*(1.+.91*rough+.26*rip),0.,1.);
 float fiberPatch=smoothstep(.018,.23,damage+.065*pulp)* (1.-smoothstep(.46,.96,damage+.73*pulp));
 // A thin wetting layer overtops the lowest wax edges. The two parts
 // meet on a rounded meniscus instead of two flat planes with a drop shadow.
 vec2 seatUV=p+(.0023*vec2(lump,rip)+deflect*.084);
 vec4 slab=texture(interfaceMap,seatUV);
 float waxBed=slab.g*give*(1.-finish);
 float lift=slab.r+.19*lump+.14*rip+.115*rough;
 float highWax=smoothstep(.11,.535,lift-.092*(1.-slab.g));
 float cuff=4.*waxBed*(1.-waxBed);
 float band=clamp(.83*cuff+.26*(1.-waxBed),0.,1.)*give*(1.-finish);
 float glaze=give*clamp(.75+.2*work+.14*press+.17*rough,0.,1.);
 // Ground wax is suspended in the clay. It shares the colour and normal
 // of the surrounding fold, with no separate facets or raised edges.
 float emulsion=slab.b*give*(1.-polished);
 float ridge=(1.-polished)*smoothstep(.085,.47,damage)*(1.-smoothstep(.48,.98,damage));
 // The intact ellipsoid contributes no silhouette after failure.
 float orig=r/(1.+.055*preload+.052*press);
 float base=sqrt(max(0.,1.-orig*orig));
 vec2 off=mix(.011*vec2(lump,rip)+.003*pulp,.007*vec2(crumple,rough),polished)*give;
 vec2 z=(p-.5)*(1.-kick*.21-wave*.065)+.5+off;
 z-=outward*.032*brace;
 float sm=texture(dough,z).g;
 if(brace>0.)sm*=1.-smoothstep(.439,.456,max(edge.x,edge.y));
 // The collapsing rim follows the initial fracture by a few frames.
 float rimGive=give*smoothstep(-.044,.166,age-.069*radius);
 float coverage=mix(clamp((1.-orig)*6.,-.7,1.),clamp((sm-.047)*6.,-.46,1.),rimGive);
 float fill=smoothstep(-.042-.039*give,.042+.039*give,coverage);
 float body=mix(base,sm,give)*(1.-strain*(.37+neck*.67));
 float shadow=mix(1.-smoothstep(.85,1.18,orig-.1*v.y),smoothstep(.0,.22,texture(dough,z-vec2(.005,.022)).g),give);
 vec2 t=mix(q,p,.56)*vec2(5.,6.)+seed;
 vec3 flake=chips(t+.54*vec2(lump,crumple));
 // Thin wax under tensile stress buckles before it separates.
 float stress=press*(1.-burst);
 float split=max(smoothstep(.036,.32,damage),.22*smoothstep(.29,.45,stress));
 float shard=split*(1.-smoothstep(.39,.84,damage));
 // Long primary fissures race beyond the dent, then separate into plates.
 vec2 origin=fromHit+vec2(.036*tanh(34.*fromHit.y+3.*rough),.013*sin(26.*fromHit.x+seed))+.016*vec2(rip,lump);
 float azimuth=atan(origin.y,origin.x);
 float ray=azimuth*.95493+.21*sin(2.*azimuth+seed)+.072*sin(3.*azimuth-seed)+seed+.104*rip+.22*lump+.13*rough;
 float line=(fract(ray)-.5)*max(.07,radius);
 float opening=smoothstep(.001,.052,age+.027-.126*radius)*smoothstep(.04,.13,burst);
 float tip=opening*(1.-smoothstep(.097,.285,age))*(1.-mixed);
 tip*=smoothstep(.027,.074,length(origin)+.018*lump);
 float firstCrack=(1.-smoothstep(.0006,.0023+.0038*give,abs(line)))*tip;
 float jagged=abs(fract(ray)-.5);
 float fault=(1.-smoothstep(.2,.85,age))*smoothstep(.025,.15,age+.012-radius*.23)*(1.-smoothstep(.008,.033,jagged))*smoothstep(.14,.24,radius)*(1.-smoothstep(.22,.36,radius))*burst*(1.-mixed);
 float crack=.34*fault+(1.-mixed)*split*.086*(1.-smoothstep(.012,.034+.085*damage,flake.x));
 // Freshly exposed material is predominantly torn white clay. Orange comes
 // from the independent seam reservoir and the vent, not a cutout at the thumb.
 float exposed=smoothstep(.74,1.45,m.z+.09*rough)*give;
 vec3 crumb=chips((p+.35*m.xy)*12.+.48*vec2(rip,lump)+seed);
 float island=.21*(1.-mixed)*smoothstep(.64,.78,crumb.y)*smoothstep(.035,.12,crumb.x+.14*rip)*smoothstep(.32,.61,damage);
 exposed*=1.-island*(1.-.75*smoothstep(.81,1.,damage));
 float mixin=smoothstep(.64,1.,damage);
 float marble=fb((p+.34*m.xy)*8.+lump*1.12);
 // Follow distorted material coordinates. Streaks disappear as the same patch is kneaded.
 float ribbon=fb(vec2(q.x+q.y*.28,q.y-.18*q.x)*vec2(13.,49.)+marble*2.+.71*rip);
 float foldZone=smoothstep(.016,.27,work)*(1.-smoothstep(.87,3.7,work));
 // Follow the shearing direction of the tear. The white folds entering
 // the stream and the amber streaks swept into the bed share a coordinate.
 vec2 foldUV=mat2(co,-si,si,co)*(p-outlet+.24*m.xy+.24*deflect);
 float bend=foldUV.y+.033*sin(foldUV.x*26.+seed+1.8*marble)+.034*rip+.062*lump;
 float filigree=fb(vec2(foldUV.x*7.,bend*27.)+seed);
 float tongue=.60*filigree+.23*ribbon+.17*(1.-fluid.a);
 float whiteFold=smoothstep(.43,.645,tongue);
 float creamFold=smoothstep(.47,.60,tongue+.09*rough);
 vec2 plug=texture(yolk,p+give*.006*vec2(rip,lump)).rg;
 float yolkHeight=plug.x*give*(1.-finish);
 float bank=plug.y*smoothstep(.02,.20,yolkHeight);
 float wrap=smoothstep(.17,.98,bank+.29*rip+.12*rough);
 float curds=smoothstep(.028,.162,yolkHeight+.019*rip+.016*lump)*(1.-.93*wrap);
 float deep=smoothstep(.085,.62,depth+.44*yolkHeight);
 float stain=clamp(depth*.94+.72*clayState.b+yolkHeight,0.,1.);
 float wetRim=give*(1.-polished)*smoothstep(.004,.18,stain);
 float lifted=clamp(whiteFold*(1.-.55*deep)+.32*creamFold+.17*cuff+.23*clamp(sm-.48,0.,1.),0.,1.);
 float stretchMark=wetRim*lifted;
 float tint=clayState.b;
 float tintBand=1.-exp(-5.9*tint);
 float swirl=sin(q.y*63.+q.x*27.+marble*7.6+3.05*ribbon);
 float streaks=clamp(tintBand+.56*swirl+1.24*(ribbon-.48),0.,1.);
 float folded=mix(tintBand,streaks*smoothstep(.0,.072,tint),foldZone*.94);
 folded*=(1.-.63*stretchMark)*(1.-.57*wrap);
 float satin=smoothstep(1.08,3.1,work);
 folded=mix(folded,.67,satin*smoothstep(.004,.06,tint)*.91);
 vec3 white=vec3(.928,.926,.895)+lump*.038;
 white-=.024*smoothstep(.68,.78,fb(q*220.));
 vec3 cream=mix(vec3(.94,.22,.035),vec3(.99,.47,.071),marble);
 cream=mix(cream,vec3(1.,.85,.62),smoothstep(.56,.8,marble)*mixin*.73);
 cream=mix(cream,mix(vec3(1.,.46,.091),vec3(1.,.82,.49),marble),mixed*.86);
 vec3 clay=mix(vec3(.985,.948,.862),vec3(1.,.868,.721),.28*marble);
 clay+=.021*ribbon;
 float torn=smoothstep(.13,.41,damage+.12*rip-.12*flake.y);
 vec3 col=mix(white,clay,torn);
 col=mix(col,cream,.06*exposed+.13*crack);
 folded=mix(folded,.68,finish*.95);
 vec3 butter=mix(vec3(1.,.592,.212),vec3(1.,.714,.426),satin);
 col=mix(col,butter,clamp(folded*(1.05+.14*foldZone),0.,1.));
 col=mix(col,mix(fibersRGB,vec3(1.,.883,.73),mixed*.54),fiberPatch*.118*(1.-mixed));
 col*=1.+(.045+.046*polished)*pulp*damage;
 col+=shard*(flake.y-.5)*.014;
 // A thin coating tints the raised folds, thick oil saturates in the seam.
 float liquidFilm=give*(1.-finish)*(unwrapped?1.:sealed);
 float atten=1.-smoothstep(.24,1.96,work);
 float glazeDepth=1.-exp(-depth*(7.1+1.7*fluid.a+.84*rip));
 float pool=liquidFilm*glazeDepth;
 pool*=atten*(1.-.56*stretchMark)*(1.-.19*cuff*highWax)*(1.-.67*wrap);
 vec3 honey=mix(vec3(1.,.604,.186),vec3(1.,.397,.059),glazeDepth);
 honey+=vec3(.016,.105,.06)*(.71*rip+marble-.43+.56*pulp);
 honey=mix(honey,vec3(1.,.704,.371),mixed*.66+.21*creamFold);
 col=mix(col,honey,pool);
 col=mix(col,vec3(1.,.883,.713),(.26-.17*glazeDepth)*stretchMark);
 // Opaque orange folds support a thinner, glossy film of oil. Only
 // the freshly torn face has a fine meal-like texture.
 float grit=fb(90.*(p+.17*m.xy)+seed+vec2(lump,rip)*.51);
 float cut=curds*(1.-.83*glazeDepth)*smoothstep(.21,.77,grit+.36*rip);
 vec3 centre=mix(vec3(1.,.536,.137),vec3(1.,.359,.049),smoothstep(.04,.49,plug.x));
 centre+=vec3(.031,.114,.064)*(.7*lump+.41*rip+.66*(grit-.46));
 centre=mix(centre,vec3(1.,.729,.282),.24*cut+.19*stretchMark);
 col=mix(col,centre,curds*(1.-.22*stretchMark));
 col*=1.-.093*bank*(1.-wrap);
 col*=1.-glaze*(.085-.053*polished)*(1.-.81*wetRim);
 col=mix(col,clay,.046*emulsion);
 col*=1.-.18*crack*(1.-exposed);
 // Kneading smooths the crumb texture but leaves broad folds and pores.
 float h=body*mix(.235,.115-.031*polished,give)+(.00065+.0019*damage)*(1.-.54*polished)*lump;
 h+=.0045*give*polished*(fb((p+.21*m.xy)*10.+seed)-.46);
 h+=.0075*give*clamp(pile,-.26,.37);
 h+=.0045*foldZone*(ribbon-.48);
 ${shading.surface || ''}
 // Both fluids rise under a single skin. Shared normals carry the
 // reflection across the exposed seam instead of outlining the outlet.
 h+=.032*give*(1.-finish)*depth/(1.+.52*depth);
 h+=.068*yolkHeight/(1.+.93*yolkHeight)+.001*cut+.004*bank;
 h+=.004*wetRim*(.54*whiteFold+.31*filigree+.15*ribbon);
 h+=.007*island*(1.-mixin)+ridge*(.0015+.002*rip);
 h+=.018*give*slab.a;
 h+=.0047*band*(.93+.27*rough+.21*lump-.32*mixed);
 h-=.0024*waxBed;
 h+=.006*give*(1.-.27*polished)*sin(13.*p.y+6.*p.x+marble*2.4+crumple*1.72);
 float chipTop=mix(.5,flake.y,smoothstep(.0,.084,flake.x));
 h+=.002*(1.-polished)*split*(chipTop-.5*flake.z)*(1.-exposed)-.005*crack;
 h-=.007*firstCrack;
 h+=.027*wave+.002*(1.-polished)*shard*(chipTop-.31*flake.z)-.007*fault;
 h+=.011*lipMask+.031*bulge-.035*preload*base;
 h-=mix(.126,.082+.026*finish,max(crushed,finish))*press;
 h+=.014*finish*press*(1.-press)*4.;
 h+=.008*crushed*press*(1.-press)*4.;
 h+=give*(1.-.78*polished)*(.003*rough+.0018*marble+.0005*pulp);
 vec2 grad=vec2(dFdx(h)/dFdx(uv.x),dFdy(h)/dFdy(uv.y));
 vec3 n=normalize(vec3(-grad,1.));
 vec3 l=normalize(vec3(-.55,-.7,.84));
 float diffuse=dot(n,l);
 vec3 shadowTone=mix(vec3(.49,.455,.418),vec3(.66,.537,.431),glaze);
 shadowTone=mix(shadowTone,vec3(.84,.74,.62),wetRim);
 col*=mix(shadowTone,vec3(1.013,1.004,.994),smoothstep(-.71,.99,diffuse));
 col+=glaze*vec3(.038,.021,.011)*pow(1.-n.z,2.);
 col+=vec3(.08,.066,.055)*pow(1.-n.z,2.);
 col*=.83+.17*smoothstep(0.,.36,body+.62*depth);
 float folds=fb(p*24.+crumple*2.);
 vec3 fn=normalize(n+vec3(folds-.5,lump,0.)*(.15+.29*press));
 float spec=max(0.,dot(fn,normalize(vec3(-.34,-.41,1.))));
 float shine=.16*pow(spec,15.)+.72*pow(spec,156.)+.35*pow(spec,520.);
 shine+=.38*pow(max(0.,dot(fn,normalize(vec3(.68,-.22,.59)))),120.);
 shine+=exposed*.66*pow(max(0.,dot(fn,normalize(vec3(-.12,-.1,1.)))),190.);
 // Two softbox reflections on the continuous gel skin: diffuse bloom
 // from a large source and sharper ribbons where the clay curls.
 vec3 gn=normalize(n+vec3(crumple,lump,0.)*.109);
 vec3 reflected=reflect(vec3(0.,0.,-1.),gn);
 vec2 lo=mat2(.94,-.34,.34,.94)*reflected.xy;
 float bar=exp(-pow(abs(lo.y+.42+.062*lo.x)/.071,2.))*exp(-pow(abs(lo.x+.23)/.42,4.));
 float strip=exp(-pow(abs(lo.x-.54)/.044,2.))*exp(-pow(abs(lo.y-.09)/.29,2.));
 float sparkle=pow(max(0.,dot(gn,normalize(vec3(-.205,-.26,1.)))),92.);
 float gloss=clamp(.72*bar+.42*strip+.57*sparkle+.115*pow(max(0.,gn.z),9.),0.,.99);
 gloss*=smoothstep(.02,.31,reflected.z);
 float rich=mix(shine,.41*shine+.97*gloss,glaze);
 rich=mix(rich,.23*shine+.55*gloss+.24*bar+.15*strip,wetRim);
 rich+=pool*(1.-curds)*(.16*bar+.12*strip+.085*sparkle);
 ${shading.finish || ''}
 // The dry wax scatters light. Narrow glints belong on wet folds.
 rich*=mix(.82,.46,surfaceDetail)*(1.-.52*cut);
 rich+=oilSheen*(.31*bar+.22*strip+.38*sparkle)*max(glaze,wetRim)*(1.-cut);
 col=mix(col,vec3(1.,.997,.974),min(.96,rich));
 vec3 bg=vec3(.117,.112,.115)*(.84+crumple*.24)*(1.-shadow*.85);
 col*=1.-.44*firstCrack;
 col*=1.-.047*smoothstep(.76,.84,fb(q*174.+seed))*damage*(1.-.75*polished);
 float bodyCover=fill;
 ${movingFilm?'':'if(!unwrapped)col=mix(bg,col,bodyCover);'}
 vec4 plate=texture(wax,seatUV);
 // Exposed flakes stay porcelain-matte at the crest. At the seam the
 // surrounding clay laps over them and picks up a narrow wet glint.
 float lipWet=4.*highWax*(1.-highWax);
 float shelter=clamp(.15+.43*(1.-highWax)+.12*press+.23*mixed+.27*wetRim,0.,.90);
 vec3 faceTone=plate.rgb*mix(vec3(.867,.838,.806),vec3(1.,.993,.978),smoothstep(-.63,.86,diffuse));
 ${shading.flakes || ''}
 faceTone=mix(faceTone,col,shelter);
 faceTone+=(.096*shine+.23*gloss+grain*.012)*vec3(1.,.99,.97);
 float rimGlaze=fill*band*smoothstep(.035,.66,rich)*.26;
 float wetSeat=fill*give*(1.-finish)*smoothstep(.018,.119,sm)*(1.-.95*smoothstep(.086,.66,depth+yolkHeight*1.93));
 vec2 offset=vec2(.0021,.0036);
 float overlap=.68*texture(wax,seatUV-offset).a+.32*texture(wax,seatUV-1.63*offset).a;
 float crest=smoothstep(.06,.54,texture(interfaceMap,seatUV-offset).r);
 float under=max(0.,overlap-plate.a)*crest;
 col*=1.-wetSeat*(.024*cuff*highWax*(1.-plate.a)+.24*under*(1.-.70*mixed));
 plate.a*=wetSeat*highWax*(1.-.53*smoothstep(.52,1.91,work));
 col=mix(col,faceTone,plate.a);
 col=mix(col,vec3(1.,.985,.933),min(.76,rimGlaze+plate.a*lipWet*(.12+.53*gloss)));
 // Anchor pores to the deforming surface, not screen pixels. Crumb
 // and shadow show through at a break, then soften as it is kneaded.
 float pores=texture(fibers,grainUV*1.83).g-.82;
 float chalk=(.055+.17*torn+.15*cut)*(1.-.8*polished)*(1.-glaze);
 col+=surfaceDetail*(chalk*pores+(.036+.08*torn)*(grit-.5)*(1.-polished));
 col*=1.-surfaceDetail*(.18*crack*(1.-exposed)+.17*under*wetSeat+.11*cut);
 col+=surfaceDetail*vec3(.065,.018,-.032)*max(curds,pool)*(1.-polished);
 col=mix(col,vec3(.93,.94,.97),filmHaze*bodyCover*(1.-.65*press));
 // A single wet surface crosses the dough silhouette under the film.
 // The narrow glint belongs only to the exposed contact line.
 if(depth>.013){
  float coast=(1.-smoothstep(.19,.64,sm))*give;
  float inside=unwrapped?1.:1.-smoothstep(.418,.441,max(edge.x,edge.y));
  float runout=coast*smoothstep(.013,mix(.023,.09,bodyCover),depth)*inside;
  // Average thickness across the lip so the underlying step in bed
  // height does not read as a second edge in the liquid.
  vec2 radiusOil=texel*2.8;
  float meanDepth=.25*(texture(liquid,p+radiusOil).r+texture(liquid,p-radiusOil).r+
    texture(liquid,p+vec2(radiusOil.x,-radiusOil.y)).r+texture(liquid,p+vec2(-radiusOil.x,radiusOil.y)).r);
  float thickness=mix(depth,meanDepth,.75*smoothstep(.025,.07,depth));
  vec3 oilNormal=normalize(vec3(-.036*slopes,1.));
  float rimSpec=pow(max(0.,dot(oilNormal,normalize(vec3(-.48,-.64,1.)))),34.);
  vec3 oil=mix(vec3(1.,.61,.17),vec3(1.,.355,.046),smoothstep(.015,.21,thickness));
  ${shading.runout || ''}
  oil*=.91+.13*max(0.,dot(oilNormal,l));
  float meniscus=exp(-pow(abs(depth-.027)/.004,2.))*smoothstep(.08,.63,dot(slopes,vec2(.5,.8)));
  oil+=vec3(1.,.95,.77)*(.38*rimSpec+.13*bar+.13*meniscus*(1.-bodyCover));
  col=mix(col,oil,runout*(unwrapped?1.:.92));
  bodyCover=max(bodyCover,runout);
 }
 ${shading.spray || ''}
 vec4 bareSurface=bodyCover>0.?vec4(col+grain*(.021-.008*glaze),bodyCover):vec4(0.);
 if(${movingFilm?'filmAmount==0.':'unwrapped'}){frag=bareSurface;return;}
 ${movingFilm?'col=mix(bg,col,bodyCover);':''}
 // Soft reflection of the room stretches across the envelope rather
 // than breaking at individual flakes. Pull bends it towards the grip.
 float arc=filmUV.y+.27*filmUV.x-.444+.32*pow(abs(filmUV.x-.45),2.)+.035*pleat*pull;
 float sweep=exp(-pow(abs((filmUV.x-.39)/.29),4.));
 float panel=(1.-smoothstep(.011,.033,abs(arc)))*.22+
             (1.-smoothstep(.001,.006,abs(arc-.035)))*.15;
 col=mix(col,vec3(.965,.986,1.),sweep*panel*bodyCover*(.76+.24*folds));
 float streak=abs(crumple+.25*lump+.09*sin(press*14.));
 float glint=(1.-smoothstep(.0,.018,streak))*smoothstep(.5,.76,folds)*(.42+.24*press);
 vec3 lightDir=normalize(vec3(-.44,-.33,.83));
 float windowLight=pow(max(0.,dot(lightDir,fn)),51.);
 float foilLine=abs(.69*fn.x+fn.y+.62+.09*crumple);
 float foil=.54*(1.-smoothstep(.002,.021,foilLine))*windowLight;
 float tension=clamp(fill*smoothstep(.29,.82,body)*(1.-exposed)+.45*pool,0.,1.);
 col=mix(col,vec3(.99,.99,1.),clamp(plastic*.91+glint*.80+tension*(foil+.19*windowLight),0.,1.));
 // Narrow tension reflections at the boundary of a raised fold.
 float contactRidge=abs((fn.x*.53+fn.y*.82)+.37+.29*crumple);
 float highlights=(1.-smoothstep(.0,.026,contactRidge))*smoothstep(.48,.68,folds)*(.16+.42*press);
 col=mix(col,vec3(1.),bodyCover*highlights);
 col+=grain*(.021-.008*glaze);
 float aperture=${shading.aperture || 'max(abs(uv.x-.5),abs(uv.y-.5))'};
 frag=vec4(col,max(bag,plastic)*(1.-smoothstep(.476,.497,aperture)));
 ${movingFilm?'frag=mix(bareSurface,frag,contactFilm*max(frag.a,1.-bodyCover));':''}
}
`)
gl.linkProgram(program)
 // Let the driver compile both stages without blocking input.
 const parallel=gl.getExtension('KHR_parallel_shader_compile')
 if(parallel){
  const deadline=performance.now()+8000
  while(!gl.isContextLost()&&performance.now()<deadline&&!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR)){
   await new Promise(resolve=>setTimeout(resolve,8))
  }
 }

 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 sprayLocations=shading.spray?[0,1,2].map(i=>loc('outlets['+i+']')):[]
}

function disposeGraphics(){
 maskBrush?.dispose()
 maskBrush=null
 if(suspended)suspended.shadowOnly=false
 layerCache.clear()
 for(const tex of textures)gl.deleteTexture(tex)
 textures.length=0
 if(program){gl.useProgram(null);gl.deleteProgram(program)}
}

function uploadMotion(){
 applySurface(materialMotion.visual)
 gl.uniform1f(loc('filmAmount'),materialMotion.film)
 gl.uniform3fv(loc('pulls[0]'),materialMotion.pulls)
 gl.uniform3fv(loc('foldView'),materialMotion.view)
}
function applySurface({detail,sheen,haze}){
 gl.uniform1f(loc('surfaceDetail'),detail)
 gl.uniform1f(loc('oilSheen'),sheen)
 gl.uniform1f(loc('filmHaze'),haze)
}
function applyEggVisual(visual,gathered){
 applySurface(visual)
 gl.uniform1i(loc('unwrapped'),!visual.film)
 // Upload a returned fold immediately. A film-only switch keeps the
 // timing and textures of the last frame, even in the middle of a burst.
 if(!ready)return
 if(materialMotion)uploadMotion()
 if(suspended?.wrap)resize()
 else if(gathered)draw()
 else gl.drawArrays(gl.TRIANGLES,0,3)
}

const uniformLocations=new Map()
const loc=k=>{
 if(!uniformLocations.has(k))uniformLocations.set(k,gl.getUniformLocation(program,k))
 return uniformLocations.get(k)
}
let rasterWidth=0,rasterHeight=0,emptyOutside=false
// Start the layered renderer at its low mobile tier before the first press.
const renderBudget=LabPlayer.renderBudget()
function texture(name,n){
 const tex=gl.createTexture();textures.push(tex)
 gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,tex)
 for(let k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
 for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
 gl.uniform1i(loc(name),n)
 return tex
}

// Reuse the bound texture across bags. Hit tests and lighting see the
// same cross section as the new bed, even before the first touch.
function uploadContour(){
 const channels=shellShape.textureScale?2:1
 const field=new Float32Array(N*N*channels)
 for(let i=0;i<N*N;i++){
  const x=(i%N+.5)/N,y=((i/N|0)+.5)/N
  field[i*channels]=shellShape.radius(x,y)
  if(channels===2)field[i*channels+1]=shellShape.textureScale(x,y)
 }
 gl.activeTexture(gl.TEXTURE8)
 gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,N,N,channels===2?gl.RG:gl.RED,gl.FLOAT,field)
 const angle=shellShape.angle??0
 gl.uniform2f(loc('shapeAxis'),Math.cos(angle),Math.sin(angle))
}

async function loadTextures(img,material){
 if(suspended?.outside){
  texture('freeMap',12)
  gl.uniform2f(loc('viewSpan'),1,1)
 }
 let inclusionTexture
 if(suspended?.createBrush||suspended?.mask){
  inclusionTexture=texture('inclusionMap',9)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,suspended.size,suspended.size,0,gl.RED,gl.UNSIGNED_BYTE,null)
 }
 if(suspended?.relief){
  texture('reliefMap',10)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,suspended.size,suspended.size,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
 }
 if(suspended?.tear?.pixels){
  texture('tearMap',13)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,suspended.size,suspended.size,0,gl.RED,gl.UNSIGNED_BYTE,null)
 }
 if(suspended?.pulp){
  texture('pulpMap',11)
  const wet=!!suspended.pulpSurface
  gl.texImage2D(gl.TEXTURE_2D,0,wet?gl.RG8:gl.R8,suspended.size,suspended.size,0,wet?gl.RG:gl.RED,gl.UNSIGNED_BYTE,null)
 }
 if(shellShape){
  texture('contour',8)
  gl.texImage2D(gl.TEXTURE_2D,0,shellShape.textureScale?gl.RG16F:gl.R16F,N,N,0,shellShape.textureScale?gl.RG:gl.RED,gl.FLOAT,null)
  if(!shellShape.reset)uploadContour()
 }
 texture('fibers',5);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,material)
 gl.generateMipmap(gl.TEXTURE_2D)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.MIRRORED_REPEAT)
 await new Promise(resolve=>setTimeout(resolve,0))
 texture('film',0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
 texture('liquid',2);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,W,W,0,gl.RGBA,gl.FLOAT,null)
 texture('dough',3);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,W,W,0,gl.RGBA,gl.FLOAT,null)
 texture('interfaceMap',6);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,W,W,0,gl.RGBA,gl.FLOAT,null)
 texture('yolk',7);gl.texImage2D(gl.TEXTURE_2D,0,gl.RG16F,W,W,0,gl.RG,gl.FLOAT,null)
 uploadedWaxTop=0;uploadedWaxBottom=waxCanvas.height
 const waxTexture=texture('wax',4);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,waxCanvas)
 if(suspended?.createBrush){
  maskBrush=suspended.createBrush(gl,inclusionTexture,waxTexture,waxCanvas.width)
  suspended.shadowOnly=!!maskBrush
 }
 texture('field',1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,N,N,0,gl.RGBA,gl.FLOAT,null)
}
function resize(){
 materialMotion?.resize()
 if(suspended?.wrap){
  const wide=eggUnwrapped||suspended.wrap?.fit<1
  const stage=canvas.parentElement,unit=stage.clientWidth
  const rect=stage.getBoundingClientRect(),cx=rect.x+rect.width/2,cy=rect.y+rect.height/2
  // Keep one world unit equal to the stage. Only the view grows, with
  // enough margin for the small canvas rotation at any aspect ratio.
  const pad=Math.ceil(.035*Math.max(innerWidth,innerHeight))
  const w=2*Math.ceil(Math.max(cx,innerWidth-cx)+pad)
  const h=2*Math.ceil(Math.max(cy,innerHeight-cy)+pad)
  Object.assign(canvas.style,wide?
   {position:'absolute',width:w+'px',height:h+'px',left:'calc(50% - '+w/2+'px)',top:'calc(50% - '+h/2+'px)'}:
   {position:'',width:'',height:'',left:'',top:''})
  viewX=wide?w/unit:1;viewY=wide?h/unit:1
  gl.uniform2f(loc('viewSpan'),viewX,viewY)
 }
 resizeBuffer()
 if(ready)draw()
}
function resizeBuffer(){
 const maximum=suspended?.wrap&&viewY>1?1890:1050
 const scale=renderBudget.density(Math.max(1.5,devicePixelRatio),maximum/Math.max(canvas.clientWidth,canvas.clientHeight))
 const width=Math.ceil(canvas.clientWidth*scale),height=Math.ceil(canvas.clientHeight*scale)
 if(canvas.width===width&&canvas.height===height)return
 canvas.width=width
 canvas.height=height
 gl.viewport(0,0,width,height)
}
function draw(pressureOnly=false){
 if(materialMotion)uploadMotion()
 if(suspended?.wrap){
  const {fit,visual}=suspended.wrap
  applySurface(visual)
  gl.uniform1i(loc('unwrapped'),fit<1)
  gl.uniform1f(loc('filmAmount'),fit)
 }
 gl.uniform4f(loc('elastic'),strainX,strainY,strain,strainBias)
 gl.uniform3f(loc('impact'),impactX,impactY,limit((performance.now()-impactAt)/420))
 gl.uniform1f(loc('burst'),broken[0]);gl.uniform1f(loc('finish'),finish)
 gl.uniform2f(loc('outlet'),exitX,exitY)
 // Airborne highlights follow the same pressure outlets and release
 // clock as the finite filling. A new tear supplies at least three.
 if(suspended?.pose)gl.uniform4fv(loc('pose[0]'),suspended.projection())
 const clock=suspended?.tear?.clock??front
 if(front>0&&(clock<540||suspended?.tear))for(let i=0;i<sprayLocations.length;i++){
  const vent=vents[i]
  if(suspended?.tear?.launch)gl.uniform2f(loc('jetDirection['+i+']'),vent.nx,vent.ny)
  const elapsed=suspended?.tear?front-(vent.launched??front):front-vent.delay
  gl.uniform4f(sprayLocations[i],vent.x,vent.y,vent.share,elapsed/vent.duration)
 }
 gl.uniform1f(loc('shear'),shear)
 gl.uniform1f(loc('span'),seamWidth)
 const firstFinger=fingers.values().next().value
 if(firstFinger){gripX=firstFinger.x;gripY=firstFinger.y}
 gl.uniform2f(loc('grip'),gripX,gripY)
 gl.uniform3f(loc('rimPressure'),rimPress.x,rimPress.y,rimPress.level)
 gl.uniform3f(loc('thumb'),loadX,loadY,loadForce)
 if(suspended?.pads)gl.uniform4fv(loc('pads[0]'),suspended.pads(fingers,performance.now()))
 // An intact press only deforms the pressure field. Reset, resize and the
 // first slit still take the full path, including the tear mask.
 if(!pressureOnly)uploadLayers()
 uploadGrid(1,N,gl.RGBA,map)
 gl.drawArrays(gl.TRIANGLES,0,3)
}
let uploadedWaxTop=0,uploadedWaxBottom=768
function uploadLayers(){
 // A transparent outside layer stays transparent at any view span.
 if(suspended?.outside&&(!emptyOutside||suspended.outside.drops.length)){
  emptyOutside=suspended.outside.drops.length===0
  const {pixels,width,height}=suspended.outside.raster(viewX,viewY)
  gl.activeTexture(gl.TEXTURE12)
  if(width!==rasterWidth||height!==rasterHeight){
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   rasterWidth=width;rasterHeight=height
  }else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
 }
 if(maskBrush){
  maskBrush.draw(program,waxDirty,flakes,crumbs,finish)
  waxDirty=false
 }else if(suspended?.mask)uploadGrid(9,suspended.size,gl.RED,suspended.mask)
 if(suspended?.relief)uploadGrid(10,suspended.size,gl.RGBA,suspended.relief)
 if(suspended?.tear?.pixels){
  // The first puncture precedes lip growth. Synchronize the whole mask
  // once at that boundary even when the previous bag was still intact.
  if(opened[0]&&!layerCache.get(13)?.opened)layerCache.delete(13)
  uploadGrid(13,suspended.size,gl.RED,suspended.tear.pixels)
  layerCache.get(13).opened=opened[0]
 }
 if(suspended?.pulp)uploadGrid(11,suspended.size,suspended.pulpSurface?gl.RG:gl.RED,suspended.pulpSurface||suspended.pulp)
 uploadGrid(7,W,gl.RG,curdTex)
 uploadGrid(6,W,gl.RGBA,contactTex)
 if(waxDirty){
  gl.activeTexture(gl.TEXTURE4)
  const top=Math.min(waxTop,uploadedWaxTop),bottom=Math.max(waxBottom,uploadedWaxBottom)
  if(bottom>top){
   gl.pixelStorei(gl.UNPACK_SKIP_ROWS,top)
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,top,waxCanvas.width,bottom-top,gl.RGBA,gl.UNSIGNED_BYTE,waxCanvas)
   gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0)
  }
  uploadedWaxTop=waxTop;uploadedWaxBottom=waxBottom
  waxTop=waxCanvas.height;waxBottom=0
  waxDirty=false
 }
 uploadGrid(3,W,gl.RGBA,clayData)
 if(!confinement.solidCore)uploadGrid(2,W,gl.RGBA,wetTex)
}

// Compare packed words, including zeroes left behind by moving or reset
// material. All square fields have four-byte aligned rows. Keep byte masks
// in R8/RG8 and signed / over-range physics in half-float textures.
const layerCache=new Map()
function uploadGrid(unit,size,format,data){
 let cache=layerCache.get(unit)
 const fresh=!cache
 if(cache?.data!==data){
  const words=new Uint32Array(data.buffer,data.byteOffset,data.byteLength/4)
  cache={data,words,last:cache?.last??new Uint32Array(words.length)}
  layerCache.set(unit,cache)
 }
 const {words,last}=cache
 const stride=words.length/size
 let top=0,bottom=size-1,left=0,right=stride
 if(!fresh){
  top=size;bottom=-1;left=stride;right=0
  for(let y=0;y<size;y++){
   const start=y*stride,end=start+stride
   let lo=start,hi=end
   while(lo<end&&words[lo]===last[lo])lo++
   if(lo===end)continue
   while(words[hi-1]===last[hi-1])hi--
   if(y<top)top=y
   bottom=y
   left=Math.min(left,lo-start)
   right=Math.max(right,hi-start)
  }
 }
 if(bottom<0)return
 const channels=data.length/(size*size)
 const x=Math.floor(left*size/stride),width=Math.ceil(right*size/stride)-x
 gl.activeTexture(gl.TEXTURE0+unit)
 gl.pixelStorei(gl.UNPACK_ROW_LENGTH,size)
 gl.texSubImage2D(gl.TEXTURE_2D,0,x,top,width,bottom-top+1,format,
  data instanceof Float32Array?gl.FLOAT:gl.UNSIGNED_BYTE,data,(top*size+x)*channels)
 gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0)
 const start=top*stride
 last.set(words.subarray(start,(bottom+1)*stride),start)
}

;
const N=288,map=new Float32Array(N*N*4),copy=map.slice(),broken=[0],opened=broken.slice(),fingers=new Map()
// Closed shallow-water grid. Edge velocities move the filling between cells.
// The yielding clay is a raised bed and the underside of the film limits travel.
const W=144, cells=W*W
const water=new Float32Array(cells),vx=new Float32Array(cells),vy=new Float32Array(cells)
const surface=new Float32Array(cells),wetTex=new Float32Array(cells*4),deltaH=new Float32Array(cells)
const sealXScale=1.062,sealYScale=1.166,sealLimit=.425
const beyondSeal=new Uint8Array(cells),floorH=new Float32Array(cells),indexes=new Int32Array(cells)
// Direction of the stretched clay folds, shared by the flow and the shader.
const channels=new Float32Array(cells)
// The packed part of a salted yolk has a yield stress: it sits in soft
// ridges where it extrudes and only spreads again under a local load.
const curd=new Float32Array(cells),curdTex=new Float32Array(cells*2)
const seamLip=new Float32Array(cells)
// A finite impulse runs down the open channels. Each outgoing face
// removes exactly what its neighbour receives, including outside the clay.
const jetX=water.slice(),jetY=water.slice(),tray=water.slice(),openSlope=water.slice()
let runoff=0,runoffX=.5,runoffY=.5,unloadTime=0
let flowPan=0,clockFlow=0,sloshing=0
for(let k=0;k<cells;k++){
 const x=(k%W+.5)/W,y=((k/W|0)+.5)/W
 const rim=Math.max(Math.abs(x-.5),Math.abs(y-.5))
 openSlope[k]=.021*Math.sin(13*x+8*y)+.083*(1-y)
 tray[k]=openSlope[k]+Math.max(0,rim-.456)*67
 indexes[k]=4*((x*N|0)+(y*N|0)*N)
 // The liquid can occupy the corners between the rounded clay and the weld.
 const edge=Math.max(Math.abs(x-.5)*sealXScale,Math.abs(y-.5)*sealYScale)
 beyondSeal[k]=edge>sealLimit
 floorH[k]=tray[k]+.026*Math.sin(22*x+15*y)+Math.max(0,edge-.385)*6
}
function clearWater(){
 for(const data of [water,vx,vy,wetTex,channels,curd,curdTex,seamLip])data.fill(0)
 unloadTime=0;runoff=0;clockFlow=sloshing=0
}
// A single reservoir feeds the open seams. Each pulse is normalized once,
// so choosing four small outlets cannot create more filling than one large one.
// The additional oil runs down the same creases, without shrinking the
// packed yolk or diluting the initial streaks trapped in the white clay.
const core=cells*.048,extraOil=cells*.004
const reservoir=core+extraOil
// Packed flesh shares a continuous cross section with the body. The
// raised banks are crushable. The rest stays bound throughout the root.
function packSection(v){
 const {span,width,exposed}=v
 const cs=Math.cos(v.seam),sn=Math.sin(v.seam)
 const solids=[],wick=[]
 let raised=0,bound=0
 for(let i=0;i<cells;i++){
  if(mass[i]<.045||!bed0[i])continue
  const dx=(i%W+.5)/W-v.x,dy=((i/W|0)+.5)/W-v.y
  const s=cs*dx+sn*dy
  const t=cs*dy-sn*dx+.018*Math.sin(27*s+ruptureSeed)+.008*Math.sin(65*s)
  const arc=1-(s/span)**2-(t/width)**2
  const ridges=.78+.16*Math.sin(74*t+33*s+ruptureSeed)+.06*Math.cos(83*s-29*t)
  const weight=mass[i]*(.32+Math.max(0,arc))
  wick.push({i,weight});bound+=weight
  if(arc<=0)continue
  const lip=limit(Math.abs(t)/.043)
  const q=Math.sqrt(arc)*(.30+.70*lip)*ridges*limit(mass[i]*5)
  solids.push({i,q});raised+=q
  seamLip[i]=lip*limit(arc*4)
 }
 const portion=raised>0?exposed:0
 for(const p of solids)p.q*=reservoir*portion/raised
 for(const p of wick)p.weight*=reservoir*(1-portion)/bound
 Object.assign(v,{pulse:[],solids,wick})
}
let juiceSlope
function spill(){
 jetX.fill(0);jetY.fill(0)
 if(confinement.solidCore)return packSection(vents[0])
 const input=spillSnapshot()
 applySpill(computeSpill(input))
}
// Project part of the existing charge around a moving outlet. Preserve
// the individual parcels and never deposit through a sealed corner.
function returnIndex(i,v){
 const a=(i%W+.5)/W-.5,b=((i/W|0)+.5)/W-.5
 const radius=Math.min(.48,.093/(Math.hypot(a,b)||1))
 const j=contactIndex(v.x+radius*a,v.y+radius*b)
 return confinement.sealed&&!pouchRoom[j]?i:j
}
function releaseFilling(){
 const old=front,gate=suspended?.tear
 front+=5
 const previous=gate?.feed(front)
 if(old>595&&(!gate||previous===gate.clock))return
 for(const v of vents){
  const staged=gate&&!v.first
  const before=staged?previous:old,now=staged?gate.clock:front
  if(now===before||now<=v.delay||before>v.delay+v.duration)continue
  if(staged&&v.launched==null){
   v.launched=front
   gate.launch?.(v)
  }
  const outlet=staged&&gate.outlet
  const port=outlet?contactIndex(v.x,v.y):0
  const carry=outlet&&(!confinement.sealed||pouchRoom[port])?.39:0
  const k=limit((now-v.delay)/v.duration),prev=limit((before-v.delay)/v.duration)
  const head=(1-prev)**2.15-(1-k)**2.15
  const tail=limit(k*2.1)-limit(prev*2.1)
  const plug=(1-prev)**1.45-(1-k)**1.45
  for(const p of v.solids){
   // Delayed lobes still finish within the outlet lifetime.
   const part=p.lag?((1-Math.max(prev,p.lag))/(1-p.lag))**1.45-
                    ((1-Math.max(k,p.lag))/(1-p.lag))**1.45:plug
   curd[p.i]+=p.q*part*(1-carry)
   if(carry)curd[returnIndex(p.i,v)]+=p.q*part*carry
  }
  for(const p of v.wick)dye[p.i]+=p.weight*head
  for(const p of v.pulse){
   const wet=p.head*head+p.tail*tail
   // The original channels can still wick through the flesh. A channel
   // cleared by dragging must no longer release juice into empty space.
   const routed=carry&&mass[p.i]<.045?1:carry
   if(routed){
    const j=returnIndex(p.i,v)
    water[j]+=wet*routed;vx[j]+=v.nx*wet*routed;vy[j]+=v.ny*wet*routed
   }
   const bank=wet*(1-routed),push=bank*.30
   water[p.i]+=bank;vx[p.i]+=v.nx*push;vy[p.i]+=v.ny*push
  }
 }
}
// Distance to the nearest wettable clay surface, in grid cells. A shallow
// capillary slope keeps a free edge attached as the dough changes shape.
const lipDistance=new Float32Array(cells)
function measureLip(){
 for(let i=0;i<cells;i++){
  const x=i%W
  let d=x?lipDistance[i-1]+1:24
  if(i>=W){
   d=Math.min(d,lipDistance[i-W]+1)
   if(x)d=Math.min(d,lipDistance[i-W-1]+1.414)
   if(x<W-1)d=Math.min(d,lipDistance[i-W+1]+1.414)
  }
  lipDistance[i]=mass[i]>.09?0:Math.min(24,d)
 }
 for(let i=cells-1;i>=0;i--){
  const x=i%W
  let d=lipDistance[i]
  if(x<W-1)d=Math.min(d,lipDistance[i+1]+1)
  if(i<cells-W){
   d=Math.min(d,lipDistance[i+W]+1)
   if(x)d=Math.min(d,lipDistance[i+W-1]+1.414)
   if(x<W-1)d=Math.min(d,lipDistance[i+W+1]+1.414)
  }
  lipDistance[i]=d
 }
}
// Rebagging gathers only liquid beyond the weld back to its nearest
// inside cell. Never discard it or leave an invisible pool outside.
function gatherAtSeal(fraction=1){
 let travel=0,side=0
 const halfX=Math.floor(W*sealLimit/sealXScale+.5),halfY=Math.floor(W*sealLimit/sealYScale+.5)
 for(let i=0;i<cells;i++){
  if(!beyondSeal[i]||!water[i])continue
  const x=limit(i%W,W/2-halfX,W/2+halfX-1)
  const y=limit(Math.floor(i/W),W/2-halfY,W/2+halfY-1)
  const moved=water[i]*fraction
  water[y*W+x]+=moved;water[i]-=moved
  travel+=moved;side+=moved*x/W
 }
 return {travel,x:travel?side/travel:.5}
}
// Only moveFace reads surface. A face below this depth cannot transport
// anything; either endpoint can still receive fluid from another wet face.
const dryFace=.0005
function flow(dt){
 clockFlow+=dt
 let motion=0,drift=0,escaped=0,position=0,positionY=0,steps=0
 const crowns=suspended?.pulp,side=suspended?.size
 const open=!confinement.sealed
 const juicy=confinement.pulpCarry
 const floor=open?(juicy?juiceSlope:suspended?.outside?openSlope:tray):floorH
 const adhesion=juicy?(open?.0038:.009):(open?.009:.016)
 const absorption=juicy?(open?.18:.42):(open?.38:1)
 if(!confinement.solidCore)measureLip()
 while(clockFlow>=5){
 clockFlow-=5
 steps++
 releaseFilling()
 if(confinement.solidCore)continue
 // Existing oil can keep moving as a compressed bag is opened.
 const gate=suspended?.tear,clock=gate?.clock??front
 const force=gate?limit(.025+gate.level*1.41)*limit((gate.pressedUntil-front)/124):1
 const impulse=force*(open?Math.max(limit((710-clock)/515),limit(unloadTime/545)):.68*limit((565-clock)/425))
 unloadTime=Math.max(0,unloadTime-5)
 for(let i=W;i<cells-W;i++){
 if(!water[i]&&!(water[i-1]>=dryFace||water[i+1]>=dryFace||
                 water[i-W]>=dryFace||water[i+W]>=dryFace))continue
 const j=indexes[i],damage=Math.min(1,map[j+2])
 // A shallow, continuous floor across the lip keeps the film attached.
 const gap=limit(1-mass[i]*6)
 const bed=Math.max(open?.135:.18,.67*mass[i])+adhesion*lipDistance[i]
 // Cracks and pressure dents deform the dough, never the empty tray.
 const relief=.17*liftMask[i]-.17*channels[i]+.31*curd[i]+.81*map[j+3]-.22*damage
 // Run down the previous frame’s projected pulp instead of crossing
 // a pile as if it were flat. Only the free surface changes, not volume.
 const crown=crowns?crowns[Math.floor(((i/W|0)+.5)*side/W)*side+Math.floor((i%W+.5)*side/W)]/255:0
 surface[i]=.31*crown+water[i]*(1+gap*(open?.85:.34))+floor[i]+bed+
  (1-gap)*relief+gap*.24*map[j+3]-.105*Math.min(1,water[i]*6)
 }
 deltaH.fill(0);motion=0;drift=0
 for(let y=1;y<W-1;y++)for(let x=1;x<W-1;x++){
 const i=y*W+x
 if(x<W-2){
  if(water[i]+water[i+1]<dryFace)vx[i]=0
  else moveFace(i,i+1,vx,jetX[i]*impulse)
 }
 if(y<W-2){
  if(water[i]+water[i+W]<dryFace)vy[i]=0
  else moveFace(i,i+W,vy,jetY[i]*impulse)
 }
 }
 for(let i=0;i<cells;i++){
 if(!deltaH[i]&&(front>=550||water[i]<=.001))continue
 water[i]+=deltaH[i]
 if(open&&impulse>0&&mass[i]<.05&&deltaH[i]>0){
  escaped+=deltaH[i];position+=deltaH[i]*(i%W+.5)/W;positionY+=deltaH[i]*((i/W|0)+.5)/W
 }
 // Advancing edges snag on soft clay and leave a persistent orange trace.
 // Only the moving, pressurized film transfers here, never idle liquid.
 if(front<550&&water[i]>.001&&mass[i]>.05){
  const advance=Math.max(0,deltaH[i])
  const shear=Math.min(water[i],Math.abs(vx[i])+Math.abs(vy[i]))
  const loose=limit(mass[i]*2.7)*(.21+.79*channels[i])*(1-.57*liftMask[i])
  const stain=absorption*Math.min(.21*water[i],(.39*advance+.018*shear)*loose)
  dye[i]+=stain;water[i]-=stain
 }
 motion+=Math.abs(deltaH[i]);drift+=(i%W/W-.5)*Math.abs(deltaH[i])
 }
 }
 if(steps)runoff=escaped/steps
 if(escaped>0){runoffX=position/escaped;runoffY=positionY/escaped}
 flowPan=drift/Math.max(.01,motion)
 sloshing=sloshing*.81+.19*Math.min(1,motion/52)
 updateFillingTextures()
}
function updateFillingTextures(){
 const dry=confinement.solidCore
 for(let y=1;y<W-1;y++)for(let x=1;x<W-1;x++){
 const i=y*W+x,j=i*4
 if(!dry){
  wetTex[j]=(4*water[i]+water[i-1]+water[i+1]+water[i-W]+water[i+W])*.125
  wetTex[j+1]=vx[i]; wetTex[j+2]=vy[i]
  wetTex[j+3]=channels[i]
 }
 // Smooth the crown, retaining one folded edge over the packed material.
 const cross=curd[i-W]+curd[i+W]+curd[i-1]+curd[i+1]
 const corners=curd[i-W-1]+curd[i-W+1]+curd[i+W-1]+curd[i+W+1]
 curdTex[2*i]=(4*curd[i]+2*cross+corners)*.0625
 curdTex[2*i+1]=seamLip[i]*limit(curd[i]*6)*limit(1-worked[i]*1.4)
 }
}
function moveFace(i,j,vel,driveJet){
 // A thick filling yields under pressure, then clings to the clay at rest.
 const slope=surface[i]-surface[j]
 const outside=mass[i]+mass[j]<.12
 const threshold=outside?(confinement.sealed?.009:.003):(confinement.pulpCarry?.014:.028)
 const drive=Math.sign(slope)*Math.max(0,Math.abs(slope)-threshold)
 let v=vel[i]*(water[i]+water[j]>.22?.886:.64)+(outside?.145:.113)*drive+(outside?.024:.090)*driveJet
 v=vel[i]=Math.min(.43,Math.max(-.43,v))
 // Thin films spread sideways until surface tension pins the edge.
 const creep=outside?Math.sign(drive)*Math.min(.075*Math.abs(drive),.05*(drive>0?water[i]:water[j])):0
 const flux=v*Math.min(1.3,.46*(v>0?water[i]:water[j]))+creep
 // Block outgoing transport at the seam, but let returning oil move inward.
 if(confinement.sealed&&beyondSeal[flux>0?j:i])return
 deltaH[i]-=flux;deltaH[j]+=flux
}

;
// A bag can have at most one outstanding, one-shot field computation.
// Keep the input until acknowledgement for a deterministic local fallback.
let pendingPhysics=null, workerFailed=false
function threadedRupture(){
 return !workerFailed&&samplePacks&&/^https?:$/.test(location.protocol)&&typeof Worker!=='undefined'
}
function cancelPhysics(){
 if(!pendingPhysics)return
 clearTimeout(pendingPhysics.timer)
 pendingPhysics.worker.terminate()
 pendingPhysics=null
}
function runPhysics(compute,input,apply,helper){
 let url
 try{
  const code=(helper?helper.toString()+';':'')+'const compute='+compute.toString()+';onmessage=({data})=>{'+
   'const result=compute(data);postMessage(result,Object.values(result).filter(ArrayBuffer.isView).map(a=>a.buffer))}'
  url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
  const worker=new Worker(url)
  const job=pendingPhysics={worker}
  function finish(result){
   if(pendingPhysics!==job)return
   cancelPhysics()
   if(!result)workerFailed=true
   apply(result||compute(input))
   wake()
  }
  worker.onmessage=e=>finish(e.data)
  worker.onerror=e=>{e.preventDefault();finish()}
  worker.onmessageerror=()=>finish()
  job.timer=setTimeout(()=>finish(),1000)
  worker.postMessage(input)
  return true
 }catch{
  cancelPhysics()
  workerFailed=true
  return false
 }finally{
  if(url)URL.revokeObjectURL(url)
 }
}

;
// Only the samples under the liquid cells affect the outlets. Snapshot once
// after collapse, before the next fingertip stroke. Keep the live grids local.
function spillSnapshot(){
 const samples=new Float32Array(3*cells)
 for(let i=0;i<cells;i++){
  const j=indexes[i]
  samples[3*i]=map[j];samples[3*i+1]=map[j+1];samples[3*i+2]=map[j+2]
 }
 const {sealed,pulpCarry,juiceYield}=confinement
 return {W,cells,core,extraOil,impactX,impactY,styleName,ruptureSeed,
  confinement:{sealed,pulpCarry,juiceYield},beyondSeal,mass:mass.slice(),map:samples,
  vents:vents.map(({x,y,angle,seam,share,drain})=>({x,y,angle,seam,share,drain}))}
}

// Self-contained so the embedded player and the Blob worker run identical math.
function computeSpill({W,cells,core,extraOil,impactX,impactY,styleName,ruptureSeed,
                       confinement,beyondSeal,mass,map,vents}){
 const limit=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
 const jetX=new Float32Array(cells),jetY=new Float32Array(cells)
 const channels=new Float32Array(cells),seamLip=new Float32Array(cells)
 let juiceSlope
 // Each tear exposes several unequal lobes. Give them narrow necks and
 // separate release times. Once free, the grid carries their entire volume.
 function pulpBanks(v,d,size){
  const side=Math.sin(v.seam+ruptureSeed)>0?1:-1
  const scale=.63+.45*size
  const lobes=v.drain?
   [[-.063,.019,.053,.046,1],[.012,-.014,.046,.054,.87],[.071,-.032,.04,.033,.67]]:
   [[-.74*d,0,.047,.041,1.13],[-.19*d,-.04*side,.039,.048,.87],
    [.034,.021*side,.053,.041,1],[.024,-.092*side,.031,.036,.67]]
  return lobes.map(([x,y,a,b,q],k)=>({x,y,a:a*scale,b:b*scale,q,lag:.135*k}))
 }
 // Slight fall towards the viewer. No return slope at the edge of an open surface.
 function mapJuiceSlope(){
  juiceSlope??=new Float32Array(cells)
  for(let i=0;i<cells;i++){
   const x=(i%W+.5)/W-.5,y=((i/W|0)+.5)/W-.5
   const ripple=.018*Math.sin(39*x+9*y+ruptureSeed)+.012*Math.cos(51*y-21*x)
   juiceSlope[i]=ripple-.156*y+.021*Math.sin(13*(x+.5)+8*(y+.5))+.083*(.5-y)
  }
 }

 if(confinement.pulpCarry)mapJuiceSlope()
 for(const v of vents){
  const dx=v.x-impactX,dy=v.y-impactY,d=Math.hypot(dx,dy)||.001
  const nx=v.drain?Math.cos(v.angle):dx/d,ny=v.drain?Math.sin(v.angle):dy/d
  const size=Math.pow(v.share,.37),width=.073*size
  const scattered=styleName==='scatter',second=v!==vents[0]
  const reach=Math.min(.253,d)*(second?.73+.17*Math.sin(v.angle*3+v.seam):.94)
  const long=styleName==='slash',w=(long?.49:.92)*width
  const cs=Math.cos(v.seam),sn=Math.sin(v.seam)
  const slit=second&&v.share<.27&&!v.drain
  const banks=confinement.pulpCarry&&pulpBanks(v,d,size)
  const span=(slit?.157:.194)*size,thickness=(slit?.016+.076*v.share:.129)*size
  let sum=0,trail=0,wickSum=0,packed=0
  const pulse=[],wick=[],solids=[]
  for(let i=0;i<cells;i++){
   const px=(i%W+.5)/W-v.x,py=((i/W|0)+.5)/W-v.y
   const u=px*nx+py*ny,b=py*nx-px*ny
   const alongJet=px*nx+py*ny
   const jetOffset=py*nx-px*ny+.014*Math.sin(26*alongJet+v.angle)
   if(alongJet>-.06){
    const tip=(second?.307:.388)+.022*Math.sin(v.angle*7.1)-13*jetOffset*jetOffset
    const distance=Math.max(Math.abs((i%W+.5)/W-.5),Math.abs(((i/W|0)+.5)/W-.5))
    // Once clear of the lip, a jet fans out over the tray.
    const fan=limit((alongJet-.065)/.15)
    const strength=limit(1-(jetOffset/(.034+.062*v.share+.064*fan))**2)*limit((tip-distance)/.086)
    if(strength>0&&strength>Math.hypot(jetX[i],jetY[i])){
     const turn=fan*limit(jetOffset*11,-.64,.64)
     jetX[i]=(nx-ny*turn)*strength;jetY[i]=(ny+nx*turn)*strength
    }
   }
   if(!mass[i]||Math.abs(px)>.37||Math.abs(py)>.37)continue
   // The cohesive plug stretches along the actual crack tangent. Smaller
   // side vents pinch down to tapered slits instead of round droplets.
   const s=(cs*px+sn*py)/span
   const r=(-sn*px+cs*py)/thickness+(slit?.48:.19)*Math.sin(3.9*s+ruptureSeed+v.angle)
   const lobes=.128*Math.sin(7*s+2*r+v.angle)+.062*Math.sin(12*r-4*s+ruptureSeed)
   const lobe=1-s*s-r*r*(1+.57*limit(s,-1,1))+lobes
   // A shoulder under the large fold stays joined to the pressure patch.
   // Minor vents only expose the tip through a pinched slit.
   const conduit=b+.018*Math.sin(29*u+v.angle)+.004*Math.cos(53*b-u*34)
   const root=1-((u+.38*reach)/(.62*reach+.017))**2-(conduit/((slit?.046:.095)*size))**2
   let bulge=Math.max(lobe,root*(slit?.062:.69)),lag=0
   if(banks){
    bulge=0
    const x=u+.006*Math.sin(91*b+51*u+v.seam)+.002*Math.sin(176*u)
    const y=b+.005*Math.sin(125*u-48*b+ruptureSeed)
    for(const bank of banks){
     const weight=bank.q*(1-((x-bank.x)/bank.a)**2-((y-bank.y)/bank.b)**2)
     if(weight>bulge){bulge=weight;lag=bank.lag}
    }
   }
   if(bulge>0&&mass[i]>.035){
    // One bank folds over the base of a plug. A press opens this lip
    // and exposes the solid underneath rather than drawing a border.
    const bank=.66*r+.83*s+.19*Math.cos(6*s+ruptureSeed)
    seamLip[i]=Math.max(seamLip[i],limit((slit?.37:.045)+.77*bank)*limit(1.3+lobe))
    const q=Math.pow(bulge,.61)*limit((mass[i]-.035)*9)*(1+.19*Math.sin(s*4.1+r*2.6+v.angle))
    solids.push({i,q,lag});packed+=q
   }
   // The outlet also feeds torn fibres in the surrounding bed. Trace
   // curved channels along the fold before normalizing the shared dose.
   const j=3*i
   const slip=map[j+1]*nx-map[j]*ny
   const across=b+.37*slip+.029*Math.sin(24*u+v.angle)+.014*Math.sin(49*u+22*b+ruptureSeed)
   const streak=.5+.31*Math.sin(across*105+6*u)+.19*Math.sin(178*across+15*u+2.8*ruptureSeed)
   const length=width*1.83+.49*reach
   const reachSide=width*(long?1.85:2.67)
   const fan=1-((u+.38*reach)/length)**2-(across/reachSide)**2
   let shoulder=0
   if(fan>0&&mass[i]>.046){
    const groove=limit(.52*map[j+2]+.8*streak-.14)
    channels[i]=Math.max(channels[i],groove*limit(4*fan))
    const weight=fan*limit(mass[i]*3.6)*(.02+groove**3)
    shoulder=fan*groove*groove*limit(1.1-1.7*bulge)*limit(mass[i]*4)
    wick.push({i,weight});wickSum+=weight
   }
   const bend=b+.028*size*Math.sin(36*u+ruptureSeed+v.angle)+.008*Math.sin(57*b+u*31)
   const thick=Math.max(0,slit?1-s*s-.67*r*r:1-((u+.014*Math.cos(39*b))/(width*(long?1.7:1.02)))**2-(bend/w)**2)
   const along=Math.max(0,1-((u+.49*reach)/(.60*reach+.015))**2-(bend/(width*.87))**2)+shoulder
   if(!thick&&!along)continue
   const rim=limit((.407-Math.abs(px+v.x-.5))/.084)*limit((.349-Math.abs(py+v.y-.5))/.074)
   if(confinement.sealed&&beyondSeal[i])continue
   const head=thick*rim*(.09+.91*limit(mass[i]*7)),tail=along*limit(mass[i]*4)*rim
   sum+=head;trail+=tail;pulse.push({i,head,tail})
  }
  const ribbon=trail>0?(long?.64:scattered?.51:second?.55:.39):0
  // Juicy fillings give up part of the packed volume on first rupture.
  // Redistribute that share through the same vents, without adding liquid.
  const solid=packed>0?(slit?.385:.607)*(1-limit(confinement.juiceYield??0)):0
  const bound=wickSum>0?(banks?.056:.135):0,volume=core*v.share
  const oil=volume*(1-bound-solid)
  // Most of the extra fluid is squeezed out beside the solid shoulder.
  const film=trail>0?.76:0
  for(const p of solids)p.q*=volume*solid/packed
  for(const p of wick)p.weight*=volume*bound/wickSum
  for(const k of pulse){
   k.head*=(oil*(1-ribbon)+extraOil*v.share*(1-film))/Math.max(sum,.00001)
   k.tail*=(oil*ribbon+extraOil*v.share*film)/Math.max(trail,.00001)
  }
  Object.assign(v,{pulse,wick,solids,nx,ny})
 }
 return {vents,jetX,jetY,channels,seamLip,juiceSlope}
}

function applySpill(result){
 jetX.set(result.jetX);jetY.set(result.jetY)
 channels.set(result.channels);seamLip.set(result.seamLip)
 juiceSlope=result.juiceSlope
 for(let i=0;i<vents.length;i++){
  const {pulse,wick,solids,nx,ny}=result.vents[i]
  Object.assign(vents[i],{pulse,wick,solids,nx,ny})
 }
}

function startSpill(){
 if(confinement.solidCore||!threadedRupture())return spill()
 const input=spillSnapshot()
 if(!runPhysics(computeSpill,input,applySpill))applySpill(computeSpill(input))
}

;
// Free oil + packed yolk + pigment folded into clay = one original core.
// Transport by splatting into four cells keeps both thin ribbons and the total mass.
const dye=new Float32Array(cells),worked=new Float32Array(cells),paint=new Float32Array(cells)
const displacedCurd=new Float32Array(cells)
let displacedLiquid
const sumField=a=>a.reduce((v,n)=>v+n,0)
function fold(x,y,dx,dy,dose){
 const R=(confinement.foldRadius??.227)*W,X=x*W-.5,Y=y*W-.5
 const u0=Math.max(1,Math.floor(X-R)),u1=Math.min(W-2,Math.ceil(X+R))
 const v0=Math.max(1,Math.floor(Y-R)),v1=Math.min(W-2,Math.ceil(Y+R))
 const travel=Math.hypot(dx,dy)
 const carry=limit(confinement.pulpCarry??0)
 // On a slow pass radial extrusion scales with distance, not frame count.
 const radial=carry?limit(dose/.07):1
 if(carry)displacedLiquid??=new Float32Array(cells)
 // Fold a little of the clay below the free surface into each moving stroke.
 let pickup=0,binder=0
 for(let v=v0;v<=v1;v++)for(let u=u0;u<=u1;u++){
  const i=v*W+u,a=(u-X)/R,b=(v-Y)/R
  const z=Math.max(0,1-a*a-1.18*b*b)
  const w=z*z
  if(!w)continue
  const stir=dose*w
  worked[i]=Math.min(6,worked[i]+stir)
  // A fresh piece of fruit yields ahead of the finger before breaking
  // down. Repeated strokes eventually work the same pulp into the bed.
  const mobile=carry*limit(1-worked[i]*.29)
  if(curd[i]>.00001){
   // Crush only the grain beneath the pad. A small oil fraction seeps
   // out while the rest joins the clay or piles up ahead of this stroke.
   const crushed=curd[i]*(1-Math.exp(-stir*(1.68+.39*limit(worked[i]))*(1-.78*mobile)))
   const oil=confinement.solidCore?0:(.17+.83*limit(confinement.juiceYield??0))*crushed
   curd[i]-=crushed;dye[i]+=crushed-oil;water[i]+=oil
   // The centre of a fresh lobe travels almost as a unit. Its margins
   // shear away and the pronounced radial squeeze fades as it breaks down.
   const grip=w*(1+.58*mobile*(1-w))
   const shift=curd[i]*Math.min(.76+.19*mobile,stir*.97+mobile*grip*.97)
   const xx=limit(u+W*((.89+.44*mobile)*dx+(.037*radial*(1-mobile)+.11*mobile*dose)*a),u0,u1-.001)
   const yy=limit(v+W*((.89+.44*mobile)*dy+(.031*radial*(1-mobile)+.096*mobile*dose)*b),v0,v1-.001)
   const j=(yy|0)*W+(xx|0),f=xx%1,g=yy%1
   if(mass[j]>(carry?.046:.115)){
    curd[i]-=shift
    displacedCurd[j]+=shift*(1-f)*(1-g);displacedCurd[j+1]+=shift*f*(1-g)
    displacedCurd[j+W]+=shift*(1-f)*g;displacedCurd[j+W+1]+=shift*f*g
   }
  }
  // Move a wet front with the stroke. At a stationary re-press the
  // radial part alone displaces juice. Only the existing local supply
  // can move, and only the liquid may run ahead of the fruit.
  if(carry&&water[i]>.00001&&mass[i]>.045){
   const xx=limit(u+W*(1.38*dx+.116*a*dose),u0,u1-.001)
   const yy=limit(v+W*(1.38*dy+.108*b*dose),v0,v1-.001)
   const j=(yy|0)*W+(xx|0),f=xx%1,g=yy%1
   if(!confinement.sealed||!(beyondSeal[j]||beyondSeal[j+1]||beyondSeal[j+W]||beyondSeal[j+W+1])){
    const amount=water[i]*(.18*carry+.82*mobile)*w
    water[i]-=amount
    displacedLiquid[j]+=amount*(1-f)*(1-g);displacedLiquid[j+1]+=amount*f*(1-g)
    displacedLiquid[j+W]+=amount*(1-f)*g;displacedLiquid[j+W+1]+=amount*f*g
    const impulse=limit(amount*6)*w
    vx[j]+=impulse*(xx-u)*.18;vy[j]+=impulse*(yy-v)*.18
   }
  }
  const tint=water[i]*(1-Math.exp(-stir*1.56*(1-mobile*.85)))*limit((mass[i]-.04)*8)
  water[i]-=tint
  dye[i]+=tint
  const carried=dye[i]*Math.min(.47,travel*11*w)
  const lift=(mass[i]>0?dye[i]-carried:0)*Math.min(.64,stir*(.34+.39*Math.min(2,worked[i])))
  pickup+=lift;dye[i]-=lift+carried
  binder+=w*mass[i]
  if(travel>0&&carried>0){
   const curl=(a*dy-b*dx)*.45
   const xx=limit(u+W*(dx*.86+curl*b),u0,u1-.001)
   const yy=limit(v+W*(dy*.86-curl*a),v0,v1-.001)
   const j=(yy|0)*W+(xx|0),f=xx%1,g=yy%1
   paint[j]+=carried*(1-f)*(1-g);paint[j+1]+=carried*f*(1-g)
   paint[j+W]+=carried*(1-f)*g;paint[j+W+1]+=carried*f*g
  }
 }
 const tint=binder>0?pickup/binder:0
 for(let v=v0;v<=v1;v++)for(let u=u0;u<=u1;u++){
  const i=v*W+u,a=(u-X)/R,b=(v-Y)/R
  const z=Math.max(0,1-a*a-1.18*b*b)
  dye[i]+=paint[i]+tint*z*z*mass[i]
  curd[i]+=displacedCurd[i];displacedCurd[i]=0
  if(carry){water[i]+=displacedLiquid[i];displacedLiquid[i]=0}
  paint[i]=0
 }
}
function coat(){
 for(let i=0;i<cells;i++){
  const j=i*4
  clayData[j+2]=dye[i]/(.26+.74*mass[i])
  clayData[j+3]=worked[i]
 }
}

// Relaxed clay is transported along a stroke. Each cell passes a fraction
// to a neighbouring cell, carrying the same fraction of its embedded dye.
let blended=false,finish=0
const sent=new Float32Array(cells)
function dragClay(x,y,dx,dy,pair){
 const step=Math.hypot(dx,dy)
 if(step<.00008)return
 const R=(pair?.246:.189)*W
 const X=x*W,Y=y*W
 const x0=Math.max(2,Math.floor(X-R)),x1=Math.min(W-3,Math.ceil(X+R))
 const y0=Math.max(2,Math.floor(Y-R)),y1=Math.min(W-3,Math.ceil(Y+R))
 const sx=Math.sign(dx),sy=Math.sign(dy)*W
 const scale=Math.min(.72,(pair?.46:.38)*W*step)/(Math.abs(dx)+Math.abs(dy))
 for(let v=y0;v<=y1;v++)for(let u=x0;u<=x1;u++){
  const i=v*W+u
  const w=limit(1-((u-X)**2+(v-Y)**2)/(R*R))
  const movable=limit((mass[i]-.104)*3)*limit(.14+.48*worked[i]+finish)
  if(!movable||!w)continue
  const rate=scale*movable*w*w
 if(confinement.sealed){
  const bx=Math.abs(dx)*limit((clearance[i]-clearance[i+sx])*10)*(1-clearance[i+sx])
  const by=Math.abs(dy)*limit((clearance[i]-clearance[i+sy])*10)*(1-clearance[i+sy])
  const blocked=rate*mass[i]*(bx+by)
  // Divert blocked flow along the seal, carrying the same dye fraction.
  if(blocked>0){
   const tangent=bx>by?W:1
   for(const dest of [i-tangent,i+tangent]){
    const slide=blocked*.37*limit(clearance[dest]*6)*limit(1.55-mass[dest])
    const pigment=slide*dye[i]/mass[i]
    sent[i]-=slide;sent[dest]+=slide;paint[i]-=pigment;paint[dest]+=pigment
   }
  }
  wallY+=blocked*(v+.5)/W;wallLoad+=blocked;wallMoment+=blocked*(u+.5)/W
 }
  const a=rate*Math.abs(dx)*clearance[i+sx]*limit(1.65-mass[i+sx])
  const b=rate*Math.abs(dy)*clearance[i+sy]*limit(1.65-mass[i+sy])
  sent[i]-=mass[i]*(a+b);sent[i+sx]+=mass[i]*a;sent[i+sy]+=mass[i]*b
  paint[i]-=dye[i]*(a+b);paint[i+sx]+=dye[i]*a;paint[i+sy]+=dye[i]*b
 }
 for(let v=y0-1;v<=y1+1;v++)for(let u=x0-1;u<=x1+1;u++){
  const i=v*W+u
  mass[i]+=sent[i];sent[i]=0
  dye[i]+=paint[i];paint[i]=0
 }
}
// A fruit can soften while juice still pools on the thin outer edge.
// Never count that runoff as unworked pulp or swallow it on finishing.
function pulpContact(depth){return limit((depth-.34)*6)}
function soften(dt){
 if(front<610||finish===1)return
 if(!blended){
  let mixedMass=0,weight=0,free=0
  for(let i=0;i<cells;i++){
   mixedMass+=mass[i]*Math.min(1,worked[i]*.84)
   // Oil outside the dough can be wiped back in, but cannot keep
   // an otherwise homogeneous centre from becoming stretchable.
   weight+=mass[i]
   // Loose shreds that have been squeezed onto the tray no longer
   // stiffen the centre. Leave them out there when it softens.
   free+=confinement.pulpCarry?
    (curd[i]+water[i])*pulpContact(mass[i]):
    curd[i]+water[i]*limit(mass[i]*6)
  }
  if(mixedMass<.81*weight||free>reservoir*.065)return
  // A worked fold keeps loading the trapped wax. Feed the stored shear
  // through the same cuts as a drag, with time for each new facet to show.
  // Never let a change in the bulk colour retire a whole plate.
  const absorbed=free<=reservoir*.018
  const uniform=absorbed&&mixedMass>=.908*weight
  // The soft rim may spread past the worked area. Allow a separate finish
  // threshold only when all fragments have settled. Keep cutting unchanged.
  const mixed=absorbed&&mixedMass>=(confinement.finishCoverage??.908)*weight
  let readyToFinish=mixed
  let budget=0
  // Releasing the pad removes shear. Loose grit can settle, but chips
  // must keep their shape until the user starts kneading again.
  for(const f of fingers.values()){
   if(f.travel>.015&&Math.hypot(f.mx,f.my)>.00015){budget=6;break}
  }
  for(const c of flakes){
   if(c.stage===6)continue
   readyToFinish=false
   if(c.stage>=4){
    // Finish trapped crumbs only under sustained shear in a worked bed.
    if(!mixed||!budget||confinement.flexiblePeel||c.sinceCut<.42)continue
    strike(c,c.x,c.y,true,true)
    budget--
    continue
   }
   const i=contactIndex(c.x,c.y),load=worked[i]
   if(!budget||!c.face||load<.22&&c.stage<2&&mass[i]>.08&&c.visibleLift>.13)continue
   if(!uniform&&load<1.12)continue
   const delay=.157+.023*c.stage+.086*(1-limit(load*.53))+.045*Math.abs(Math.sin(35*c.x-97*c.y))
   if(c.sinceCut<delay)continue
   strike(c,c.x,c.y,true,true)
   budget--
  }
  if(!readyToFinish)return
  blended=true
  // The last sugar fragment can sink under two stationary fingers.
  // Only separation added after the mash forms can load its new spring.
  if(materialMotion&&fingers.size===2){
   for(const f of fingers.values()){f.ox=f.x;f.oy=f.y}
  }
  progress()
 }
 const duration=confinement.finishMs??510
 finish=limit(finish+dt/duration)
 const fraction=finish===1?1:1-Math.exp(-dt*4.36/duration)
 for(let i=0;i<cells;i++){
  const blend=fraction*(confinement.pulpCarry?pulpContact(mass[i]):1)
  const oil=water[i]*blend*(confinement.pulpCarry?1:limit((mass[i]-.04)*8))
  const rest=oil+curd[i]*blend
  curd[i]*=1-blend;water[i]-=oil;dye[i]+=rest
 }
 for(const c of flakes){
  c.sink=Math.min(1,c.sink+dt/437)
  if(finish===1){c.stage=6;c.face=null}
 }
}

// Kelvin–Voigt recovery for the elastic part of a two-finger stretch.
// Permanent flow remains in the underlying height and dye grids.
let strain=0,strainX=1,strainY=0
// Optional underdamped return after blending. A half-cycle takes reboundMs
// and leaves 4.3% overshoot. Advance the spring exactly for the frame length.
// Velocity is measured per radian. Neither mass nor dye is pulled back.
let padVelocity,stretchVelocity=0,strainBias=0,biasVelocity=0
function returnSpring(dt){
 const phase=Math.PI*dt/confinement.reboundMs
 const loss=Math.exp(-phase),c=loss*Math.cos(phase),s=loss*Math.sin(phase)
 return {xx:c+s,xv:s,vx:-2*s,vv:c-s}
}
function relaxPressure(dt,decay){
 if(blended&&confinement.reboundMs){
  const {xx,xv,vx,vv}=returnSpring(dt)
  padVelocity??=new Float32Array(map.length/4)
  for(let i=3,k=0;i<map.length;i+=4,k++){
   const x=map[i],v=padVelocity[k]
   map[i]=xx*x+xv*v
   padVelocity[k]=vx*x+vv*v
  }
  return
 }
 const slow=Math.exp(-dt/(226+121*finish))
 for(let i=3;i<map.length;i+=4){
  const softness=limit((map[i-1]-.3)*1.65)
  map[i]*=blended?slow:decay+(slow-decay)*softness
 }
}
function recover(dt){
 let target=0
 if(blended&&fingers.size===2){
  const [l,r]=fingers.values()
  const x=r.x-l.x,y=r.y-l.y
  const d=Math.hypot(x,y)
  if(d>.02&&l.gripped&&r.gripped){
   strainX=x/d;strainY=y/d
   if(confinement.reboundMs){l.end=-1;r.end=1}
   const len=Math.hypot(r.ox-l.ox,r.oy-l.oy)
   target=limit((d-len)*(confinement.sealed?.31:.45),-.072,confinement.reach)
  }
 }
 if(!target&&confinement.reboundMs&&blended){
  const {xx,xv,vx,vv}=returnSpring(dt)
  // The pad still in contact retains tension at its end while the free
  // end recoils. Store the mean and half-difference for spatial sampling.
  const pad=fingers.size===1?fingers.values().next().value:null
  const held=pad?.gripped?pad.end:0
  const end=sign=>{
   const x=strain+sign*strainBias,v=stretchVelocity+sign*biasVelocity
   if(sign===held)return [x*Math.exp(-dt/1360),0]
   const a=xx*x+xv*v,b=vx*x+vv*v
   return Math.abs(a)+Math.abs(b)<.0001?[0,0]:[a,b]
  }
  const [left,vl]=end(-1),[right,vr]=end(1)
  strain=(right+left)*.5;strainBias=(right-left)*.5
  stretchVelocity=(vr+vl)*.5;biasVelocity=(vr-vl)*.5
  return
 }
 stretchVelocity=strainBias=biasVelocity=0
 const rate=target===0?302:54
 strain+=(target-strain)*(1-Math.exp(-dt/rate))
 if(!target&&Math.abs(strain)<.00025)strain=0
}


// Plastic deformation: remove a finite volume from the contact patch,
// deposit it along a directional rim, then relax steep slopes.
// Soft gusset around the heat seal: keep displaced clay inside the film.
// Vary its free span with the local folds instead of stamping a square rim.
const clearance=new Float32Array(cells),pouchRoom=clearance.slice(),openRoom=clearance.slice()
let confinement=eggModes.wrapped.physics
function setBoundary(profile){
 const rebag=profile.sealed&&!confinement.sealed
 confinement=profile
 rimPress.level=wallY=wallLoad=wallMoment=0
 clearance.set(profile.sealed?pouchRoom:openRoom)
 if(!rebag)return false
 gatherAtSeal()
 if(materialMotion?.moveBed&&profile.solidCore)return false
 if(suspended?.outside&&opened[0]){
  suspended.outside.rebag()
  gatherDough()
 }else if(!profile.solidCore||!opened[0]||!gatherDough())return false
 // A settled mash has no pending tick. Refresh the contact and surface
 // data together without advancing the tear, recoil or audio clocks.
 softSurface()
 coat()
 updateFillingTextures()
 return true
}
const mass=new Float32Array(cells),bed0=new Float32Array(cells),clayDelta=new Float32Array(cells)
const clayData=new Float32Array(cells*4),loadMap=new Float32Array(cells)
// Fold only the overhang back along its radius. A deep fold needs a
// wider landing area so it doesn't turn into a ridge one cell thick.
function gatherDough(fraction=1){
 let moved=false
 const room=j=>pouchRoom[j]*Math.max(.05,1.65-mass[j])
 for(let i=0;i<cells;i++){
  if(pouchRoom[i]||!(mass[i]||dye[i]||curd[i]))continue
  const x=i%W,y=Math.floor(i/W)
  const dx=(W-1)/2-x,dy=(W-1)/2-y
  const radius=Math.max(Math.abs(dx),Math.abs(dy))
  const inward=k=>Math.round(y+k*dy/radius)*W+Math.round(x+k*dx/radius)
  let edge=1
  while(edge<radius&&!pouchRoom[inward(edge)])edge++
  const end=Math.min(radius,2*edge+4)
  let total=0
  for(let k=edge;k<=end;k++)total+=room(inward(k))
  if(!total)continue
  for(let k=edge;k<=end;k++){
   const j=inward(k)
   const share=fraction*room(j)/total
   const added=mass[i]*share,filling=curd[i]*share
   if(added)worked[j]+=(worked[i]-worked[j])*added/(mass[j]+added)
   if(filling)seamLip[j]+=(seamLip[i]-seamLip[j])*filling/(curd[j]+filling)
   mass[j]+=added
   dye[j]+=dye[i]*share
   curd[j]+=filling
  }
  mass[i]*=1-fraction;dye[i]*=1-fraction;curd[i]*=1-fraction
  if(fraction===1)worked[i]=seamLip[i]=0
  moved=true
 }
 return moved
}
function initDough(){
 for(let i=0;i<cells;i++){
 const x=(i%W+.5)/W-.5,y=((i/W|0)+.5)/W-.5
 const r=shellShape?shellShape.radius(.5+x,.5+y)**2:(x/.411)**2+(y/.304)**2
 const side=Math.abs(x+.012*Math.sin(18*y)+.008*Math.sin(23*y-12*x))
 const top=Math.abs(y+.014*Math.sin(13*x)+.008*Math.cos(24*x+15*y))
 const edge=((side/.419)**3.6+(top/.339)**3.6)**(1/3.6)
 pouchRoom[i]=(confinement.solidCore||suspended?.wrap)&&beyondSeal[i]?0:limit((1-edge)*8)
 openRoom[i]=materialMotion||suspended?.outside?1:limit((.469-Math.max(side,top))*22)
 mass[i]=bed0[i]=Math.sqrt(Math.max(0,1-r))
 }
 setBoundary(confinement)
 loadMap.fill(0);clayData.fill(0)
 padVelocity?.fill(0);stretchVelocity=strainBias=biasVelocity=0
}
function displace(x,y,dx,dy,r,amount){
 let sum=0,weight=0
 const lo=Math.max(1,Math.floor((x-r*1.7)*W)),hi=Math.min(W-2,Math.ceil((x+r*1.7)*W))
 const top=Math.max(1,Math.floor((y-r*1.5)*W)),bottom=Math.min(W-2,Math.ceil((y+r*1.5)*W))
 const len=Math.hypot(dx,dy)+.00001
 const kneaded=limit(worked[contactIndex(x,y)]*.66)
 const eccentric=.13*kneaded*Math.sin(19*x+17*y+ruptureSeed)
 for(let v=top;v<=bottom;v++)for(let u=lo;u<=hi;u++){
 const i=v*W+u,a=((u+.5)/W-x)/r,b=((v+.5)/W-y)/(r*.78)
 const l=Math.sqrt(a*a+b*b)
 const amt=Math.max(0,mass[i]-.139)*Math.min(.71,amount)*(1-.43*kneaded)*Math.max(0,1-l*l)**2
 mass[i]-=amt;sum+=amt
 const toward=limit((dx*a+dy*b)/len,-1,1)
 const rim=.99+eccentric+.11*kneaded*toward
 const falloff=.29+.26*kneaded
 const room=limit(1.64-.38*kneaded-mass[i],.025,1)
 loadMap[i]=limit(mass[i]*12+(confinement.sealed?0:.105))*Math.exp(-(((l-rim)/falloff)**2))*(1+.89*toward)*room*clearance[i]
 weight+=loadMap[i]
 }
 if(weight>0)for(let v=top;v<=bottom;v++)for(let u=lo;u<=hi;u++)mass[v*W+u]+=sum*loadMap[v*W+u]/weight
}
// Pressure is accumulated at the actual blocked cells, not the pointer.
const rimPress={x:.5,y:.5,level:0}
let wallY=0
let sealForce=0,sealX=.5,sealY=.5,wallLoad=0,wallMoment=0
function relaxDough(dt){
 // The collapsing shell drives material outward. A confined front has
 // nowhere to go at the seam and piles up against it.
 // Once fibres break, release the stored pressure briefly. Then let
 // gradients level out, including at the dry side of a finger track.
 const puree=finish*(confinement.pureeSpread??0)
 // Extend the settling time without multiplying the outward impulse.
 const release=puree*(1-finish)*Math.min(1.42,dt*.082)*510/(confinement.finishMs??510)
 const spread=release+limit((630-front)/400)*Math.min(.24,dt*.015)*(confinement.outwardFlow??1)
 // A cohesive dough gathers its thin outer skirt into the thicker fold.
 // Leave room at the canvas edge for an actual extension on the next pull.
 const gather=finish*Math.min(.18,dt*(confinement.cohesion??0))
 const target=limit(wallLoad*3/Math.max(1,dt))
 if(wallLoad>.001){
  rimPress.x=wallMoment/wallLoad;rimPress.y=wallY/wallLoad
 }
 const held=[...fingers.values()].some(f=>Math.hypot(f.x-rimPress.x,f.y-rimPress.y)<.15)
 rimPress.level+=(target-rimPress.level)*(1-Math.exp(-dt/(target>rimPress.level?36:held?530:145)))
 let resistance=wallLoad,centre=wallMoment,centreY=wallY
 wallY=0
 wallLoad=wallMoment=0
 clayDelta.fill(0)
 for(let i=W;i<cells-W;i++){
 if(!mass[i]&&!mass[i+1]&&!mass[i+W])continue
 for(let j=i+1;j<=i+W;j+=W-1){
 const d=mass[i]-mass[j]
 const soft=limit(Math.min(worked[i],worked[j])*.83)*limit(Math.min(mass[i],mass[j])*4)
 // Flux may flow away from a seal but cannot push further into the sealed edge.
 const room=limit(clearance[d>0?j:i]*3.4)
 const axis=((j===i+1?i%W:Math.floor(i/W))+1)/W-.5
 const source=axis>0?i:j,target=axis>0?j:i
 const outward=spread*Math.abs(axis)*Math.max(0,mass[source]-.07)
 const space=limit(clearance[target]*2.3)*limit(1.3-mass[target])
 if(confinement.sealed&&pouchRoom[target]<.42){
  const force=outward*(1-space)
  resistance+=force;centre+=force*(i%W+.5)/W;centreY+=force*((i/W|0)+.5)/W
 }
 let inward=0
 if(gather&&mass[target]>0){
  const cross=((j===i+1?Math.floor(i/W):i%W)+.5)/W-.5
  const rim=limit((axis*axis+cross*cross-.123)*11)
  inward=gather*rim*Math.abs(axis)*2*mass[target]*limit(1.28-mass[source])*limit(4*clearance[source])
 }
 const move=Math.sign(d)*Math.max(0,Math.abs(d)-(.065-.059*soft)*(1-.98*puree))*Math.min(.205-release*.14,.009*dt)*room+
   Math.sign(axis)*(outward*space-inward)
 clayDelta[i]-=move;clayDelta[j]+=move
 }
 }
 for(let i=0;i<cells;i++){
 mass[i]+=clayDelta[i]
 }
 materialMotion?.moveBed?.({width:W,mass,dye,curd,worked,seamLip,room:pouchRoom})
 sealForce=resistance
 if(resistance){sealX=centre/resistance;sealY=centreY/resistance}
 softSurface()
}
// Shade a continuous clay surface at the bag seam. A separable binomial
// filter prevents a steep one-cell step from becoming two specular outlines.
// Raw heights remain unchanged for contact, pressure and transport.
const horizontal=new Float32Array(cells)
function softSurface(){
 for(let i=3;i<cells-3;i++){
  horizontal[i]=(20*mass[i]+15*(mass[i-1]+mass[i+1])+6*(mass[i-2]+mass[i+2])+mass[i-3]+mass[i+3])/64
 }
 for(let i=3*W;i<cells-3*W;i++){
  const h=(20*horizontal[i]+15*(horizontal[i-W]+horizontal[i+W])+6*(horizontal[i-2*W]+horizontal[i+2*W])+horizontal[i-3*W]+horizontal[i+3*W])/64
  clayData[4*i+1]=h;clayData[4*i]=h-bed0[i]
 }
}

// Advect the material coordinates and fracture field with the finger.
function push(x,y,dx,dy,r,damage,force,spread,sy=1){
 const X=x*N,Y=y*N,R=r*N
 const warp=spread||dx||dy
 const top=Math.max(0,Math.floor(Y-R*sy)),bottom=Math.min(N,Math.ceil(Y+R*sy))
 if(top>=bottom)return
 if(warp){
  // Backtracing never exceeds the pad translation plus its radial spread.
  // Include both bilinear rows, even if a long stroke reaches the rim.
  const halo=Math.ceil(Math.abs(dy)*N+Math.abs(spread)*R*sy)+1
  const start=4*N*Math.max(0,top-halo)
  copy.set(map.subarray(start,4*N*Math.min(N,bottom+halo)),start)
 }
 for(let j=top;j<bottom;j++){
 for(let i=Math.max(0,Math.floor(X-R));i<Math.min(N,X+R);i++){
 const a=(i-X)/R,b=(j-Y)/(R*sy),k=1-a*a-b*b
 if(k<=0)continue
 let w=k*k,id=4*(j*N+i)
 if(warp){
 const edge=suspended?.outside&&!confinement.sealed?1:limit((Math.min(i,j,N-i,N-j)/N-.064)*14)
 const u=limit(i-(dx*N+a*spread*R)*w*edge,0,N-1.001),v=limit(j-(dy*N+b*spread*R*sy)*w*edge,0,N-1.001)
 const l=4*(Math.floor(v)*N+Math.floor(u)),f=u-Math.floor(u),g=v-Math.floor(v)
 for(let c=0;c<3;c++){
 const p=l+c,below=p+4*N
 map[id+c]=((1-f)*copy[p]+f*copy[p+4])*(1-g)+((1-f)*copy[below]+f*copy[below+4])*g
 }
 map[id]+=(u-i)/N;map[id+1]+=(v-j)/N
 }
 map[id+2]=limit(map[id+2]+damage*w,0,2.6)
 if(force*w>=map[id+3]){
  map[id+3]=force*w
  if(padVelocity)padVelocity[id/4]=0
 }
 }}
}
function materialAt(x,y){
 return map[4*(Math.floor(limit(y,.01,.99)*N)*N+Math.floor(limit(x,.01,.99)*N))+2]
}
function knead(x,y,amount){
 // Push clay out of the depression, without erasing the plastic strain on release.
 push(x,y,0,0,.224,amount,.52,.154,.76)
}

// Sample at the current finger position after this stroke's displacement.
// Audio receives two scalars and never needs to read or mutate these grids.
function surfaceAtContact(x,y){
 const k=contactIndex(x,y)
 return {
  wet:limit(2.5*water[k]+1.2*dye[k]+2*curd[k]),
  freeLiquid:limit(2.5*water[k]),
  workedHere:limit(worked[k]*.58+finish)
 }
}

;
// A contact map couples the projected wax to the clay surface. R is local
// plate exposure (0 = buried), G the meniscus around the edges, B the wax
// still in the paste, A the pressure ridge retained by a recent stroke.
const contactTex=new Float32Array(cells*4)
const grist=new Float32Array(cells),ridgeTrace=new Float32Array(cells)
const coverMask=new Float32Array(cells),liftMask=new Float32Array(cells)
const waxOwner=new Int16Array(cells),edgeSoft=new Float32Array(cells)
function cleanContact(){
 for(const a of [contactTex,grist,ridgeTrace,waxOwner,liftMask,coverMask,edgeSoft,driftWax])a.fill(0)
}
function depositWax(x,y,amount,rad){
 const X=x*W,Y=y*W,R=Math.max(2,rad*W)
 for(let v=Math.max(1,Math.floor(Y-R));v<Math.min(W-1,Y+R);v++){
  for(let u=Math.max(1,Math.floor(X-R));u<Math.min(W-1,X+R);u++){
   const i=v*W+u
   const z=1-((u+.5-X)**2+(v+.5-Y)**2)/(R*R)
   if(z>0)grist[i]=Math.min(1,grist[i]+amount*z*(.83+.17*Math.sin(34*u-2*v)))
  }
 }
}
// Transfer crumbs with the sticky paste. Fragments wear away only under the pad.
const driftWax=new Float32Array(cells)
function smearWax(x,y,dx,dy,dose){
 const R=.172*W,X=x*W-.5,Y=y*W-.5
 const x0=Math.max(1,Math.floor(X-R)),x1=Math.min(W-2,Math.ceil(X+R))
 const y0=Math.max(1,Math.floor(Y-R)),y1=Math.min(W-2,Math.ceil(Y+R))
 const sx=Math.sign(dx),sy=Math.sign(dy)*W
 const len=Math.hypot(dx,dy)+.000001
 for(let v=y0;v<=y1;v++)for(let u=x0;u<=x1;u++){
  const i=v*W+u,a=(u-X)/R,b=(v-Y)/R,z=1-a*a-b*b
  if(z<=0)continue
  const front=(dx*a+dy*b)/len
  const slip=limit((1.45+front)*dose*z)
  ridgeTrace[i]=limit(ridgeTrace[i]*(1.-slip*.68)+slip*(front+.24),-.25,1)
  if(!grist[i])continue
  const w=grist[i]*z*limit(len*W*.5)/(Math.abs(dx)+Math.abs(dy)+.000001)
  const a1=w*Math.abs(dx),b1=w*Math.abs(dy)
  driftWax[i]-=a1+b1;driftWax[i+sx]+=a1;driftWax[i+sy]+=b1
  grist[i]*=Math.exp(-dose*z*1.24)
 }
 for(let v=y0-1;v<=y1+1;v++)for(let u=x0-1;u<=x1+1;u++){
  const i=v*W+u
  grist[i]=limit(grist[i]+driftWax[i]);driftWax[i]=0
 }
}
function beginContact(){
 waxOwner.fill(0);coverMask.fill(0);liftMask.fill(0)
}
// Project a tilted plate against the actual local clay height. Its high
// corner stays exposed while the opposite edge is swallowed by the fold.
const plateHits=[]
function seatPlate(c,pts,co,si,st,age,anchor){
 const k=contactIndex(c.x,c.y),index=c.renderIndex
 const cx=c.x*W,cy=c.y*W
 const center=clayData[4*k+1]
 const tiny=c.stage>=3
 const exposed=1-(c.immersed||0)
 const factor=tiny?.58:1
 const slope=st*(tiny?.87:1.13)
 let min=W,max=0
 for(const pt of pts){const y=pt[1]*W/768;min=Math.min(min,y);max=Math.max(max,y)}
 const hits=plateHits
 const emergence=limit((age-.026)/.205)
 const submerge=emergence*(.165+.32*c.sink+.018*c.stage)
 let peak=0
 for(let v=Math.max(1,Math.floor(min));v<=Math.min(W-2,Math.ceil(max));v++){
  const py=(v+.5)*768/W
  hits.length=0
  for(let j=0;j<pts.length;j++){
   const a=pts[j],b=pts[(j+1)%pts.length]
   if((a[1]>py)!==(b[1]>py))hits.push((a[0]+(b[0]-a[0])*(py-a[1])/(b[1]-a[1]))*W/768)
  }
  if(hits.length>2)hits.sort((a,b)=>a-b)
  else if(hits[0]>hits[1]){const s=hits[0];hits[0]=hits[1];hits[1]=s}
  for(let j=1;j<hits.length;j+=2){
   for(let u=Math.max(1,Math.ceil(hits[j-1]-.5));u<Math.min(W-1,hits[j]-.5);u++){
    const i=v*W+u,dx=(u+.5-cx)/W,dy=(v+.5-cy)/W
    if(c.anchored){
     anchor?.cells.push(i)
     peak=1;coverMask[i]=exposed;liftMask[i]=1;waxOwner[i]=index+1
     continue
    }
    const clay=clayData[4*i+1]
    const tilt=slope*(dx*co+dy*si)
    const high=limit((center-clay)*1.24,-.55,.45)*factor
    const rise=limit(map[indexes[i]+3]*.27+ridgeTrace[i]*.82+water[i]*.49+dye[i]*.36+curd[i]*1.42)
    const active=limit(worked[i]*.45)
    const edge=limit(1.05-39*(dx*dx+dy*dy))
    const above=.54+.11*edge+.085*(c.thick-1.6)+high+tilt*5.3-submerge-rise*.76-active*.35
    // The freshly fractured cross section remains proud of wet clay until
    // the next fold starts burying these smaller faces.
    const facet=c.stage>=2?(.135+(tiny?.101:0))*(1.-.73*active):0
    // A rim that has not broken away is held by the sticky bed. The
    // upturned lip can still catch a finger, the immersed side cannot.
    const heel=limit(.47-(dx*co+dy*si)*5.4)
    const wrap=c.stage<2?emergence*(.04+.24*heel+.09*limit(clay-.34)+.05*channels[i]):0
    const coating=(confinement.skinLift||0)*(1.-active)*(1.-rise)
    const height=limit(above+.05+facet-wrap+coating)
    // A hard chip rides the mash until repeated local folding buries it.
    const lip=confinement.solidCore&&c.stage>=2?.53*(1-.79*active)*(1-c.sink):0
    const lift=Math.max(lip,height)*exposed
    peak=Math.max(peak,lift)
    coverMask[i]=exposed;liftMask[i]=lift;waxOwner[i]=index+1
   }
  }
 }
 c.visibleLift=peak
}
function finishContact(dt){
 const fade=Math.exp(-dt/433)
 for(let i=3;i<cells-3;i++){
  edgeSoft[i]=(.26*coverMask[i]+.21*(coverMask[i-1]+coverMask[i+1])+.116*(coverMask[i-2]+coverMask[i+2])+.044*(coverMask[i-3]+coverMask[i+3]))
 }
 for(let i=3*W;i<cells-3*W;i++){
  const b=.26*edgeSoft[i]+.21*(edgeSoft[i-W]+edgeSoft[i+W])+.116*(edgeSoft[i-2*W]+edgeSoft[i+2*W])+.044*(edgeSoft[i-3*W]+edgeSoft[i+3*W])
  const j=i*4
  ridgeTrace[i]*=fade
  contactTex[j]=liftMask[i]
  contactTex[j+1]=b
  contactTex[j+2]=grist[i]*(1-finish)
  contactTex[j+3]=ridgeTrace[i]
 }
}
// The intact coating is a curved sheet. Neighbouring plates share the same
// irregular cut edges before the pressure wave opens up the seams.
let waxDirty=false,waxVisible=false
const flakes=[],waxCanvas=document.createElement('canvas'),wc=waxCanvas.getContext('2d')
waxCanvas.width=waxCanvas.height=768
// The projection changes every frame, but each polygon owns its point pairs.
// Splitting creates a new polygon; the children must not share scratch space.
const projectedPlates=new WeakMap()
// An intact caramel plate stays flat until cut. Reuse its path, coverage
// and colour gradient while bonded, but replay the hits in current draw
// order so a free chip can still hide it. Rebagging may move the plate.
const anchorPlates=new WeakMap()
const hairline=new Path2D()
for(let k=-13;k<=13;k++)hairline.lineTo(k*10,Math.sin(k*1.31)*2+Math.sin(k*4.7)*1.7)
const glint=wc.createRadialGradient(0,0,0,0,0,50)
glint.addColorStop(0,'#fffffff4');glint.addColorStop(.26,'#ffffff82');glint.addColorStop(1,'#ffffff00')
// Include old and new painted rows so moving fragments and resets erase
// their previous footprint. Keep the canvas at the original resolution.
let waxTop=768,waxBottom=0
function markWax(y,r){
 waxTop=Math.min(waxTop,Math.max(0,Math.floor(y-r)))
 waxBottom=Math.max(waxBottom,Math.min(768,Math.ceil(y+r)))
}
function cutWax(poly,a,b,d){
 const out=[]
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length]
  const u=p[0]*a+p[1]*b-d,v=q[0]*a+q[1]*b-d
  if(u<=0)out.push(p)
  if(u*v<0)out.push([p[0]+u/(u-v)*(q[0]-p[0]),p[1]+u/(u-v)*(q[1]-p[1])])
 }
 return out
}
function clearWax(){
 if(!waxVisible)return
 if(!suspended?.shadowOnly)wc.clearRect(0,0,768,768)
 waxDirty=true
 waxVisible=false
}
function seedShell(){
 flakes.length=0;crumbs.length=0;clearWax()
 const oval=[],sites=[]
 for(let i=0;i<52;i++){
  const a=i*2*Math.PI/52
  oval.push(shellShape?shellShape.point(Math.cos(a),Math.sin(a)):[.5+.408*Math.cos(a),.5+.303*Math.sin(a)])
 }
 // Coarser shell over the flanks, smaller plates over the loading patch.
 for(const [n,r] of confinement.shellRings||[[11,.783],[6,.402],[2,.109]]){
  const phase=range(0,Math.PI*2)
  for(let j=0;j<n;j++){
   const a=phase+(j+range(-.23,.23))*Math.PI*2/n
   const d=r*range(.85,1.08)
   sites.push(shellShape?shellShape.point(d*Math.cos(a),d*Math.sin(a)):[.5+.4*d*Math.cos(a),.5+.3*d*Math.sin(a)])
  }
 }
 for(const [x,y] of sites){
  let poly=oval
  for(const [u,v] of sites){
   const a=u-x,b=v-y
   if(a||b)poly=cutWax(poly,a,b,(a*(u+x)+b*(v+y))*.5)
  }
  const edge=[]
  for(let i=0;i<poly.length;i++){
   const p=poly[i],q=poly[(i+1)%poly.length]
   const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.009)
   for(let j=0;j<n;j++){
    const u=p[0]+(q[0]-p[0])*j/n,v=p[1]+(q[1]-p[1])*j/n
    const chip=.0009*Math.sin(547*v+431*u)
    edge.push([u-x+.005*Math.sin(52*v+34*u)+.0018*Math.sin(277*v)+chip,v-y+.006*Math.cos(55*u-13*v)+.0016*Math.sin(197*u)-chip])
   }
  }
  flakes.push({family:flakes.length,x,y,poly:edge,angle:0,twist:0,free:false,stage:0,flash:0,wear:0,size:range(.94,1),sink:0,thick:range(1.6,3.1)})
 }
}
// Split a raised sheet across the new pressure line. Keep both halves in
// the world position of the parent instead of spawning unrelated debris.
function splitWax(c){
 // Spatial centroids keep the two new faces on their parent's surface even
 // when one side has many more perimeter samples than the other.
 function shape(poly){
  let area=0,x=0,y=0
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const [a,b]=poly[j],[u,v]=poly[i],z=a*v-b*u
   area+=z;x+=(a+u)*z;y+=(b+v)*z
  }
  return {area:Math.abs(area)*.5,x:x/(3*area||1),y:y/(3*area||1)}
 }
 const base=shape(c.poly),area=base.area*c.size*c.size
 const spare=flakes.findIndex(q=>q.stage===6)
 // Do not tile the surface with hard chips smaller than the wet folds.
 const active=flakes.reduce((n,q)=>n+(q.stage<6),0)
 if(area<.00185||active>=76)return false
 let angle=c.slit-c.twist+Math.PI*.5
 if(c.stage>2){
  let x=base.x,y=base.y
  for(let i=0;i<2;i++){
   let best=-1,dx=0,dy=0
   for(const [u,v] of c.poly){
    const d=(u-x)**2+(v-y)**2
    if(d>best){best=d;dx=u-x;dy=v-y}
   }
   angle=Math.atan2(dy,dx)+range(-.26,.26)
   x+=dx;y+=dy
  }
 }
 const a=Math.cos(angle),b=Math.sin(angle)
 const d=c.stage===2?0:a*base.x+b*base.y+range(-.064,.064)*Math.sqrt(base.area)
 // Sample the same chipped line in opposite directions on both halves.
 // Short cuts keep their straight edge while broad breaks get small teeth.
 function fractureLine(poly){
  const edge=[]
  for(let j=0;j<poly.length;j++){
   const [x,y]=poly[j],[u,v]=poly[(j+1)%poly.length]
   edge.push(poly[j])
   if(Math.abs(a*x+b*y-d)+Math.abs(a*u+b*v-d)>1e-7)continue
   const length=Math.hypot(u-x,v-y),n=Math.floor(length/.006)
   for(let k=1;k<n;k++){
    const t=k/n,xx=x+(u-x)*t,yy=y+(v-y)*t
    const s=yy*a-xx*b+c.axis
    const height=Math.min(.0029,length*.036)*Math.sin(t*Math.PI)*(.67*Math.sin(s*171)+.38*Math.sin(s*456))
    edge.push([xx+a*height,yy+b*height])
   }
  }
  return edge
 }
 const halves=[cutWax(c.poly,a,b,d),cutWax(c.poly,-a,-b,-d)].map(fractureLine)
 const centers=halves.map(shape)
 if(centers.some(p=>p.area<base.area*.12))return false
 const ca=Math.cos(c.axis),sa=Math.sin(c.axis)
 const co=Math.cos(c.axis+c.twist),si=Math.sin(c.axis+c.twist)
 const ct=Math.cos(c.angle),st=Math.sin(c.angle)
 const scale=c.size*(1-.27*c.sink)
 const children=halves.map((poly,i)=>{
  const {x,y}=centers[i]
  const s=x*ca+y*sa,v=-x*sa+y*ca
  const u=s*ct+1.12*v*v*(1-ct)-1.12*s*s*st
  const sign=i?1:-1,chip=c.stage-2
  const size=c.size*[.966,.937,.89][chip]
  const gap=confinement.solidCore?.009*sign:0
  return {...c,face:null,wear:0,size,thick:Math.max(.66,c.thick*.8),
   toneShift:sign*(8+3*chip),
   x:c.x+(u*co-v*si)*scale+gap*a,y:c.y+(u*si+v*co)*scale+gap*b,
   poly:poly.map(([px,py])=>[px-x,py-y]),
   tilt:limit(c.tilt+sign*(.23-.034*chip),.11,1.12),
   turn:c.turn+sign*1.3,twist:c.twist+sign*.057}
 })
 Object.assign(c,children[0])
 if(spare<0)flakes.push(children[1])
 else flakes[spare]=children[1]
 return true
}
// Hit-test the projected polygon rather than its unbent bounding circle.
// The topmost drawn shell receives the tap. A hidden chip can't make a sound.
function hitWax(x,y){
 const k=contactIndex(x,y)
 if(blended||!opened[0]||mass[k]<.049||water[k]+1.83*curd[k]>.48)return null
 const c=flakes[waxOwner[k]-1]
 const minLift=(c?.stage>=2?.17:.25)+.10*limit(worked[k]*.65)
 if(!c?.face||c.stage>=6||c.opacity<.16||liftMask[k]<minLift)return null
 return wc.isPointInPath(c.face,x*768,y*768)?c:null
}
// A second press across a fresh crack still loads the faces on either
// side. Only reach for descendants of the last plate and only inside the pad.
let lastTap=null
function tapTarget(x,y,now){
 const direct=hitWax(x,y)
 if(direct)return {c:direct,x,y}
 if(!lastTap||blended||!opened[0])return
 // A stationary fingertip can land in the new hairline gap. The last
 // two cuts have a smaller catchment and a shorter settling time.
 const small=lastTap.stage>=4
 if(now-lastTap.time>(small?340:700))return
 const radius=small?limit(4/canvas.clientWidth,.008,.012):limit(8/canvas.clientWidth,.012,.022)
 const center=contactIndex(x,y)
 if(Math.hypot(x-lastTap.x,y-lastTap.y)>radius||mass[center]<.062||water[center]+1.83*curd[center]>.45)return
 let best,score=Infinity
 const n=Math.ceil(W*radius)
 for(let dy=-n;dy<=n;dy++)for(let dx=-n;dx<=n;dx++){
  const k=center+dy*W+dx,c=flakes[waxOwner[k]-1]
  if(!c||c.family!==lastTap.family||c.stage!==lastTap.stage)continue
  const u=(k%W+.5)/W,v=((k/W|0)+.5)/W
  const dist=Math.hypot(u-x,v-y)
  if(dist>radius||dist>=score||hitWax(u,v)!==c)continue
  best={c,x:u,y:v};score=dist
 }
 return best
}
const crumbs=[]
function crumble(c,x,y,n){
 // Loose edge grit shares a short displacement with the chip beneath it.
 const spread=.018+.016*c.size
 for(let i=0;i<n&&crumbs.length<4;i++){
  const a=range(0,6.283),speed=range(.035,.158),d=range(.001,spread*.45)
  const u=Math.cos(a),v=Math.sin(a)
  crumbs.push({x:x+d*u,y:y+d*v,vx:speed*u,vy:speed*v,a,turn:range(-6,6),
   life:1,fade:range(5,8),r:range(1.7,3.7)*(.66+.43*c.size)})
 }
}
let lastGrain=-1
function absorbWax(c){
 depositWax(c.x,c.y,.42,.025+.011*c.size)
 c.face=null;c.sink=1;c.stage=6;c.opacity=0;c.visibleLift=0
}
function strike(c,x,y,drag=false,covered=false){
 if(!c||c.stage>=6||blended)return
 c.anchored=false
 const prior=c.stage,force=[1,.94,.78,.61,.49,.37][prior]
 const level=limit((.38+c.thick*.165-(drag?.105:0))*force,.14,1)
 c.stage++;c.sinceCut=0;c.wear=0
 c.spin+=4.3*force;c.turn+=range(-1.7,1.7)*force
 c.speed+=.05*force;c.flash=covered?.12:1
 // A flexible skin buckles under the pad and stays in one piece. A
 // second push folds that flap under the pulp without spawning hard chips.
 const peel=confinement.flexiblePeel
 if(peel&&prior>0){
  c.stage=4;c.soakAfter=.43;c.tilt*=.63
 }else if(prior===0){
  c.slit=range(-1.4,1.4)
  c.tilt=limit(c.tilt+.17,.26,1.28);c.sink=Math.min(.36,c.sink+.048)
 }else if(prior<5){
  c.sink=Math.min(.45,c.sink+.038);c.tilt*=.76
  const split=prior<(drag?3:4)&&splitWax(c)
  if(!split){
   c.size*=prior===4?.88:.76
   c.thick*=.78
  }
  if(prior>=2||!split)depositWax(x,y,split?.18+.035*prior:.45,.022+.021*force)
 }else{
  absorbWax(c)
 }
 // A plate folded under the paste takes shear without a surface impact.
 if(covered)return
 if(!peel&&!drag&&prior<2)crumble(c,x,y,2)
 push(x,y,0,0,.039+.045*force,.18*force,.71*force,.065*force,.9)
 displace(x,y,0,0,.049+.04*force,.28*force)
 if(!drag||ctx.currentTime-lastGrain>.058){
  sound('wax',stereoX(x,y),level,Math.min(2,prior),drag,prior)
  if(drag)lastGrain=ctx.currentTime
 }
}
// A bent plate can have a buried centre and an exposed rim. Only a
// visible point inside the moving pad can trigger a surface fracture.
function rimContact(c,x,y,reach){
 if(c.visibleLift<.30)return
 const radius=reach*.77,n=Math.ceil(radius*W),center=contactIndex(x,y)
 let best,score=.30
 for(let v=-n;v<=n;v+=2)for(let u=-n;u<=n;u+=2){
  const k=center+v*W+u
  if(waxOwner[k]!==c.renderIndex+1)continue
  const a=(k%W+.5)/W,b=((k/W|0)+.5)/W
  const d=((a-x)**2+(b-y)**2)/(radius*radius)
  const weight=liftMask[k]*(1-.55*d)
  if(d>1||weight<=score||hitWax(a,b)!==c)continue
  score=weight;best=[a,b]
 }
 return best
}
function grind(f,x,y,d){
 // Repeated pointer samples in one frame must never chew through a new
 // generation of pieces. A separate tap can still break a fresh face.
 const top=hitWax(x,y),nearby=[]
 for(const c of flakes){
  if(!c.face||c.stage>=6||c.sinceCut<.085+.026*c.stage)continue
  if(c.stage>=4&&confinement.flexiblePeel)continue
  const r=Math.hypot(c.x-x,c.y-y),reach=.179-.009*c.stage
  if(c!==top&&r>reach)continue
  const k=contactIndex(c.x,c.y)
  if(c!==top&&mass[k]<.046)continue
  const w=c===top?1:limit(1-r/reach)
  // Crossing the raised face of an intact plate loads it faster than
  // the surrounding clay. A short pass can break that first edge.
  const fresh=!f.tapped&&c.stage===0
  const threshold=fresh&&c===top?.036:[.068,.071,.084,.096,.14,.175][c.stage]
  c.wear=Math.min(threshold,c.wear+d*w*(1+.37*limit(worked[k])))
  if(c.wear<threshold){
   // The fingertip may have just pushed the centre under the clay.
   // Load only an exposed edge of that same plate within the finger pad.
   if(fresh&&c.wear>=.036&&waxOwner[contactIndex(x,y)]===c.renderIndex+1){
    const rim=rimContact(c,x,y,.06)
    if(rim)nearby.push([c,rim])
   }
   continue
  }
  if(c===top)nearby.unshift([c,[x,y]])
  else nearby.push([c,rimContact(c,x,y,reach)])
 }
 for(const [c,point] of nearby){
  const [u,v]=point||[c.x,c.y]
  strike(c,u,v,true,!point)
 }
}
function drawCrumbs(dt){
 const t=dt*.001,damp=Math.exp(-t*6)
 wc.save()
 for(let i=crumbs.length-1;i>=0;--i){
  const g=crumbs[i]
  g.life-=t*g.fade
  if(g.life<=0||finish===1){crumbs.splice(i,1);continue}
  g.x+=g.vx*t;g.y+=g.vy*t;g.a+=t*g.turn
  g.vx*=damp;g.vy*=damp;g.turn*=damp
  const r=g.r*(.53+.47*g.life)
  waxVisible=waxDirty=true
  if(suspended?.shadowOnly)continue
  markWax(768*g.y,2*r+8)
  wc.save();wc.globalAlpha=limit(g.life*1.47)*(1-finish)
  wc.translate(768*g.x,768*g.y);wc.rotate(g.a)
  wc.beginPath();wc.moveTo(-r,-.43*r);wc.lineTo(.19*r,-.8*r);wc.lineTo(r,.42*r);wc.lineTo(-.58*r,.7*r);wc.closePath()
  wc.fillStyle='#fff9ed';wc.strokeStyle='#967e6570';wc.stroke();wc.fill();wc.restore()
 }
 wc.restore()
}
function breakSkin(x,y,r,aspect,theta){
 let count=0
 const cs=Math.cos(theta),sn=Math.sin(theta)
 for(const c of flakes){
  const a=c.x-x,b=c.y-y,u=cs*a+sn*b,v=cs*b-sn*a
  const d=Math.hypot(u,v/aspect)/r
  // Plates on either side of the fold rotate about different axes.
  const vent=ventAmount(c.x,c.y)
  const local=limit(1-d)
  const side=v>=0?1:-1
  // Distant panels stay bonded until a tap or moving pad actually cuts them.
  const reach=confinement.fractureRadius
  c.anchored=!!reach&&Math.hypot(a,b*.72)>reach&&vent<.25
  c.free=true;c.delay=c.anchored?0:Math.min(.067,d*.055)
  c.axis=theta+Math.atan2(v+side*.067,u*.75)+range(-.29,.29)
  c.tilt=range(.39,.81)+local*.53+vent*.54
  c.spin=range(2,7)+local*4;c.speed=.084+.49*local+.26*vent
  c.turn=range(-1.7,1.7)*(.52+.48*local);c.sink=range(.01,.12)+.21*local+.27*vent
  count++
 }
 // Break just the loose shoulders of a solid filling. Reuse the two
 // clipped faces of each plate so the end caps and coated area survive.
 if(confinement.solidCore){
  const loose=flakes.filter(c=>!c.anchored).sort((a,b)=>a.sink-b.sink)
  for(const c of loose.slice(0,2)){
   c.stage=2;c.slit=c.axis
   c.tilt*=.52;c.sink*=.4;c.speed*=.38
   c.x+=(x-c.x)*.31;c.y+=(y-c.y)*.31
   if(!splitWax(c))c.stage=1
  }
 }
 return count
}
function projectPlate(c,ca,sa,co,si,ct,st,wet){
 const fixed=c.anchored&&confinement.solidCore
 let anchor=fixed&&anchorPlates.get(c.poly)
 if(anchor&&anchor.x===c.x&&anchor.y===c.y){
  markWax(anchor.top,8);markWax(anchor.bottom,8)
  for(const i of anchor.cells){
   coverMask[i]=liftMask[i]=1;waxOwner[i]=c.renderIndex+1
  }
  return anchor
 }
 if(fixed){
  anchor={x:c.x,y:c.y,top:Infinity,bottom:-Infinity,cells:[]}
  anchorPlates.set(c.poly,anchor)
 }
 const scale=c.anchored?1:c.size*(1-.27*c.sink)
 let pts=projectedPlates.get(c.poly)
 if(!pts){
  pts=c.poly.map(()=>[0,0])
  projectedPlates.set(c.poly,pts)
 }
 const face=new Path2D()
 for(let j=0;j<c.poly.length;j++){
  const [x,y]=c.poly[j]
  const s=x*ca+y*sa,v=-x*sa+y*ca
  // A rolled edge curls toward the hinge; a small amount of curvature
  // remains on the broader face even once it has detached.
  const u=s*ct+(.025+1.12*v*v)*(1-ct)-1.12*s*s*st
  const px=pts[j][0]=768*(c.x+(co*u-si*v)*scale)
  const py=pts[j][1]=768*(c.y+(si*u+co*v)*scale)
  if(anchor){
   anchor.top=Math.min(anchor.top,py)
   anchor.bottom=Math.max(anchor.bottom,py)
  }else if(!suspended?.shadowOnly)markWax(py,8)
  if(j)face.lineTo(px,py)
  else face.moveTo(px,py)
 }
 if(anchor){markWax(anchor.top,8);markWax(anchor.bottom,8)}
 face.closePath()
 const opacity=c.anchored?1:limit(1-c.sink*(c.stage>=2&&!blended?.68:1)-.34*wet,.08,.99)*(1-(c.immersed||0))
 c.face=face;c.opacity=opacity
 seatPlate(c,pts,co,si,st,front/1000,anchor||null)
 // Keep the same path for picking and the same contact grid. Rind
 // materials only consume projected opacity, not painted face colour.
 if(suspended?.shadowOnly)c.shadow=pts
 return anchor
}
function stepWax(dt){
 const t=dt*.001
 const flashFade=Math.exp(-t*13),turnFade=Math.exp(-t*7),speedFade=Math.exp(-t*9)
 beginContact()
 clearWax()
 for(let p=0;p<flakes.length;p++){
  const c=flakes[p];c.renderIndex=p
  c.shadow=null
  if(!c.free||c.stage===6)continue
  c.sinceCut=(c.sinceCut||0)+t
  // Flexible flaps settle after folding. Hard fragments stay available
  // while the user works on another plate, even after a long pause.
  if(confinement.flexiblePeel&&c.stage>=4&&c.sinceCut>c.soakAfter){
   const wetness=limit(worked[contactIndex(c.x,c.y)]*.67)
   c.immersed=limit((c.immersed||0)+t*(1.75+1.2*wetness))
   if(c.immersed===1){absorbWax(c);continue}
  }
  c.delay-=t
  if(c.delay>0)continue
  const k=contactIndex(c.x,c.y)
  const press=map[indexes[k]+3],wet=water[k]
  const ca=Math.cos(c.axis),sa=Math.sin(c.axis)
  c.flash*=flashFade
  const bonded=c.stage<2?limit((front-84)/216)*(.22+.18*limit(wet+dye[k])):0
  const hinge=c.tilt*(1-.42*press)*(1-bonded)+(c.stage>=3?.69:.32)*c.flash
  if(!c.anchored){
   c.spin+=((hinge-c.angle)*225-c.spin*20)*t
   c.angle+=c.spin*t
   c.twist+=c.turn*t;c.turn*=turnFade
   c.speed*=speedFade
   c.x+=t*(ca*c.speed+vx[k]*.044)
   c.y+=t*(sa*c.speed+vy[k]*.044)
   for(const f of fingers.values()){
    const dx=c.x-f.x,dy=c.y-f.y,dist=Math.hypot(dx,dy)+.0001
    const w=limit(1-dist/.178)
    c.x+=w*((f.mx||0)*.78+dx/dist*t*.106)
    c.y+=w*((f.my||0)*.78+dy/dist*t*.106)
    c.twist+=w*((f.mx||0)*dy-(f.my||0)*dx)*17
    if(c.stage>0&&!blended)c.sink=limit(c.sink+w*Math.hypot(f.mx||0,f.my||0)*.31,0,.61)
   }
  }
  if(materialMotion?.guideChip)materialMotion.guideChip(c)
  else if(suspended?.guideChip&&!confinement.sealed)suspended.guideChip(c)
  else if(confinement.sealed||!suspended?.outside){
   c.x=limit(c.x,.127,.873)
   c.y=limit(c.y,.189,.811)
  }
  const ct=Math.cos(c.angle),st=Math.sin(c.angle)
  const co=Math.cos(c.axis+c.twist),si=Math.sin(c.axis+c.twist)
  const anchor=projectPlate(c,ca,sa,co,si,ct,st,wet)
  waxVisible=waxDirty=true
  if(suspended?.shadowOnly)continue
  const {face,opacity}=c
  wc.save()
  // A fine translucent milky rim casts a soft occlusion shadow onto clay.
  wc.globalAlpha=opacity
  wc.translate(-co*st*c.thick*.52,.71-si*st*c.thick*.52)
  wc.fillStyle=c.stage>=2?'#bea78a':'#d2c1a6';wc.fill(face)
  wc.restore()
  wc.save()
  wc.globalAlpha=opacity
  const caramel=confinement.solidCore&&c.stage>=2
  let shade=anchor&&anchor.shade
  if(!shade){
   const light=limit(.963-.067*st*(co+.71*si)-.09*(c.x+c.y-1),.81,1.005)
   const tone=light*248+(c.toneShift||0)
   const color=(offset)=>'rgb('+(tone+offset)+','+(tone+offset-1)+','+(tone+offset-(caramel?101:4))+')'
   shade=wc.createRadialGradient(c.x*768-25,c.y*768-30,0,c.x*768,c.y*768,111)
   shade.addColorStop(0,color(9));shade.addColorStop(.62,color(-1));shade.addColorStop(1,color(-16))
   if(anchor)anchor.shade=shade
  }
  wc.fillStyle=shade;wc.fill(face)
  wc.strokeStyle=c.stage<2?'#ffffff47':'#ffffff90';wc.lineWidth=caramel?1.9:.82;wc.stroke(face)
  // Narrow soft-box reflection slides across each bending sheet.
  const hx=c.x*768+st*co*31,hy=c.y*768+st*si*31
  wc.clip(face)
  if(c.stage===1){
   wc.save()
   wc.translate(c.x*768,c.y*768);wc.rotate(c.slit)
   wc.lineWidth=2.55;wc.strokeStyle='#553625ce';wc.stroke(hairline)
   wc.translate(0,1.5);wc.lineWidth=1.1;wc.strokeStyle='#ffffffe0';wc.stroke(hairline);wc.restore()
  }
  // Soft roll where the wax bends away from the light, plus a fine lit lip.
  if(st){
   const bevel=wc.createLinearGradient(768*c.x-49*co,768*c.y-49*si,768*c.x+49*co,768*c.y+49*si)
   bevel.addColorStop(0,'#7f675538');bevel.addColorStop(.40,'#fffdf80a');bevel.addColorStop(.86,'#fffff998');bevel.addColorStop(1,'#fff2dd33')
   wc.globalAlpha=opacity*st*.79;wc.fillStyle=bevel;wc.fill(face)
   wc.globalAlpha=opacity
  }
  wc.translate(hx,hy);wc.rotate(c.axis-.46*st);wc.scale(.22+.11*ct,1)
  wc.fillStyle=glint;wc.fillRect(-50,-50,100,100)
  wc.restore()
 }
 drawCrumbs(dt)
 finishContact(dt)
}

;
// Each new bag has the same outer silhouette and a different network of weak seams.
// An optional shell maps the unit disk to a shaped coating. The same
// radius field is sampled by the renderer, tear sites and bare fingertips.
let shellShape = null
let vents=[],styleName='',pocketX=.5,pocketY=.5,weakSeams=[]
function seedCore(){
 vents=[];styleName='';weakSeams=[]
 pocketX=range(.432,.568);pocketY=range(.448,.552)
 for(const c of flakes){
  for(let k=0;k<c.poly.length;k+=2){
   const [x,y]=c.poly[k],q=c.poly[(k+1)%c.poly.length]
   const a=c.x+x,b=c.y+y
   if((shellShape?shellShape.radius(a,b):Math.hypot((a-.5)/.38,(b-.5)/.275))>1)continue
   weakSeams.push({x:a,y:b,normal:Math.atan2(q[1]-y,q[0]-x)+Math.PI*.5,
      strength:c.thick*range(.76,1.14),core:Math.hypot((a-pocketX)/.33,(b-pocketY)/.255)})
  }
 }
}
function chooseTears(f,pair,speed){
 const dx=f.x-f.ox,dy=f.y-f.oy
 const axis=pair?Math.atan2(pair.y-f.y,pair.x-f.x):Math.atan2(dy,dx)
 const gap=pair?Math.hypot(pair.x-f.x,pair.y-f.y):0
 const pinch=pair?Math.hypot(pair.ox-f.ox,pair.oy-f.oy)-gap:0
 const swipe=!pair&&Math.hypot(dx,dy)>.022
 const off=limit(Math.hypot((impactX-.5)/.35,(impactY-.5)/.25))
 const angle=pair?axis+Math.PI*.5:swipe?axis:range(-Math.PI,Math.PI)
 // A bonded filling opens a single section through the load. A pinch
 // can turn the split towards the line perpendicular to the two pads.
 const section=confinement.solidCore
 if(section){
  const tilt=pair?Math.sin(2*(angle-section.angle))*.31:0
  shear=section.angle+tilt+range(-.11,.11)
  exitX=impactX
  exitY=impactY
  styleName='section'
  // The narrow ends have less material to lift than the shoulders.
  const radius=shellShape?.radius(exitX,exitY)??off
  const scale=1-.56*limit((radius-.45)/.55)
  vents=[{x:exitX,y:exitY,angle:shear,seam:shear,share:1,delay:28,duration:238,
    span:section.span*scale,width:section.width*scale,exposed:section.exposed*scale*scale}]
  return
 }
 const weights={
  side:25*(1+1.55*off),center:20*(1-.66*off)*(pinch<-.02?4:1),
  twin:20*(pair?(pinch>.02?8:3.2):.45),slash:15*(swipe?10:.58),
  scatter:12*(1+1.35*speed),late:8*(swipe?.25:1.25)
 }
 let r=Math.random()*Object.values(weights).reduce((a,b)=>a+b)
 for(const [key,w] of Object.entries(weights)){r-=w;if(r<=0){styleName=key;break}}
 const local=confinement.fractureRadius
 const cx=local?impactX:limit(impactX,.341,.659),cy=local?impactY:limit(impactY,.36,.64)
 // Prefer a seam that can open along the material displacement. Avoid sealed
 // edges and both thumb pads. Only fracture sites on actual wax boundaries qualify.
 const candidates=weakSeams.map(s=>{
  const x=s.x-cx,y=s.y-cy,d=Math.hypot(x,y),a=Math.atan2(y,x)
  const free=t=>limit((Math.hypot(s.x-t.x,s.y-t.y)-.038)/.082)
  const ease=(.25+.75*free(f)*(pair?free(pair):1))*(1.36-.44*s.core)*
              (.68+.46*Math.abs(Math.cos(s.normal-a)))/s.strength
  return {...s,d,a,ease}
 })
 function pick(distance,theta,focus,share,delay,spread){
  if(local)distance*=.60
  let score=-Infinity,best
  for(const s of candidates){
   if(vents.some(v=>Math.hypot(v.x-s.x,v.y-s.y)<(local ? .105 : .153)))continue
   const alignment=Math.cos(s.a-theta)
   const fit=Math.log(s.ease)+focus*(alignment-1)-((s.d-distance)/spread)**2*.5+range(-.42,.42)
   if(fit>score){score=fit;best=s}
  }
  if(!best)return
  const a=best.a+range(-.17,.17)
  vents.push({x:best.x,y:best.y,angle:a,seam:best.normal+Math.PI*.5,share,delay,duration:range(214,322),strength:best.strength})
 }
 const far=range(.204,.284),near=range(.136,.184),bias=pair||swipe?2.9:1.16
 switch(styleName){
 case 'side':pick(far,angle,bias,1,35,.058);break
 case 'center':
  pick(near,angle,bias,.72,24,.039)
  pick(far*.87,vents[0].angle+range(1.96,4.14),3,.28,62,.042);break
 case 'twin':
  pick(far,angle,5,range(.51,.67),35,.059)
  pick(far*.85,vents[0].angle+Math.PI,6,1-vents[0].share,range(64,113),.05);break
 case 'slash':pick(far,swipe?axis:angle,6,1,22,.07);break
 case 'scatter':
  pick(far*.84,angle,bias,.54,28,.061)
  for(let i=1;i<=3;i++)pick(range(.125,.25),vents[0].angle+i*1.61+range(-.53,.53),1.85,[0,.22,.14,.10][i],24+i*range(34,50),.075)
  break
 case 'late':pick(range(.17,.25),angle,bias,1,range(78,104),.064);break
 }
 // Pressure vents through several weak points of one shell. The lead
 // opening sets the large fold, with narrower cuts around the thumb pads.
 const lead=vents[0],side=range(0,1)<.5?-1:1
 if(vents.length===1){
  pick(range(.16,.247),lead.angle+side*range(1.47,2.8),3.3,range(.26,.52),Math.min(114,lead.delay+range(26,68)),.049)
 }
 if(vents.length===2){
  pick(range(.175,.268),lead.angle-side*range(1.08,2.24),3.2,range(.145,.28),lead.delay+range(61,102),.054)
 }
 if(vents.length<5&&range(0,1)<(pair?.74:.37)){
  pick(range(.18,.274),lead.angle+Math.PI,1.75,range(.085,.18),range(87,157),.047)
 }
 // An opening between folded lobes sits below the crown. It drains last,
 // receiving a share of the same finite charge as the pressure tears.
 if(confinement.drain){
  const [x,y]=confinement.drain
  // At sub-cell distances the pad covers the opening. Drain downhill.
  const angle=Math.hypot(y-impactY,x-impactX)<1/W?Math.PI/2:Math.atan2(y-impactY,x-impactX)
  vents.push({x,y,angle,seam:angle,share:.34,delay:135,duration:314,strength:1,drain:true})
 }
 const total=vents.reduce((sum,v)=>sum+v.share,0)
 for(const v of vents)v.share/=total
 suspended?.tear?.prime(vents,impactX,impactY,pair,swipe,axis)
 shear=vents[0].angle
 exitX=vents[0].x;exitY=vents[0].y
}
function ventAmount(x,y){
 return ventField(x,y,vents,confinement.solidCore,impactX,impactY,shear)
}
function ventField(x,y,vents,solidCore,impactX,impactY,shear){
 if(solidCore){
  const {span,width}=vents[0]
  const dx=x-impactX,dy=y-impactY,cs=Math.cos(shear),sn=Math.sin(shear)
  const u=(cs*dx+sn*dy)/span,v=(cs*dy-sn*dx)/width
  return Math.max(0,Math.min(1,1-u*u-v*v))
 }
 let amount=0
 for(const v of vents){
  const z=((x-v.x)/.116)**2+((y-v.y)/.096)**2
  if(z<7)amount=Math.max(amount,Math.exp(-z)*(.55+.45*Math.sqrt(v.share)))
 }
 return amount
}
// Once the shell gives way, a displaced height field replaces the egg boundary.
// The two loading points also define the direction of the main shear line.
let exitX=.18,exitY=.4,ruptureSeed=1,front=0
const contactIndex=(x,y)=>Math.floor(limit(y,.01,.99)*W)*W+Math.floor(limit(x,.01,.99)*W)
const insideShell=({x,y},margin=1.01)=>(shellShape?shellShape.radius(x,y):Math.hypot((x-.5)/.377,(y-.5)/.278))<margin
function beginTear(f,pair,speed){
 impactAt=performance.now()
 impactX=pair?(pair.x+f.x)*.5:f.x
 impactY=pair?(pair.y+f.y)*.5:f.y
 seamWidth=pair?1.2:.93
 chooseTears(f,pair,speed)
 ruptureSeed=range(0,6.283)
 front=0
 opened[0]=1;progress()
 sound('snap',stereoX(impactX,impactY),pair?1:.9+.1*speed,exitX)
 canvas.dispatchEvent(new Event('burst'))
 const dimples=pair?[f,pair]:[f]
 // A thin skin tears ahead of the bulk collapse. Freeze the contact
 // patch now so lifting or moving a finger cannot move this first tear.
 if(confinement.flexiblePeel){
  broken[0]=.43
  const patch=dimples.map(({x,y})=>({x,y}))
  return ()=>openFilling(patch)
 }
 openFilling(dimples)
}
function openFilling(dimples){
 const contacts=dimples.map(({x,y})=>({x,y}))
 const a=Math.cos(shear),b=Math.sin(shear),phi=ruptureSeed
 const reach=confinement.fractureRadius
 const cx=reach?impactX:limit(impactX,.385,.615),cy=reach?impactY:limit(impactY,.38,.62)
 const input={N,a,b,cx,cy,phi,impactX,impactY,shear,solidCore:!!confinement.solidCore,
  vents:vents.map(({x,y,share,span,width})=>({x,y,share,span,width}))}
 // Compute the wear field in parallel with the shape-specific height field.
 const asyncField=threadedRupture()&&runPhysics(computeStrain,input,applyStrain,ventField)
 collapseMass(contacts,a,b,phi,reach,cx,cy)
 if(!asyncField)applyStrain(computeStrain(input))
 function applyStrain({field}){
  // Pressure belongs to live contacts, never to the worker.
  for(let i=0,j=0;i<map.length;i+=4,j+=3){
   map[i]=field[j];map[i+1]=field[j+1];map[i+2]=field[j+2]
  }
  for(const finger of contacts)push(finger.x,finger.y,0,0,.164,.75,.98,.16,.92)
 }
 breakSkin(impactX,impactY,.45,.72,shear)
 if(!confinement.flexiblePeel)broken[0]=.18
 if(!asyncField)startSpill()
}
function collapseMass(contacts,a,b,phi,reach,cx,cy){
 let sum=0,initial=0
 // Directional folds move away from the contact patch and pile up against the film.
 for(let i=0;i<cells;i++){
 const x=(i%W+.5)/W,y=((i/W|0)+.5)/W
 const dx=x-cx,dy=y-cy
 // Outside a local fracture the blend is exactly the original bed.
 // Keep the same accumulation order for mass normalization.
 const slump=reach?limit((reach+.126-Math.hypot(dx,.72*dy))/.15):1
 if(!slump){
  mass[i]=bed0[i];initial+=bed0[i];sum+=bed0[i]
  continue
 }
 const u=dx*a+dy*b,v=dy*a-dx*b
 const px=x-.5+.13*(cx-.5),py=y-.5+.10*(cy-.5)
 const sx=px+.017*Math.sin(18*py+phi)+.011*Math.sin(28*py+6*px)
 const sy=py+.029*Math.sin(13*px+phi)+.017*Math.cos(24*px-12*py)
 const angle=Math.atan2(sy,sx)
 const lobes=.062*Math.sin(5*angle+phi)+.041*Math.cos(7*angle+1)+.022*Math.sin(13*angle)
 // Keep the tapered ends as the centre slumps outwards.
 const rr=shellShape?shellShape.radius(.5+sx,.5+sy)/(confinement.spread??1):
  (Math.abs(sx/.413)**2.65+Math.abs(sy/.283)**2.65)**(1/2.65)
 const seam=v+.041*Math.sin(14*u+phi)+.014*Math.sin(42*u)
 const band=Math.exp(-((seam/.089)**2))
 const cuff=Math.exp(-(((Math.abs(seam)-.153)/.082)**2))
 const notch=.12*band*limit(Math.abs(u)*4.3)
 const gap=Math.max(.0,1+lobes-notch-rr)
 const edge=limit((.433-Math.abs(x-.5))/.073)*limit((.37-Math.abs(y-.5))/.066)
 let h=(.54*Math.pow(gap,.41)+.412*limit(gap*4))*(1+.26*cuff-.38*band)*edge
 const rough=Math.sin(22*x+7*y)*Math.cos(17*y-11*x+phi)
 h*=1+.13*rough
 for(const touch of contacts)h*=1-.72*Math.exp(-(((x-touch.x)/.105)**2+((y-touch.y)/.119)**2))
 const vent=ventAmount(x,y)
 h*=1-(confinement.solidCore?.34:.76)*vent
 if(reach)h=bed0[i]+(h-bed0[i])*slump
 mass[i]=h;initial+=bed0[i];sum+=h
 }
 for(let i=0;i<cells;i++)mass[i]*=initial/sum
}

function computeStrain({N,a,b,cx,cy,phi,impactX,impactY,shear,solidCore,vents}){
 const field=new Float32Array(N*N*3)
 // Tears run to the perimeter. The height and the wear of the clay are independent.
 const ripple=new Float64Array(N),shift=new Float64Array(N)
 for(let i=0;i<N;i++){
  const x=(i+.5)/N
  ripple[i]=.095*Math.sin(16*x+phi)
  shift[i]=.019*Math.sin(x*23)
 }
 for(let j=0;j<N;j++){
 const y=(j+.5)/N,offset=.016*Math.sin(y*18+phi)
 for(let i=0;i<N;i++){
 const x=(i+.5)/N
 const dx=x-cx,dy=y-cy,u=dx*a+dy*b,v=dy*a-dx*b
 const seam=v+.041*Math.sin(14*u+phi)+.014*Math.sin(42*u)
 const along=Math.exp(-((seam/.085)**2))
 const angle=Math.atan2(v,u)
 const fissure=Math.pow(Math.abs(Math.sin(angle*3.5+.43*Math.sin(23*dx+30*dy)+phi)),9)
 const local=Math.exp(-((dx*dx+dy*dy)*19))
 const vent=ventField(x,y,vents,solidCore,impactX,impactY,shear)
 const id=3*(j*N+i)
 const strain=.18+.17*local+.36*along+.21*fissure+.26*vent+ripple[i]*Math.cos(18*y-4*x)
 const spread=(solidCore?.065:.16)*Math.tanh(seam*15)*Math.exp(-Math.abs(seam)*6)
 field[id]=-.07*dx+b*spread-offset
 field[id+1]=-.06*dy-a*spread+shift[i]
 field[id+2]=Math.max(.08,Math.min(1.18,strain))
 }}
 return {field}
}

;
// Live egg foley. All nodes belong to the same voice map, mute switch and
// overload guard as the other gestures. Nothing advances on a wall timer.
const Kneading=(()=>{
 const strips={
  grain:['sand','rubGrain'], paste:['gel','rubPaste'],
  fold:['peel','rubFold'], bubble:['rubWater','rubBubble']
 }
 function decode(takes,channels=1){
  // A streaming web build supplies live buffer slots. Standalone demos
  // continue to decode embedded PCM without making network requests.
  if(typeof takes==='function')return takes(strips)
  const result={}
  for(const [part,encoded] of Object.entries(takes)){
   result[part]=encoded.map((data,i)=>{
    const bytes=atob(data)
    const buffer=new AudioBuffer({length:bytes.length/(2*channels),numberOfChannels:channels,sampleRate:48000})
    for(let ch=0;ch<channels;ch++){
     const samples=buffer.getChannelData(ch)
     for(let j=0,k=2*ch;j<samples.length;j++,k+=2*channels){
      samples[j]=((bytes.charCodeAt(k)<<16|bytes.charCodeAt(k+1)<<24)>>16)/32768
     }
    }
    return {part,key:part+i,name:strips[part]?.[0],buffer}
   })
  }
  for(const encoded of Object.values(takes))encoded.length=0
  return result
 }
 // Only the blind comparison includes the earlier kneading recordings.
 const pools=typeof KNEAD_TAKES==='undefined'?null:decode(KNEAD_TAKES)

 // Monitor selections never change the saved faders. Keep the opening
 // and the wax on a separate path so they don't leak into a solo.
 const faders=new Map()
 let selection=new Set()
 function update(initial=false,targets=faders){
  for(const [key,node] of targets){
   const silent=selection.size&&!selection.has(key)
   const trim=key && key!=='film'?settings[key]:0
   const value=silent||trim===-30?0:10**(trim/20)
   if(initial)node.gain.value=value
   else node.gain.setTargetAtTime(value,ctx.currentTime,.008)
  }
 }
 function solo(keys){
  selection=new Set(keys)
  update()
 }
 function setup(context,output,p,filmOutput,textureOutput){
  const rest=context.createGain()
  rest.connect(output)
  faders.set(null,rest)
  const original=Mixer.setup(context,rest,p)
  const motion=Mixer.setup(context,textureOutput,p)
  // A first film contact does not need four motion EQ chains.
  function strip(part){
   const [name,key]=strips[part]
   if(!faders.has(key)){
    const fader=context.createGain()
    fader.connect(motion({name},0))
    faders.set(key,fader)
    update(true,[[key,fader]])
   }
   return faders.get(key)
  }
  // The film is outside the material filter. Keep its mixer and solo
  // behaviour independent of the tone under the film.
  const wrapper=context.createGain()
  wrapper.connect(filmOutput)
  faders.set('film',wrapper)
  const film=Mixer.setup(context,wrapper,p)
  update(true)
  return (tr,at)=>tr.part?strip(tr.part):
   tr.name==='bag'?film(tr,at):original(tr,at)
 }

 // Keep audio variation independent of the simulation's Math.random()
 // sequence, so A/B comparisons do not change the shell fractures.
 let seed
 function range(lo,hi){
  seed??=Math.floor(ruptureSeed*1e8)
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  return lo+(hi-lo)*seed/4294967296
 }
 // Choose from the front of the queue, then put the take out of reach
 // for half the pool. Both fingers and both ears share the same history.
 function pick(part,takes=eggFoley){
  const pool=(takes||pools)[part]
  const film=part==='film'||part==='rustle'||part==='tension'
  const random=film&&audioProfile?.between||range
  const [tr]=pool.splice(Math.floor(random(0,Math.ceil(pool.length/2))),1)
  pool.push(tr)
  return tr
 }

 const panAt=f=>limit((stereoX(f.x,f.y)-.5)*2.9,-1,1)*settings.rubPan/100
 const position=(pan,offset)=>naturalPan(offset+pan*(1-.55*Math.abs(offset)))
 function startTake(f,part,side,volume,rate){
  const v=voice(pick(part),ctx.currentTime,stereoX(f.x,f.y),volume,f)
  v.pan.pan.value=position(panAt(f),side*settings.rubWidth/100)
  v.s.playbackRate.value=rate
  v.part=part
  v.side=side
  return v
 }
 function play(f,part,side,level,rate){
  const v=startTake(f,part,side,0,rate)
  v.level=level
  f.texture.voices.push(v)
  return v.s.buffer.duration/rate
 }

 function stop(f){
  if(!f.texture)return
  for(const v of f.texture.voices)fade(v,ctx.currentTime,.012)
  f.texture=null
 }

 function adjust(f,now){
  const m=f.texture
  const width=settings.rubWidth/100
  const pan=panAt(f)
  const hands=Math.sqrt(fingers.size)
  for(const v of m.voices){
   // The independent high layers open out towards the ears. The centre
   // stays solid as the contact moves across the bag.
   const offset=v.side*width
   const balance=Math.sqrt(1+.84*naturalPan(pan)*offset)
   const weight=v.part==='grain'?m.grain:v.part==='paste'?m.paste:1
   const volume=v.level*balance*weight/hands
   v.pan.pan.setTargetAtTime(position(pan,offset),now,.022)
   const accent=v.accent||v.part==='fold'||v.part==='bubble'
   v.g.gain.setTargetAtTime(volume,now,accent ? .007 : .021)
  }
 }

 let lastAccent=-10,nextBubble=0,rolled=false
 function reset(){
  lastAccent=-10
  nextBubble=0
  rolled=false
 }
 // After the initial contacts, re-gripping already worked paste should
 // not restart the three-cue opening sequence. Don't schedule a lift.
 function regrip(f,strength){
  if(!rolled)return false
  if(audioProfile.detail)strength*=audioProfile.detail.compress(f,strength)
  startTake(f,'fold',0,strength*range(.64,.92),range(.84,1.12))
  startTake(f,'paste',range(-.6,.6),strength*range(.36,.61),range(.88,1.16))
  return true
 }

 // A fold needs a loaded stroke followed by a change in heading or a
 // renewed push. Straight strokes and smooth circles have no metronome.
 function pressure(f,m,distance,force,wet,now){
  const dx=f.mx/distance,dy=f.my/distance
  const turn=m.dx===undefined?0:1-(m.dx*dx+m.dy*dy)/Math.max(.001,Math.hypot(m.dx,m.dy))
  const blend=1-Math.exp(-distance/.065)
  m.dx=m.dx===undefined?dx:m.dx+(dx-m.dx)*blend
  m.dy=m.dy===undefined?dy:m.dy+(dy-m.dy)*blend
  m.path+=distance
  m.bend+=turn*distance
  const surge=force-m.force
  const reverse=turn>.82&&m.path>.10
  const loaded=m.bend>m.threshold&&m.path>.34
  if((reverse||loaded||surge>.28&&m.path>.19)&&now-lastAccent>m.gap){
   const strength=limit(.20+.41*force+.26*turn+.14*wet)
   // A wet fold can carry a pocket of filling out to a drier edge.
   // Both hands share the cooldown, even across a pause or a re-grip.
   if(m.moisture>.09&&now>=nextBubble&&range(0,1)<.30+.55*m.moisture+.18*(now-nextBubble)){
    // The original rubWater mixer bus already applies its wet/dry trim.
    play(f,'bubble',range(-.29,.29),strength*4.2,range(.89,1.13))
    nextBubble=now+range(3.8,7.2)/settings.drops
   }else{
    const trim=reverse&&audioProfile.detail?audioProfile.detail.turn(f,m,strength,wet,now):1
    play(f,'fold',range(-.24,.24),trim*strength*range(.42,.86),range(.86,1.06)+.08*force)
   }
   lastAccent=now
   m.path=m.bend=0
   m.threshold=range(.055,.23)
   m.gap=range(.43,1.05)
  }
 }

 function move(f,moving,distance,soft,dt,{wet,freeLiquid,workedHere}){
  const now=ctx.currentTime
  const m=f.texture??={
   voices:[],next:[0,0,0,0],path:0,bend:0,threshold:range(.05,.19),
   pressure:1,travel:0,
   force:0,gap:.36,moisture:0,last:now
  }
  m.voices=m.voices.filter(v=>voices.has(v.s))
  // A missed pointer frame is not a release. Never launch a grain or
  // finish a queued fold after the hand has stopped.
  if(!moving){
   if(now-m.last>.046)stop(f)
   return
  }
  m.last=now
  rolled=true
  // A bound filling can still be sticky after its free liquid has gone.
  // Keep the wet friction, but only carry bubbles from an actual wet pocket.
  const pocket=audioProfile.freeLiquidBubbles?freeLiquid:wet
  m.moisture=Math.max(pocket,m.moisture*Math.exp(-distance/.34))
  const force=1-Math.exp(-distance*930/dt)
  pressure(f,m,distance,force,wet,now)
  if(soft&&!f.heldPiece)audioProfile.detail?.sweep(f,m,force,wet,workedHere,distance,now)
  m.force+=(force-m.force)*(1-Math.exp(-dt/84))
  // A stroke moves through pockets of material. Vary the resistance
  // over distance rather than imposing a repeating volume envelope.
  m.travel-=distance
  if(m.travel<=0){
   m.target=range(.42,1.52)
   m.travel=range(.11,.49)
  }
  m.pressure+=(m.target-m.pressure)*(1-Math.exp(-distance/.065))
  const load=(.22+.78*m.force**.78)*m.pressure
  m.grain=load*(1.12-.18*workedHere-.08*wet)
  m.paste=load*(soft?1:.69)*(.47+.16*wet+.15*workedHere)
  // Overlap unequal takes with their own soft edges. Independent starts
  // prevent an audible seam even after minutes of steady movement.
  for(let i=0;i<m.next.length;i++){
   if(now<m.next[i])continue
   const part=i<2?'grain':'paste'
   const side=(i%2?1:-1)*(i<2?1:.78)
   const rate=range(.81,1.01)+.14*m.force-.05*wet
   const duration=play(f,part,side,range(.65,1.18),rate)
   const density=i<2?settings.rubDensity/100:1
   m.next[i]=now+duration*range(.51,.80)/(density*(.77+.36*m.force))
  }
  adjust(f,now)
 }
 return {move,stop,reset,regrip,setup,solo,update,decode,pick}
})()

;
// Self-contained so both the bundled HTTP engine and local tests can load
// exactly the same processor. Only the audio thread touches the playheads.
function registerPouchSampler(){
 const capacity=48,limits=[8,12,16,16,32]
 class Sampler extends AudioWorkletProcessor{
  constructor(){
   super()
   this.samples=new Map()
   // Eight extra slots de-click stolen voices without delaying an attack.
   this.pool=Array.from({length:capacity+8},()=>({id:0}))
   this.port.onmessage=({data})=>this.event(data)
  }
  end(v){
   this.port.postMessage(v.id)
   v.id=0
  }
  event(e){
   if(e.type==='load'){
    for(const clip of e.clips)this.samples.set(clip.key,clip)
    this.port.postMessage(0)
    return
   }
   if(e.type==='close'){
    this.closed=true
    this.samples.clear()
    return
   }
   if(e.type==='fade'){
    for(const v of this.pool)if(v.id===e.id){
     v.fade=Math.round(e.at*sampleRate)
     v.decay=e.tau?Math.exp(-1/(sampleRate*e.tau)):0
     v.stop=Math.min(v.stop,v.fade+Math.round(5*sampleRate*e.tau))
     break
    }
    return
   }
   const clip=this.samples.get(e.key)
   if(!clip)return this.port.postMessage(e.id)
   let free,victim,peer,count=0
   for(let i=0;i<capacity;i++){
    const v=this.pool[i]
    if(!v.id){free??=v;continue}
    const priority=v.fade<=currentFrame||v.gain<.01?0:v.priority
    const score=priority*1000+Math.min(10,v.gain)
    v.score=score
    if(!victim||score<victim.score)victim=v
    if(v.priority===e.priority){
     count++
     if(!peer||score<peer.score)peer=v
    }
   }
   const slot=count>=limits[e.priority]?peer:free||victim
   if(slot.id){
    if(slot.score>=(e.priority+1)*1000)return this.port.postMessage(e.id)
    let retired=false
    if(slot.start<currentFrame){
     for(let i=capacity;i<this.pool.length;i++){
      const tail=this.pool[i]
      if(tail.id)continue
      Object.assign(tail,slot)
      retired=true
      tail.fade=currentFrame
      tail.stop=Math.min(slot.stop,currentFrame+Math.ceil(.004*sampleRate))
      tail.decay=Math.exp(-1/(.0008*sampleRate))
      break
     }
    }
    if(!retired)this.end(slot)
   }
   const stereo=!!clip.right
   const angle=(stereo?(e.pan<=0?1+e.pan:e.pan):(1+e.pan)*.5)*Math.PI*.5
   Object.assign(slot,{id:e.id,priority:e.priority,clip,bus:e.bus,
    start:Math.round(e.at*sampleRate),pos:0,step:clip.rate*e.rate/sampleRate,
    gain:e.gain,fade:Infinity,stop:Infinity,decay:1,
    ll:stereo&&e.pan<=0?1:Math.cos(angle),lr:stereo&&e.pan<=0?Math.cos(angle):0,
    rl:!stereo||e.pan>0?Math.sin(angle):0,rr:!stereo?0:e.pan>0?1:Math.sin(angle)})
  }
  process(inputs,outputs){
   if(this.closed)return false
   const frames=outputs[0][0].length
   for(let k=0;k<this.pool.length;k++){
    const v=this.pool[k]
    if(!v.id)continue
    if(currentFrame>=v.stop||v.stop<=v.start){this.end(v);continue}
    if(v.start>=currentFrame+frames)continue
    const out=outputs[v.bus],a=v.clip.left,b=v.clip.right
    for(let j=Math.max(0,v.start-currentFrame);j<frames;j++){
     const i=Math.floor(v.pos),t=currentFrame+j
     if(i>=a.length||t>=v.stop){this.end(v);break}
     const f=v.pos-i,next=Math.min(i+1,a.length-1)
     const l=a[i]+(a[next]-a[i])*f,r=b?b[i]+(b[next]-b[i])*f:0
     out[0][j]+=(l*v.ll+r*v.lr)*v.gain
     out[1][j]+=(l*v.rl+r*v.rr)*v.gain
     if(t>=v.fade)v.gain*=v.decay
     v.pos+=v.step
    }
   }
   return true
  }
 }
 registerProcessor('pouch-pcm',Sampler)
}

// One stereo output per stable mixer strip. Dynamic envelopes, live
// modulation and loops stay on the native path; never wait for a sample.
function pouchSampler(context,packs,route,active){
 if(!packs?.watchPCM||!context.audioWorklet||!window.AudioWorkletNode||
    !/^https?:$/.test(location.protocol)||location.hash.includes('mix='))return null
 // Keep priority independent of the random variant and track gain.
 function priority(tr){
  if(tr.key==='snap')return 4
  if(tr.name==='bag'||tr.key==='contact'||tr.key==='nap'||tr.key==='ripple')return 3
  if(tr.name==='sand'||tr.name==='wax')return 1
  return tr.name==='detach'?0:2
 }
 const buses=['hit','shell','cascade','wax','gel','peel','detach','sand','bag','liquid','rubWater']
 const clips=new WeakMap(),handles=new Map(),queue=[]
 let node,closed=false,unwatch,serial=0,bytes=0,pending=null
 let finish
 const ready=new Promise(resolve=>{finish=resolve})
 function dispose(){
  if(closed)return
  closed=true
  finish(false)
  unwatch?.()
  queue.length=0
  pending=null
  for(const s of handles.values())active.delete(s)
  handles.clear()
  if(node){
   node.disconnect()
   node.port.onmessage=null
   node.port.postMessage({type:'close'})
   node.port.close()
  }
 }
 // Limit memory and message bursts. Copy, never transfer the original
 // AudioBuffer: a native voice may still own it during a pack replacement.
 function pump(){
  if(closed||pending)return
  if(!queue.length){finish(true);return}
  const batch=[],transfer=[]
  pending=[]
  let size=0
  while(queue.length&&size<256*1024){
   const buffer=queue.shift()
   const left=buffer.getChannelData(0).slice()
   const right=buffer.numberOfChannels===2?buffer.getChannelData(1).slice():null
   const key=++serial
   batch.push({key,left,right,rate:buffer.sampleRate})
   pending.push({buffer,key})
   transfer.push(left.buffer)
   if(right)transfer.push(right.buffer)
   size+=left.byteLength*buffer.numberOfChannels
  }
  node.port.postMessage({type:'load',clips:batch},transfer)
 }
 function enqueue(buffers){
  if(closed)return
  for(const buffer of buffers){
   if(!buffer||clips.has(buffer)||buffer.numberOfChannels>2||buffer.duration>2)continue
   const cost=buffer.length*buffer.numberOfChannels*4
   if(bytes+cost>24*1024*1024)continue
   bytes+=cost
   clips.set(buffer,0)
   queue.push(buffer)
  }
  try{pump()}catch{dispose()}
 }
 async function init(){
  const code='('+registerPouchSampler.toString()+')()'
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
  try{await context.audioWorklet.addModule(url)}finally{URL.revokeObjectURL(url)}
  if(closed)return
  node=new AudioWorkletNode(context,'pouch-pcm',{numberOfInputs:0,numberOfOutputs:buses.length,
   outputChannelCount:buses.map(()=>2)})
  node.onprocessorerror=dispose
  node.port.onmessage=({data:id})=>{
   if(closed)return
   if(!id){
    for(const {key,buffer} of pending)clips.set(buffer,key)
    pending=null
    try{pump()}catch{dispose()}
   }else{
    active.delete(handles.get(id))
    handles.delete(id)
   }
  }
  for(const [index,name] of buses.entries()){
   node.connect(route({name},context.currentTime),index)
  }
  unwatch=packs.watchPCM(enqueue)
  if(closed)unwatch()
 }
 function trigger(tr,at,pan,gain,owner){
  if(closed||context.state!=='running'||tr.part||tr.hitScales||tr.presses)return
  const buffer=tr.buffer,key=clips.get(buffer),bus=buses.indexOf(Mixer.channel(tr.name))
  if(!key||bus<0)return
  const id=++serial
  const s={buffer,stop:time=>fadeAt(time,0)}
  function fadeAt(time,tau){
   if(handles.has(id))node.port.postMessage({type:'fade',id,at:time,tau})
  }
  const v={s,fadeAt,owner,at,name:tr.name,key:tr.key}
  handles.set(id,s)
  active.set(s,v)
  try{node.port.postMessage({type:'play',id,key,bus,priority:priority(tr),at,pan,gain,rate:tr.rate??1})}
  catch{dispose();return}
  return v
 }
 init().catch(dispose)
 return {trigger,dispose,ready}
}

;
// Time zero of each clip is a physical contact, not a point on a movie.
let settings, bagAudio=true
const bank={}
let outputGain=1
function prepareEggAudio(stems, mix, outputDb=0, {reflections=[],knee=.82}={}){
 outputGain=10**(outputDb/20)
 settings=Mixer.liveSettings(mix)
 settings.reflections=reflections
 settings.knee=knee
 for(const clip of stems){
  if(Mixer.active(clip,settings))(bank[clip.key]??=[]).push(Mixer.unpack(clip))
 }
 stems.length=0
}
let materialTone, textureLevel, audioProfile
function applyEggAudio(profile){
 audioProfile=profile
 bagAudio=profile.bag
 profile.detail?.mode(bagAudio)
 loadedSeam=false
 if(!bagAudio)stopBagSound()
 else if(currentStream){fade(currentStream,ctx.currentTime,.02);currentStream=null}
 // A continuous stroke keeps its source, phase and contact envelope.
 if(materialTone){
  materialTone.gain.setTargetAtTime(profile.presence,ctx.currentTime,.012)
  textureLevel.gain.setTargetAtTime(10**(profile.texture/20),ctx.currentTime,.012)
 }
}

const voices=new Map()
let ctx,bus,input,muted=false,sampler,samplePacks
let eggFoley=null,shellFoley=null
let lastSnap=-10,lastGrip=-10,lastLift=-10,lastFold=-10,lastPull=-10,lastWater=-10
let chipIndex=0,foldIndex=0,stirIndex=0,pressCount=0
let filmIndex=0,lastFilm=-10
function guardCurve(knee,span=.16,drive=1){
 return Float32Array.from({length:8193},(_,i)=>{
  const x=(i/4096-1)*drive
  return Math.abs(x)<knee?x:Math.sign(x)*(knee+span*Math.tanh((Math.abs(x)-knee)/span))
 })
}
// Keep the direct path sample-aligned. Only the quiet reflections lose
// bass and treble. Both paths meet before mute and overload protection.
function roomInput(context,output,reflections){
 if(!reflections.length)return output
 const dry=context.createGain()
 dry.connect(output)
 const low=context.createBiquadFilter(),high=context.createBiquadFilter()
 low.type='highpass';low.frequency.value=420
 high.type='lowpass';high.frequency.value=5500
 dry.connect(low).connect(high)
 for(const [seconds,level] of reflections){
  const delay=context.createDelay(.05),gain=context.createGain()
  delay.delayTime.value=seconds
  gain.gain.value=level
  high.connect(delay).connect(gain).connect(output)
 }
 return dry
}
function unlock(device){
 if(!ctx){
  if(muted)return
  try{ctx=device||new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive',sampleRate:48000})}catch{return}
  LabPlayer.resumeAudio(ctx)
  bus=ctx.createGain()
  bus.gain.value=outputGain
  // Leave quiet textures linear and round only the strongest peaks.
  const guard=ctx.createWaveShaper()
  guard.curve=audioProfile.detail?.curve??guardCurve(settings.knee)
  bus.connect(guard).connect(ctx.destination)
  const mix=roomInput(ctx,bus,settings.reflections)
  materialTone=ctx.createBiquadFilter()
  materialTone.type='highshelf'
  materialTone.frequency.value=3200
  materialTone.gain.value=audioProfile.presence
  materialTone.connect(mix)
  textureLevel=ctx.createGain()
  textureLevel.gain.value=10**(audioProfile.texture/20)
  textureLevel.connect(materialTone)
  input=Kneading.setup(ctx,materialTone,settings,mix,textureLevel)
  if(audioProfile.detail)input=audioProfile.detail.route(ctx,mix,input)
 }else if(!muted)LabPlayer.resumeAudio(ctx)
 if(!muted&&samplePacks&&!sampler)sampler=pouchSampler(ctx,samplePacks,input,voices)
}
function primeEggAudio(device){
 unlock(device)
 if(!ctx)return
 // Build static attack strips without selecting a take or firing an envelope.
 for(const name of new Set(bank.snap.map(tr=>tr.name))){
  if(name!=='tail')input({name},ctx.currentTime)
 }
 return {context:ctx,input:input({name:'hit'},ctx.currentTime),sampler}
}
function setEggMuted(value){
 muted=value
 if(!ctx)return
 if(muted)silence()
 bus.gain.setTargetAtTime(muted?0:outputGain,ctx.currentTime,.005)
}
// Narrow only the pan added by gestures and layers. Keep recorded stereo intact.
function naturalPan(value){
 return .25*limit(value,-1,1)
}
function voice(tr,at,x,amp,owner,loop=false,offset=0,oneShot=false){
 const position=tr.name==='hit'||tr.centered?0:naturalPan((x-.5)*.84)
 // Start the leading crack on the native clock, without a port round trip.
 if(oneShot&&sampler&&!tr.native&&!(tr.key==='snap'&&tr.delay<=.003)){
  const pooled=sampler.trigger(tr,at,position,amp,owner)
  if(pooled)return pooled
 }
 const s=ctx.createBufferSource(),g=ctx.createGain(),pan=ctx.createStereoPanner()
 s.buffer=tr.buffer;s.loop=loop;g.gain.value=amp
 if(tr.rate!=null)s.playbackRate.value=tr.rate
 pan.pan.value=position
 s.connect(g).connect(pan).connect(input(tr,at))
 const v={s,g,pan,owner,at,name:tr.name,key:tr.key}
 voices.set(s,v)
 s.onended=()=>voices.delete(s)
 s.start(at,offset)
 return v
}
// Each live cue is assembled exclusively from the selected recording bank.
// Delay (ms) follows propagation through the shell, spread follows its edges.
function recordedLayers(key,takes){
 const clips=[]
 function add(name,part,delay=0,level=1,spread=0){
  if(name==='bag'&&!bagAudio)return
  const {buffer}=Kneading.pick(part,takes)
  clips.push({key,name,buffer,delay:delay/1000,lag:name==='cascade'?delay:0,level,spread})
 }
 if(key==='snap'){
  // A dry break in the centre, a second fracture travelling outward,
  // then the soft filling catches the last bits of shell.
  add('hit','impact')
  add('hit','weight',6,.93)
  add('shell','shell',3,.87)
  add('shell','fissure',14,.79,.08)
  add('cascade','crack',45,.86,-.41)
  add('cascade','crumble',91,1.04,.36)
  add('cascade','scatter',112,.94,.64)
  add('cascade','fall',177,.9,-.58)
  add('cascade','flakes',208,.9,.47)
  add('gel','core',78,.88)
  add('gel','press',98,.83,-.1)
  add('peel','pull',188,.48,.26)
 }else if(key.startsWith('tap')){
  const step=Number(key.slice(3))
  const size=[.84,.74,.79,.71,.93,.75][step]
  add('wax',['plate','split','grit'][step>>1],0,size)
  add('gel','give',12,.95-.11*step)
  if(step<3)add('sand','flakes',32,.58-.09*step,.27)
 }else if(key.startsWith('chip')){
  add('wax','grit',0,.47)
 }else if(key==='film'||key==='pressFilm'){
  add('bag','film')
 }else if(key==='press'||key==='stretchGrip'){
  if(key==='press'&&audioProfile.squeeze)return audioProfile.squeeze()
  const strength=key==='press'?.89:.64
  add('gel','core',0,.91*strength)
  add('gel','press',11,1.14*strength)
  add('sand','grain',9,.76*strength,.36)
  add('peel','pull',125,.88*strength,-.24)
 }else if(key==='grip'){
  add('gel','give')
  add('sand','grain',0,.62,.26)
 }else if(key.startsWith('fold')){
  add('gel','fold',0,1.04)
  add('gel','press',26,.91,-.15)
  add('peel','pull',105,.76,.26)
 }else if(key==='stretch'){
  add('bag','tension',24,1.23)
  add('gel','paste',12,1.13,.34)
  add('gel','fold',141,.64,-.31)
 }else if(key.startsWith('pull')){
  add('peel','pull',0,.89-.12*Number(key.slice(4)))
 }else if(key.startsWith('stir')){
  add('rubWater','bubble')
 }else if(key==='partialLift'){
  add('detach','release',0,.73)
 }else if(['unseal','lift','rubLift','stretchLift'].includes(key)){
  add('bag','rustle')
  if(audioProfile.recoil){
   // The body of the recording already peaks after the adhesive attack.
   add('detach','release',3,key==='unseal'?.56:1)
   if(key!=='unseal')add('gel','give',0,audioProfile.recoil*(key==='stretchLift'?1:.61))
  }else{
   add('detach','release',3,key==='unseal'?.7:key==='stretchLift'?1.28:1)
   if(key==='stretchLift')add('gel','give',22,.58)
  }
 }
 return clips
}
// Shape only the fusion opening. Both embedded and streamed banks keep
// their original buffers and timing for the comparison modes.
function fusionSnap(tracks){
 // Offset in ms and gain, in the order of the travelling fractures.
 const cracks=[[8,.68],[9,.49],[-1,.76],[-4,.83],[0,.98],[-8,1],[-5,1],[0,.87]]
 let shell=0,fragment=0
 return tracks.map(tr=>{
  switch(tr.name){
   case 'shell':
    return shell++===0?{...tr,level:.87}:{...tr,delay:tr.delay+.016,level:.54}
   case 'cascade':{
    const cue=cracks[fragment++]
    return cue?{...tr,delay:tr.delay+cue[0]/1000,level:cue[1]}:tr
   }
   case 'hit':return {...tr,level:.22}
   case 'dry':
   case 'clay':return {...tr,delay:tr.delay+.018,level:.88}
   case 'liquid':return {...tr,delay:.034,level:1.55}
   case 'gel':return {...tr,delay:.041,level:1.25}
   default:return tr
  }
 })
}
// Every layer of a fracture shares the audio clock. Changing the crack
// spacing must not move the initial snap, its bass or the adhesive body.
function layer(name,x,amp,key=name,owner=null,stage){
 const now=ctx.currentTime
 const result=[]
 // Select the cue at contact. The tail of a crack can overlap a new grip
 // without switching the whole engine or interrupting the finger's motion.
 const hard=key==='film'||key==='snap'||key.startsWith('tap')||key.startsWith('chip')
 const takes=hard?shellFoley:eggFoley
 if(takes&&key==='snap')amp*=1-.46*Math.abs(x-.5)
 const tracks=takes?recordedLayers(key,takes):
   audioProfile.surface?.(key,bank[key],now,bagAudio,stage)??bank[key]??[]
 // Pull and stir voices receive live pitch, gain or pan changes after launch.
 const oneShot=name!=='pull'&&name!=='stir'
 const fusion=key==='snap'&&eggFoley&&!takes
 for(const tr of fusion?fusionSnap(tracks):tracks){
  // A release can contain both bag rustle and the gel detaching.
  if(!bagAudio&&tr.name==='bag')continue
  const when=now+tr.delay+(tr.lag||0)*(settings.spacing/100-1)*.001
  const trim=tr.name==='detach'?10**(audioProfile.release/20):1
  result.push(voice(tr,when,x+(tr.spread||0),amp*(tr.level??1)*trim,owner,false,0,oneShot))
 }
 return result
}
function fade(v,now,tau){
 if(v.stopping&&v.stopping<=now+tau*5)return
 if(v.fadeAt){
  v.stopping=now+tau*5
  v.fadeAt(now,tau)
  return
 }
 const {g,s}=v
 g.gain.cancelScheduledValues(now)
 g.gain.setTargetAtTime(0,now,tau)
 v.stopping=now+tau*5
 s.stop(v.stopping)
}
// A quiet first contact is separate from both a fracture and a drag.
// Keep it short even when the finger stays on the material.
let lastContactBuffer
function soundBareContact(x){
 if(!ctx||muted||!eggFoley?.give?.length)return
 // Vary the short attack independently of the fracture and knead queues.
 const takes=audioProfile.contacts??eggFoley.give
 const choices=takes.filter(t=>t.buffer!==lastContactBuffer)
 const random=crypto.getRandomValues(new Uint32Array(2))
 const selected=choices[Math.floor(random[0]/4294967296*choices.length)]??takes[0]
 const rate=.93+.14*random[1]/4294967296
 const at=ctx.currentTime,level=audioProfile.contactLevel??.25
 lastContactBuffer=selected.buffer
 const v=voice({key:'contact',name:'gel',buffer:lastContactBuffer,rate},at,x,level,null,false,0,true)
 fade(v,at+.047,.014)
}
function soundTouch(zone,x,wet,force){
 if(!ctx||muted)return
 const tr=audioProfile.touch(zone,wet,bagAudio)
 if(!tr)return
 const now=ctx.currentTime
 const v=voice(tr,now,x,tr.level*force,null,false,0,true)
 fade(v,now+tr.hold,.014)
}
// Only local wet contact sustains friction. Pressing into dough adds weight.
function sonifyWetContact(f,depth,speed){
 if(!ctx||muted||!eggFoley)return
 const now=ctx.currentTime
 if(f.wipe&&(f.wipe.stopping||!voices.has(f.wipe.s)))f.wipe=null
 if(depth<.01||!speed){
  if(f.wipe){fade(f.wipe,now,.03);f.wipe=null}
  return
 }
 if(!f.wipe)f.wipe=contactVoice({key:'wipe',name:'gel',buffer:Kneading.pick('slide').buffer},f,0)
 follow(f.wipe,stereoX(f.x,f.y),(bagAudio?.48:.89)*limit(depth*8)*Math.sqrt(speed*2),now,.84+.48*speed)
}
let currentStream, lastRunoff=-10, loadedSeam=false
function soundBoundary(amount,x,age,pressure,side,idle,rim,unloading){
 if(!ctx||muted||!eggFoley)return
 const now=ctx.currentTime
 if(currentStream && (!voices.has(currentStream.s)||currentStream.stopping))currentStream=null
 if(currentStream && (idle||bagAudio||amount<.035)){
  fade(currentStream,now,.035);currentStream=null
 }
 if(idle||age<90){loadedSeam=false;return}
 if(bagAudio){
  const force=age<650?pressure:rim.level
  if(force<.045)loadedSeam=false
  if(force>(age<650?.25:.14)&&!loadedSeam){
   loadedSeam=true
   if(age>=650)side=stereoX(rim.x,rim.y)
   const tension=Kneading.pick('tension')
   const v=voice({key:'seam',name:'bag',buffer:tension.buffer},now,side,1.45,null)
   v.s.playbackRate.value=1.22
   // A compressed pocket settles under the taut film, without a splash.
   if(age<540||age>=650){
    const push=Kneading.pick('press')
    const wet=voice({key:'compression',name:'gel',buffer:push.buffer},now+.06,side,age<540?.56:.91,null)
    wet.s.playbackRate.value=.70
   }
  }
  return
 }
 const gain=audioProfile.runoffGain??1
 if(!currentStream && amount>.13 && now-lastRunoff>(audioProfile.runoffGap??.48)){
  const take=Kneading.pick('slide')
  currentStream=voice({key:'runoff',name:'gel',buffer:take.buffer},now,x,0,null,true)
  if(unloading)currentStream.tail=audioProfile.unwrapTail
  lastRunoff=now
  const bead=Kneading.pick('bubble')
  const pop=voice({key:'runoff',name:'gel',buffer:bead.buffer},now,x,.49*gain,null)
  pop.s.playbackRate.value=.76
 }
 if(currentStream){
  // Opening the film drains a shallow pocket. Preserve its attack, then
  // taper the loop by audio time, even if a slow frame extends the flow.
  const duration=currentStream.tail
  const t=duration?limit(((now-currentStream.at)/duration-.40)/.60):0
  if(t===1){fade(currentStream,now,.018);currentStream=null;return}
  const volume=gain*Math.min(1.23,amount*1.9)*(1-t)**1.6
  follow(currentStream,x,volume,now,.68+.18*limit(amount))
 }
}
function stopBagSound(){
 if(!ctx)return
 for(const v of voices.values())if(v.name==='bag')fade(v,ctx.currentTime,.005)
 for(const f of fingers.values()){
  f.filmAt=null
  f.filmPath=0
 }
}
function setEggFoley(takes,shell=takes){
 // Drain the previous mix without clearing touches, release actions or
 // fracture cooldowns. A held stroke picks up the new takes as it moves.
 if(ctx){
  for(const v of voices.values())fade(v,ctx.currentTime,.004)
  for(const f of fingers.values()){
   f.texture=f.stir=f.rub=null
  }
 }
 eggFoley=takes
 shellFoley=shell
}
function silence(){
 currentStream=null;lastRunoff=-10;loadedSeam=false
 Kneading.reset()
 audioProfile?.detail?.reset()
 if(!ctx)return
 for(const v of voices.values())fade(v,ctx.currentTime,.005)
 for(const f of fingers.values()){
  f.rub=null;f.stir=null;f.texture=null;f.action=null
  f.filmAt=null;f.filmPath=0
 }
 lastSnap=lastGrip=lastLift=lastFold=lastPull=lastWater=lastFilm=-10
 chipIndex=foldIndex=stirIndex=pressCount=filmIndex=0
}
function stopMotion(f){
 Kneading.stop(f)
 for(const v of f.rub||[])fade(v,ctx.currentTime,.012)
 if(f.stir)fade(f.stir,ctx.currentTime,.012)
 f.rub=f.stir=null
}
function setRubMix(changes){
 const next=Mixer.rubSettings({...settings,...changes})
 if(next.naturalRub!==settings.naturalRub){
  for(const f of fingers.values()){
   if(f.stretched)continue
   stopMotion(f)
   for(const v of voices.values()){
    if(v.owner===f&&v.key.startsWith('fold'))fade(v,ctx.currentTime,.012)
   }
  }
 }
 Object.assign(settings,next)
 Kneading.update()
}
function stopRub(f){
 if(!ctx)return
 const now=ctx.currentTime
 for(const v of voices.values()){
  if(v.owner!==f)continue
  // Keep the short attack of an actual press, even for a fast tap.
  // Future folds must not fire after lift.
  const gripping=v.grip||v.key==='press'||v.key==='stretchGrip'
  const cut=gripping?Math.max(now,f.gripAt+.061):now
  if(v.at>cut+.002){v.s.stop(now);continue}
  const fluid=v.name==='rubWater'||v.name==='tail'||v.name==='liquid'
  fade(v,cut,fluid?Math.max(.009,settings.tail*.00032):.027)
 }
 f.rub=null;f.stir=null;f.texture=null
}
function recordedFriction(){
 return ['slide','dust'].map((part,i)=>({
  name:i?'sand':'gel',key:'friction',buffer:Kneading.pick(part).buffer
 }))
}
function contactVoice(tr,f,offset){
 return voice(tr,ctx.currentTime,stereoX(f.x,f.y),0,f,true,offset)
}
function follow(v,x,volume,now,rate){
 v.pan.pan.setTargetAtTime(naturalPan((x-.5)*.94),now,.031)
 v.g.gain.setTargetAtTime(volume,now,volume>.04?.025:.038)
 if(rate)v.s.playbackRate.setTargetAtTime(rate,now,.045)
}
// Additional creases need both travel and fresh motion. Share the cooldown
// between hands. Vary spacing without consuming the material's random stream.
function foldFilm(f,moving,distance,speed,now){
 if(!moving){
  if(f.filmAt!=null&&now-f.filmAt>.045){
   for(const v of voices.values())if(v.owner===f&&v.key==='foldFilm')fade(v,now,.023)
   f.filmPath=0
   f.filmAt=null
  }
  return
 }
 f.filmAt=now
 const cuts=bank.foldFilm
 const tr=cuts[filmIndex%cuts.length]
 f.filmPath=(f.filmPath||0)+distance
 if(now-lastFilm<(audioProfile.filmGap??.097)||f.filmPath<audioProfile.filmStep*(.49+tr.buffer.duration))return
 f.filmPath=0
 lastFilm=now
 filmIndex++
 const strength=(.38+.87*Math.sqrt(speed))/Math.sqrt(fingers.size)
 const v=voice(tr,now,stereoX(f.x,f.y),strength*(tr.level??1),f)
 v.s.playbackRate.value=.94+.13*speed
}
// Continuous friction is pressure-driven. Only genuine movement advances
// folds and stirring. Both hands share the water/peel budget.
function rub(f,speed,pull,soft,dt,surface){
 if(!ctx||muted)return
 const now=ctx.currentTime
 const distance=Math.hypot(f.mx,f.my)
 const moving=speed>.018&&distance>.0006
 if(bagAudio&&audioProfile.filmStep&&bank.foldFilm?.length)foldFilm(f,moving,distance,speed,now)
 // A two-finger lift often arrives in two events. Keep the shared
 // release until the remaining finger actually starts a new stroke.
 if(moving&&f.stretched&&fingers.size===1){
  f.stretched=false;f.pulls=f.stretch=0
  f.rolling=f.path=f.arc=0;f.waterAt=.74;f.foldAt=now;f.dir=undefined
  f.action='rubLift'
 }
 // Keep the opening, the short second press and the two-hand pull on
 // their original cues. Only a sustained drag enters the live mix.
 if(settings.naturalRub&&!f.stretched&&pull<=.15&&now-lastSnap>.32&&
    (f.travel>(audioProfile.rubStart??.115)||f.rolling>.26)){
  if(f.rub)stopMotion(f)
  if(moving){
   f.rolling=(f.rolling||0)+dt*.001
   if(f.rolling>.15)f.action='rubLift'
  }
  if(moving||f.texture)Kneading.move(f,moving,distance,soft,dt,surface)
  return
 }
 Kneading.stop(f)
 if(!f.rub){
  if(!moving)return
  const surfaces=eggFoley?recordedFriction():bank.friction
  const offset=(audioProfile.between??range)(.1,surfaces[0].buffer.duration-.1)
  f.rub=surfaces.map(tr=>contactVoice(tr,f,offset%tr.buffer.duration))
  f.rolling=0;f.path=0;f.arc=0;f.waterAt=.74;f.foldAt=now;f.nextFold=.38
 }
 const wetness=surface.wet
 const force=moving?limit(distance*335/dt):0
 const hands=Math.sqrt(fingers.size)
 const tension=f.stretched ? .44 : 1
 const friction=(moving ? .08+.92*force**1.25 : 0)*(soft?1:.84)*tension/hands
 const pan=stereoX(f.x,f.y)
 for(const v of f.rub)follow(v,pan,friction,now,.94+.1*force-.035*pull)
 if(f.stir){
  if(!voices.has(f.stir.s))f.stir=null
  else follow(f.stir,pan,moving?(.81+.17*force+.12*wetness)/hands:0,now)
 }
 if(!moving||f.stretched||pull>.15)return
 f.rolling+=dt*.001
 f.path+=distance
 const angle=Math.atan2(f.my,f.mx)
 if(f.dir!==undefined)f.arc+=Math.abs(Math.atan2(Math.sin(angle-f.dir),Math.cos(angle-f.dir)))
 f.dir=angle
 if(f.rolling>.15)f.action='rubLift'
 if(f.path>.115&&now-f.foldAt>f.nextFold&&now-lastFold>.235&&now-lastSnap>.32){
  const i=foldIndex++%15
  layer('fold',pan,(.79+.30*force)*(soft?1:.83)/hands,'fold'+i,f)
  f.foldAt=lastFold=now
  f.path=0;f.nextFold=limit(.54-.17*force-.055*limit(f.arc),.29,.51)
 }
 // Water swells around a turn, never on an isolated impact. For a normal
 // 6.3 s roll the deck's default is two strokes, separated by quiet clay.
 if(f.rolling>=f.waterAt&&f.arc>.65&&now-lastWater>5.6/settings.drops&&now-lastSnap>.55){
  const rank=1+stirIndex++%settings.drops
  f.stir=layer('stir',pan,.9/hands,'stir'+rank,f)[0]
  lastWater=now;f.waterAt=f.rolling+5.6/settings.drops;f.arc=0
 }
}
function sound(type,x,level=1,wet=0,drag=false,stage=0,f=null){
 if(!ctx||muted)return
 const now=ctx.currentTime
 if(type==='snap'){
  if(now-lastSnap<.24)return
  lastSnap=now
  layer('snap',x,.9+.1*level)
  return
 }
 if(type==='wax'){
  const key=drag?'chip'+(chipIndex++%12):'tap'+stage
  const gain=drag?(.84+.22*level)*(.78+.22*limit((now-lastGrain-.05)/.08)):.9+.12*level
  layer(['plate','split','grit'][wet],x,gain*(now-lastSnap<.21 ? .66 : 1),key,null,stage)
  return
 }
 if(type==='film'){
  const scale=opened[0]?level*.9:level/.78
  layer('film',x,scale,opened[0]?'pressFilm':'film')
  // A quiet independent crease under the original stereo sheet.
  if(!opened[0]&&audioProfile.crease&&eggFoley&&!shellFoley)layer('film',x,audioProfile.crease*scale,'pressFilm')
  return
 }
 if(type==='knead'){
  f.gripAt=now
  f.action='lift'
  if(now-lastGrip<.05||now-lastSnap<.15)return
  lastGrip=now
  const strength=(audioProfile.pressGain??1)*level/.79*(.68+.32*limit((now-lastLift)/.22))
  // The exposed plug gets a full first compression; subsequent grips
  // alternate different cuts from the continuous gel take.
  const press=pressCount++
  const regrip=audioProfile.detail?f.contactSurface&&(press>=3||f.contactSurface.workedHere>.5):press>=3
  if(settings.naturalRub&&regrip&&Kneading.regrip(f,strength))return
  const phase=audioProfile.squeeze||!press?0:(audioProfile.compression?.()??press%3)
  if(phase===0){
   layer('press',x,strength,'press',f)
  }else if(phase===2){
   layer('stretchGrip',x,strength,'stretchGrip',f)
  }else{
   const i=foldIndex++%15
   layer('fold',x,strength,'fold'+i,f)
   layer('grip',x,.75,'grip',f)
  }
  return
 }
 if(type==='pull'){
  if(now-lastPull<.072||now-lastSnap<.25)return
  lastPull=now
  const n=f.pulls||0
  if(!n){
   for(const hand of fingers.values()){
    hand.action='stretchLift';hand.stretched=true
   }
   layer('stretch',x,level,'stretch',f)
  }
  const strands=layer('pull',x,level*1.12,'pull'+(audioProfile.strand?.()??n%3),f)
  // Closely spaced pulls stretch a progressively thinner strand.
  if(audioProfile.recoil){
   const tension=limit(n/3)
   for(const v of strands){
    v.s.playbackRate.value=.89+.31*tension
    v.g.gain.value*=1-.23*tension
   }
  }
  f.pulls=n+1
  return
 }
 if(type==='release'){
  if(!f.action||now-lastLift<.066)return
  if(f.action==='stretchLift'&&fingers.size===1&&audioProfile.recoil){
   // Only the free end peels off. The other pad still owns the final release.
   layer('release',x,level/.76,'partialLift')
   return
  }
  if((f.action==='stretchLift'||f.action==='unseal')&&fingers.size)return
  if(f.action==='unseal'&&now-lastSnap<.19)return
  lastLift=now
  const lift=f.touchedOil&&f.action==='rubLift'?.53:1
  layer('release',x,lift*level/.76,f.action)
 }
}

;
// One active bag per document. Changing packaging never recreates its buffers.
let canvas, eggUnwrapped=false, reportTip, instructions
// Screen left/right may be the short axis of a portrait bag.
let stereoX,materialMotion
// Optional rigid pieces move through the soft material without stretching.
let suspended, pendingTear, deferredStep, pouchProfiles
const range=(a,b)=>a+(b-a)*Math.random()
let ready=false,frame=0,prev=0,settle=0
let seamWidth=1, shear=0,loadX=.5,loadY=.5,loadForce=0
let gripX=.5,gripY=.5
let impactAt=-1000,impactX=.5,impactY=.5
const limit=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
function reset(drawNow=true){
 silence();blended=false;finish=0;strain=0;lastGrain=-1;lastTap=null;impactAt=-1000
 pendingTear=deferredStep=null
 cancelPhysics()
 workerFailed=false
 fingers.clear();broken.fill(0);opened.fill(0)
 if(suspended?.wrap){
  suspended.wrap.reset(eggUnwrapped)
  setBoundary(eggUnwrapped?pouchProfiles.bare.physics:pouchProfiles.wrapped.physics)
 }
 if(shellShape?.reset){
  shellShape.reset()
  uploadContour()
 }
 map.fill(0);clearWater();cleanContact();worked.fill(0);dye.fill(0);initDough();seedShell();seedCore();loadForce=0;shear=0;front=0
 suspended?.reset?.()
 materialMotion?.reset()
 gl.uniform1f(loc('seed'),Math.random()*60)
 progress()
 if(drawNow){if(suspended?.wrap)resize();else draw()}
}
function progress(){
 reportTip(blended?'揉匀了，双指拉一拉':opened[0]?instructions.open:instructions.closed)
}
function animateReset(){
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  canvas.animate([{opacity:.25,translate:'0 16px',rotate:'3.5deg'},{opacity:1,translate:'0 0',rotate:'0deg'}],{duration:270})
}
function wake(){if(!frame){prev=performance.now();frame=requestAnimationFrame(tick)}}
function tick(t){
 if(renderBudget.sample(t-prev))resizeBuffer()
 let dt=limit(t-prev,1,44);prev=t;frame=0
 if(pendingPhysics)return
 const step=deferredStep||simulateStep(t,dt)
 const resumed=!!deferredStep
 deferredStep=null
 if(!step.next().done){
  deferredStep=step
  draw()
 }else if(resumed)wake()
}
// Pause only at first rupture. Preserve dt, contact iteration and impulses
// instead of replaying the start of a frame after a worker response.
function* simulateStep(t,dt){
 if(pendingTear){
  pendingTear()
  pendingTear=null
  if(pendingPhysics){yield;startSpill()}
 }
 const wrapping=suspended?.wrap?.step(dt)
 const moving=materialMotion?.step(dt,fingers,eggUnwrapped,finish)
 const decay=Math.exp(-dt/106)
 relaxPressure(dt,decay)
 let pull=0;loadForce*=decay
 if(fingers.size===2&&opened[0]){
 const [l,r]=[...fingers.values()]
 if(l.gripped&&r.gripped){
 const delta=Math.hypot(l.x-r.x,l.y-r.y)-Math.hypot(l.px-r.px,l.py-r.py)
 pull=limit(delta*490/dt)
 if(delta>0){
 l.stretch=(l.stretch||0)+delta
 if(l.stretch>.095){
 sound("pull",stereoX((l.x+r.x)/2,(l.y+r.y)/2),.55+.4*pull,0,false,0,l)
 l.stretch=0
 }
 }
 if(delta>0)push((l.x+r.x)/2,(l.y+r.y)/2,0,0,.32,delta*2.95,0,0,.71)
 }
 }
 for(const f of fingers.values()){
 let age=t-f.start,dx=f.x-f.px,dy=f.y-f.py,d=Math.hypot(dx,dy)
 const cell=contactIndex(f.x,f.y)
 const free=!confinement.sealed&&suspended?.outside?.sample(f.x,f.y,.076)
 const rind=opened[0]&&suspended?.tear?.supports?.(f.x,f.y)
 const inside=opened[0]?rind||free||mass[cell]>.065||water[cell]>.017||curd[cell]>.08:insideShell(f)
 f.travel+=d
 const before=materialAt(f.x,f.y)
 const first=!opened[0]
 const resistance=first?(fingers.size>1?158:178):115
 const load=limit(Math.max(age/resistance,f.travel/.064))
 f.mx=dx;f.my=dy
 // A captured inclusion takes this finger's displacement exclusively.
 // The other pads can still work the surrounding material.
 if(f.heldPiece&&!first){
  f.gripped=false;f.px=f.x;f.py=f.y
  continue
 }
 // A fast outward drag can already be off the fruit at the first
 // loaded frame. Break at the captured base, never in empty space.
 const contactPoint=f.pieceBase?{...f.pieceBase,ox:f.ox,oy:f.oy}:f
 if(first&&(inside||f.heldPiece)){
 loadX=contactPoint.x;loadY=contactPoint.y;loadForce=load
 }
 const speed=limit(d*470/dt)
 let fractured=false
 if((inside||f.heldPiece)&&first&&load>=1){
 const pair=[...fingers.values()].find(g=>g!==f&&insideShell(g,1.05)&&Math.hypot(f.x-g.x,f.y-g.y)<.67)
 pendingTear=beginTear(contactPoint,pair,speed)
 f.action='unseal'
 if(pair){pair.gripped=true;pair.action='unseal'}
 if(pair){pair.lastBreak=t;pair.crushed=true}
 fractured=true
 }
 if(fractured){
 f.lastBreak=t;f.last=t;f.distance=0;f.crushed=true
 settle=t+750
 if(pendingPhysics){
  const x=f.x,y=f.y
  yield
  startSpill()
  if(![...fingers.values()].includes(f))continue
  if(f.x!==x||f.y!==y){f.px=x;f.py=y;f.gripped=true;continue}
 }
 if(pendingTear){
  // Show the slit on the snap frame, before computing the new height
  // field and allocating all the liquid outlets on the following frame.
  f.gripped=true;f.px=f.x;f.py=f.y
  draw();wake()
  return
 }
 }
 const liquid=opened[0]&&!rind&&mass[cell]<.06&&!free?.solid&&(water[cell]>.017||free?.wet>.003)
 const braced=confinement.sealed&&f.gripped&&pouchRoom[cell]<.55
 const contact=opened[0]&&(inside||braced)
 if(contact&&!liquid)f.gripped=true
 if(liquid){f.touchedOil=true;f.gripped=false}
 const wet=contact?limit(materialAt(f.x,f.y)+(free?.wet||0)):0
 const soft=contact&&(!f.tapped||f.travel>.016)&&(wet>=.59||!hitWax(f.x,f.y))
 const pressure=soft?.23+.77*limit(age/105):.025+.46*Math.pow(load,1.28)
 const steps=Math.min(48,Math.ceil(d/.024)||1)
 for(let k=1;k<=steps;k++){
 const xx=f.px+dx*k/steps,yy=f.py+dy*k/steps
 // Pressure can displace the liquid, but free liquid has no grip.
 // Only the dough can carry a stroke or mix pigment.
 const i=contactIndex(xx,yy)
 if(!confinement.sealed&&suspended?.wrap&&front>120){
  suspended.outside?.sweep(xx,yy,dx/steps,dy/steps,f.gripped)
  if(Math.max(Math.abs(xx-.5),Math.abs(yy-.5))>.62)continue
 }
 if(f.touchedOil&&mass[i]<.06){
  if(water[i]>.01)push(xx,yy,0,0,.085,0,.48,0)
  continue
 }
 if(contact&&front>120&&d>.00015){
  if(f.travel>.015&&!blended)grind(f,xx,yy,d/steps)
  smearWax(xx,yy,dx/steps,dy/steps,d*5.5/steps)
  dragClay(xx,yy,dx/steps,dy/steps,fingers.size>1)
  fold(xx,yy,dx/steps,dy/steps,d*5.85/steps)
 }
 const yieldRate=soft?.546+.14*finish:contact?.335:0
 const stir=soft?(d*1.32+(age<560?dt*.00047:0))/steps:0
 push(xx,yy,dx*yieldRate/steps,dy*yieldRate/steps,soft?.218+.028*finish:.173,stir,pressure,0,soft?.79:.93)
 }
 const rubbing=!f.touchedOil||mass[cell]>.12||free?.weight>.21
 if(!rubbing&&(f.rub||f.stir||f.texture))stopMotion(f)
 if(f.touchedOil||f.wipe||free){
  const moisture=free?.wet?(.045*free.wet+.029*free.weight):0
  // A stroke can cross the entire oil rim in one frame. Sample both
  // ends of that stroke without granting a grip on the free liquid.
  const depth=liquid?water[cell]:0
  sonifyWetContact(f,Math.max(depth,f.lastOil||0,moisture),speed)
  f.lastOil=depth
 }
 if(soft&&!liquid&&(d>.0001||age<460))displace(f.x,f.y,dx,dy,.153,(1-.36*finish)*Math.min(.28,d*3.4+.00105*dt*Math.max(0,1-age/460)))
 if(soft&&!liquid&&age>53&&!f.crushed){
 knead(f.x,f.y,.13);fold(f.x,f.y,0,0,.28)
 if(audioProfile?.detail)f.contactSurface=surfaceAtContact(f.x,f.y)
 sound('knead',stereoX(f.x,f.y),.84,wet,false,0,f)
 f.crushed=true;f.last=t
 }
 f.wet=wet;f.distance+=d
 // The fingertip still moves the bag and clay while crossing a wax face.
 if(opened[0]&&front>=80&&rubbing){
  const surface=surfaceAtContact(f.x,f.y)
  if(free){
   surface.wet=Math.max(surface.wet,free.wet)
   surface.freeLiquid=Math.max(surface.freeLiquid,free.wet*(1-free.weight))
  }
  rub(f,contact?speed:0,pull,soft,dt,surface)
 }
 if(!fractured&&d>.0006&&f.distance>f.interval&&t-f.last>175){
 if(bagAudio&&!beyondSeal[cell]&&(!soft||pouchRoom[cell]<.45)&&pull<.22)sound('film',stereoX(f.x,f.y),.43*speed)
 f.distance=0;f.interval=range(.165,.29);f.last=t
 }
 f.px=f.x;f.py=f.y
 }
 // Present the fold immediately. Do not advance the liquid clock or repeat
 // contact impulses while the worker prepares the finite reservoir.
 if(pendingPhysics)yield
 if(opened[0])broken[0]=1-.81*Math.exp(-Math.max(0,performance.now()-impactAt)/38)
 if(opened[0]){
  soften(dt);recover(dt);relaxDough(dt);flow(dt);coat();stepWax(dt)
  if(!confinement.sealed)suspended?.outside?.advance(dt,fingers)
  suspended?.step(dt,fingers,{mass,worked,vx,vy,water,contactIndex,front,impactX,impactY,finish,sealed:confinement.sealed})
  soundBoundary(runoff,stereoX(runoffX,runoffY),front,sealForce,stereoX(sealX,sealY),t>=settle&&!fingers.size,rimPress,unloadTime>0)
 }
 if(fingers.size)settle=t+2150
 if(suspended?.wrap?.fit===1&&!eggUnwrapped&&!confinement.sealed){
  // Close after transport, without counting the film's displacement
  // as a new finger stroke or a second loading of the fibres.
  setBoundary(pouchProfiles.wrapped.physics)
  for(const f of fingers.values()){
   f.x=f.px=limit(f.x,.03,.97);f.y=f.py=limit(f.y,.03,.97)
  }
  suspended.rebag?.()
  resize()
 }else draw(!opened[0] && !wrapping && !moving)
 if(settle>t||moving||wrapping)wake()
 else if(renderBudget.rest()){resizeBuffer();draw()}
}
function position(e){
 const r=canvas.getBoundingClientRect()
 const a=e.clientX-r.left-r.width/2,b=e.clientY-r.top-r.height/2
 if(suspended?.wrap){
  const point=new DOMPoint(a,b).matrixTransform(new DOMMatrix(getComputedStyle(canvas).transform).inverse())
  const unit=canvas.parentElement.clientWidth
  const x=.5+point.x/unit,y=.5+point.y/unit
  return confinement.sealed?{x:limit(x,.03,.97),y:limit(y,.03,.97)}:{x,y}
 }
 if(canvas.clientWidth!==canvas.clientHeight){
  const inverse=new DOMMatrix(getComputedStyle(canvas).transform).inverse()
  // The bounds already include any translation.
  const p=new DOMPoint(a,b,0,0).matrixTransform(inverse)
  const x=.5+p.x/canvas.clientWidth,y=.5+p.y/canvas.clientHeight
  const point=materialMotion?materialMotion.hit(x,y):{x,y}
  if(materialMotion)return point
  return {x:limit(point.x,.03,.97),y:limit(point.y,.03,.97)}
 }
 return {x:limit(.5+(a-.026*b)/canvas.clientWidth,.03,.97),y:limit(.5+(b+.026*a)/canvas.clientWidth,.03,.97)}
}
function down(id,p){
 if(!ready||fingers.size>=5)return
 const i=contactIndex(p.x,p.y)
 const free=!confinement.sealed&&suspended?.outside?.sample(p.x,p.y)
 const rind=opened[0]&&suspended?.tear?.supports?.(p.x,p.y)
 const filling=opened[0]&&(rind||free||mass[i]>.058||water[i]>.017||curd[i]>.08||suspended?.hit?.(p.x,p.y))
 // Empty space can't start a bare grip. An existing grip can still stretch past the rim.
 if(eggUnwrapped&&!(opened[0]?filling:insideShell(p)))return
 const now=performance.now()
 unlock()
 if(eggUnwrapped&&!opened[0]&&!audioProfile.touch)soundBareContact(stereoX(p.x,p.y))
 fingers.set(id,{...p,ox:p.x,oy:p.y,px:p.x,py:p.y,start:now,last:now,lastBreak:-1000,travel:0,distance:0,interval:.04,wet:0})
 const soaked=limit(water[i]*2.4+.78*dye[i]+curd[i]*2.5)
 const target=tapTarget(p.x,p.y,now),f=fingers.get(id)
 lastTap=null
 const liquid=filling&&!rind&&mass[i]<.06&&!free?.solid&&(water[i]>.017||free?.wet>.003)
 if(suspended?.contact||audioProfile?.touch){
  const zone=!opened[0]?(insideShell(p)?'skin':'film'):
    liquid?'liquid':target?'fold':filling?'filling':'film'
  const wet=liquid?limit(Math.max(water[i]*4,free?.wet||0)):soaked
  suspended?.contact?.(f,zone,wet,confinement.sealed)
  suspended?.grip?.(f,fingers)
  if(f.heldPiece&&opened[0]){
   if(bagAudio)sound('film',stereoX(p.x,p.y),.47)
   wake()
   return
  }
  if(audioProfile?.touch)soundTouch(zone,stereoX(p.x,p.y),wet,fingers.size===1?1:.67)
 }
 if(liquid){
  if(bagAudio)sound('film',stereoX(p.x,p.y),.56)
  f.touchedOil=true;f.crushed=true
 }else if(target){
  f.gripped=true
  strike(target.c,target.x,target.y)
  if(target.c.stage<6)lastTap={x:p.x,y:p.y,family:target.c.family,stage:target.c.stage,time:now}
  if(soaked>.075)fold(p.x,p.y,0,0,.23*soaked)
  f.crushed=true;f.tapped=true
 }else{
  if(bagAudio)sound('film',stereoX(p.x,p.y),fingers.size===1?.78:.38)
  if(filling){
   f.crushed=true;f.gripped=true
   push(p.x,p.y,0,0,.16,.13,.67,.08,.85)
   fold(p.x,p.y,0,0,.19+.39*soaked)
   displace(p.x,p.y,0,0,.12,.28)
   if(audioProfile?.detail)f.contactSurface=surfaceAtContact(p.x,p.y)
   sound('knead',stereoX(p.x,p.y),.79,materialAt(p.x,p.y),false,limit(curd[i]*3.8),f)
  }
 }
 wake()
}
function up(id){
 const f=fingers.get(id);if(!f)return
 if(f.travel>.018)lastTap=null
 stopRub(f);fingers.delete(id);settle=performance.now()+2150
 if(!f.tapped||f.travel>.018||f.action==='stretchLift')
  sound('release',stereoX(f.x,f.y),performance.now()-f.start<150 ? .38 : .76,f.wet,false,0,f)
}
function cancelContacts(){silence();fingers.clear()}

// Shared by the playable page, the local mixer and isolated listening builds.
async function createEgg({canvas: target, tip, onBurst, labels, film, clay, packs,
                         profiles=eggModes, shape=null, shading, inclusions=null, stereoPosition=x=>x, motion=null}) {
  if (!window.AudioContext && !window.webkitAudioContext) throw Error('浏览器不支持 Web Audio')
  if (!bank.snap?.length) throw Error('声音未准备好')
  canvas = target
  stereoX = stereoPosition
  materialMotion = motion
  reportTip = tip
  instructions = labels || {closed:'按住捏爆，支持双指', open:'点碎蜡片，拖动揉匀'}
  try {
    samplePacks = packs
    suspended = inclusions
    pouchProfiles = profiles
    shellShape = shape
    const [image,material] = await Promise.all([
      LabPlayer.decodeImage(film),
      typeof clay==='string' ? LabPlayer.decodeImage(clay) : clay
    ])
    await initGraphics(canvas, shading)
    await loadTextures(image,material)
    // Yield between static uploads and seeding the first dynamic frame.
    await new Promise(resolve=>setTimeout(resolve,0))
  } catch (error) {
    disposeGraphics()
    throw error
  }
  const modes = LabPlayer.createModes(profiles, {
    visual(params, bare) {
      const wrap=ready&&suspended?.wrap
      if(wrap){
        wrap.change(bare)
        wake()
      }
      const gathered=setBoundary(bare||wrap?profiles.bare.physics:profiles.wrapped.physics)
      if(ready&&materialMotion){
        materialMotion.change(bare,finish,opened[0])
        wake()
      }
      if(ready&&opened[0]&&(!blended||wrap)){
        unloadTime=bare?790:0
        settle=performance.now()+2150
        wake()
      }
      if(!bare&&!wrap)suspended?.rebag?.()
      eggUnwrapped = bare
      applyEggVisual(params,gathered)
    },
    audio: applyEggAudio
  })
  canvas.addEventListener('burst', onBurst)
  ready = true
  const background = packs?.pending && requestAnimationFrame(() =>
    packs.background(bank, document.getElementById('retry-sound')))
  return {
    position, resize, animateReset,
    down(id,x,y) {
      if(materialMotion&&!eggUnwrapped){
        x=limit(x,.03,.97);y=limit(y,.03,.97)
      }
      down(id,{x,y})
      return fingers.has(id)
    },
    move(id,x,y) {
      const f = fingers.get(id)
      if(!f)return
      if(materialMotion){
        const target=materialMotion.project(x,y)
        if(eggUnwrapped){f.aim=target;return}
        // Retain the captured screen position beyond the sealed contact.
        // Reopening must not turn the clipped distance into a new stroke.
        f.sealedGoal=target
        x=limit(x,.03,.97);y=limit(y,.03,.97)
      }
      f.x=x;f.y=y
    },
    up,
    cancel: cancelContacts,
    prepareAudio: primeEggAudio,
    setMuted: setEggMuted,
    resumeAudio: () => LabPlayer.resumeAudio(ctx),
    setUnwrapped: modes.setUnwrapped,
    reset,
    initialize:()=>reset(false),
    dispose() {
      if (!ready) return
      ready = false
      pendingTear = deferredStep = null
      cancelPhysics()
      cancelContacts()
      materialMotion?.reset()
      cancelAnimationFrame(frame)
      if (background) cancelAnimationFrame(background)
      sampler?.dispose()
      sampler=samplePacks=null
      packs?.dispose()
      canvas.removeEventListener('burst', onBurst)
      ctx?.close()
      disposeGraphics()
    }
  }
}

;
// The button chooses the direction. The seam becomes a solid wall only
// after the moving film has collected the last loose material.
function moltenWrap(profiles){
  let phase=1,goal=1,origin=1,start=0
  const wrap={fit:1,squeeze:0,release:0,reset,change,step,visual:{},guide}
  function reset(bare){
    wrap.fit=phase=origin=goal=bare?0:1
    wrap.squeeze=wrap.release=0
    surface()
  }
  function surface(){
    const a=profiles.bare.visual,b=profiles.wrapped.visual
    for(const k of ['detail','sheen','haze'])wrap.visual[k]=a[k]+(b[k]-a[k])*wrap.fit
  }
  function change(bare){
    origin=phase
    goal=bare?0:1
    start=performance.now()
    step()
  }
  function step(){
    // Follow wall time even when the fluid solver caps its integration step.
    // A reversal only traverses the remaining distance.
    const prev=wrap.fit
    const elapsed=Math.max(6,performance.now()-start)
    phase=goal?Math.min(1,origin+elapsed/380):Math.max(0,origin-elapsed/320)
    wrap.fit=phase*(.21+.79*phase*(3-2*phase))
    wrap.squeeze=wrap.fit>prev?(wrap.fit-prev)/(1-prev):0
    wrap.release=Math.max(0,prev-wrap.fit)
    surface()
    return phase!==goal
  }
  // Shift only the outer lobes. The overlapping material piles up at
  // different depths depending on the support radius of each inclusion.
  function guide(p,r=0){
    const u=p.x-.5,v=p.y-.5
    const edge=Math.hypot(u/(.36-r),v/(.296-r))
    const gain=wrap.release*.072*limit((edge-.53)*2)-wrap.squeeze*Math.max(0,1-1/edge)
    if(!gain)return false
    p.x+=u*gain;p.y+=v*gain
    return true
  }
  reset(false)
  return wrap
}

;
// The central height field resolves the torn fruit. Beyond the shoulders,
// parcels carry the same material in world space, including off screen.
// Their support radii depend on volume, never on the viewport dimensions.
function kiwiRunoff(){
  const drops=[],edge=[],batches=new Map()
  for(let i=0;i<cells;i++){
    const x=(i%W+.5)/W-.5,y=((i/W|0)+.5)/W-.5
    const d=Math.hypot(x,y)-.427+.014*Math.sin(x*55+y*32)+.008*Math.sin(x*28-y*49)
    if(d>0)edge.push([i,limit(d*17)])
  }
  function reset(){drops.length=0;batches.clear()}
  function parcel(x,y,dx,dy){
    return {x,y,dx,dy,water:0,pulp:0,curd:0,dye:0,age:0,angle:Math.atan2(dy,dx)}
  }
  function take(i,fraction,dx,dy){
    const x=(i%W+.5)/W,y=((i/W|0)+.5)/W
    const k=(x*32|0)+32*(y*32|0)
    let p=batches.get(k)
    if(!p){
      p=parcel(x,y,dx,dy)
      batches.set(k,p)
    }
    const h=(mass[i]+water[i]+curd[i]+dye[i])*fraction
    const w=h/(h+p.pulp+p.water+p.curd+p.dye)
    p.x+=(x-p.x)*w;p.y+=(y-p.y)*w
    p.dx+=(dx-p.dx)*w;p.dy+=(dy-p.dy)*w
    p.water+=water[i]*fraction;p.pulp+=mass[i]*fraction
    p.curd+=curd[i]*fraction;p.dye+=dye[i]*fraction
    mass[i]*=1-fraction;water[i]*=1-fraction
    curd[i]*=1-fraction;dye[i]*=1-fraction
  }
  // A short outward wipe entrains neighbouring fluid, while a thick grip
  // carries some pulp too. Substeps allow a fast swipe to cross the grid.
  function sweep(x,y,dx,dy,grip){
    const d=Math.hypot(dx,dy)
    if(d<.0001||(x-.5)*dx+(y-.5)*dy<=0||Math.hypot(x-.5,y-.5)<.245)return
    const R=.095*W,X=x*W-.5,Y=y*W-.5
    const right=Math.min(W-2,X+R),bottom=Math.min(W-2,Y+R)
    for(let v=Math.max(1,Math.ceil(Y-R));v<=bottom;v++){
      for(let u=Math.max(1,Math.ceil(X-R));u<=right;u++){
        const i=v*W+u
        if(water[i]+mass[i]+curd[i]<.015||(!grip&&mass[i]>.06))continue
        const w=limit(1-((u-X)**2+(v-Y)**2)/(R*R))
        if(w>.025)take(i,w*w*Math.min(.29,d*12),dx*.19,dy*.19)
      }
    }
  }
  function attach(kind,x,y,r,angle){
    drops.push({...parcel(x,y,0,0),kind,r,angle})
  }
  function measure(p){
    if(p.r)return p.r
    const volume=p.water+.74*(p.pulp+p.curd+p.dye)
    const settling=1-Math.exp(-p.age/275)
    const spread=p.film?.041+settling*(.018+.062*limit(volume)):.017+.014*settling
    return Math.min(.139,spread+.029*Math.sqrt(volume))
  }
  function sample(x,y,pad=0){
    let wet=0,solid=0
    for(const p of drops){
      const r=measure(p)+pad,d=((p.x-x)**2+(p.y-y)**2)/(r*r)
      if(d>=1)continue
      wet+=p.water*(1-d)
      solid+=(p.kind?1:(p.pulp+p.curd+p.dye)*(p.film?.04:1))*(1-d)
    }
    if(wet+solid>.003)return {wet:limit(wet),solid:solid>.077+.13*wet,weight:limit(solid*.23)}
  }
  // Back in the bag, spread the returning volume over a rounded patch
  // inside the actual seal. Keep liquid, crushed and fresh pulp separate.
  function land(p,seal,fraction=1){
    const x=p.x-.5,y=p.y-.5
    const X=(x+.5)*W-.5,Y=(y+.5)*W-.5,R=2+Math.min(.094,measure(p))*W
    let sum=0
    const patch=[]
    for(let v=Math.ceil(Y-R);v<=Y+R;v++)for(let u=Math.ceil(X-R);u<=X+R;u++){
      const i=v*W+u
      const w=1-((u-X)**2+(v-Y)**2)/(R*R)
      if(w<=0||seal&&(!pouchRoom[i]||beyondSeal[i]))continue
      patch.push([i,w*w]);sum+=w*w
    }
    if(!sum)return false
    for(const [i,w] of patch){
      const part=fraction*w/sum
      water[i]+=part*p.water;curd[i]+=part*p.curd
      mass[i]+=part*p.pulp;dye[i]+=part*p.dye
    }
    return true
  }
  function rebag(){
    // Only a final contact correction for any new parcels created in
    // the last step. No transfer happens on the mode-button callback.
    foldIn({squeeze:1,release:0,fit:1})
  }
  function foldIn({squeeze,release,fit},dt=16.67){
    let travel=0,side=0
    if(squeeze){
      // Move the overhang of the central grid with the same sheet as
      // the free parcels, before it can form a hard line at the seal.
      for(let i=0;i<cells;i++){
        if(pouchRoom[i]||!(mass[i]+water[i]+curd[i]+dye[i]))continue
        take(i,Math.min(1,2.7*squeeze),0,0)
      }
      for(const p of batches.values())drops.push(p)
      batches.clear()
    }
    for(let i=drops.length-1;i>=0;i--){
      const p=drops[i],a=p.x-.5,b=p.y-.5
      const wet=p.water/(.001+p.water+p.pulp+p.curd+p.dye)
      const ripple=Math.sin(7*p.angle+11*a-13*b)
      const width=.298+.023*wet+.037*ripple
      const depth=.235+.023*wet+.027*ripple
      const radius=Math.hypot(a/width,b/depth)
      if(release){
        const drift=release*limit((radius-.58)*2)*(p.kind?.086:.11+.11*wet)
        p.x+=a*drift;p.y+=b*drift
        continue
      }
      const pull=squeeze*Math.max(0,1-1/radius)
      const fan=pull*.109*ripple*(1-fit)
      p.x-=a*pull+b*fan;p.y-=b*pull-a*fan
      const load=(p.water+p.pulp+p.curd+p.dye)*pull*Math.hypot(a,b)
      travel+=load;side+=load*p.x
      p.dx*=1-squeeze;p.dy*=1-squeeze
      p.angle+=fan
      if(p.kind||fit<.42||Math.hypot((p.x-.5)/.367,(p.y-.5)/.29)>1)continue
      const amount=Math.min(1,squeeze*(.85+.55*wet+.35*fit))
      if(!land(p,true,amount))continue
      if(amount===1)drops.splice(i,1)
      else{
        p.water*=1-amount;p.pulp*=1-amount
        p.curd*=1-amount;p.dye*=1-amount
      }
    }
    kiwiModes.wrapped.audio.gather(fit===1?0:travel*16.67/dt,travel?limit(side/travel):.5)
  }
  // Relax high spots into their neighbours. Survey density in world
  // coordinates so an edge or a resize never reverses a moving stream.
  function spread(dt){
    const bins=new Map(),seeds=[]
    const key=(x,y)=>x+65536*y
    for(const p of drops){
      if(p.kind==='seed'){
        for(const q of seeds){
          const x=p.x-q.x,y=p.y-q.y
          const d=Math.hypot(x,y),gap=.86*(p.r+q.r)-d
          if(gap<=0||!d)continue
          const gain=.32*gap/d
          p.x+=x*gain;p.y+=y*gain;q.x-=x*gain;q.y-=y*gain
        }
        seeds.push(p)
      }
      if(p.kind)continue
      const id=key(Math.floor(p.x*14),Math.floor(p.y*14))
      const h=p.water+.51*(p.pulp+p.curd+p.dye)
      let cell=bins.get(id)
      if(!cell){cell={x:0,y:0,h:0};bins.set(id,cell)}
      cell.x+=p.x*h;cell.y+=p.y*h;cell.h+=h
    }
    for(const p of drops){
      const u=Math.floor(p.x*14),v=Math.floor(p.y*14)
      let gx=0,gy=0
      for(let y=v-1;y<=v+1;y++)for(let x=u-1;x<=u+1;x++){
        const q=bins.get(key(x,y))
        if(!q||q.h<.035)continue
        const a=p.x-q.x/q.h,b=p.y-q.y/q.h
        const d=Math.hypot(a,b)
        if(d>.094||d<.00001)continue
        const pressure=limit((q.h-.52)/17)*(1-d/.094)**2/(d+.008)
        gx+=a*pressure;gy+=b*pressure
      }
      const wet=p.kind?.07:p.water/(p.water+p.curd+p.pulp+p.dye+.01)
      const drive=(.0008+.0014*wet)*dt/16.67
      p.dx+=gx*drive;p.dy+=gy*drive
    }
  }
  function advance(dt,hands){
    const films=new Map()
    // Convert outward flux before the last finite-difference stencil. Keep
    // the local velocity, with viscous damping after it leaves the front.
    for(const [i,ramp] of edge){
      if(water[i]+mass[i]+curd[i]+dye[i]<.00001)continue
      const a=(i%W+.5)/W-.5,b=((i/W|0)+.5)/W-.5
      take(i,limit(ramp*dt/41),vx[i]*.036+a*.002,vy[i]*.036+b*.002)
    }
    for(const p of batches.values())drops.push(p)
    batches.clear()
    // Merge overlapping trickles without losing their volume or momentum.
    // Thin deposited films have their own mobility. Keep them separate.
    const cellsByLayer=[new Map(),new Map()]
    let count=0
    for(const p of drops){
      const q=p.water+p.pulp+p.curd+p.dye
      if(p.kind||q>1.5){drops[count++]=p;continue}
      const bin=cellsByLayer[p.film?1:0]
      const id=Math.floor(p.x*42)+65536*Math.floor(p.y*42)
      const near=bin.get(id)
      if(!near||near.water+near.pulp+near.curd+near.dye>1.5){
        bin.set(id,p);drops[count++]=p;continue
      }
      const s=q/(q+near.water+near.pulp+near.curd+near.dye)
      near.x+=s*(p.x-near.x);near.y+=s*(p.y-near.y)
      near.dx+=s*(p.dx-near.dx);near.dy+=s*(p.dy-near.dy)
      near.age+=s*(p.age-near.age)
      near.water+=p.water;near.pulp+=p.pulp;near.curd+=p.curd;near.dye+=p.dye
    }
    drops.length=count
    if(drops.length>1)spread(dt)
    const dtScale=dt/16.67
    for(let i=drops.length-1;i>=0;i--){
      const p=drops[i],r=measure(p)
      const liquid=p.water/(.01+p.water+p.curd+p.dye+p.pulp)
      let returning=false
      for(const f of hands.values()){
        if(f.heldPiece)continue
        const dx=f.mx,dy=f.my,d=dx*dx+dy*dy
        if(!d)continue
        const along=limit(((f.x-p.x)*dx+(f.y-p.y)*dy)/d)
        const a=p.x-f.x+along*dx,b=p.y-f.y+along*dy
        const load=limit(1-(a*a+b*b)/((.095+r)**2))
        if(!load)continue
        // The pad leaves a wet trace as it moves. Split that volume out
        // of the moving parcel and let the thin film cling to the surface.
        if(!p.kind&&!p.film&&p.water+p.pulp>.06){
          const capacity=.43+.57*limit((.71-Math.hypot(p.x-.5,p.y-.5))/.31)
          const portion=Math.min(.26,Math.sqrt(d)*3.1)*load*capacity
          const fluid=portion*p.water,fibre=.19*portion*p.pulp
          if(fluid+fibre>.0001){
            let film=films.get(f)
            if(!film){
              film=parcel(p.x,p.y,0,0);film.film=true
              film.angle=Math.atan2(dy,dx)
              films.set(f,film)
            }
            const part=(fluid+fibre)/(fluid+fibre+film.water+film.pulp)
            film.x+=(p.x-film.x)*part;film.y+=(p.y-film.y)*part
            film.water+=fluid;film.pulp+=fibre
            p.water-=fluid;p.pulp-=fibre
          }
        }
        const hold=p.film?.19:p.kind==='seed'?.91+.21*Math.sin(13*p.r*300+p.angle):
          .94+.116*Math.cos(13*p.angle+4*p.pulp)
        const grip=load*(.72+.31*load)*(1-.22*liquid)*hold
        const pass=grip*(1-limit(along-(.072+r)/Math.sqrt(d)))
        const squeeze=Math.min(.17,Math.sqrt(d)*1.9)*load*liquid
        p.x+=dx*pass+a*squeeze;p.y+=dy*pass+b*squeeze
        const impulse=grip*(p.film?.026:.077)
        p.dx+=dx*impulse;p.dy+=dy*impulse
        p.angle+=grip*(dy*a-dx*b)*71
        returning||=(p.x-.5)*dx+(p.y-.5)*dy<0
      }
      const damp=Math.exp(-dt/(29+47*liquid))
      p.dx*=damp;p.dy*=damp
      // Shallow tracks widen along the same runnels as the inner juice.
      const slip=(p.film?.35+liquid:liquid)*dtScale*Math.exp(-p.age/425)
      p.dx+=.00055*slip*Math.sin(34*p.y+17*p.x+ruptureSeed)
      p.dy+=.00041*slip*(1+.96*Math.cos(32*p.x-14*p.y))
      p.x+=p.dx*dtScale;p.y+=p.dy*dtScale
      p.age+=dt
      if(returning&&!p.kind&&Math.hypot(p.x-.5,p.y-.5)<.25){
        land(p,false);drops.splice(i,1)
      }
    }
    for(const film of films.values())drops.push(film)
  }
  // A view of the material, not a collision domain. Project the same
  // parcels again on resize without changing their positions or volume.
  let pixels,width,height
  function raster(sx,sy){
    const resolution=238
    const w=Math.ceil(resolution*sx),h=Math.ceil(resolution*sy)
    if(w!==width||h!==height){
      width=w;height=h;pixels=new Uint8Array(w*h*4)
    }else pixels.fill(0)
    for(const p of drops){
      const x=w*(.5+(p.x-.5)/sx),y=h*(.5+(p.y-.5)/sy),r=measure(p)*resolution
      if(x+r<0||y+r<0||x-r>w||y-r>h)continue
      const c=Math.cos(p.angle),s=Math.sin(p.angle)
      const peel=p.kind==='peel',aspect=peel?.43:p.kind?.55:p.film?.82+.15*Math.sin(36*p.x+22*p.y):.87
      const k=resolution*resolution*255*(p.film?2.65:1)/(W*W*r*r*aspect)
      const fluid=k*(p.water*2.9+(p.film?1.43*p.pulp:0))
      const meat=k*(p.pulp+p.curd+p.dye)*(p.film?.33:1.44)
      if(!p.kind&&Math.max(fluid,meat)<.5)continue
      const top=Math.max(0,Math.floor(y-r)),left=Math.max(0,Math.floor(x-r))
      const right=Math.min(w,x+r),bottom=Math.min(h,y+r)
      for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
        const a=(i+.5-x)/r,b=(j+.5-y)/r,u=a*c+b*s,v=(b*c-a*s)/aspect
        // A torn strip has a narrow waist and a ragged fibre edge.
        const d=peel?1-u*u*u*u-(v+.29*u*u-.21)**2*(1.36+.57*u+.43*Math.sin(11*u+p.angle)):
          1-u*u-v*v*(1+.29*u)
        if(d<=0)continue
        const n=(j*w+i)*4
        if(p.kind){
          const q=peel?3:2
          pixels[n+q]=Math.max(pixels[n+q],255*limit(d*(peel?1.8:2.7)))
        }else{
          pixels[n]=Math.min(255,pixels[n]+d*d*fluid+.5)
          pixels[n+1]=Math.min(255,pixels[n+1]+d*d*meat+.5)
        }
      }
    }
    return {pixels,width,height}
  }
  return {drops,sweep,attach,advance,sample,reset,rebag,raster,foldIn}
}

;
const kiwiBody = {
  juiceYield:.45, pulpCarry:.94, drain:[.572,.72], spread:1.05, outwardFlow:.32, skinLift:.16, flexiblePeel:true,
  fractureRadius:.164, foldRadius:.192, finishCoverage:.84, pureeSpread:1, finishMs:1480,
  shellRings:[[11,.81],[6,.44],[2,.11]]
}
const kiwiModes = {
  wrapped: {
    physics: {...kiwiBody, sealed:true, reach:.08},
    visual: {film:true, detail:.33, sheen:.38, haze:.017},
    audio: {bag:true, pressGain:10**(2.5/20), freeLiquidBubbles:true, presence:-5.4, texture:-.3, release:-1, rubStart:.017}
  },
  bare: {
    physics: {...kiwiBody, sealed:false, reach:.115},
    visual: {film:false, detail:.53, sheen:.65, haze:0},
    audio: {bag:false, pressGain:10**(2/20), freeLiquidBubbles:true, presence:1, texture:1.2, release:-3, rubStart:.036, runoffGain:.48, runoffGap:1.55, unwrapTail:.84}
  }
}

// Independent contact choices for peel, pulp and film. Keep history between
// fruit replacements without consuming the simulation's random stream.
function kiwiDraw(variants,history=2){
  const recent=[]
  const avoid=variants.length>3?Math.min(history,variants.length-1):1
  const word=new Uint32Array(1)
  return ()=>{
    const available=variants.filter(v=>!recent.includes(v))
    crypto.getRandomValues(word)
    const last=available[Math.floor(word[0]/4294967296*available.length)]
    recent.push(last)
    if(recent.length>avoid)recent.shift()
    return last
  }
}

;
// Post-trim 48 kHz contact recordings. Each voice uses the normal per-contact
// lifetime. Nothing here fires on a timer, on a mode change or on finger up.
function createKiwiFruit(set){
 const drive=10**(7/20)
 const pop=kiwiDraw(set.kiwiPop),press=kiwiDraw(set.kiwiPulp,3),curl=kiwiDraw(set.kiwiCrease)
 const seed=kiwiDraw(set.kiwiPip,3),fold=kiwiDraw(set.kiwiTurn,2)
 const roll=kiwiDraw([.035,.12,.2,.275,.36,.43,.51,.58,.68,.79,.88,.965],4)
 const spacing=kiwiDraw([.13,.22,.17,.26,.19])
 const gap=kiwiDraw([.23,.36,.285,.46,.34,.405,.27,.515],3)
 let dry,film,beadTime=-1,creaseTime=-1,grainAfter=-1
 function route(context,destination,existing){
  const stream=context.createGain()
  // The audition cuts were levelled at the output. Remove the 7 dB
  // already on the common master here, retaining its mute and soft knee.
  stream.gain.value=1/drive
  const cover=context.createBiquadFilter()
  cover.type='lowpass'
  cover.frequency.value=3650
  cover.Q.value=-3.0103
  dry=context.createGain()
  film=context.createGain()
  dry.gain.value=bagAudio?0:1
  film.gain.value=bagAudio?.86:0
  stream.connect(dry).connect(destination)
  stream.connect(cover).connect(film).connect(destination)
  return (tr,t)=>tr.name==='kiwiFruit'?stream:existing(tr,t)
 }
 function mode(bag){
  if(!dry)return
  dry.gain.setTargetAtTime(bag?0:1,ctx.currentTime,.012)
  film.gain.setTargetAtTime(bag?.86:0,ctx.currentTime,.012)
 }
 function one(key,take,rate=1){
  return {key,name:'kiwiFruit',buffer:take.buffer,rate}
 }
 function rupture(wrapped){
  return {...one('kiwiPop',pop()),centered:true,native:true,level:wrapped?1.28:1.03,delay:.003}
 }
 function compress(f,strength){
  const now=ctx.currentTime
  const {wet,workedHere,freeLiquid}=f.contactSurface
  const gain=bagAudio?1.598:1.434
  const hand=limit(strength/audioProfile.pressGain,.56,1.08)
  const amp=gain*hand*(.90+.10*workedHere)/Math.sqrt(fingers.size)
  const x=stereoX(f.x,f.y)
  const body=press()
  voice(one('kiwiPulp',body),now+.005,x,amp,f).grip=true
  // Shared cooldowns keep a rapid pinch from becoming a row of pops.
  const choice=roll()
  if(wet>.08&&now-beadTime>.84&&choice<.105+.12*freeLiquid){
   voice(one('kiwiBead',set.kiwiBead[0],.94+.1*wet),now+.0075,x,amp*(.76+.24*wet),f).grip=true
   beadTime=now
  }else if(now-creaseTime>.48&&choice>.75-.16*workedHere){
   voice(one('kiwiCrease',curl()),now+.052,x,amp,f)
   creaseTime=now
  }
  return .87*gain
 }
 // Register motion voices with the existing fader so a pause, second
 // finger, cancelled gesture or pull affects them like the paste layer.
 function accent(f,m,key,take,side,level,rate){
  const v=voice(one(key,take,rate),ctx.currentTime,stereoX(f.x,f.y),0,f)
  v.part=key;v.level=level;v.side=side;v.accent=key==='kiwiFold'
  m.voices.push(v)
 }
 function sweep(f,m,force,wet,worked,dist,now){
  m.pipDistance=(m.pipDistance||0)+dist
  m.nextPip??=spacing()
  // Avoid a fixed rate at high speed. Never make up skipped grains.
  if(now<grainAfter||now-creaseTime<.095||m.pipDistance<m.nextPip||force<.12)return
  accent(f,m,'kiwiGrain',seed(),.40*Math.sign(f.mx),
    (.65+.60*force)*(.85+.22*wet)*(1-.18*worked),.90+.15*force)
  m.pipDistance=0;m.nextPip=spacing()*(1+.42*force)
  grainAfter=now+gap()*(1.15-.22*force+.12*worked)
 }
 function turn(f,m,strength,wet,now){
  if(now-creaseTime<.32)return 1
  accent(f,m,'kiwiFold',fold(),-.14*Math.sign(f.mx),
    (bagAudio?1.65:1.16)*strength*(.85+.25*wet),.87+.17*strength)
  creaseTime=now
  return .86
 }
 function reset(){beadTime=creaseTime=grainAfter=-1}
 return {curve:guardCurve(.65,.15,drive),route,mode,rupture,compress,sweep,turn,reset}
}

;
// Use one brief attack from the embedded stems. Everything after it is
// assembled from short takes on the rupture clock or the moving contact.
function prepareKiwiAudio(stems,takes,mix){
  const selected=stems.filter(tr=>tr.key==='film'||
    tr.key==='snap'&&tr.name==='shell')
  stems.length=0
  prepareEggAudio(selected,{
    pattern:3, shell:-4.5, wax:0, damp:11500, gel:0, low:-1, body:.5,
    peel:-3, detach:-3.5, sand:-8, waterMix:72, rubWater:-10, drops:3,
    rubGrain:-19, rubPaste:-2, rubFold:2.6, rubBubble:-4,
    rubDensity:88, rubWidth:65, rubPan:86, ...mix
  })
  const cuts=Kneading.decode(takes)
  if(typeof takes!=='function')Object.assign(cuts,Kneading.decode(KIWI_TAKES,2))
  const detail=createKiwiFruit(cuts)
  function clip(key,name,take,ms,level,speed=1,spread=0){
    let {buffer}=take
    if(speed!==1){
      const sampleRate=Math.round(buffer.sampleRate*speed)
      const copy=new AudioBuffer({length:buffer.length,sampleRate,numberOfChannels:1})
      copy.copyToChannel(buffer.getChannelData(0),0)
      buffer=copy
    }
    return {key,name,buffer,delay:ms/1000,level,spread}
  }
  // Keep the leading snap and the delay to the wet compression. Draw
  // one spacing pattern for the ensuing cluster, with a matching wet tail.
  const skin=kiwiDraw([bank.snap[0],...cuts.shell.map(t=>clip('snap','shell',t,3,.87))])
  const blade=kiwiDraw(cuts.plate.map(take=>clip('snap','wax',take,0,1.19,.98)))
  const strike=kiwiDraw(cuts.impact.map(take=>({...clip('snap','sustain',take,6,.39),centered:true})))
  const fracture=kiwiDraw([
    [0,1,2,143,175,232,308],[1,2,0,128,166,208,286],
    [2,0,1,152,199,257,335],[3,1,0,134,189,224,279]
  ])
  const wet=kiwiDraw([0,1,2].map(i=>[
    clip('snap','sustain',cuts.press[i],134,.35,.86),
    clip('snap','sustain',cuts.fold[i],154+i*7,.31,.95),
    clip('snap','sustain',cuts.bubble[[1,3,4][i]],196+i*14,.082,1.06,.08)
  ]))
  const fissure=kiwiDraw(cuts.fissure.map(take=>clip('snap','wax',take,0,.56,1.04,-.13)))
  const tap=kiwiDraw(cuts.give.slice()),chip=kiwiDraw(cuts.grit.slice())
  const film=kiwiDraw(cuts.film.slice()),rustle=kiwiDraw(cuts.rustle.slice())
  const tension=kiwiDraw(cuts.tension.slice())
  const softFold=kiwiDraw([...cuts.core,...cuts.paste])
  function surface(key,tracks,now,wrapped){
    if(key==='snap'){
      const [i,j,k,a,b,c,d]=fracture()
      const result=[skin(),blade(),strike(),{...fissure(),delay:a/1640},
        clip(key,'wax',cuts.crack[j],b*.68,.48,1,.16),
        {...clip(key,'wax',cuts.split[k],c*.62,.42,1,.22),rate:.96},
        {...clip(key,'wax',cuts.grit[2+i],d*.59,.29,1,-.19),rate:.89},...wet()]
      if(wrapped)result.push(clip(key,'bag',film(),15,1.12),clip(key,'bag',tension(),73,1.34))
      result.push(detail.rupture(wrapped))
      return result
    }
    if(key==='film')return [clip(key,'bag',film(),0,1.65)]
    if(key.startsWith('chip'))return [clip(key,'gel',chip(),0,.34)]
    if(key.startsWith('tap')){
      const stage=Number(key.slice(3))
      const result=[clip(key,'gel',tap(),0,1.1-.1*stage)]
      if(wrapped)result.push(clip(key,'bag',rustle(),11,1))
      if(!stage)result.push({...clip(key,'gel',softFold(),14,wrapped?.45:.68),rate:.88})
      return result
    }
  }

  // Fresh folds, soft re-grips and damp short presses share the same
  // trigger. A stationary second grip never calls the rupture bank.
  const cadence=kiwiDraw([[11,125,.98],[36,83,.87],[6,148,1.09],[23,107,.93]])
  const pad=kiwiDraw([...cuts.core,...cuts.give],6),press=kiwiDraw([...cuts.press,...cuts.fold],6)
  const strand=kiwiDraw(cuts.pull.slice()),grain=kiwiDraw(cuts.grain.slice())
  function squeeze(){
    const [delay,lift,rate]=cadence()
    return [
      {...clip('press','gel',pad(),0,.81),rate},
      {...clip('press','gel',press(),delay,1.01,1,-.06),rate},
      clip('press','sand',grain(),9,.64,1,.36),
      clip('press','peel',strand(),lift,.75,1,-.24)
    ]
  }
  // A brush through the unbroken nap and a tap on loose juice have
  // distinct short takes. Neither gets a fracture or a sticky lift.
  const brush=kiwiDraw(cuts.grain.slice())
  // Match the first ~100 ms only. The full runoff takes keep their dynamics.
  const ripple=kiwiDraw([
    [cuts.bubble[1],1],[cuts.bubble[3],.28],[cuts.bubble[4],.32],[cuts.paste[4],.77]
  ])
  function touch(zone,wet,wrapped){
    if(zone==='skin'){
      const tr=brush()
      return {key:'nap',name:'gel',buffer:tr.buffer,level:wrapped?.11:.31,hold:.062,rate:.77}
    }
    if(zone==='liquid'){
      const [tr,trim]=ripple()
      return {key:'ripple',name:'gel',buffer:tr.buffer,level:trim*(wrapped?.28:.58)*(.29+.71*wet),
        hold:.048+.06*wet,rate:.78+.16*wet}
    }
  }
  // A short damp rip only when new tissue yields. One pad accumulates
  // new area across frames. Resting or retracing an old cut is silent.
  const fibre=kiwiDraw(cuts.pull.slice()),wetTip=kiwiDraw(cuts.grain.slice())
  const spacing=kiwiDraw([.0024,.0033,.0047,.0052])
  function rind(f,area,age,finish){
    if(!ctx||muted||age<175||finish>.7)return
    f.newSkin=(f.newSkin||0)+area
    const now=ctx.currentTime
    if(f.newSkin<(f.nextRip??.002)||now<(f.ripAfter||0))return
    const strength=(1-finish)*limit(f.newSkin*145)*(.72+.27*f.imprint.weight)
    const x=limit(f.x+.041*Math.cos(f.imprint.angle))
    const rate=.87+.19*strength
    const tug=voice({key:'rind',name:'peel',buffer:fibre().buffer,rate},now,x,.57*strength,f)
    const grain=voice({key:'sac',name:'gel',buffer:wetTip().buffer},now+.018,x,.33*strength,f)
    fade(tug,now+.086,.017)
    fade(grain,now+.105,.013)
    f.newSkin=0
    f.nextRip=spacing()
    f.ripAfter=now+.086+f.nextRip*9
  }
  for(const mode of Object.values(kiwiModes))Object.assign(mode.audio,{surface,squeeze,touch,rind,detail})
  // Omit the deep pour from the small pools and use a short, soft pull
  // for finger lift. The original bag cuts stay on their own bus.
  cuts.bubble=cuts.bubble.filter((_,i)=>i!==0&&i!==2)
  cuts.release=cuts.give.map((take,i)=>i%2?take:cuts.release[i])
  // Wet movement is driven by the distance and volume actually returned
  // by the film. A button press or an empty bag makes no extra sound.
  const rolling=kiwiDraw(cuts.slide.slice())
  const entry=kiwiDraw([.21,.86,1.43,1.85])
  const lengths=kiwiDraw([.73,1.07,.92,1.24])
  let friction,changeAt
  kiwiModes.wrapped.audio.gather=(travel,position)=>{
    if(!ctx||muted)return
    const now=ctx.currentTime
    if(friction&&(!voices.has(friction.s)||friction.stopping))friction=null
    if(travel<.002){
      if(friction)fade(friction,now,.029)
      friction=null
      return
    }
    // Slow frames can stretch a gather beyond a recording. Crossfade
    // while material moves and never leave a loop running between ticks.
    if(friction&&now>=changeAt){
      fade(friction,now,.041)
      friction=null
    }
    if(!friction){
      if(travel<.032)return
      const {buffer}=rolling(),offset=Math.min(entry(),buffer.duration*.52)
      changeAt=now+Math.min(lengths(),(buffer.duration-offset)*.87)
      friction=voice({key:'pulpShift',name:'gel',buffer},now,position,0,null,false,offset)
    }
    const force=limit(Math.sqrt(travel)*.65)
    follow(friction,position,.76*force,now,.66+.24*force)
  }
  setEggFoley(cuts,null)
  return kiwiStemSounds(cuts)
}

// A soft moist tug, a rising bundle of fibres and a single wet parting.
// These are independent of the one-off fracture and ordinary dough rub.
function kiwiStemSounds(cuts){
  const grip=kiwiDraw(cuts.give.slice()),grain=kiwiDraw(cuts.grain.slice())
  const pull=kiwiDraw(cuts.pull.slice()),snip=kiwiDraw(cuts.split.slice())
  const damp=kiwiDraw(cuts.fold.slice(1)),soft=kiwiDraw(cuts.paste.slice())
  const pop=kiwiDraw(cuts.release.slice()),bag=kiwiDraw(cuts.rustle.slice())
  const path=kiwiDraw([.016,.027,.035,.021,.031])
  const tail=kiwiDraw([.041,.026,.058,.032])
  const ribbon=kiwiDraw(cuts.slide.flatMap(({buffer},i)=>
    [.048,.73,1.36,1.97].map(start=>({buffer,start:start+.13*i}))))
  // Let a single soft wet recording run through the stroke. Keep the
  // sparse fibre ticks above it, without restarting the body on each tick.
  function wetFriction(hand,x,strain,speed,now){
    if(!hand.stemBed||hand.stemBed.stopping){
      const {buffer,start}=ribbon()
      hand.stemBed=voice({key:'stemFriction',name:'gel',buffer},now,x,0,hand,true,start)
    }
    const pressure=.63+.44*strain
    follow(hand.stemBed,x,pressure*(.64+.68*Math.sqrt(speed)),now,.73+.24*speed+.16*strain)
    hand.stemAt=now
  }
  return function play(event,hand,position,strain,travel,dt){
    if(!ctx||muted)return
    const now=ctx.currentTime
    const x=limit(position)
    if(event==='stemRest'){
      if(hand.stemBed&&now-hand.stemAt>.039){
        fade(hand.stemBed,now,.021)
        hand.stemBed=null
      }
      return
    }
    function add(name,take,level,hold,rate=1,after=0){
      const tr={key:event,name,buffer:take.buffer,rate}
      const v=voice(tr,now+after,x,level,hand)
      fade(v,now+after+hold,.012)
    }
    if(event==='stemGrip'){
      add('gel',grip(),.38,.084,.84)
      add('gel',soft(),strain?.87:.39,strain?.138:.078,.92)
      if(strain)add('gel',damp(),.56,.122,.88,.014)
      return
    }
    if(event==='stemPart'){
      add('peel',snip(),1.18,.068,1.16)
      add('detach',pop(),.93,.09,1.02,.009)
      add('gel',damp(),1.34,.141,.84,tail())
      add('gel',soft(),1.12,.162,.79,.025)
      return
    }
    wetFriction(hand,x,strain,limit(220*travel/dt),now)
    // Count distance on this grip only. An idle pad cannot schedule
    // releases, and the end of a very short stroke has a natural tail.
    hand.stemTravel=(hand.stemTravel||0)+travel
    if(hand.stemTravel<(hand.stemStep??.009)||now<(hand.stemAfter??0))return
    hand.stemTravel=0
    hand.stemStep=path()
    hand.stemAfter=now+.064+hand.stemStep
    if(event==='stemDraw'){
      add('peel',pull(),.3+.43*strain,.126,.78+.29*strain)
      add('gel',grain(),.37,.094,1+.2*strain)
      if(strain>.49)add('peel',snip(),.27*strain,.069,1.04)
    }else{
      add('gel',soft(),.51,.132,.88)
    }
    if(bagAudio)add('bag',bag(),1.17,.081)
  }
}

;
// Approved whole fruit and torn pulp, embedded for file: previews.
const kiwiSkinMap='assets/7f89ac9f04f49922.webp'
const kiwiFleshMap='assets/319591a919316790.webp'

;
// The woody end and the plug of pale pith behind it are one inclusion.
// Its base is a socket on the measured skin, independent of the liquid
// charge. Pulling exposes a fixed amount of flesh, never another outlet.
function kiwiStem(play){
  const form=kiwiDraw([-.86,-.38,.05,.41,.79])
  let owner=null,dx=0,dy=0,angle=0,turn=0
  const stem={reset,hit,grip,step,rebag,pack}
  function reset(){
    const size=1/kiwiShape.textureScale(.234,.617)
    const x=.5-.266*size,y=.5+.117*size
    Object.assign(stem,{x,y,rootX:x,rootY:y,variant:form(),size,parted:false,
      sink:0,wear:0,tension:0,damage:0,press:0,exposed:0,fade:1})
    owner=null;dx=dy=0;angle=-.49;turn=0
  }
  function hit(x,y){
    if(stem.fade<.2)return false
    const ax=x-stem.x,ay=y-stem.y
    const az=.49-turn,c=Math.cos(az),s=Math.sin(az)
    if(Math.hypot((ax*c-ay*s)/.052,(ay*c+ax*s)/.067)<stem.size)return true
    // Catch the wet lobe as well as the scar when the piece is loose.
    return stem.exposed>.43&&Math.hypot(ax-.061*Math.cos(angle),ay-.061*Math.sin(angle))<.052*stem.exposed
  }
  function grip(f,hands){
    if(!hit(f.x,f.y)||[...hands.values()].some(g=>g.heldPiece))return
    f.heldPiece=true
    f.pieceBase={x:stem.rootX,y:stem.rootY}
    owner=f
    f.offsetX=stem.x-f.x;f.offsetY=stem.y-f.y
    f.gripped=false
  }
  function enclose(amount=1){
    const x=stem.x,y=stem.y
    const u=.083*stem.exposed*Math.cos(angle),v=.083*stem.exposed*Math.sin(angle)
    stem.x+=amount*(limit(x,.16-Math.min(0,u),.84-Math.max(0,u))-x)
    stem.y+=amount*(limit(y,.20-Math.min(0,v),.80-Math.max(0,v))-y)
    if(stem.x!==x)dx=0
    if(stem.y!==y)dy=0
  }
  function rebag(){
    enclose()
    if(owner){
      owner.offsetX=stem.x-owner.x
      owner.offsetY=stem.y-owner.y
    }
  }
  function step(dt,hands,{sealed,finish,contactIndex,mass,water,wrap},tear,outside){
    if(owner&&![...hands.values()].includes(owner))owner=null
    const f=owner
    if(f&&!f.stemTouched){
      f.stemTouched=true
      if(f.action!=='unseal')play('stemGrip',f,stem.x,stem.exposed)
    }
    const relax=1-Math.exp(-dt/46)
    stem.press+=relax*((f?1:0)-stem.press)
    stem.fade=stem.parted||f?1:1-finish
    const x=stem.x,y=stem.y
    if(f){
      const follow=1-Math.exp(-dt/(stem.parted?14:24))
      stem.x+=follow*(f.x+f.offsetX-x)
      stem.y+=follow*(f.y+f.offsetY-y)
      dx=limit((stem.x-x)/dt,-.0008,.0008)
      dy=limit((stem.y-y)/dt,-.0008,.0008)
    }else if(stem.parted){
      const slip=Math.exp(-dt/49)
      stem.x+=dx*49*(1-slip);stem.y+=dy*49*(1-slip)
      dx*=slip;dy*=slip
    }else{
      // A short tug releases elastically. Torn fibres stay torn.
      stem.x+=relax*.69*(stem.rootX-x)
      stem.y+=relax*.69*(stem.rootY-y)
    }
    if(sealed)enclose()
    else if(wrap.squeeze){
      const u=stem.x,v=stem.y
      enclose(wrap.squeeze)
      if(f){
        f.offsetX+=stem.x-u;f.offsetY+=stem.y-v
      }
    }else if(stem.parted&&!f&&wrap.release)wrap.guide(stem,.064)
    const ax=stem.rootX-stem.x,ay=stem.rootY-stem.y
    const length=Math.hypot(ax,ay)
    // At the seam a pad may still press the captured end against the
    // film. A straight outward tug can load the last fibres there.
    const braced=sealed&&f?Math.hypot(f.x+f.offsetX-stem.x,f.y+f.offsetY-stem.y):0
    const tearLength=(.167+.006*stem.variant)*stem.size
    const extension=limit((length+braced)/tearLength)
    const moved=Math.hypot(x-stem.x,y-stem.y)
    const attached=!stem.parted
    if(attached){
      if(length>.002){
        const target=Math.atan2(ay,ax)
        const diff=target-angle
        angle+=Math.atan2(Math.sin(diff),Math.cos(diff))*limit(relax*1.83)
      }
      stem.tension=extension
      stem.exposed=limit((length-.003)/.104)
      const damage=limit((extension-.41)/.59)
      stem.damage=Math.max(stem.damage,damage)
      if(f&&extension>=1&&!wrap.squeeze){
        tear.unplug(stem.rootX,stem.rootY,angle)
        stem.parted=true
        stem.exposed=1
      }
    }else{
      stem.tension*=Math.exp(-dt/59)
      // The detached plug rotates a little as its trailing pulp catches.
      if(moved>.0005)angle+=limit(((x-stem.x)*Math.sin(angle)-(y-stem.y)*Math.cos(angle))*2,-.058,.058)
    }
    // The pith is compressible even after the last fibre breaks. Check
    // support under both ends, including pulp carried beyond the grid.
    let bed=0
    for(const t of [0,.036,.072]){
      const u=stem.x+t*Math.cos(angle),v=stem.y+t*Math.sin(angle)
      const k=contactIndex(u,v)
      const open=limit((tear.level-.34)*2.1+finish)
      const grid=u>0&&v>0&&u<1&&v<1?limit(mass[k]*1.74+water[k]*2.9)*open:0
      const free=outside.sample(u,v,.012)
      bed+=Math.max(grid,free?.weight||0,.47*(free?.wet||0))/3
    }
    const sink=bed*(.8+.2*stem.press)*(.84+.16*stem.wear)
    stem.sink+=(sink-stem.sink)*(1-Math.exp(-dt/(sink>stem.sink?94:53)))
    // A still thumb makes a dent. Working it back and forth permanently
    // spreads the pale core and drags the wet bed along with it.
    if(stem.parted&&f&&bed>.03&&moved>.0002&&Math.hypot(f.mx,f.my)>.0001){
      const amount=bed*Math.min(.045,moved)
      stem.wear+=(1-stem.wear)*(1-Math.exp(-amount*5.6))
      if(stem.x>0&&stem.x<1&&stem.y>0&&stem.y<1){
        const carry=.37*stem.sink
        fold(stem.x,stem.y,carry*(stem.x-x),carry*(stem.y-y),amount*1.23)
      }
    }
    if(f&&attached&&stem.parted)play('stemPart',f,stem.x,1)
    else if(f&&moved>.00016&&Math.hypot(f.mx,f.my)>.0001){
      play(attached?'stemDraw':'stemSlide',f,stem.x,stem.tension,moved,dt)
    }else if(f)play('stemRest',f,stem.x)
    const twist=stem.exposed*(.29*Math.sin(angle+.49)+.115*stem.variant)
    turn+=(twist-turn)*relax
  }
  function pack(pose){
    pose.set([stem.x,stem.y,stem.rootX,stem.rootY,
      Math.cos(angle),Math.sin(angle),stem.exposed,stem.parted?1:0,
      stem.variant,stem.size,stem.damage,stem.tension,
      turn,stem.press,stem.fade,stem.sink],4)
    pose[23]=stem.wear
  }
  return stem
}

// Project the real scar from the approved rind. The socket, curved pith,
// juice sacs and fine strands share the moving cap's coordinate frame.
const kiwiStemSurface=`
    vec2 knob=pose[1].xy,rootEnd=pose[1].zw;
    vec2 stemDir=pose[2].xy,stemSide=vec2(-stemDir.y,stemDir.x);
    float liftEnd=pose[2].z,looseEnd=pose[2].w;
    float shapeEnd=pose[3].x,stemSize=pose[3].y;
    float tornEnd=pose[3].z,pullEnd=pose[3].w;
    float twistEnd=pose[4].x,indentEnd=pose[4].y,remainEnd=pose[4].z;
    float budLift=smoothstep(.0,.079,liftEnd);
    float sinkEnd=pose[4].w,crushEnd=pose[5].w;
    // Intact skin supports the loose pith above the wet interior.
    float supportEnd=1.-smoothstep(.11,.82,skin);
    float bedContact=sinkEnd*smoothstep(.04,.77,bodyCover)*supportEnd;
    float dampEnd=max(bedContact,smoothstep(.008,.095,depth+loose.r)*bodyCover*supportEnd);
    vec3 bedColour=col;
    vec2 rootD=uv-rootEnd,capD=uv-knob;
    if(remainEnd>.001&&(length(rootD)<.163||length(capD)<.207)){
      float rag=(fb(uv*124.+seed)-.5)*.18+.052*rough+.096*rip;
      vec2 socketP=axis*rootD/stemSize;
      vec2 tornP=socketP+.014*(vec2(fb(uv*48.),fb(uv*70.))-.5);
      float angEnd=atan(tornP.y,tornP.x);
      float bore=length(tornP/vec2(.046,.061))+1.4*rag+.08*sin(5.*angEnd)+.053*sin(9.*angEnd+seed);
      float wearEnd=max(budLift,.53*tornEnd);
      float hollow=(1.-smoothstep(.89,1.049,bore))*wearEnd*(1.-.82*broad)*remainEnd;
      float rimEnd=exp(-pow(abs((bore-.87)/.11),2.));
      float bevelEnd=smoothstep(-.011,.046,socketP.y+.013*lump);
      vec2 wallUV=vec2(.35,.55)+.063*sin(26.*tornP+1.47*rag);
      vec3 wallMeat=textureLod(fibers,vec2(.5+.5*wallUV.x,wallUV.y),.17).rgb;
      vec3 tunnel=wallMeat*(.21+.55*bevelEnd+.3*rag)+vec3(.043,.018,.002);
      tunnel*=.65+.38*smoothstep(.25,.69,bore);
      tunnel+=vec3(.27,.198,.104)*rimEnd*(.43+.62*bevelEnd);
      float coreStub=length((tornP-vec2(.009,.001))/vec2(.023,.028))+rag*2.;
      float cutCore=1.-smoothstep(.33,1.,coreStub);
      tunnel=mix(tunnel,vec3(.65,.605,.296)+.18*rough+.13*lump,.75*cutCore);
      tunnel+=vec3(.19,.18,.096)*(grit-.5)+.17*gloss;
      col=mix(col,tunnel,hollow);
      if(liftEnd>.001&&looseEnd<.5){
        float reach=max(.005,length(knob-rootEnd));
        float tEnd=clamp(dot(capD,stemDir)/reach,0.,1.);
        float arcEnd=4.*tEnd*(1.-tEnd);
        float stretchEnd=dot(capD,stemSide)-arcEnd*(.003+.011*shapeEnd);
        // Taut strands part independently, from the outermost inwards.
        for(int j=0;j<9;j++){
          float mEnd=float(j)-4.;
          float skew=sin(1.72*mEnd+shapeEnd+.6*sin(2.15*mEnd));
          float slack=.012*skew*(1.-pullEnd)+.0046*sin(7.*tEnd+3.*mEnd+shapeEnd)+.0016*sin(16.*tEnd+skew);
          float strandY=mix(.0092,.0064,tEnd)*mEnd+arcEnd*slack;
          float fibreR=(.0015+.0021*abs(skew))*(1.-.37*pullEnd)+.004*pow(1.-arcEnd,2.);
          float brokenFibre=smoothstep(.0,.15,tornEnd-1.+.127*abs(mEnd));
          float spanEnd=abs(tEnd-.69-.07*skew);
          float fray=smoothstep(.0,.025,spanEnd-brokenFibre*.38);
          float fibreG=1.-smoothstep(.16,1.32,abs(stretchEnd-strandY)/fibreR);
          float filament=fibreG*fray*smoothstep(.03,.22,arcEnd)*budLift;
          vec3 threadCol=mix(vec3(.433,.511,.051),vec3(.984,.903,.563),.45+.36*skew+.23*fibreG);
          col=mix(col,threadCol,filament*.86);
          bodyCover=max(bodyCover,filament);
        }
      }
      float bulgeEnd=stemSize*(1.+.125*shapeEnd)*(.89+.21*liftEnd);
      vec2 pit=vec2(dot(capD,stemDir),dot(capD,stemSide))/bulgeEnd;
      // Overlapping juice sacs with a tapered section of ivory pith.
      float volumeEnd=smoothstep(.0,.91,liftEnd);
      pit.x+=.073*(1.-volumeEnd)+.014*pullEnd;
      pit.y*=.96+.05*pullEnd-.064*crushEnd-.09*sinkEnd;
      pit.x*=1.+.17*crushEnd;
      pit.y+=.004*crushEnd*sin(54.*pit.x+shapeEnd);
      pit.y*=1.+.17*smoothstep(.056,.113,pit.x);
      pit.y+=.009*sin(38.*pit.x+shapeEnd);
      vec2 wobble=vec2(fb(83.*pit+17.),fb(67.*pit))-.5;
      vec2 tuft=pit+(.009+.008*crushEnd)*wobble;
      vec2 trunk=(tuft-vec2(.051,0.))/vec2(.064,.042);
      float dome=1.-dot(trunk,trunk);
      float kernelEnd=1.-length((tuft-vec2(.056,.004))/vec2(.058,.021));
      for(int k=0;k<8;k++){
        float i=float(k);
        float theta=.77*i+.31*shapeEnd;
        vec2 ringEnd=vec2(.052,.0)+vec2(.041,.026)*vec2(cos(theta),sin(theta))*(1.+.22*sin(i*3.73+shapeEnd));
        vec2 partEnd=(tuft-ringEnd)/(vec2(.024,.021)*(.91+.29*sin(4.*i+shapeEnd)));
        float sac=(1.-dot(partEnd,partEnd))*(.76+.18*cos(i*2.32));
        float joint=max(0.,1.-abs(dome-sac)/.64);
        dome=max(dome,sac)+.16*joint*joint;
      }
      // Lapping juice fills the valleys first. Preserve the underlying
      // grain, seeds and reflections where the two wet surfaces meet.
      float wetLine=.28*lump+.33*rip+.49*rough+.16*(grit-.5);
      float overlap=bedContact*clamp(.93+.62*crushEnd+wetLine,.0,1.);
      float fleshEnd=smoothstep(-.136,.15+.37*dampEnd,dome-wetLine*.55*bedContact)*budLift*remainEnd;
      float grainEnd=fb(tuft*vec2(72.,272.)+3.1*shapeEnd);
      float whiteEnd=smoothstep(.083,.47,kernelEnd+.33*(grainEnd-.5));
      float hEnd=(.038*sqrt(max(.0,dome))+.0015*grainEnd+.006*whiteEnd)*(1.-.26*indentEnd)*(1.-.58*bedContact)*(1.-.24*crushEnd);
      vec3 nEnd=normalize(vec3(-dFdx(hEnd)/dFdx(uv.x),-dFdy(hEnd)/dFdy(uv.y),1.));
      float diffuseEnd=dot(nEnd,normalize(vec3(-.51,-.73,.8)));
      float specEnd=pow(max(0.,dot(nEnd,normalize(vec3(-.26,-.38,1.)))),56.);
      vec3 fleshColour=mix(vec3(.197,.268,.019),vec3(.596,.743,.102),.44+.45*diffuseEnd);
      vec2 meatUV=vec2(.35,.547)+.074*sin(28.*tuft+1.9*wobble);
      vec3 sap=textureLod(fibers,vec2(.5+.5*meatUV.x,meatUV.y),.39).rgb;
      fleshColour=mix(fleshColour,sap,.28);
      vec3 pith=mix(vec3(.66,.582,.209),vec3(1.,.977,.705),grainEnd+.22*diffuseEnd);
      fleshColour=mix(fleshColour,pith,.78*whiteEnd*(1.-.57*crushEnd));
      float pipEnd=length((tuft-vec2(.068,.032+.003*shapeEnd))/vec2(.009,.005));
      float pipEnd2=length((tuft-vec2(.048,-.036))/vec2(.008,.005));
      fleshColour=mix(fleshColour,vec3(.096,.049,.007),(1.-smoothstep(.62,1.08,min(pipEnd,pipEnd2)))*(1.-.75*crushEnd));
      fleshColour*=.79+.34*diffuseEnd+.12*grainEnd;
      fleshColour+=.34*specEnd+.063*(grit-.5);
      fleshColour=mix(fleshColour,bedColour,overlap*(.95-.29*smoothstep(.08,.65,dome)));
      fleshColour+=overlap*gloss*.14;
      fleshColour=mix(fleshColour,bedColour,.42*dampEnd*(1.-smoothstep(.0,.72,dome)));
      float castEnd=length((capD-.047*stemDir-vec2(.004,.009))/vec2(.072,.051));
      col*=1.-.23*(1.-smoothstep(.4,1.28,castEnd))*budLift*(1.-.86*dampEnd);
      col=mix(col,fleshColour,fleshEnd);
      bodyCover=max(bodyCover,fleshEnd);
      // This is the same wooden disk visible in the intact photograph.
      // Rotate its grain and compress its projected side as it tilts.
      float csEnd=cos(twistEnd),snEnd=sin(twistEnd);
      vec2 capP=mat2(csEnd,-snEnd,snEnd,csEnd)*capD/stemSize;
      capP*=1.+.06*indentEnd+.036*liftEnd;
      vec2 woody=axis*capP;
      woody.y*=1.+.35*sinkEnd+.1*crushEnd;
      woody.x+=.12*sinkEnd*woody.y;
      capP=transpose(axis)*woody;
      float capR=length(woody/vec2(.041,.062))+.61*rag;
      vec2 scarUV=vec2(.1875,.634)+capP/.843;
      vec3 bark=textureLod(fibers,scarUV*vec2(.5,1.),.18).rgb;
      // A shallow meniscus laps over the lower, tilted edge of the scar.
      float nearSide=smoothstep(-.026,.039,woody.y+.009*wetLine);
      float coatEnd=bedContact*(.115+.34*nearSide+.27*wetLine);
      float capCover=(1.-smoothstep(.79-.18*bedContact,1.077,capR+coatEnd))*remainEnd;
      float endShadow=length((axis*(capD-vec2(.002,.006)))/vec2(.049,.069));
      col*=1.-.34*(1.-smoothstep(.54,1.12,endShadow))*budLift*(1.-.84*dampEnd);
      bark*=1.+.096*liftEnd-.22*indentEnd-.22*smoothstep(.68,1.,capR);
      bark+=vec3(.21,.123,.057)*smoothstep(.72,.98,capR)*budLift;
      float dress=bedContact*smoothstep(.22,.98,capR+.35*wetLine+.26*nearSide);
      bark=mix(bark*(1.-.19*bedContact),col,.73*dress);
      bark+=vec3(.19,.176,.116)*bedContact*gloss;
      col=mix(col,bark,capCover*max(budLift,max(broad,onScar*burst)));
      bodyCover=max(bodyCover,capCover*max(budLift,broad));
    }
`

;
// Measure the shoulders in the fruit's local frame, then use the same
// section for the depth field, edge contacts and tear sites.
const kiwiShape=(()=>{
  const c=Math.cos(.49),s=Math.sin(.49)
  const radii=[.917,.94,.995,1.05,1.12,1.14,1.11,1.04,1.01,1.01,.98,.94,
               .93,.95,.99,1.03,1.07,1.08,1.08,1.045,1.03,.99,.94,.92]
  // Change the proportions, the two shoulders and a small amount of
  // curvature, keeping the confirmed axis and the blossom scar in register.
  const next=kiwiDraw([
    [0,0,0,0],[.049,.018,-.019,.008],[-.047,-.021,.015,-.007],
    [.017,-.038,.022,.014],[-.019,.031,-.019,.024],
    [.035,-.012,.031,-.021],[-.027,.009,.027,.016]
  ])
  let profile=[0,0,0,0]
  function scale(t){
    const [length,taper,bow,lean]=profile
    return 1+length*Math.cos(2*t)+taper*Math.cos(t)+bow*Math.sin(3*t)+lean*Math.sin(2*t)
  }
  function section(u,v){
    const t=Math.atan2(v,u),a=(1+t/(2*Math.PI))*radii.length
    const k=Math.floor(a)
    return scale(t)*(radii[k%radii.length]*(1-a+k)+radii[(k+1)%radii.length]*(a-k))
  }
  return {
    reset(){profile=next()},
    textureScale(x,y){
      x-=.5;y-=.5
      return 1/scale(Math.atan2((s*x+c*y)/.254,(c*x-s*y)/.379))
    },
    point(u,v){
      const r=section(u,v),x=.379*u*r,y=.254*v*r
      return [.5+c*x+s*y,.5-s*x+c*y]
    },
    radius(x,y){
      x-=.5;y-=.5
      const u=(c*x-s*y)/.379,v=(s*x+c*y)/.254
      return Math.hypot(u,v)/section(u,v)
    }
  }
})()

// Keep both source materials in the existing mipmapped fibre slot. The
// shader samples the fuzzy rind, fine core and crushed pulp independently.
async function kiwiAtlas(){
  const maps=await Promise.all([kiwiSkinMap,kiwiFleshMap].map(LabPlayer.decodeImage))
  const sheet=document.createElement('canvas')
  sheet.width=2*maps[0].width
  sheet.height=maps[0].height
  const g=sheet.getContext('2d')
  maps.forEach((map,i)=>g.drawImage(map,i*maps[0].width,0))
  return sheet
}

const kiwiShading={
  exterior:`
    vec2 worldST=.5+(uv-.5)/viewSpan;
    vec4 loose=texture(freeMap,worldST);
    float outer=max(abs(uv.x-.5),abs(uv.y-.5));
    if(outer>(filmAmount>0.&&filmAmount<1.?.77:.499)&&distance(uv,pose[1].xy)>.21&&max(max(loose.r,loose.g),max(loose.b,loose.a))<.004){
      frag=vec4(0.);
      return;
    }
  `,
  ...moltenFilm,
  pressure:`
    // An oblique fingertip loads one side of the local depression first.
    // Use the same directional ridge on the nap, the film and the liquid.
    float dimple=0.,padLip=0.;
    vec2 padDrag=vec2(0.);
    for(int i=0;i<5;i++){
      vec4 pad=pads[i];
      float loadPad=length(pad.zw);
      if(loadPad<.001)break;
      vec2 dir=pad.zw/loadPad;
      vec2 d=uv-pad.xy;
      vec2 offset=vec2(dot(d,dir),dot(d,vec2(-dir.y,dir.x)));
      float axisRatio=.73+.17*dir.y;
      float rr=length(offset*vec2(axisRatio,1.16));
      float insidePad=1.-smoothstep(.0,.089,rr);
      float lightArc=smoothstep(-.021,.046,offset.x+.009*dir.x-.15*offset.y);
      float ridgePad=exp(-pow(abs((rr-.061)/.014),2.))*lightArc;
      dimple+=loadPad*insidePad;
      padLip+=ridgePad*loadPad;
      padDrag+=loadPad*(dir*.009*insidePad-.13*d*ridgePad);
    }
    press=clamp(press*mix(.76,1.,burst)+.32*dimple-.078*padLip,0.,1.);
    m.xy+=padDrag;
  `,
  surface:`
    mat2 axis=mat2(.88233,.47063,-.47063,.88233);
    // The peel stays on the shoulders. The pad first tears a short seam,
    // then rolls its wet lips back around the emerging flesh.
    vec2 local=axis*(p-.5);
    vec2 openingUV=axis*(p-impact.xy);
    float spread=pose[0].x;
    vec2 cutDir=pose[0].yz;
    vec2 cutNormal=vec2(-cutDir.y,cutDir.x);
    float onScar=1.-smoothstep(.038,.063,distance(impact.xy,pose[1].zw));
    float localCut=min(spread,pose[0].w);
    vec2 splitOrigin=p-pose[5].xy;
    float thorn=atan(openingUV.y,openingUV.x);
    // At rest the puncture has a short frayed edge. Only new pressure
    // or sliding can extend it towards the loaded shoulder.
    vec2 relCut=splitOrigin;
    float uCut=dot(relCut,cutDir);
    float vCut=dot(relCut,cutNormal);
    float tear=.008*sin(48.*uCut+seed)+.005*sin(91.*uCut-seed)+.013*rip+.009*lump+.0013*sin(187.*uCut+seed+1.8*rip)+.003*(grit-.5);
    float setIn=smoothstep(.0,.27,age);
    float halfLength=(.046+.066*setIn)*pose[5].z+.092*localCut;
    float halfGap=(.008+.032*setIn)*pose[5].z+.073*localCut;
    float slitU=uCut/halfLength;
    float scallop=.91+.16*sin(38.*uCut+seed)+.28*rip+.26*lump;
    float archCut=halfGap*scallop*pow(max(0.,1.-slitU*slitU),.81);
    float slitD=max(abs(vCut-tear)-archCut,abs(uCut)-halfLength);
    float broad=smoothstep(.43,.98,spread);
    float scarEdge=length(axis*(p-pose[1].zw)/vec2(.044,.058));
    slitD=mix(slitD,(scarEdge-.95-.22*setIn)*.045,onScar);
    float trailD=(.5-texture(tearMap,p).r)/13.+.014*rip+.009*lump;
    float liveCut=min(slitD,trailD)+.0017*sin(319.*uCut+21.*rough)+.005*(grit-.5);
    float faceR=texture(contour,p).r;
    // Keep the first puncture on the shoulder. A loaded tear can exit
    // through the silhouette without leaving a circular strip of skin.
    float exitLip=smoothstep(.10,.43,spread)*smoothstep(.18,.56,texture(tearMap,p).r);
    float cutD=max(liveCut,(faceR-.945-.23*exitLip)*.27);
    // Only true kneading erases the last bits of skin. An empty
    // reservoir by itself says nothing about the surviving rind.
    float crushedHere=smoothstep(.34,1.83,work+.21*rip)*broad;
    float localOpen=max(crushedHere,1.-smoothstep(.0,.042,cutD));
    broad*=localOpen;
    float splitSkin=max(crushedHere,1.-smoothstep(-.004,.003,cutD))*smoothstep(.01,.42,burst);
    float turnLip=(1.-smoothstep(.93,.98,faceR))*(1.-crushedHere)*smoothstep(.01,.35,burst);
    float ridgeCut=turnLip*exp(-pow(abs((cutD-.009)/.012),2.));
    float shadeCut=turnLip*exp(-pow(abs((cutD+.006)/.013),2.));
    give*=.09+.91*spread;
    rimGive*=spread;
    firstCrack=0.;
    fault=0.;
    crack=0.;
    vec2 roll=vec2(.008,.012);
    float flapLift=.25*(texture(interfaceMap,seatUV+roll).r+texture(interfaceMap,seatUV-roll).r+
        texture(interfaceMap,seatUV+vec2(roll.x,-roll.y)).r+texture(interfaceMap,seatUV+vec2(-roll.x,roll.y)).r);
    vec2 shoulder=texture(interfaceMap,mix(seatUV,vec2(.5),.128)).rg;
    float fruitWet=smoothstep(.037,.28,depth+.43*yolkHeight);
    vec2 pear=local*vec2(2.71,3.69);
    float turnAngle=atan(pear.y,pear.x);
    float curl=.092*sin(4.*turnAngle+seed)+.071*sin(7.*turnAngle+seed*.11)+.044*sin(11.*turnAngle+.45);
    float anchor=clamp(.51*flapLift+.35*shoulder.r+.14*slab.g,0.,1.);
    float shoulderR=length(pear)-.722-curl-.095*rip-.115*lump+.117*(anchor-.52);
    float flowOver=smoothstep(.041,.32,.89*depth+.91*yolkHeight+.201*rough+.12*rip);
    float pressureLine=smoothstep(.18,.94,work+.19*press+.07*rip);
    float lip=shoulderR-.28*flowOver-.52*pressureLine-.024*press;
    float root=smoothstep(.48,.71,r)*smoothstep(.025,.51,anchor+.21);
    float unpeeled=(1.-smoothstep(.17,1.13,work))*(1.-finish);
    float stillDry=1.-.997*flowOver*smoothstep(.41,.74,r);
    float skin=(1.-splitSkin)*(1.-finish);
    float brokenRim=max(crushedHere,smoothstep(.05,.38,spread)*smoothstep(.19,.55,texture(tearMap,p).r));
    skin*=1.-smoothstep(.976,1.016,faceR)*brokenRim;
    float lipLoad=smoothstep(.015,.21,spread)*(1.-crushedHere);
    float wetRidge=lipLoad*exp(-pow(abs((cutD-.013)/.021),2.))*(1.-smoothstep(.92,.997,faceR));
    float lipSupport=smoothstep(.18,.61,spread)*splitSkin*unpeeled*stillDry*root;
    float foldedEdge=lipSupport*exp(-pow(abs((lip-.042)/.102),2.));
    // Looking under the near and far curled lips exposes the pale
    // inner fibres, thickest at the crown, tapering at each torn corner.
    float arch=smoothstep(.24,.85,abs(pear.y)+.67*pear.x*pear.y+.38*curl);
    float innerWidth=.025+.086*arch+.041*rip;
    float underside=lipSupport*smoothstep(-innerWidth-.017,-innerWidth+.016,lip)*(1.-smoothstep(-.017,.014,lip));
    float narrowShade=lipSupport*arch*exp(-pow(abs((lip+innerWidth+.024)/.043),2.));
    float rimShadow=lipSupport*(.37+.53*smoothstep(-.5,.43,-pear.y))*exp(-pow(abs((lip+.094)/.105),2.));
    float raised=max(foldedEdge,.21*ridgeCut+.51*wetRidge);
    // Project the hair field onto the curved and compressed skin. Anchor
    // the rosette to the near end and tuck the material under at a fold.
    vec2 peelUV=mix(p,q,.106*(1.-burst+spread*burst))-.5+.48*padDrag;
    peelUV/=1.+.055*preload+.052*press+.053*raised;
    vec2 contourAtPeel=texture(contour,peelUV+.5).rg;
    float turn=contourAtPeel.r;
    peelUV*=contourAtPeel.g;
    // After the rupture a larger area of each shoulder comes to rest
    // on the tray. Spread the fibres evenly over the new curvature.
    peelUV/=1.+localOpen*give*(.105+.175*smoothstep(.78,1.47,turn));
    peelUV*=1.-max(0.,length(peelUV)-.337)*.95;
    peelUV*=1.+foldedEdge*.058;
    peelUV+=give*.005*vec2(lump,rip);
    float squeezeIn=preload*exp(-dot(diff,diff)*34.);
    peelUV+=diff*(.23*squeezeIn-.07*bulge);
    vec2 rindUV=vec2(.503,.495)+peelUV/.843;
    vec3 rind=texture(fibers,rindUV*vec2(.5,1.)).rgb;
    // The rosette moves with the woody piece. Close the photographic
    // footprint behind it, so the exposed socket never contains a copy.
    float budR=length(axis*(rindUV-vec2(.1875,.634))/vec2(.058,.087));
    float removeBud=(1.-smoothstep(.79,1.14,budR))*max(smoothstep(.0,.079,pose[2].z),broad);
    vec3 shortNap=texture(fibers,(rindUV+vec2(.138,-.049))*vec2(.5,1.)).rgb;
    rind=mix(rind,shortNap*.83,removeBud);
    float hairs=texture(fibers,(rindUV+vec2(.0014,.0021))*vec2(.5,1.)).r-rind.r;
    float edgeFuzz=.032*hairs+.022*(grit-.48);
    float surfaceR=mix(faceR/(1.+.045*press),orig,max(crushedHere,1.-burst));
    surfaceR+=.039*squeezeIn-.046*bulge;
    fill=mix(1.-smoothstep(.991,1.008,surfaceR-edgeFuzz),fill,rimGive*crushedHere);
    fill=max(fill,smoothstep(.04,.2,sm)*spread*max(brokenRim,finish));
    fill=max(fill,splitSkin*(1.-broad)*(1.-smoothstep(.936,.99,faceR)));
    h=mix(.22*base+.017*ridgeCut-.019*shadeCut,h,max(spread,splitSkin));
    h+=.010*padLip-.017*dimple;
    h+=.020*raised+.024*skin*give-.014*rimShadow-.024*smoothstep(.01,.12,press)*preload;
    // The fibre direction follows the elongated heart. Read only the
    // inside of the fruit, rejecting skin and dark seeds from the map.
    vec2 tissue=axis*(mix(p,q,.21)-vec2(.506,.48))+.009*vec2(lump,rip);
    vec2 fromStem=p-pose[1].zw;
    tissue-=axis*(pose[1].xy-pose[1].zw)*.34*exp(-19.*dot(fromStem,fromStem))*(1.-pose[2].w);
    tissue+=spread*(.022*vec2(lump,rip)+.37*m.xy);
    vec2 spine=tissue*vec2(5.65,15.8);
    float dist=length(spine);
    float heart=(1.-.76*crushedHere)*(1.-smoothstep(.46,.72,dist+.21*rough+.12*rip))*mix(.36,1.,smoothstep(.0,.43,spread));
    vec2 samplePoint=vec2(.527,.433)+transpose(axis)*(tissue*vec2(1.21,1.14))/max(1.,dist*.57);
    vec3 fibre=texture(fibers,vec2(.5+.5*samplePoint.x,samplePoint.y)).rgb;
    float green=smoothstep(-.028,.048,fibre.g-fibre.r)*smoothstep(.21,.43,fibre.g)*(1.-smoothstep(.95,1.78,dist));
    vec2 grains=mix(tissue,local,.84*polished)*1.73+.048*vec2(rip,lump);
    vec2 pulpUV=vec2(.355,.544)+.032*sin(grains*13.+vec2(2.1*marble,2.4*rip));
    vec3 meat=texture(fibers,vec2(.5+.5*pulpUV.x,pulpUV.y)).rgb;
    float cells=fb(grains*29.+seed);
    float veins=sin(atan(spine.y,spine.x)*42.+1.37*rip+2.3*rough);
    float rays=.122*smoothstep(.24,1.,veins)*(1.-smoothstep(1.,2.44,dist));
    vec3 fruit=mix(vec3(.195,.33,.04),vec3(.733,.827,.132),.5*cells+.33*marble+.17*grit);
    fruit=mix(fruit,fibre,.75*green);
    fruit=mix(fruit,vec3(.98,.93,.51),rays);
    vec3 core=mix(vec3(.928,.849,.513)+.18*(cells-.5),fibre,.77*smoothstep(.55,.76,fibre.g));
    fruit=mix(fruit,core,heart);
    float juice=max(pool,fruitWet);
    float pulpy=clamp(.42*juice+.43*curds+.82*polished,0.,1.);
    fruit=mix(fruit,mix(meat,vec3(.367,.585,.057),.33+.27*rip),pulpy*(1.-heart*(1.-polished)));
    // Rounded wet banks over the shallow water film, then individual
    // mobile pips with a tiny specular crescent at their upper left.
    float bankRise=exp(-pow(abs((dist-1.42-.16*sin(thorn*5.+seed))/.53),2.));
    float underLip=smoothstep(.025,.095,-local.y+.023*lump)*(1.-polished);
    float cavity=smoothstep(.25,.83,dist)*(1.-smoothstep(1.52,2.59,dist));
    float collar=bankRise*(.47+.53*marble)*smoothstep(.042,.47,yolkHeight+.62*depth);
    fruit*=1.-(.063+.31*underLip)*cavity*(1.-.77*collar)*(1.-polished);
    fruit+=vec3(.088,.091,.018)*collar;
    // Project the wet crown slightly above its footprint. The footprint
    // and its shadow sample the moving solid field, even after rebagging.
    vec2 slopeUV=p+vec2(.005*rip,.004*lump);
    float upper=texture(yolk,slopeUV+vec2(.004,.017)).r*give;
    float lower=texture(yolk,slopeUV-vec2(.012,.022)).r*give;
    float mound=.29*plug.x*give+.34*upper+.37*texture(yolk,slopeUV+vec2(.002,.009)).r*give;
    vec2 crushUV=p+.012*vec2(lump,rip)+.002*vec2(grit-.5,cells-.5);
    float loosePulp=texture(pulpMap,crushUV).r;
    float seepMargin=1.-smoothstep(.001,.012,cutD);
    float cluster=loosePulp*smoothstep(.015,.19,spread)*seepMargin;
    float shadowClump=texture(pulpMap,crushUV-vec2(.004,.007)).r;
    float bodyClump=smoothstep(.021,.31,cluster);
    float pulpCover=max(bodyClump,smoothstep(.009,.143,mound)*splitSkin);
    float poolFlesh=smoothstep(.033,.32,depth)*smoothstep(.032,.21,sm);
    float flesh=max(pulpCover,poolFlesh*(1.-polished)*.67*splitSkin);
    vec2 tornUV=axis*(p+.132*m.xy)+.011*vec2(rip,lump);
    vec2 membrane=vec2(.354,.55)+vec2(.07,.027)*sin(tornUV*vec2(19.,49.)+seed);
    vec3 tornMeat=texture(fibers,vec2(.5+.5*membrane.x,membrane.y)).rgb;
    // Soft clusters divide into smaller, irregularly torn juice sacs.
    // Bend their fibres along the strain, then round off the exposed face.
    float granule=smoothstep(.067,.79,cluster);
    float ridgeTop=.56*granule+.21*tornMeat.g+.23*cells;
    float heightOfPulp=.036*sqrt(mound/(.36+mound))+.022*cluster;
    float ragged=.0032*(cells-.5)+.0022*(tornMeat.g-.6)+.002*(grit-.5)+.0034*rip;
    float shapeRelief=heightOfPulp+.92*flesh*ragged;
    vec2 tangent=vec2(dFdx(shapeRelief)/dFdx(uv.x),dFdy(shapeRelief)/dFdy(uv.y));
    vec2 delta=vec2(.0035,0.);
    vec2 rounded=vec2(texture(pulpMap,crushUV+delta).r-texture(pulpMap,crushUV-delta).r,
                      texture(pulpMap,crushUV+delta.yx).r-texture(pulpMap,crushUV-delta.yx).r);
    vec3 pulpNormal=normalize(vec3(-.41*tangent-1.42*rounded*seepMargin,1.));
    float occluded=max(smoothstep(.08,.72,shadowClump-.91*cluster),
                       smoothstep(.012,.33,lower-.57*mound))*splitSkin;
    float darkFold=smoothstep(.024,.28,upper-.8*plug.x*give);
    skin*=1.-pulpCover;
    fill=max(fill,pulpCover*smoothstep(.0,.13,sm+.71*depth+.29*cluster));
    float pips=texture(inclusionMap,p).r;
    float pipShade=texture(inclusionMap,p-vec2(.0024,.003)).r;
    fruit*=1.-.29*pipShade;
    pips*=1.-.42*collar-.18*darkFold;
    float pointLight=pips*(1.-texture(inclusionMap,p-vec2(.002,.003)).r);
    fruit=mix(fruit,vec3(.093,.038,.008)+pointLight*.83,pips*(1.-.095*juice));
    h+=(1.-skin)*((.026*bankRise+.014*collar-.012*cavity)*(1.-polished)+.003*pips+.0026*(cells-.5)+.0025*meat.g);
    // As the last folds dissolve, the deeper striations settle.
    h=mix(h,.081*sm+.003*marble+.003*cells+.0016*pips,.69*polished);
    h+=.37*shapeRelief;
    col=fruit;
  `,
  finish:`
    vec2 toLight=vec2(-.016,-.023);
    col*=mix(vec3(.924,.997,.84),vec3(1.),heart);
    float bankHeight=texture(dough,z+toLight).g+.38*texture(yolk,z+toLight).x;
    float valley=smoothstep(.06,.55,bankHeight-sm-.38*yolkHeight);
    float shade=smoothstep(.03,.81,texture(interfaceMap,seatUV+.48*toLight).r-slab.r);
    float fruitLight=mix(.723+.397*smoothstep(-.46,.86,diffuse),.972,.63*polished);
    col*=fruitLight*(1.-.19*valley-.37*shade)*(1.-.14*smoothstep(.62,1.13,r));
    col+=vec3(.115,.083,.017)*max(0.,1.-n.z)*juice;
    col*=1.-.39*rimShadow-.37*narrowShade;
    col+=vec3(.154,.128,.031)*raised;
    col=mix(col,vec3(.854,.796,.337)+.18*(cells-.5)+.107*diffuse+.11*rip,.78*underside);
    rich=(.26*rich+.25*juice*gloss)*(1.-.7*polished)*(1.-.78*flesh);
    // Point reflections pick out the tips of pulp fibres. The darker
    // faces are translucent olive, with wet highlights on the high side.
    float sun=dot(pulpNormal,normalize(vec3(-.53,-.77,.72)));
    float pulpGlow=smoothstep(-.53,.99,sun);
    float fleck=pow(max(0.,dot(pulpNormal,normalize(vec3(-.29,-.39,1.)))),61.);
    float glimmer=pow(max(0.,dot(pulpNormal,normalize(vec3(.32,-.5,1.)))),68.);
    float through=.53*pulpGlow+.24*ridgeTop+.09*meat.g+.12*cells+.042*(1.-pulpNormal.z);
    vec3 lobes=mix(vec3(.206,.251,.004),vec3(.775,.831,.168),smoothstep(.13,.97,through));
    lobes=mix(lobes,tornMeat*vec3(.88,.991,.87),.38);
    lobes+=vec3(.049,.047,.006)*(1.-pulpNormal.z)+.052*(grit-.5);
    lobes=mix(lobes,fruit,.19+.37*bodyClump+.46*heart*(1.-polished)*(1.-bodyClump));
    lobes+=vec3(.989,.974,.973)*(.61*fleck+.27*glimmer+.042*gloss);
    // Bury low seeds under passing translucent flesh.
    float seedDepth=smoothstep(.09,.58,cluster+.31*rip+.21*lump);
    lobes=mix(lobes,vec3(.082,.034,.003)+.49*pointLight,pips*(1.-.97*seedDepth));
    float visibleMeat=flesh*(1.-.76*heart*(1.-polished)*(1.-bodyClump));
    col=mix(col,lobes,visibleMeat);
    col*=1.-(.47*occluded+.11*darkFold*(1.-visibleMeat))*(1.-.68*heart);
    col*=mix(vec3(1.),vec3(.941,1.005,.942),splitSkin*(1.-skin));
  `,
  flakes:`
    // The dry nap breaks up incident light. Only a freshly torn, damp
    // edge is glossy. There is no independent clear coating on this rind.
    plate.a=0.;
    float diffuseRind=mix(1.,.62+.53*smoothstep(-.62,.92,diffuse),min(1.,give+press*2.));
    rind*=diffuseRind*(1.-.21*press-.18*firstCrack);
    rind*=1.-.16*exp(-pow(abs((lip-.178)/.154),2.))*lipSupport;
    rind+=vec3(.247,.164,.061)*raised;
    rind*=1.-.19*min(dimple,1.)+.17*min(padLip,1.);
    float lipTurn=smoothstep(-.016,.031,tear-vCut+.014*rip);
    float lipDepth=.001+.004*lipTurn+.009*lump+.005*(grit-.5)+.003*rough;
    float edgeTissue=turnLip*fill*smoothstep(-lipDepth-.003,-lipDepth,cutD)*(1.-smoothstep(-.002,.002,cutD));
    rind+=vec3(.105,.086,.043)*ridgeCut;
    col=mix(col,rind,skin*(unwrapped?1.:fill));
    col*=1.-.49*shadeCut;
    col=mix(col,vec3(.62,.521,.205)+.23*lump+.14*grit+.14*lipTurn,edgeTissue*.49);
    col+=vec3(.83,.913,.56)*turnLip*splitSkin*gloss*.24;
    highWax=0.;
    torn*=1.-skin;
    band*=1.-skin;
  `,
  runout:`
    // A dense leading ridge travels over the torn peel. Beyond it the
    // liquid thins, so the background shows through the spreading edge.
    // Thickness falls gradually across the last wet fibres. Use both
    // sides of the moving bank so a steep grid shoulder cannot cut a
    // straight line between the puree and the shallow juice.
    vec2 bevel=vec2(.011,.015);
    float skirt=.25*(texture(dough,z+bevel).g+texture(dough,z-bevel).g+
                      texture(dough,z+vec2(-bevel.x,bevel.y)).g+texture(dough,z+vec2(bevel.x,-bevel.y)).g);
    float bankDepth=mix(sm,skirt,.70)+.091*lump+.061*rip+.12*cluster;
    float freeEdge=(1.-smoothstep(.009,.26,bankDepth))*(1.-pulpCover);
    float wash=smoothstep(.022,.17,thickness+.049*lump+.037*rip);
    float lead=smoothstep(.28,.355,depth+.23*meanDepth+.07*rough);
    float coastNoise=.027*rip+.028*lump+.042*rough;
    float filmDepth=mix(depth,meanDepth,.22);
    float filmEdge=filmDepth+coastNoise*smoothstep(.006,.046,filmDepth)*(1.-smoothstep(.052,.197,depth));
    // Uncut skin only occludes juice where there is still fruit. The
    // shallow film must remain visible before it leaves the core mesh.
    float dryRind=skin*fill;
    float outflow=inside*give*max(splitSkin,spread*(1.-dryRind))*smoothstep(.013,.037,filmEdge);
    float rimMask=outflow*freeEdge;
    float rootPulp=smoothstep(.029,.316,bankDepth+yolkHeight+.49*depth);
    float fan=smoothstep(.04,.19,depth)*smoothstep(.003,.1,sm+.038*rootPulp);
    col=mix(col,fruit*vec3(.974,.969,.86)+.14*gloss,fan*.28*(1.-visibleMeat)*(1.-skin));
    float strand=clamp(.19+.87*rootPulp+.37*rough+.34*rip,0.,1.);
    float density=clamp(.237+.29*wash+.26*lead+.19*strand,0.,1.);
    float curlLight=exp(-pow(abs((filmEdge-.059)/.009),2.))*smoothstep(.01,.43,.35*marble+.78*lump+.45*rip);
    float thinLine=exp(-pow(abs((filmEdge-.047)/.007),2.));
    density=max(density,.71*thinLine+.48*curlLight);
    float spreadPulp=smoothstep(.002,.22,bankDepth+.39*mound+.18*bodyClump);
    if(unwrapped){
      col=mix(vec3(.689,.632,.245),col,max(dryRind,max(spreadPulp,pulpCover)));
      float softBank=outflow*freeEdge*(1.-dryRind);
      bodyCover=mix(bodyCover,spreadPulp,.82*softBank);
    }
    runout=outflow*mix(.13,.84,freeEdge)*(.45+.55*wash);
    oil=mix(vec3(.727,.636,.318),vec3(.515,.486,.105),wash);
    oil=mix(oil,fruit*vec3(.99,.98,.69),strand*(.19+.81*wash));
    oil+=.132*(cells-.5)+.066*lump;
    oil=mix(oil,vec3(.103,.049,.007)+pointLight*.82,pips*.89);
    vec2 wallNormal=normalize(slopes+vec2(.00001));
    float glintDir=max(0.,dot(wallNormal,vec2(.61,.79)));
    float meniscusLight=exp(-pow(abs((filmEdge-.062)/.009),2.));
    oil*=1.-freeEdge*(.026+.11*(1.-glintDir));
    float bandLight=smoothstep(.21,.58,lump+marble-.23*rip);
    oil+=freeEdge*meniscusLight*(.06+1.69*pow(glintDir,4.)*bandLight);
    oil+=freeEdge*(.61*curlLight-.16*thinLine);
    col+=rimMask*freeEdge*(.19*curlLight-.13*thinLine);
    float bead=pow(max(0.,dot(oilNormal,normalize(vec3(-.22,-.22,1.)))),157.);
    oil+=.79*rimSpec+.71*bead+.09*wash;
    float gleam=pow(max(0.,dot(oilNormal,normalize(vec3(.15,.29,1.)))),82.);
    oil+=freeEdge*gleam*bandLight*.57;
    float pressedJuice=freeEdge*smoothstep(.016,.087,depth);
    oil+=pressedJuice*vec3(1.,.948,.81)*(.96*padLip-.16*dimple);
    density*=1.-.45*pressedJuice*min(dimple,1.);
    oil+=.21*smoothstep(.018,.11,depth)*smoothstep(.10,.43,length(flowDir));
    bodyCover=max(bodyCover,max(spreadPulp*outflow,rimMask*density));
    oil=mix(oil,lobes,smoothstep(.012,.15,mound+cluster)*.89);
    runout=min(runout,bodyCover)*(1.-.89*pulpCover);
  `,
  spray:`
    // Project the height and meniscus of material leaving the core mesh.
    // The kernel surface travels with the particles, including off screen.
    if(outer>.495)bodyCover=0.;
    if(dot(loose,vec4(1.))>.002){
      float skinBit=smoothstep(.075,.42,loose.a);
      float seedBit=smoothstep(.05,.61,loose.b);
      float solids=smoothstep(.068,.46,loose.g+.096*rip);
      float poolEdge=loose.r+.87*loose.g+.017*lump+.012*rip;
      float wetEdge=smoothstep(.013,.03,poolEdge);
      float freeCover=max(max(skinBit,seedBit),wetEdge*(.32+.68*smoothstep(.022,.38,poolEdge)));
      vec2 texelFree=1./vec2(textureSize(freeMap,0));
      vec4 reliefWeight=vec4(.40,.78,.29,.48);
      vec2 gradFree=vec2(
        dot(texture(freeMap,worldST+vec2(texelFree.x,0.))-texture(freeMap,worldST-vec2(texelFree.x,0.)),reliefWeight),
        dot(texture(freeMap,worldST+vec2(0.,texelFree.y))-texture(freeMap,worldST-vec2(0.,texelFree.y)),reliefWeight));
      vec3 normalFree=normalize(vec3(-5.3*gradFree,1.));
      float lit=dot(normalFree,normalize(vec3(-.53,-.72,.83)));
      float gleamFree=pow(max(0.,dot(normalFree,normalize(vec3(-.27,-.31,1.)))),65.);
      vec3 scatter=mix(vec3(.649,.609,.213),vec3(.512,.665,.074),solids);
      scatter*=.88+.20*meat.g+.25*rip+.22*lump+.17*(grit-.5)+.09*(cells-.5);
      scatter+=vec3(.051,.038,.006)*solids*rough;
      vec3 fibreNap=textureLod(fibers,vec2(.145,.52)+.087*sin(uv*17.),.32).rgb;
      vec3 rindChip=vec3(.54,.338,.106)+.47*(fibreNap-vec3(.48,.32,.14))+.25*(grit-.55);
      rindChip+=vec3(.29,.32,.073)*(1.-loose.a);
      scatter=mix(scatter,rindChip,skinBit);
      scatter=mix(scatter,vec3(.126,.073,.018),seedBit*(1.-.44*skinBit));
      scatter*=.67+.5*lit;
      scatter+=gleamFree*mix(.56,.13,skinBit);
      scatter+=.15*gloss*solids*(.7+.6*rip);
      // Only the air-facing perimeter gets a meniscus. A transfer
      // between material fields must not draw a second bright outline.
      float wetLip=exp(-pow(abs((poolEdge-.035)/.012),2.))*(1.-smoothstep(.01,.35,bodyCover));
      float oilGlint=dot(normalize(gradFree+vec2(.00001)),vec2(.67,.74));
      scatter+=wetLip*(.092+.81*smoothstep(.67,.97,oilGlint));
      scatter+=.78*pow(max(0.,dot(normalFree,normalize(vec3(-.08,-.13,1.)))),418.)*.77*smoothstep(.11,.43,loose.r);
      freeCover=max(freeCover,wetLip*.49);
      scatter*=1.-.17*smoothstep(.03,.23,loose.r)*(1.-solids);
      col=mix(col,scatter,freeCover/max(.001,freeCover+bodyCover*(1.-freeCover)));
      bodyCover=max(bodyCover,freeCover);
    }
    // Sample the folded front surface after the fluid. Root, arch and
    // hanging edge occupy different heights even at the same screen point.
    if(burst>.05){
      vec2 peelPoint=p+vec2(.0027*lump+.0033*rip,.0058*rip+.0016*grain);
      vec4 skinFold=texture(reliefMap,peelPoint);
      vec2 lightShift=vec2(.016,.041);
      vec4 behind=texture(reliefMap,peelPoint-lightShift);
      vec4 nearFold=texture(reliefMap,peelPoint-.43*lightShift);
      vec4 farFold=texture(reliefMap,peelPoint-1.48*lightShift);
      float occlusion=.42*behind.a*behind.b+.49*nearFold.a*nearFold.b+.23*farFold.a*farFold.b;
      float below=.35*texture(reliefMap,p-vec2(0.,.029)).a+.48*nearFold.a+.17*behind.a;
      col*=1.-clamp(.47*occlusion+.32*below,0.,.67);
      float flapT=skinFold.g;
      float crestLight=skinFold.r;
      vec2 texPos=(p-.5)*.794+.5+vec2(.011,-.017)*flapT;
      texPos+=.012*vec2(lump,rip);
      vec3 nap=textureLod(fibers,texPos*vec2(.5,1.),.37).rgb;
      vec3 baseFuzz=textureLod(fibers,texPos*vec2(.5,1.),4.).rgb;
      vec3 sunlit=(vec3(.729,.495,.228)+1.26*(nap-baseFuzz))*(.39+1.12*crestLight);
      float softSide=smoothstep(.931,.997,flapT+.066*lump+.027*rip);
      vec3 wetSide=mix(vec3(.328,.245,.013),vec3(.84,.77,.155),crestLight+.66*rough);
      wetSide*=.61+.55*meat.g+.47*(cells-.5);
      float edgeShine=smoothstep(.954,.994,flapT+.028*rip);
      float rollRim=exp(-pow(abs((flapT+.085*lump-.854)/.057),2.));
      vec3 turned=mix(sunlit,wetSide,softSide)+rollRim*vec3(.203,.193,.128);
      turned*=.72+.36*smoothstep(.03,.53,flapT);
      turned+=vec3(.124,.108,.083)*smoothstep(.30,.87,skinFold.b);
      turned+=edgeShine*(.057+.24*grit)+softSide*(.017*grain+.29*gloss);
      float coverLip=skinFold.a*smoothstep(.002,.149,flapT);
      // Use the same wet flesh as the inside of the cut. Only the
      // lowest part of a turned lip can catch a little of it.
      float seep=seepMargin*smoothstep(.055,.32,cluster-.43*skinFold.b);
      col=mix(col,turned,coverLip);
      col=mix(col,lobes,.67*seep*coverLip);
      bodyCover=max(bodyCover,coverLip);
      // A thin translucent rivulet catches light on the curved side
      // facing the window and darkens the nap along its wet contact line.
      vec2 dripUV=p+vec2(.0031*rip,.002*lump);
      float drop=texture(pulpMap,dripUV).g;
      float wetFace=.46*smoothstep(.04,.43,drop)*smoothstep(.04,.42,bodyCover)*(1.-smoothstep(.005,.027,cutD));
      if(wetFace>0.){
        vec2 ds=vec2(.002,0.);
        vec2 bendWet=vec2(texture(pulpMap,dripUV+ds).g-texture(pulpMap,dripUV-ds).g,
                          texture(pulpMap,dripUV+ds.yx).g-texture(pulpMap,dripUV-ds.yx).g);
        vec3 dropNormal=normalize(vec3(-2.4*bendWet,1.));
        float wetSpec=pow(max(0.,dot(dropNormal,normalize(vec3(-.47,-.28,1.)))),38.);
        vec3 amber=mix(col*vec3(.76,.84,.58),vec3(.64,.69,.137),.26+.19*drop);
        amber+=vec3(.92,.94,.71)*(.76*wetSpec+.15*drop+.19*gloss);
        col=mix(col,amber,wetFace);
      }
    }
    // Lift only the leading meniscus of each live jet. A short, bright
    // ligament narrows behind the drop as its trajectory arcs back down.
    if(filmAmount<.9&&burst>.05&&spread>.04){
      for(int j=0;j<3;j++){
        vec4 vent=outlets[j];
        float tJet=vent.w-.13;
        if(tJet<=0.||tJet>=1.)continue;
        vec2 axisJet=jetDirection[j];
        float sizeJet=sqrt(vent.z);
        float liftJet=(.46+.31*sizeJet)*min(1.,vent.y*3.);
        vec2 alongJet=axisJet*(.164+.1*sizeJet);
        if(!unwrapped)alongJet=clamp(vent.xy+alongJet,vec2(.064,.175),vec2(.936,.901))-vent.xy;
        vec2 jet=alongJet*tJet-vec2(0.,liftJet*tJet*(1.-tJet));
        float distJet=length(jet);
        vec2 dirJet=jet/max(.00001,distJet);
        vec2 qJet=p-vent.xy;
        float tLine=clamp(dot(qJet,dirJet)/max(.00001,distJet),0.,1.);
        vec2 crossJet=vec2(-dirJet.y,dirJet.x);
        float bow=.011*sin(tLine*3.14159)*(1.+rough);
        float radJet=(.007+.011*sizeJet)*smoothstep(.0,.16,tJet);
        float taper=1.-smoothstep(.42,.76,tJet);
        float streamWidth=radJet*(.315+.137*cos(16.*tLine)+.66*exp(-tLine*10.))*taper;
        vec2 lineJet=qJet-jet*tLine-crossJet*bow;
        float strandJet=streamWidth>.0005?length(lineJet)/streamWidth:2.;
        float dropJet=length(qJet-jet+.19*dirJet*dot(qJet-jet,dirJet))/max(.00001,radJet);
        vec2 tailJet=qJet-.79*jet-.009*crossJet;
        float pearl=length(tailJet)/max(.00001,.41*radJet);
        float form=min(min(dropJet,pearl),strandJet);
        float opacity=smoothstep(.0,.22,tLine)*(1.-smoothstep(.78,1.13,form))*(1.-smoothstep(.7,.99,tJet));
        if(opacity>0.){
          vec2 highlight=dropJet<=pearl?qJet-jet:tailJet;
          float radiusDot=radJet*(dropJet<=pearl?1.:.41);
          float sparkleJet=1.-smoothstep(.03,.42,length(highlight/radiusDot+vec2(.27,.37)));
          float reflectedJet=clamp(.48+dot(highlight/radiusDot,vec2(.41,.84)),.12,1.);
          float shineJet=max(sparkleJet,exp(-pow(abs((form-.72)/.14),2.))*.82*reflectedJet);
          vec3 beadColour=mix(vec3(.93,.847,.52),vec3(.461,.37,.059),form);
          beadColour=mix(beadColour,vec3(1.,.995,.93),shineJet);
          col=mix(col,beadColour,opacity*(.57+.43*shineJet));
          bodyCover=max(bodyCover,opacity*(.82+.18*shineJet));
        }
      }
    }
    // The crushed fruit has one wet surface across the grid and runoff.
    // Neither the original fruit outline nor the transfer radius is a rim.
    if(finish>0.){
      float grid=1.-smoothstep(.454,.495,outer);
      float pool=grid*(sm+.83*depth)+loose.r+.94*loose.g;
      float thick=1.-exp(-3.8*pool);
      vec2 mashUV=p+.065*m.xy*grid+.006*vec2(lump,rip)+.008*vec2(loose.g,loose.r);
      float fleck=fb(mashUV*74.+seed);
      float fibre=fb(mashUV*vec2(157.,236.)+1.4*lump+seed);
      float bits=smoothstep(.47,.76,fleck+.18*(fibre-.5));
      float grainLift=(.0014*bits+.00039*fibre+.00076*grit)*smoothstep(.02,.24,pool);
      // Keep the contact hollow and its leading wet ridge after the last fold.
      float height=.019*thick+grainLift*(1.-.57*press)+.002*lump;
      height+=thick*(.003*padLip-.034*press);
      vec3 nMash=normalize(vec3(-dFdx(height),-dFdy(height),max(.00001,length(dFdx(uv)))));
      float shine=pow(max(0.,dot(nMash,normalize(vec3(-.29,-.37,1.)))),52.);
      vec3 mash=mix(vec3(.72,.70,.257),vec3(.494,.63,.104),thick);
      mash+=vec3(.25,.19,.088)*lump+.126*rip+.083*(grit-.5);
      mash+=vec3(.16,.116,.093)*bits+.098*smoothstep(.66,.84,fibre);
      mash*=.8+.31*dot(nMash,normalize(vec3(-.52,-.68,.86)));
      mash+=shine*(.092+.18*bits);
      float pip=max(grid*smoothstep(.015,.72,texture(inclusionMap,p).r),smoothstep(.05,.61,loose.b));
      float husk=smoothstep(.075,.42,loose.a);
      mash=mix(mash,vec3(.53,.35,.12)+.28*(grit-.5),husk*.78);
      mash=mix(mash,vec3(.102,.066,.022)+.48*max(0.,dFdx(pip)+dFdy(pip)),pip*.96);
      float filmEdge=smoothstep(.009,.034,pool)*(.29+.71*thick);
      float localWork=smoothstep(.3,1.5,clayState.w)*grid;
      // Keep clear runoff translucent. A heavily worked pocket can
      // emulsify before a thicker lobe alongside it.
      float solids=grid*sm+.94*loose.g;
      float flesh=smoothstep(.028,.21,solids)*smoothstep(.025,.57,solids/max(.001,pool));
      float phase=finish+finish*(1.-finish)*(1.24*(localWork-.68)+rip-.53*(bits-.5));
      float settle=flesh*smoothstep(.06,1.,phase);
      bodyCover=mix(bodyCover,max(filmEdge,max(husk,pip)),settle);
      col=mix(col,mash,settle);
    }
    ${kiwiStemSurface}
  `
}

;
// The roots follow the shoulders of the asymmetric fruit. Each row traces
// a strip from the attached edge to a free tip. The two faces overlap as
// a strip rolls back, so keep only the nearest point at each pixel.
function kiwiPeel(size,outside,tear){
  const pixels=new Uint8Array(size*size*4),zBuffer=new Float32Array(size*size)
  const cols=44, rows=18, panels=[]
  const add=(a,b,c,n,length,rise,twist)=>{
    const panel={strips:[],vertices:[],length,rise,twist,n}
    const phase=panels.length*13.71
    for(let i=0;i<=cols;i++){
      const s=i/cols,v=1-s
      const at=k=>v*v*a[k]+2*s*v*b[k]+s*s*c[k]
      const notch=.052*Math.sin(s*22+phase)+.028*Math.sin(s*43-1.94*phase)+.018*Math.sin(s*127)
      const span=Math.sin(s*Math.PI)**.58
      panel.strips.push({s,rootX:at(0),rootY:at(1),span,notch,angle:0,wear:0})
      panel.vertices.push(Array.from({length:rows+1},()=>({x:0,y:0,z:0,light:0,t:0,cover:0})))
    }
    panels.push(panel)
  }
  // The rear rim rises behind the seeds. Closer sheets turn towards the
  // viewer and hang down over the fuzzy flanks. Leave gaps for the pulp.
  add([.262,.409],[.373,.291],[.565,.293],[-.41,-.91],.115,.123,.027)
  add([.551,.304],[.645,.234],[.721,.315],[.55,-.84],.062,.049,-.046)
  add([.223,.594],[.185,.492],[.294,.412],[-.94,-.34],.095,.078,-.016)
  add([.714,.367],[.784,.41],[.682,.609],[.89,.46],.156,.156,.058)
  add([.256,.683],[.39,.631],[.513,.746],[-.14,.985],.143,.134,.075)
  add([.64,.635],[.71,.592],[.733,.529],[.59,.81],.084,.096,-.047)

  const shoulders=panels.length
  // A tongue of rind can also start in the middle of an unbroken face.
  // Pin its curved hinge just outside the cut, pointing along the pull.
  function hinge({x,y,a,w,side}){
    if(panels.length>=shoulders+7)return
    const angle=a+side*(.46+.8*w)
    const nx=Math.cos(angle),ny=Math.sin(angle)
    const u=x+.115*nx,v=y+.115*ny
    if(kiwiShape.radius(u,v)>.86||panels.some(p=>p.hinge&&Math.hypot(p.hinge.x-u,p.hinge.y-v)<.139))return
    const edge=.065+.029*w
    add([u-ny*edge-.035*nx,v+nx*edge-.035*ny],[u+.044*nx,v+.044*ny],
      [u+ny*edge-.025*nx,v-nx*edge-.025*ny],[nx,ny],.061+.032*w,.062+.035*w,.023*side)
    const flap=panels.at(-1)
    flap.hinge={x:u,y:v}
    for(const b of flap.strips){
      b.x=b.rootX;b.y=b.rootY;b.fold=b.skew=0
    }
  }
  function triangle(a,b,c){
    const mx=b.x-a.x,my=b.y-a.y,nx=c.x-a.x,ny=c.y-a.y
    const det=mx*ny-my*nx
    if(Math.abs(det)<.0001)return
    const x0=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)))
    const x1=Math.min(size-1,Math.max(a.x,b.x,c.x))
    const y0=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y)))
    const y1=Math.min(size-1,Math.max(a.y,b.y,c.y))
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const u=((x-a.x)*ny-(y-a.y)*nx)/det
      const v=(mx*(y-a.y)-my*(x-a.x))/det
      const w=1-u-v
      if(u<0||v<0||w<0)continue
      const k=y*size+x,z=a.z*w+b.z*u+c.z*v
      if(z<=zBuffer[k])continue
      zBuffer[k]=z
      pixels[4*k]=255*limit(a.light*w+b.light*u+c.light*v)
      pixels[4*k+1]=255*limit(a.t*w+b.t*u+c.t*v)
      pixels[4*k+2]=255*limit(z/.19)
      pixels[4*k+3]=255*limit(a.cover*w+b.cover*u+c.cover*v)
    }
  }
  function reset(){
    panels.length=shoulders
    pixels.fill(0)
    for(const panel of panels)for(const strip of panel.strips){
      const scale=kiwiShape.textureScale(strip.rootX,strip.rootY)
      strip.x=.5+(strip.rootX-.5)/scale
      strip.y=.5+(strip.rootY-.5)/scale
      strip.angle=strip.wear=strip.fold=strip.skew=0;strip.torn=false
    }
  }
  function step(dt,hands,{contactIndex,worked,front,impactX,impactY,sealed,finish,wrap},level){
    pixels.fill(0)
    if(finish===1||front<42||level<.15)return
    if(tear.outlet?.hinge){
      hinge(tear.outlet)
      tear.outlet.hinge=false
    }
    zBuffer.fill(0)
    for(const {strips,vertices,n:[nx,ny],length,rise,twist} of panels){
      for(let i=0;i<=cols;i++){
        const band=strips[i],{x,y,s,span,notch}=band
        const k=contactIndex(x,y)
        const delay=24+Math.hypot(x-impactX,y-impactY)*277
        const load=limit((front-delay)/211)*limit((level-.11-delay*.0019)/.54)
        // A flap needs a break on its inner lip. Keep the opposite
        // shoulder attached even after the entire liquid charge is spent.
        const split=tear.at(x-.06*nx,y-.06*ny)
        const exposed=Math.max(split,tear.at(x-.112*nx,y-.112*ny)*.97,tear.at(x,y))
        band.fold=Math.max(band.fold,limit((exposed-.095)*1.62))
        const open=load*load*(3-2*load)*band.fold
        const lastTip=vertices[i][rows]
        let pushed=0
        for(const f of hands.values()){
          const d=Math.min(Math.hypot(f.x-x,f.y-y),band.angle>0?Math.hypot(f.x-lastTip.x/size,f.y-lastTip.y/size):1)
          const contact=limit(1-d/.164)**1.35
          pushed=Math.max(pushed,contact)
          if(contact&&open){
            const along=f.mx*nx+f.my*ny
            band.skew=limit(band.skew+contact*(f.mx*ny-f.my*nx)*1.8,-.057,.057)
            band.wear=limit(band.wear+contact*Math.max(0,-along)*2.6)
          }
        }
        // Only an outward stroke can detach a worn strip. Leave the
        // neighbouring roots and the lifted, untouched side in place.
        if(!sealed&&open>.68&&!band.torn&&band.wear<.92&&span>.36){
          for(const f of hands.values()){
            const pull=(f.mx||0)*nx+(f.my||0)*ny
            const away=Math.hypot(f.x-.5,f.y-.5)
            if(pull<.001||away<.307||Math.hypot(f.x-x,f.y-y)>.129)continue
            if(i%9===4){
              const xTip=x+.53*(f.x-x),yTip=y+.53*(f.y-y)
              outside.attach('peel',xTip,yTip,.016+.006*span,Math.atan2(nx,-ny)+.41*Math.sin(i))
            }
            band.torn=true;band.wear=1
            break
          }
        }
        band.wear=limit(Math.max(band.wear,worked[k]*.83)+open*pushed*dt*.0037)
        const tilt=limit(.96+((impactX-.5)*nx+(impactY-.5)*ny)*.57,.72,1.06)
        const target=open*tilt*(1-.72*pushed)*(1-.84*band.wear)
        band.angle+=(target-band.angle)*(1-Math.exp(-dt/38))
        const bend=band.angle, amplitude=bend*(1-.26*wrap.fit)
        const width=.16+.84*span+notch
        const depth=rise*width*amplitude*(1+twist*(s-.5)*7+.16*Math.sin(6.2*s))
        for(let j=0;j<=rows;j++){
          const v=vertices[i][j],t=j/rows
          const arc=t*2.76
          const sweep=length*width*t*(-.84+bend*(.36+1.31*t))
          const camber=.79*Math.sin(arc)+.27*t
          const z=depth*camber+.003
          const shift=(twist+band.skew+.056*(impactX-impactY))*span*t*t*bend
          const along=length*width*(-.84+bend*(.36+2.62*t))
          const vertical=depth*(2.18*Math.cos(arc)+.27)
          const norm=Math.hypot(along,vertical)||1
          const light=(-.54*nx*vertical-.66*ny*vertical-.77*along)/norm
          v.x=(x+nx*sweep+ny*shift)*size-.5
          v.y=(y+ny*sweep-nx*shift-.65*z)*size-.5
          v.z=z
          v.light=.49+.33*light+.071*Math.sin(12*s+3*t)
          v.t=t
          v.cover=open*limit(8*span)*(1-band.wear)*(1-finish)
        }
        if(!i||!open)continue
        const prev=vertices[i-1],here=vertices[i]
        for(let j=0;j<rows;j++){
          triangle(prev[j],here[j],prev[j+1])
          triangle(here[j+1],prev[j+1],here[j])
        }
      }
    }
  }
  const hit=(x,y)=>x>=0&&x<1&&y>=0&&y<1&&pixels[4*((y*size|0)*size+(x*size|0))+3]>76
  return {pixels,step,reset,hit}
}

// A split has two independent clocks. The puncture bleeds once. The rest
// of the finite charge is metered by new loads and tangential travel.
function kiwiTear(size){
  // Store the union of cuts in fruit coordinates. New presses never
  // relocate the first puncture or bridge a gap between two fingertips.
  const pixels=new Uint8Array(size*size)
  function stamp(x,y,angle,length,width){
    let opened=0
    const r=length+.039,X=x*size,Y=y*size
    const c=Math.cos(angle),s=Math.sin(angle)
    // The CPU needs the exact newly-opened area for rind sounds and
    // picking. Intersect each scanline with the outer feather ellipse
    // before applying the original coverage rule inside the stamp box.
    const l2=length*length,w2=width*width
    const yy=l2*s*s+w2*c*c,tilt=c*s*(l2-w2)/yy
    const extent=1+.5/(width*13)
    const left=Math.max(0,Math.floor(X-r*size)),right=Math.min(size,X+r*size)
    for(let j=Math.max(0,Math.floor(Y-r*size));j<Math.min(size,Y+r*size);j++){
      const dy=(j+.5-Y)/size
      const reach=extent*extent-dy*dy/yy
      if(reach<=0)continue
      const mid=X-.5+tilt*dy*size,half=size*Math.sqrt(l2*w2*reach/yy)
      const end=Math.min(right,Math.ceil(mid+half)+1)
      for(let i=Math.max(left,Math.floor(mid-half));i<end;i++){
        const k=j*size+i
        if(pixels[k]===255)continue
        const dx=(i+.5-X)/size
        const u=(dx*c+dy*s)/length,v=(dy*c-dx*s)/width
        const q=limit(.5+(1-Math.sqrt(u*u+v*v))*width*13)
        if(q>.502&&pixels[k]<128)opened++
        if(q*255>pixels[k])pixels[k]=q*255
      }
    }
    return opened/(size*size)
  }
  const choose=kiwiDraw([-.97,-.72,-.39,-.12,.23,.56])
  const buds=[]
  let demand=0,local=0
  // Each re-grip bruises the tissue already under that finger. A stamp
  // expands over time, but never walks to the centre after release.
  function grow(dt){
    for(let j=buds.length-1;j>=0;j--){
      const b=buds[j]
      b.t=limit(b.t+dt/194)
      const t=b.t*(2-b.t),length=b.r*(.34+.66*t)
      const x=b.x+.23*length*Math.cos(b.a),y=b.y+.23*length*Math.sin(b.a)
      stamp(x,y,b.a,length,length*(.51+.19*b.w))
      const branch=b.a+b.side*(.55+.47*b.w)
      stamp(x+.58*length*Math.cos(branch),y+.58*length*Math.sin(branch),branch,length*.63,length*.21)
      if(b.t===1)buds.splice(j,1)
    }
  }
  const slit={
    pixels,clock:0,level:0,angle:0,x:.5,y:.5,scale:1,
    at(x,y){return x>=0&&x<1&&y>=0&&y<1?pixels[(x*size|0)+(y*size|0)*size]/255:0},
    reset(){buds.length=0;slit.socket=slit.outlet=null;pixels.fill(0);slit.clock=slit.level=demand=local=0;slit.pressedUntil=184},
    // The thin shoulder can be wet while its rind is still load-bearing.
    // As the flaps open, yield the hit test to the actual pulp and juice.
    supports(x,y){
      return (slit.level<.82||slit.at(x,y)<.44)&&kiwiShape.radius(x,y)<.995-.048*slit.level
    },
    unplug(x,y,a){
      stamp(x,y,a,.069,.049)
      slit.socket={x,y}
    },
    prime(vents,x,y,pair,swipe,axis){
      const bias=choose()
      slit.angle=pair?axis+Math.PI*.5+.28*bias:swipe?axis+.34*bias:bias
      // Use the local tangent and shorten the cut on a thin shoulder.
      const r=kiwiShape.radius(x,y),edge=limit((r-.61)/.29)
      const gx=kiwiShape.radius(x+.006,y)-kiwiShape.radius(x-.006,y)
      const gy=kiwiShape.radius(x,y+.006)-kiwiShape.radius(x,y-.006)
      const normal=Math.atan2(gy,gx)
      const tilt=normal+Math.PI*.5+.23*bias-slit.angle
      slit.angle+=edge*.5*Math.atan2(Math.sin(2*tilt),Math.cos(2*tilt))
      const inset=Math.max(0,r-.79)*.195
      slit.x=x-inset*Math.cos(normal);slit.y=y-inset*Math.sin(normal)
      slit.scale=1-.48*edge
      // Reserve the other outlets until the lips have been forced apart.
      const share=.024
      for(const v of vents)v.share*=1-share
      const a=slit.angle
      vents.push({x:slit.x+.008*Math.cos(a),y:slit.y+.008*Math.sin(a),angle:a,seam:a,
        delay:13,duration:154,share,first:true})
    },
    step(dt,hands,fields){
      grow(dt)
      if(fields.finish===1)return
      let stroke=0,press=0
      for(const f of hands.values()){
        if(f.heldPiece||!f.gripped)continue
        const d=Math.hypot(f.mx,f.my)
        const fresh=!f.loaded&&f.action!=='unseal'
        f.loaded=true
        if(!fresh&&d<.00085)continue
        let ripped=0
        const n=Math.min(72,Math.ceil(d/.012)||1)
        const dir=d>.00085?Math.atan2(f.my,f.mx):f.imprint.angle
        for(let i=1;i<=n;i++){
          const x=f.x-(1-i/n)*f.mx,y=f.y-(1-i/n)*f.my
          const r=kiwiShape.radius(x,y)
          if(r>1.005)continue
          const reach=1-.33*limit((r-.69)/.32)
          const depth=slit.at(x,y)
          const w=.5+.5*Math.sin(f.imprint.angle)
          const radial=Math.hypot(x-.5,y-.5)>.09?Math.atan2(y-.5,x-.5):slit.angle
          const a=d>.00085?dir:slit.angle+.71*Math.sin(f.imprint.angle)
          const side=Math.cos(f.imprint.angle)>0?1:-1
          if(i===n){
            const hinge=fresh||!f.branch||Math.hypot(x-f.branch.x,y-f.branch.y)>.073
            slit.outlet={x,y,a,jet:d>.00085?dir:radial+.55*Math.sin(f.imprint.angle),side,w,hinge,fresh}
            if(hinge){
              f.branch={x,y}
              const radius=reach*(fresh?.103+.079*depth+.031*w:.078+.047*depth)
              buds.push({x,y,a,side,w,r:radius,t:0})
            }
          }
          if(fresh)press=.27+.054*Math.cos(f.imprint.angle)
          stroke+=d/n
          const nearby=limit(1-Math.hypot(x-slit.x,y-slit.y)/.14)
          local=limit(local+nearby*(press/n+2*d/n))
          ripped+=stamp(x,y,dir,reach*(.053+.036*depth),reach*(.023+.042*depth))
        }
        if(ripped>.00001)audioProfile.rind?.(f,ripped,fields.front,fields.finish)
      }
      demand=limit(demand+press+stroke*3.36)
      // Preserve a travelling opening even when rendering takes 40 ms.
      slit.level=Math.min(demand,slit.level+Math.min(.032,dt*.00185))
    },
    launch(v){
      const o=slit.outlet
      if(!o)return
      // Freeze a jet when it starts. A turn can redirect the next
      // mouthful but cannot steer droplets already in flight.
      const socket=slit.socket
      const drained=socket&&Math.hypot(o.x-socket.x,o.y-socket.y)<.225
      const a=drained?Math.atan2(socket.y-o.y,socket.x-o.x):o.jet+.51*Math.sin(v.angle*3+o.w)
      v.nx=Math.cos(a);v.ny=Math.sin(a)
      const base=drained?socket:o
      v.x=base.x+.035*v.nx;v.y=base.y+.035*v.ny
    },
    feed(time){
      const before=slit.clock
      slit.clock=Math.min(540*slit.level,slit.clock+9)
      if(slit.clock>before)slit.pressedUntil=time+174
      return before
    },
    pack(pose){pose.set([slit.level,Math.cos(slit.angle),Math.sin(slit.angle),local]);pose.set([slit.x,slit.y,slit.scale,0],20)}
  }
  return slit
}

;
// Material points describe the shape of the wet flesh already on the grid.
// They carry no extra liquid. A clump rolls as one until the lobes shear
// apart, leaving a few soft edges behind the returning finger.
function kiwiPulp(size,outside,tear){
  const pixels=new Uint8Array(size*size),pieces=[]
  const surface=new Uint8Array(size*size*2)
  const crown=kiwiDraw([-.68,-.33,.08,.48,.86])
  const seen=new WeakSet()
  let next=0,bias
  function reset(){
    next=0
    pieces.length=0
    surface.fill(0)
    pixels.fill(0)
  }
  // Only a few shallow pockets reach the lip. Most flesh stays below it.
  function emerge(o,front,core=false){
    // Keep the bag's grain, then vary the fold with the contact imprint.
    const turn=Math.sin(bias+next*31+o.w*5)*.81
    const a=o.a+o.side*(.47+.63*o.w)+turn*.61
    let state=5369+Math.floor(997*turn)+next*733
    const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
    const count=core?1:1+(rand()>.78?1:0)
    for(let i=0;i<count;i++){
      const angle=a+i*(.39+.52*rand())
      const reach=(i===0?.046:.021)+.028*rand()
      const r=(i===0?.031:.017)+.011*rand()
      const piece={trail:0,age:0,bleed:!core&&i===0,bend:turn,x:o.x,y:o.y,r,delay:front+i*44,pickup:.61+.45*rand(),loose:i>0,
        angle,flatten:0,pile:0,wear:0,dx:0,dy:0,lobes:[],rise:0,
        rollX:reach*Math.cos(angle)*(core?.46:1),rollY:reach*Math.sin(angle)*(core?.46:1),core}
      const n=3+Math.floor(rand()*2)
      for(let j=0;j<n;j++){
        const phase=j*6.283/n,dist=j===0?0:.28+.29*rand()
        piece.lobes.push({x:dist*Math.cos(phase),y:dist*Math.sin(phase),
          r:j===0?.88:.24+.26*rand(),aspect:.59+.31*rand()})
      }
      pieces.push(piece)
    }
  }
  // Project each ellipsoid into a height field. A soft join keeps the
  // shoulders together, with smaller sub-lobes still visible at grazing light.
  function stamp(piece,lift){
    const c=Math.cos(piece.angle),s=Math.sin(piece.angle),r=piece.r*size*(.74+.26*lift)
    for(const l of piece.lobes){
      const x=piece.x*size+(c*l.x-s*l.y)*r,y=piece.y*size+(s*l.x+c*l.y)*r
      const a=l.r*r*(1+.19*piece.flatten),b=a*l.aspect
      const height=lift*(.52+.48*l.r)*Math.min(187,piece.r*3010)
      const start=Math.max(0,Math.ceil(x-a)),end=Math.min(size-1,x+a)
      for(let j=Math.max(0,Math.ceil(y-a));j<=Math.min(size-1,y+a);j++){
        for(let i=start;i<=end;i++){
          const dx=i-x,dy=j-y
          const u=(c*dx+s*dy)/a,v=(c*dy-s*dx)/b
          const q=1-u*u-v*v*(1+.37*u)
          if(q<=0)continue
          const k=j*size+i,h=height*q*(1.44-.44*q)
          const join=Math.max(0,1-Math.abs(pixels[k]-h)/39)
          pixels[k]=Math.min(255,Math.max(pixels[k],h)+.14*Math.min(pixels[k],h)+11*join*join*Math.min(1,h*.1))
        }
      }
    }
  }
  // Trace the wet face of an existing packet. The head advances with
  // local runoff, then thins away. This is a projection of the liquid,
  // so it never adds another source to the finite reservoir.
  function trickle(piece,dt,lift,wet,flowX,flowY){
    const {x,y,r,bend}=piece
    const loading=limit(wet*8+.31*piece.flatten)
    piece.trail=Math.min(1,piece.trail+dt*(.00069+.0013*loading+.00052*flowY))
    const coat=limit(lift*1.85)*limit(1.54-piece.age/760)*(.56+.44*loading)
    if(coat<.024)return
    const span=(.017+r*.56+.009*bend)*size
    const end=span*piece.trail
    const width=(.003+r*.084+.001*bend)*size
    let u=x*size
    const y0=y*size
    for(let d=0;d<=end+width;d++){
      const j=Math.round(y0+d)
      if(j<0||j>=size||u<5||u>size-6)break
      const f=d/span,edge=(d-end)/width
      const k=j*size+Math.round(u)
      const slope=(pixels[k-4]-pixels[k+4])/255
      u+=.32*slope+.12*bend+.17*flowX+.14*Math.sin(17*f+9*bend)
      const neck=.42+.19*Math.cos(17*f+5*bend)+.58*Math.exp(-f*7)
      const w=width*(neck+(.62+.18*bend)*Math.exp(-edge*edge*.84))
      for(let i=Math.max(0,Math.ceil(u-w));i<=Math.min(size-1,u+w);i++){
        const h=1-((i-u)/w)**2-Math.max(0,edge)**2
        if(h<=0)continue
        const q=2*(j*size+i)+1
        surface[q]=Math.max(surface[q],255*coat*Math.sqrt(h)*limit(d/width))
      }
    }
  }
  function step(dt,hands,{contactIndex,front,mass,water,vx,vy,worked,sealed,finish,wrap}){
    pixels.fill(0)
    surface.fill(0)
    if(front<84||finish===1)return
    if(tear.outlet&&tear.level>next+.025){
      if(!next){
        bias=crown()
        // The soft core remains within reach when a second finger has
        // emptied a different opening. Work dislodges these lower lobes.
        const seat=[...hands.values()].some(f=>f.gripped&&Math.hypot(f.x-tear.x,f.y-tear.y)<.12)?tear:tear.outlet
        emerge({x:seat.x,y:seat.y,a:tear.angle,side:1,w:.35},front,true)
      }
      emerge(tear.outlet,front)
      next+=.36
    }
    // A fresh grip rolls the adjacent lobes towards one free side. Keep
    // that displacement on release, with no further choices during a hold.
    for(const f of hands.values()){
      if(!f.gripped||seen.has(f))continue
      seen.add(f)
      const axis=f.imprint.angle,u=Math.cos(axis),v=Math.sin(axis)
      for(const piece of pieces){
        const x=piece.x-f.x,y=piece.y-f.y
        const exposed=limit((x*u+y*v+.061)/.136)
        const force=limit(1-(x*x+y*y)/.036)*(1-piece.wear)*piece.pickup*(sealed?.78:1)
        piece.dx+=force*(.13*x+.018*u)
        piece.dy+=force*(.13*y+.018*v)
        piece.angle+=force*(x*v-y*u)*5
        piece.pile=Math.max(piece.pile,force*exposed)
      }
    }
    const damping=1-Math.exp(-dt/39)
    for(const piece of pieces){
      const rise=limit((front-piece.delay)/206)
      if(!rise||piece.wear>=1)continue
      const roll=(rise-piece.rise)*(2-rise-piece.rise)
      piece.rise=rise
      piece.dx+=roll*piece.rollX
      piece.dy+=roll*piece.rollY
      let press=0,pile=0
      if((wrap.squeeze||wrap.release)&&wrap.guide(piece,piece.r*.64)){
        pile=limit(wrap.squeeze*4)*.63
      }
      for(const f of hands.values()){
        if(!f.gripped)continue
        const x=piece.x-f.x,y=piece.y-f.y
        const reach=.182+piece.r
        const contact=limit(1-(x*x+y*y)/(reach*reach))
        const grip=contact*(.52+.48*contact)*piece.pickup
        // Force peaks just ahead of a stroke. Only the centre of a
        // fingertip flattens the pulp, while its advancing rim piles it up.
        const ahead=limit((x*f.mx+y*f.my)*1250)
        press=Math.max(press,contact*contact*(1-ahead))
        pile=Math.max(pile,contact*ahead)
        const travel=Math.hypot(f.mx,f.my)
        const squeeze=.64*travel+.0032*dt*Math.max(0,contact-piece.flatten)
        piece.dx+=grip*(f.mx*1.36+x*squeeze)
        piece.dy+=grip*(f.my*1.36+y*squeeze)
        piece.angle+=grip*(x*f.my-y*f.mx)*117
        const shear=piece.loose?.36:.52+.53*(1-piece.pickup)
        piece.wear=limit(piece.wear+grip*travel*shear*.47)
      }
      const k=contactIndex(piece.x,piece.y)
      piece.flatten+=damping*(press-piece.flatten)
      piece.pile=Math.max(pile,piece.pile*Math.exp(-dt/470))
      piece.wear=Math.max(piece.wear,limit((piece.loose?.043:.055)*worked[k]))
      const slip=Math.min(.14,water[k])*dt*(piece.loose?.015:.008)
      piece.age+=dt
      const sag=piece.loose?dt*.000065*rise*Math.exp(-piece.age/720)*(1-piece.flatten):0
      const x=piece.x+piece.dx*damping+slip*vx[k],y=piece.y+piece.dy*damping+slip*vy[k]+sag
      piece.dx*=1-damping;piece.dy*=1-damping
      const j=contactIndex(x,y)
      if(!sealed&&Math.hypot(x-.5,y-.5)>.33&&outside.sample(x,y)?.solid){
        // The detached material is already represented in the free field.
        piece.wear=1
        continue
      }
      if((!sealed||Math.abs(x-.5)<.37&&Math.abs(y-.5)<.32)&&mass[j]+water[j]>.038){
        piece.x=x;piece.y=y
      }
      // Loose chunks float in the shallow film on the low side. Loss of
      // support submerges them progressively as the film drains away.
      const support=limit(2.8*mass[k]+(piece.loose?8.9:4.5)*water[k])
      const shoulder=limit((Math.hypot((piece.x-.5)/.355,(piece.y-.5)/.26)-.76)*3.5)
      const held=1-shoulder*.17*(1-limit(water[k]*4))
      // Worn pockets flatten first. Supported lobes trail behind, with
      // no sudden loss of height at the two ends of the transition.
      const phase=limit(finish+finish*(1-finish)*(.9*piece.wear+.38*piece.flatten-.34*support))
      const remaining=1-phase*phase*(3-2*phase)
      const lift=rise*(piece.core?.73:1)*(1-piece.wear)*(1-.44*piece.flatten+.39*piece.pile)*remaining*support*held
      // Settle a dragged pocket back into the bed on release.
      if(lift>.02)stamp(piece,lift*(.49+.51*Math.exp(-piece.age/610)))
      piece.lift=lift
    }
    // Keep the volume connected to its opening. Fade out across a
    // narrow wet margin before computing the slope and the rivulet.
    for(let i=0;i<pixels.length;i++){
      if(!pixels[i])continue
      const lip=limit((tear.pixels[i]-79)/64)
      pixels[i]*=lip*lip*(3-2*lip)
    }
    for(const piece of pieces){
      if(!piece.bleed||piece.wear>=1||!piece.lift)continue
      const k=contactIndex(piece.x,piece.y)
      trickle(piece,dt,piece.lift,water[k],vx[k],vy[k])
    }
    for(let i=0;i<pixels.length;i++)surface[2*i]=pixels[i]
  }
  return {pixels,surface,reset,step}
}

;
// Rebuild two independent projections from the current bodies. Neither pass
// samples its target, so there is no previous-frame copy or GPU readback.
function kiwiBrush(gl,seeds,shadow,span,size,grains,revision){
  const program=gl.createProgram(),vao=gl.createVertexArray(),buffer=gl.createBuffer()
  const targets=[]
  function dispose(){
    for(const fb of targets)gl.deleteFramebuffer(fb)
    gl.deleteVertexArray(vao)
    gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
  }
  function attach(type,source){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  function target(texture){
    const fb=gl.createFramebuffer()
    if(!fb)return null
    targets.push(fb)
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
    const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    return complete?fb:null
  }
  if(!program||!vao||!buffer){dispose();return null}
  // Check targets before linking. A failed target must never leave
  // the driver polling a just-deleted, asynchronously linked program.
  const pips=target(seeds),rind=target(shadow)
  if(!pips||!rind){dispose();return null}
  attach(gl.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec2 position;
    layout(location=1) in vec3 imprint;
    out vec3 brush;
    void main(){
      gl_Position=vec4(position*2.-1.,0.,1.);
      brush=imprint;
    }`)
  attach(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec3 brush;
    out vec4 frag;
    void main(){
      float u=brush.x,v=brush.y;
      float d=u*u+v*v*(1.+.36*u);
      float amount=brush.z*clamp((1.-d)*2.9,0.,1.);
      frag=vec4(floor(amount*255.)/255.);
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    dispose()
    return null
  }
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.enableVertexAttribArray(0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,20,0)
  gl.vertexAttribPointer(1,3,gl.FLOAT,false,20,8)
  gl.bindVertexArray(null)
  gl.bindBuffer(gl.ARRAY_BUFFER,null)

  let data=new Float32Array(8192),count=0,last=-1
  function vertex(x,y,u,v,a){
    if(count+5>data.length){
      const next=new Float32Array(data.length*2)
      next.set(data)
      data=next
    }
    data[count++]=x;data[count++]=y
    data[count++]=u;data[count++]=v;data[count++]=a
  }
  const quad=[-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]
  function stamp(x,y,r,angle,alpha,width){
    const c=Math.cos(angle),s=Math.sin(angle)
    for(let i=0;i<quad.length;i+=2){
      // Snap only the quad bounds to pixel edges. Subpixel rasterizer
      // quantization must not move the small seed inside its quad.
      const px=(quad[i]<0?Math.floor((x-r)*width):Math.ceil((x+r)*width))/width
      const py=(quad[i+1]<0?Math.floor((y-r)*width):Math.ceil((y+r)*width))/width
      const dx=(px-x)/r,dy=(py-y)/r
      vertex(px,py,c*dx+s*dy,(c*dy-s*dx)/.57,alpha)
    }
  }
  function flush(fb,width){
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
    gl.viewport(0,0,width,width)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if(!count)return
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,count),gl.STREAM_DRAW)
    gl.drawArrays(gl.TRIANGLES,0,count/5)
    count=0
  }
  function draw(main,dirty,flakes,crumbs,finish){
    if(last===revision()&&!dirty)return
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.disable(gl.DITHER)
    gl.blendEquation(gl.MAX)
    if(last!==revision()){
      for(const g of grains)stamp(g.x,g.y,g.radius,g.angle,1-g.cover,size)
      flush(pips,size)
      last=revision()
    }
    if(dirty){
      // The rind only samples the overhanging shadow. Approximate the
      // two superimposed fills, not the invisible porcelain highlights.
      for(const {shadow:points,opacity} of flakes){
        if(!points)continue
        const alpha=1-(1-opacity)**2
        for(let j=2;j<points.length;j++){
          vertex(points[0][0]/span,points[0][1]/span,0,0,alpha)
          vertex(points[j-1][0]/span,points[j-1][1]/span,0,0,alpha)
          vertex(points[j][0]/span,points[j][1]/span,0,0,alpha)
        }
      }
      for(const g of crumbs)stamp(g.x,g.y,g.r*(.53+.47*g.life)/span,g.a,limit(g.life*1.47)*(1-finish),span)
      flush(rind,span)
    }
    gl.blendEquation(gl.FUNC_ADD)
    gl.enable(gl.DITHER)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER,null)
    gl.useProgram(main)
  }
  return {dispose,draw}
}

;
// The seeds are solid bodies carried by the pulp. Project their silhouettes
// into one channel so a strong shear cannot stretch a pip into a black line.
function kiwiSeeds(playStem,onPart) {
  const size=512, mask=new Uint8Array(size*size), grains=[]
  const tear=kiwiTear(size),stem=kiwiStem(playStem),pose=new Float32Array(24)
  const wrap=moltenWrap(kiwiModes)
  const outside=kiwiRunoff()
  const peel=kiwiPeel(size,outside,tear),pulp=kiwiPulp(size,outside,tear)
  // Draw once per valid contact. Store the skew on the pad so a second
  // finger, a film switch or a frame-rate change cannot re-roll it.
  const patterns={
    skin:kiwiDraw([.16,1.21,2.62,3.36,4.27,5.63]),
    film:kiwiDraw([.33,1.14,2.19,3.88,5.22]),
    liquid:kiwiDraw([.46,1.39,2.86,3.75,4.65,5.61]),
    fold:kiwiDraw([.30,1.23,2.48,3.71,4.52,5.76]),
    filling:kiwiDraw([.19,1.29,2.51,3.77,5.02])
  }
  const impressions=[],packed=new Float32Array(20)
  function contact(f,zone,wet,sealed){
    const angle=patterns[zone]()
    const weight=(sealed?.84:1)*(zone==='liquid'?.56+.57*wet:zone==='skin'?1:.76)
    f.imprint={angle,weight,zone}
    if(impressions.length===5)impressions.splice(Math.max(0,impressions.findIndex(i=>i.lift!=null)),1)
    impressions.push({f,angle,weight})
  }
  function pads(hands,now){
    packed.fill(0)
    let k=0
    for(let j=impressions.length-1;j>=0;j--){
      const pad=impressions[j],{f,angle,weight}=pad
      if(pad.lift==null&&![...hands.values()].includes(f))pad.lift=now
      const release=pad.lift==null?1:Math.exp(-(now-pad.lift)/72)
      if(release<.01){impressions.splice(j,1);continue}
      const amount=weight*release*limit((now-f.start+12)/65)
      packed[k++]=f.x;packed[k++]=f.y
      packed[k++]=Math.cos(angle)*amount;packed[k++]=Math.sin(angle)*amount
    }
    return packed
  }
  // Keep the reference raster lazy for fallback renderers and diagnostics.
  let revision=0,rasterRevision=-1
  function raster(){
    if(revision!==rasterRevision){
      mask.fill(0)
      for(const g of grains)stamp(g)
      rasterRevision=revision
    }
    return mask
  }
  function stamp({x,y,radius,angle,cover}) {
    const c=Math.cos(angle),s=Math.sin(angle)
    const cx=x*size,cy=y*size,r=radius*size
    for(let j=Math.floor(cy-r);j<=cy+r;j++)for(let i=Math.floor(cx-r);i<=cx+r;i++){
      const dx=i+.5-cx,dy=j+.5-cy
      const u=(c*dx+s*dy)/r,v=(c*dy-s*dx)/(.57*r)
      const d=u*u+v*v*(1+.36*u)
      if(d<1){
        const k=i+j*size
        mask[k]=Math.max(mask[k],255*(1-cover)*Math.min(1,(1-d)*2.9))
      }
    }
  }
  function reset(){
    revision++
    tear.reset();stem.reset();outside.reset();peel.reset();pulp.reset();impressions.length=0
    grains.length=0
    let state=4189
    const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
    for(let i=0;i<39;i++){
      const a=(i+.57+.33*rand())*2*Math.PI/39
      const length=.089+.023*rand()
      for(let j=0,n=rand()<.49?1:2;j<n;j++){
        const dist=length+j*(.018+.007*rand())
        const u=1.43*dist*Math.cos(a),v=.75*dist*Math.sin(a)
        const grain={
          x:.506+.88233*u+.47063*v, y:.48-.47063*u+.88233*v,
          angle:a-.49+.68*(rand()-.5), radius:.0082+.0045*rand(),
          slip:.35+.52*rand(), loose:(i+3*j)%7===1, cover:.18*rand()
        }
        grains.push(grain)
      }
    }
  }
  function step(dt,hands,fields){
    const {mass,worked,vx,vy,water,contactIndex}=fields
    fields={...fields,wrap}
    const attached=!stem.parted
    stem.step(dt,hands,fields,tear,outside)
    if(attached&&stem.parted&&!fields.finish)onPart?.()
    if(wrap.squeeze||wrap.release)outside.foldIn(wrap,dt)
    if(hands.size&&[...hands.values()].some(f=>f.heldPiece))hands=new Map([...hands].filter(([,f])=>!f.heldPiece))
    const previous=tear.outlet
    tear.step(dt,hands,fields)
    const o=tear.outlet
    peel.step(dt,hands,fields,tear.level);pulp.step(dt,hands,fields)
    let moved=false
    for(let j=grains.length-1;j>=0;j--){
      const g=grains[j]
      if((wrap.squeeze||wrap.release)&&tear.level>.33&&wrap.guide(g,g.radius))moved=true
      const k=contactIndex(g.x,g.y)
      let x=g.x,y=g.y,spin=0
      if(o?.fresh&&o!==previous){
        const u=x-o.x,v=y-o.y
        const slip=limit(1-(u*u+v*v)/.039)*g.slip
        x+=slip*(.21*u+.031*Math.cos(o.a)+.021*Math.sin(4*g.angle+g.slip*9))
        y+=slip*(.21*v+.031*Math.sin(o.a)+.022*Math.cos(5*g.angle+g.slip*7))
        spin=slip*.45*o.side
      }
      for(const f of hands.values()){
        if(!f.gripped)continue
        const dx=g.x-f.x,dy=g.y-f.y
        const slip=(g.loose?1.21:g.slip)*(.44+.77*tear.at(g.x,g.y))
        // Deep pips slip under the pad instead of all riding its leading edge.
        const coupling=g.loose?1:.14+.86*limit((g.slip-.44)*2.6)
        const load=Math.max(0,1-(dx*dx+dy*dy)/(g.loose?.062:.041))**2*slip*coupling
        x+=load*f.mx
        y+=load*f.my
        spin+=load*(f.my*dx-f.mx*dy)*246
      }
      // Fresh liquid nudges exposed seeds. Retain each grain at the last
      // supported position when the finger slides beyond the pulp.
      const drift=Math.min(.19,water[k])*dt*(g.loose?.011:.0031)*g.slip
      x+=drift*vx[k]
      y+=drift*vy[k]
      if(Math.abs(x-g.x)+Math.abs(y-g.y)<.000005)continue
      if(!fields.sealed&&Math.hypot(x-.5,y-.5)>.278&&(g.loose||outside.sample(x,y))){
        outside.attach('seed',x,y,g.radius,g.angle+spin)
        grains.splice(j,1);moved=true
        continue
      }
      if(fields.sealed&&(x<.11||x>.89||y<.15||y>.85))continue
      const next=contactIndex(x,y)
      if(mass[next]<.046&&(!g.loose||water[next]<.046))continue
      g.x=x;g.y=y;g.angle+=spin
      g.cover=Math.max(g.cover,Math.min(1,worked[k]*.34)*g.slip)
      moved=true
    }
    if(moved)revision++
  }
  function projection(){tear.pack(pose);stem.pack(pose);return pose}
  function createBrush(gl,seeds,shadow,span){
    return kiwiBrush(gl,seeds,shadow,span,size,grains,()=>revision)
  }
  return {size,get mask(){return raster()},createBrush,tear,wrap,pose,projection,stem,grip:stem.grip,rebag:stem.rebag,reset,step,contact,pads,outside,relief:peel.pixels,pulp:pulp.pixels,pulpSurface:pulp.surface,hit:(x,y)=>stem.hit(x,y)||peel.hit(x,y)}
}

;
LabPlayer.register('kiwi', async options => {
  options.packs?.install(bank)
  const playStem=prepareKiwiAudio(LIVE_STEMS, FOLEY_TAKES, options.mix)
  const detached='沿裂口挤出果肉，推揉成浆'
  const inclusions=kiwiSeeds(playStem,()=>options.tip(detached))
  return createEgg({
    ...options, film:filmSrc, clay:await kiwiAtlas(), profiles:kiwiModes,
    stereoPosition:x=>limit(x), inclusions, shape:kiwiShape, shading:kiwiShading,
    labels:{closed:'按住果皮，捏爆猕猴桃', get open(){return inclusions.stem.parted?detached:'向外拉左下方的果蒂，或沿裂口继续挤压'}}
  })
})
