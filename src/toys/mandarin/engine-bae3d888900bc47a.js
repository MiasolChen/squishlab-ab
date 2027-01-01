const LIVE_STEMS=[],FOLEY_TAKES=webSounds.rub
;
const [filmSrc,claySrc]=["assets/46e55a545467480c.webp"]
;
const mandarinModes = {
  wrapped: {
    physics:{sealed:true, minX:.077, maxX:.923, minY:.136, maxY:.864, drag:1.8},
    visual:{film:true, haze:.045}, audio:{film:true, treble:-4.5}
  },
  bare: {
    physics:{sealed:false, drag:1.1},
    visual:{film:false, haze:0}, audio:{film:false, treble:1}
  }
}
if (typeof module !== 'undefined') module.exports = mandarinModes

;
// Nine individual segments. The seams curve away from the navel and meet
// the outside of the fruit at the measured notches in the sugar coating.
const Mandarin = (() => {
  const clamp = (v,lo=0,hi=1) => Math.min(hi,Math.max(lo,v))
  const {sin,cos,sqrt,hypot,atan2,PI} = Math
  const scale = .00155, cx=359, cy=247
  const map = (x,y) => ({x:.5+(x-cx)*scale, y:.5+(y-cy)*scale})
  const navel = map(384,216)
  // End of seam, halfway point, then two control points for the outer arc.
  const seams = [
    [570,245, 500,220, 568,289,566,368],
    [491,397, 462,305, 463,441,434,448],
    [400,444, 423,327, 356,468,280,450],
    [250,408, 307,305, 207,399,189,374],
    [183,342, 258,253, 131,291,143,216],
    [181,153, 286,112, 219,75,243,68],
    [306,62, 368,117, 353,25,400,40],
    [435,76, 411,119, 493,74,536,132],
    [549,169, 473,139, 565,198,566,222]
  ]
  function point(i,t,r) {
    const [ax,ay,mx,my,bx,by,dx,dy]=seams[i]
    const [ex,ey,nx,ny]=seams[(i+1)%seams.length]
    const s=1-t, k=4*r*(1-r)
    function axis(o,a,b,d,e,m,n) {
      const end=s*s*s*a+3*s*s*t*b+3*s*t*t*d+t*t*t*e
      return o+(end-o)*r+k*(s*(m-(o+a)*.5)+t*(n-(o+e)*.5))
    }
    return map(axis(384,ax,bx,dx,ex,mx,nx),axis(216,ay,by,dy,ey,my,ny))
  }
  function section(_,i) {
    const rim=[], mid=point(i,.5,.69)
    for(let j=0;j<=12;j++)rim.push(point(i,0,j/12))
    for(let j=1;j<=16;j++)rim.push(point(i,j/16,1))
    for(let j=11;j>0;j--)rim.push(point(i,1,j/12))
    return {i,rim,mid,angle:atan2(mid.y-.5,mid.x-.5),broken:false,mash:0,reserve:10,shearX:0,shearY:0}
  }
  function inside({rim},x,y) {
    let hit=false
    for(let a=rim.at(-1),i=0;i<rim.length;i++){
      const b=rim[i]
      if((a.y>y)!==(b.y>y) && x < a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y))hit=!hit
      a=b
    }
    return hit
  }

  function create(initial,send=()=>{},random=Math.random) {
    const parts=seams.map(section), fingers=new Map(), bodies=[], chips=[]
    let bounds=initial, splashDelay=0, edgeDelay=0, awake=0
    const jitter = ()=>random()-.5
    const wake = (time=.52)=>{awake=Math.max(awake,time)}
    const dist = (p,x,y)=>hypot(p.x-x,p.y-y)

    // Same face, rotation and height projection as the curved sugar in flakes.
    // Outside the face allow a fingertip margin, narrower above an intact wedge.
    function pickChip(x,y,margin) {
      let best, score=Infinity
      for(let i=chips.length-1;i>=0;i--){
        const p=chips[i]
        if(p.mash>=.96)continue
        const r=p.radius*(1-.65*p.mash)
        const dx=x-p.x,dy=y-p.y+.68*p.z
        if(Math.abs(dx)>1.3*r+margin||Math.abs(dy)>1.3*r+margin)continue
        const c=cos(p.angle),a=sin(p.angle)
        const u=(c*dx+a*dy)/r, v=((c*dy-a*dx)/r+.23*u*u)/(.65+.25*sin(p.seed*30+p.z*35))
        const edge=Math.max(-u-.71,.59*u+v-.61,-v+.25*u-.63,u-.90,-v-.68*u-.89,.78*u-v-.92)
        const gap=Math.max(0,(edge-.025)*r)
        const tolerance=margin*(p.level===2 ? .57 : 1)
        if(gap>tolerance&&hypot(dx,dy)>tolerance)continue
        const cost=hypot(dx,dy)+gap*.6+(gap>0 ? .008 : 0)
        if(cost<score){best=p;score=cost}
      }
      return best
    }
    function hit(x,y,pick=true) {
      const whole=parts.find(s=>inside(s,x,y))
      const chip=pick&&pickChip(x,y,whole&&!whole.broken ? .007 : .026)
      if(chip)return {surface:'chip',part:chip.part,plate:chip}
      if(whole&&!whole.broken)return {surface:'shell',part:whole}
      let nearest=Infinity, part, wet=false
      for(const p of bodies){
        const d=dist(p,x,y)/p.radius
        if(d>1.13)continue
        if(p.kind==='juice')wet=true
        else if(d<nearest){nearest=d;part=p.part}
      }
      if(part||whole)return {surface:'pulp',part:part||whole}
      if(wet)return {surface:'juice'}
      if(bounds.sealed&&x>=bounds.minX-.04&&x<=bounds.maxX+.04&&y>=bounds.minY-.032&&y<=bounds.maxY+.032)return {surface:'film'}
    }
    function event(type,f,power,surface=f.surface,distance=0) {
      send({type,id:f.id,x:f.x,y:f.y,surface,power:clamp(power),mash:f.part?.mash||0,distance})
    }
    let film=initial.sealed?1:0,from=film,elapsed=0,duration=0
    let packing=0
    // Project only the part outside each weld. Integrating the remaining
    // distance also allows a live drag or a reversal to start anywhere.
    function gather(p,seed){
      for(const [axis,lo,hi,v] of axes){
        const low=bounds[lo]+p.radius,high=bounds[hi]-p.radius
        const gap=p[axis]-clamp(p[axis],low,high)
        if(!gap)continue
        const delta=gap*packing
        p[axis]-=delta
        if(p[v]*gap>0)p[v]*=1-packing
        if(p.kind){
          // Unequal depths and sideways slip leave overlapping layers.
          const slip=Math.sign(gap)*Math.min(Math.abs(delta),.013)
          p[axis]-=slip*(.06+.28*seed)
          p[axis==='x'?'y':'x']+=Math.abs(slip)*(seed-.5)*.41
          if(p.kind==='chip')p.angle+=slip*(seed-.5)*9
        }
      }
    }
    function advanceFilm(dt){
      packing=0
      if(!duration)return
      const old=film
      elapsed+=dt
      const t=clamp(elapsed/duration)
      film=from+(Number(bounds.sealed)-from)*t*t*(3-2*t)
      if(bounds.sealed)packing=clamp((film-old)/Math.max(1e-9,1-old))
      if(t>=1){duration=0;film=Number(bounds.sealed)}
    }
    function confine(p) {
      if(!bounds.sealed||duration)return
      const size=p.radius
      for(const [axis,lo,hi,v] of axes) {
        const a=bounds[lo]+size,b=bounds[hi]-size
        if(p[axis]>=a&&p[axis]<=b)continue
        const sign=p[axis]<a?-1:1
        p[axis]=sign===1?b:a
        if(!packing&&sign*p[v]>.32&&edgeDelay<=0){
          event('edge',p,Math.abs(p[v])*.6,'film')
          edgeDelay=.21
        }
        if(sign*p[v]>0)p[v]*=-.15
        if(p.kind==='juice')p.vz=Math.min(0,p.vz)
      }
    }
    const axes=[['x','minX','maxX','vx'],['y','minY','maxY','vy']]
    function setBoundary(next) {
      if(bounds===next)return
      bounds=next
      from=film
      elapsed=0
      duration=from===Number(next.sealed) ? 0 : next.sealed ? .24+.37*(1-from) : .18+.39*from
      if(!bounds.sealed)for(const p of bodies.concat(chips)){
        if(p.kind==='juice'){
          // Liquid accumulated at a seal is free to spread once it lifts.
          if(Math.abs(p.y-.5)>.32)p.vy+=film*Math.sign(p.y-.5)*(.17+p.seed*.23)
          if(Math.abs(p.x-.5)>.38)p.vx+=film*Math.sign(p.x-.5)*(.17+p.seed*.23)
        }
      }
      wake(.95)
    }
    function launch(part,kind,from,angle,speed,radius,lift) {
      const p={part,kind,footprint:1,x:from.x,y:from.y,z:.001,vx:cos(angle)*speed,vy:sin(angle)*speed,
        vz:lift,radius,spin:jitter()*9,angle:angle+jitter()*.7,seed:random(),mash:0}
      if(kind==='chip'){p.level=0;p.stress=0;p.age=0}
      confine(p)
      ;(kind==='chip'?chips:bodies).push(p)
      return p
    }
    function burst(f) {
      const s=f.part
      if(!s||s.broken)return
      s.broken=true
      const power=.72+.28*clamp(f.speed/2)
      const a=s.angle, n=s.i
      // The whole wedge becomes pulp, juice and sugar in the same step.
      // Use a stratified distribution so the torn center stays connected.
      for(let i=0;i<36;i++){
        const t=(i%6+.18+random()*.64)/6
        const r=(Math.floor(i/6)+.36+random()*.4)/6
        const origin=point(n,t,r)
        const p=launch(s,'pulp',origin,a+(t-.5)*1.6+jitter()*.65,
          (.048+.46*random())*power*r,.044+random()*.014,random()*.14*r)
        // Fibres retain the lower layer. Adjacent loose sacs can be pushed free.
        if(i%2===0)p.root=origin
      }
      // A narrow pressurised stream stretches into beads. Its head moves
      // fastest, while the tail remains against the wet torn edge.
      const outlet=point(n,.54,.78)
      const direction=a+jitter()*.54
      for(let j=0;j<10;j++){
        const r=j/9
        const stream=launch(s,'juice',outlet,direction+r*.08,(.44+1.48*r)*power,
          .024-.008*r,.36+.68*r)
        stream.jet=true
      }
      for(let j=0;j<30;j++){
        const spray=j<8, angle=a+jitter()*(spray?1.5:.72)
        const origin=point(n,.5+jitter()*.52,.46+random()*.31)
        const p=launch(s,'juice',origin,angle,(spray?1.42+random()*1.64:.48+random()*.79)*power,
          spray? .005+random()*.009:.022+random()*.021,spray? .48+random()*.65:.12+random()*.43)
        if(j>=25)p.root=point(n,(j-25)/4,.87)
      }
      for(let j=0;j<9;j++){
        // Three broad faces land apart. The rest are thinner flakes and grains.
        const sector=j<3?[0,2,1][j]:j%3
        const t=(sector+.16+.68*random())/3
        const origin=point(n,t,(j===2 ? .74 : .29)+random()*(j===2 ? .19 : .42))
        const direction=a+(t-.5)*2.9+jitter()*(j<3 ? .48 : 1.65)
        const radius=j<3 ? .056+random()*.018 : j<6 ? .031+random()*.011 : .016+random()*.009
        const p=launch(s,'chip',origin,direction,.19+random()*.43,radius,.25+random()*.88)
        p.level=Math.floor(j/3)
      }
      f.surface='pulp'
      event('burst',f,power)
      wake(1.22)
    }
    // Each fracture spends one plate. Allocate its original sugar area
    // across the new faces. One stays at the pressure point for the next tap.
    function fracture(p,f) {
      const index=chips.indexOf(p)
      if(index<0||p.mash>=.96)return
      const r=p.radius,level=p.level
      p.stress=0
      if(level===2){
        // The last few grains compact together. No fresh plates or juice.
        for(const q of chips){
          if(q.level!==2||q.mash>=.96||dist(q,p.x,p.y)>.047)continue
          const a=q.angle+jitter()*2
          q.mash=clamp(q.mash+.64+random()*.19)
          q.vx+=.093*cos(a);q.vy+=.093*sin(a)
          q.spin+=jitter()*14
        }
      }else{
        chips.splice(index,1)
        const count=level===0||r>.039&&random()>.53?3:2
        const axis=p.angle+1.34*jitter()
        const weights=Array.from({length:count},(_,i)=>i===0?1.15:.56+random()*.53)
        const area=r*r/weights.reduce((a,b)=>a+b)
        for(let i=0;i<count;i++){
          const a=axis+(i-1)*PI+jitter()*.64
          const size=sqrt(area*weights[i])
          const kick=i===0 ? .028 : (.22+random()*.18)*(level===0?1:.78)
          const shift=i===0?0:size*.46
          const origin={x:p.x+cos(a)*shift,y:p.y+sin(a)*shift}
          const q=launch(p.part,'chip',origin,a,kick,size,i===0 ? .10 : .23+random()*.26)
          q.level=level+1
          q.angle=p.angle+(i===0 ? .42 : .88*i)+jitter()*.81
          q.spin+=jitter()*24
        }
      }
      send({type:'crack',surface:'chip',id:f.id,x:p.x,y:p.y,level,
        power:clamp(.22+9*r+.10*clamp(f.speed)),mash:p.mash})
      wake(.68)
    }
    function strike(f) {
      if(f.spent)return
      f.spent=true
      fracture(f.plate,f)
    }
    // After the glass is gone, a short press still expresses the nearby
    // juice sacs. Taps and rubbing draw on the same finite reserve.
    function squeeze(f) {
      f.spent=true
      const s=f.part
      if(!s?.broken)return
      let closest,near=.092
      for(const p of bodies){
        if(p.kind!=='pulp'||p.part!==s)continue
        const dx=p.x-f.x,dy=p.y-f.y,d=hypot(dx,dy)
        if(d>.105)continue
        if(d<near){closest=p;near=d}
        const k=1-d/.105
        p.mash=clamp(p.mash+k*.32)
        p.vx+=dx*k*10; p.vy+=dy*k*10
        p.spin+=k*jitter()*7
      }
      if(!closest)return
      s.mash=clamp(s.mash+.045)
      if(s.reserve>0){
        s.reserve--
        const a=s.angle+jitter()*2.7
        launch(s,'juice',closest,a,.53+random()*.22,.027+random()*.006,.18)
      }
      wake(.62)
    }
    function down(id,x,y) {
      const h=hit(x,y)
      if(!h||fingers.has(id))return false
      const f={...h,x,y,tx:x,ty:y,id,age:0,load:0,speed:0,pressure:0,travel:0}
      f.start=h.surface
      f.nextCrack=.042
      f.spent=false
      fingers.set(id,f)
      event('touch',f,.48)
      wake()
      return true
    }
    function move(id,x,y) {
      const f=fingers.get(id)
      if(f){f.tx=x; f.ty=y; wake()}
    }
    function up(id,interrupted=false) {
      const f=fingers.get(id)
      if(!f)return
      if(!interrupted){
        if(f.plate)strike(f)
        else if(!f.spent&&f.travel<.02){
          if(f.start==='shell'&&f.surface==='shell'&&f.age<.095)burst(f)
          else if(f.start==='pulp'&&f.surface==='pulp')squeeze(f)
        }
        event('release',f,.27+.28*f.pressure)
      }else event('cancel',f,0)
      if(f.plate)f.plate.stress=0
      fingers.delete(id)
      wake()
    }
    function cancel(){
      for(const p of chips)p.stress=0
      fingers.clear();wake()
    }
    function press(f,dt) {
      const dx=f.tx-f.x,dy=f.ty-f.y,d=hypot(dx,dy)
      f.speed=d/dt
      f.age+=dt
      f.pressure=clamp(f.age*9)
      // Capture the visible fragment through the entire press. The children
      // are new objects, so two fingers cannot spend the same piece twice.
      if(f.plate){
        const slip=f.plate.level===2 ? .010 : .024
        if(!f.spent){
          f.plate.stress=clamp(f.age/.068)
          if(f.age>=.068||d>slip)strike(f)
        }
        if(d<=slip)return
        if(f.plate.level===2)f.grain=f.plate
        f.plate=null
      }
      if(!d&&f.surface==='chip')return
      if(f.start==='pulp'&&f.age>=.068&&f.travel+d<.024&&!f.spent)squeeze(f)
      const prev=f.travel
      f.travel+=d
      // Walk a fast pointer through the same contour used by slower strokes.
      const steps=Math.max(1,Math.ceil(Math.min(d,2)/.026))
      for(let i=0;i<steps;i++){
        f.x+=dx/steps; f.y+=dy/steps
        const travel=prev+d*(i+1)/steps
        let h=hit(f.x,f.y,false)
        if(d){
          // On the bare tabletop a loose grain may be the only thing touching
          // the finger. Keep pushing it until it leaves the fingertip.
          if(f.grain&&(f.grain.mash>=.96||dist(f.grain,f.x,f.y)>.052))f.grain=null
          const p=pickChip(f.x,f.y,.012)||f.grain
          if(p){
            const breaking=travel>=f.nextCrack&&p.age>.145&&p.level<2
            if(breaking){
              fracture(p,f)
              f.nextCrack=travel+.062
            }else if(p.level===2)f.grain=p
            if(breaking||!h||h.surface==='shell'||h.surface==='film')h={surface:'chip',part:p.part}
          }
        }
        if(f.surface!==h?.surface||f.part!==h?.part)f.load=0
        f.surface=h?.surface; f.part=h?.part
        if(f.surface==='shell'){
          f.load+=(dt+d*2.3)/steps
          if(f.load>=.094){burst(f);f.spent=true;f.nextCrack=travel+.055}
        }
        if(!h||(!d&&f.age>.125))continue
        const amount=Math.min(.036,d/steps),push=amount?amount*.96:dt*.16
        if(f.surface==='pulp'&&amount){
          const s=f.part
          s.shearX=clamp(s.shearX+.18*dx/steps,-.035,.035)
          s.shearY=clamp(s.shearY+.18*dy/steps,-.035,.035)
        }
        for(const p of bodies.concat(chips)){
          const rx=p.x-f.x,ry=p.y-f.y,dist=hypot(rx,ry)
          if(dist>.132)continue
          const k=(1-dist/.132)**2
          const mud=p.kind==='pulp',wet=p.kind==='juice'
          if(p.kind==='chip'&&((p.age<.13&&p!==f.grain)||p.stress>0))continue
          const carried=p===f.grain
          const radial=carried ? .13 : mud ? .34 : 1
          const drag=carried ? 1.37 : wet ? .22 : .74
          const force=push*k*(wet?30:13)
          p.vx+=force*(radial*rx/(dist+.002)+drag*dx/(d+.0001))
          p.vy+=force*(radial*ry/(dist+.002)+drag*dy/(d+.0001))
          if(mud||(p.kind==='chip'&&p.level===2)){
            p.mash=clamp(p.mash+k*amount*(mud?5.3:10))
            if(mud){
              const s=p.part
              s.mash=clamp(s.mash+k*amount*.20)
              if(s.reserve>0&&s.mash*10>=11-s.reserve){
                s.reserve--
                launch(s,'juice',p,atan2(ry,rx),.48,.032,.09)
              }
            }
          }
        }
      }
      if(f.surface&&d>.00008)event('rub',f,.18+.56*Math.min(1,f.speed/1.7),f.surface,f.travel-prev)
    }
    // Local pressure relaxation on the tabletop. Juice spreads more easily
    // than the interlocking pulp. Airborne drops only couple on landing.
    // Hash a moving neighbourhood without clamping to the former bag box.
    const cells=new Map()
    const adjacent=[-65537,-65536,-65535,-1,0,1,65535,65536,65537]
    function relax(dt){
      cells.clear()
      for(const p of bodies){
        if(p.z>.007)continue
        const cell=Math.floor(p.x*18)+65536*Math.floor(p.y*18)
        for(const off of adjacent){
          const neighbours=cells.get(cell+off)
          if(!neighbours)continue
          for(const q of neighbours){
            const dx=p.x-q.x,dy=p.y-q.y,d2=dx*dx+dy*dy
            const gap=(p.radius+q.radius)*(p.kind!==q.kind? .085:p.kind==='pulp'? .326:.31)
            if(d2>=gap*gap)continue
            const d=sqrt(d2)+1e-6, k=(gap-d)*dt*105/d
            p.vx+=dx*k;p.vy+=dy*k;q.vx-=dx*k;q.vy-=dy*k
          }
        }
        if(!cells.has(cell))cells.set(cell,[])
        cells.get(cell).push(p)
      }
    }
    function step(dt) {
      if(awake<=0&&!fingers.size)return false
      advanceFilm(dt)
      awake-=dt;edgeDelay-=dt;splashDelay-=dt
      for(const f of fingers.values())press(f,dt)
      if(awake<=0)return false
      relax(dt)
      for(const p of bodies.concat(chips)){
        const wet=p.kind==='juice', chip=p.kind==='chip'
        if(chip)p.age+=dt
        p.z+=p.vz*dt
        p.vz-=dt*9.4
        if(bounds.sealed && p.z>.019){p.z+=(.019-p.z)*(duration?packing:1);p.vz=-.08}
        if(p.z<=0){
          if(wet&&p.vz<-.62&&splashDelay<=0){
            event('splash',p,-p.vz*.68,'juice')
            splashDelay=.085
          }
          p.z=p.vz=0
        }
        // Larger juice drops wet the surface and flatten after landing.
        // Their mass is fixed. Fine spray beads keep their rounded meniscus.
        if(wet&&p.z===0){
          const limit=p.jet?1.82:1.57
          const spread=clamp((p.radius-.012)/.007)
          const target=1+(limit-1)*spread
          const growth=Math.min(target-p.footprint,dt*2.45)
          const base=p.radius/p.footprint
          p.footprint+=growth
          p.radius=base*p.footprint
        }
        if(p.root){
          // Soft ties relax around the displaced, permanently kneaded pulp.
          p.vx+=(p.root.x+p.part.shearX-p.x)*dt*(wet?57:128)
          p.vy+=(p.root.y+p.part.shearY-p.y)*dt*(wet?57:128)
        }
        if(p.jet&&p.z>.001)p.angle=atan2(p.vy,p.vx)
        const drag=p.z>0?1.6:wet?5.1+bounds.drag:chip?10:12-p.mash*3
        const k=Math.exp(-dt*drag)
        p.vx=clamp(p.vx*k,-3,3);p.vy=clamp(p.vy*k,-3,3)
        p.x+=p.vx*dt;p.y+=p.vy*dt
        if(!p.jet)p.angle+=dt*(p.spin+(p.vx-p.vy)*2)
        p.spin*=k
        if(packing)gather(p,p.seed)
        confine(p)
      }
      return true
    }
    function reset(){
      bodies.length=chips.length=0
      fingers.clear()
      for(const s of parts){s.broken=false;s.mash=s.shearX=s.shearY=0;s.reserve=10}
      film=Number(bounds.sealed)
      packing=duration=awake=splashDelay=edgeDelay=0
    }
    return {parts,fingers,bodies,chips,down,move,up,cancel,step,reset,hit,setBoundary,
      get film(){return film},get active(){return awake>0}}
  }
  return {create,point,navel,scale,cx,cy}
})()
if (typeof module !== 'undefined') module.exports=Mandarin

;
// Mono 48 kHz takes from assets/foley.js. Keep sample history and sound
// variation local so a muted replay has exactly the same fruit physics.
function createMandarinAudio() {
  let ctx, tone, master, muted = false, disposed = false
  let profile = {film:false, treble:0}
  const hands = new Map(), voices = new Set(), bank = new Map()
  const packed = typeof FOLEY_TAKES === 'function' ? FOLEY_TAKES({}) : null
  let seed = 73129, filmSeed = 6891
  function rand(film = false) {
    const state = (Math.imul(film ? filmSeed : seed, 1664525) + 1013904223) >>> 0
    if (film) filmSeed = state
    else seed = state
    return state / 4294967296
  }
  const clamp = n => Math.max(0, Math.min(1, n))
  // Prepare the output device while WebGL is warming up. Only a user
  // gesture resumes a suspended context. Only a hit schedules a source.
  function prepare(device) {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (disposed || !Audio) return
    if (!ctx) {
      try { ctx = device || new Audio({latencyHint:'interactive'}) } catch { return }
      master = ctx.createGain()
      master.gain.value = muted ? 0 : 1
      const guard = ctx.createWaveShaper()
      // Apply 7 dB after mute. Only soften the peaks of overlapping hits.
      const lift = 10 ** (7 / 20)
      const knee = .65, span = .8 - knee
      guard.curve = Float32Array.from({length:4097}, (_, i) => {
        const x = (i / 2048 - 1) * lift
        if (Math.abs(x) <= knee) return x
        return Math.sign(x) * (knee + span * Math.tanh((Math.abs(x) - knee) / span))
      })
      master.connect(guard).connect(ctx.destination)
      tone = ctx.createBiquadFilter()
      tone.type = 'highshelf'
      tone.frequency.value = 2850
      tone.gain.value = profile.treble
      tone.connect(master)
      // Preallocate before the player enables input. Fill the tiny synthesized
      // sprays on first use so their random draws stay in the approved order.
      for (const [name, frames] of [['spray',9600],['drop',5500]]) {
        bank.set(name,Array.from({length:5},()=>({
          buffer:ctx.createBuffer(1,frames,48000), pending:true
        })))
      }
      for (const [name, group] of Object.entries(packed || FOLEY_TAKES)) {
        // The queues are private to this toy. Live slots stay in pack order.
        bank.set(name, packed ? [...group] : group.map(decode))
      }
    }
    return {context:ctx,input:tone}
  }
  function unlock() {
    if(muted||disposed)return
    prepare()
    LabPlayer.resumeAudio(ctx)
  }

  // Each little fluid impact excites several short rising resonances. The
  // pressure event makes a fine spray, landing events make a few larger drops.
  function droplets(b,spray) {
    const samples = b.getChannelData(0)
    for (let j=0; j<(spray ? 37 : 6); j++) {
      const freq = (spray ? 1250 : 770) * (1 + 2.2*rand())
      const start = j === 0 ? 0 : Math.floor((b.length-1600)*rand()**1.6)
      const decay = 85 + 200*rand()
      const gain = (spray ? .032 : .066) * (1 - start/b.length)
      for (let i=0; i<1500; i++) {
        const t = i / decay
        const phase = 2*Math.PI*freq/48000*i*(1+.12*t)
        samples[start+i] += gain * Math.min(1,i/18) * Math.exp(-t) *
          (.65*Math.sin(phase) + (rand()-.5))
      }
    }
  }

  function decode(pcm) {
    const raw = atob(pcm)
    const buffer = ctx.createBuffer(1,raw.length/2,48000)
    const data = buffer.getChannelData(0)
    for (let i=0; i<data.length; i++) {
      data[i] = ((raw.charCodeAt(2*i) << 16 | raw.charCodeAt(2*i+1) << 24) >> 16)/32768
    }
    return {buffer}
  }

  function pick(name, film) {
    const queue = bank.get(name)
    const [take] = queue.splice(Math.floor(rand(film)*Math.ceil(queue.length/2)), 1)
    queue.push(take)
    if (take.pending) {
      droplets(take.buffer,name==='spray')
      take.pending=false
    }
    return take.buffer
  }

  function fade(v) {
    const now = ctx.currentTime
    v.envelope.gain.cancelScheduledValues(now)
    v.envelope.gain.setTargetAtTime(0, now, .004)
    v.source.stop(Math.min(v.end,now+.022))
    voices.delete(v)
  }

  let lastBurst, lastSplash, lastEdge, lastFilm, lastChip
  function reset() {
    for (const v of voices) fade(v)
    hands.clear()
    lastBurst = lastSplash = lastEdge = lastFilm = lastChip = -1
  }
  reset()
  function mode(next) {
    profile = next
    if (!ctx) return
    tone.gain.setTargetAtTime(profile.treble, ctx.currentTime, .012)
    if (!profile.film) {
      for (const v of voices) if (v.film) fade(v)
      for (const hand of hands.values()) hand.fold = 0
    }
  }
  function mute(value) {
    muted = value
    if (muted) reset()
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, .005)
  }

  function event({type, x, surface, id, mash = 0, power = .6, distance = 0, level = 0}) {
    if (!ctx || muted || disposed) return
    const now = ctx.currentTime
    const pan = (clamp(x)-.5)*1.32
    const force = .62 + .38*clamp(power)
    const soft = clamp(mash)
    const wet = surface === 'juice' || surface === 'pulp'
    if (type === 'touch' || (type === 'rub' && !hands.has(id))) {
      hands.set(id, {travel:0, fold:0, next:0, accent:0})
    }
    const hand = hands.get(id)
    function play(name, level, speed = 1, delay = 0, spread = 0, stroke = false) {
      const film = name === 'film' || name === 'rustle' || name === 'tension'
      if (film && !profile.film) return
      const source = ctx.createBufferSource(), envelope = ctx.createGain()
      const stereo = ctx.createStereoPanner(), at = now + delay
      source.buffer = pick(name, film)
      source.playbackRate.value = speed * (.92 + rand(film)*.16)
      const center = name==='core' || name==='press' || name==='paste'
      stereo.pan.value = center ? 0 : (pan+spread)*.25
      const gain = level * force / Math.sqrt(Math.max(1, hands.size))
      source.connect(envelope).connect(stereo).connect(film ? master : tone)
      const v = {source, envelope, film, stroke, id, end:Infinity}
      voices.add(v)
      source.onended = () => voices.delete(v)
      if (stroke) {
        // Short overlapping grains follow real motion. Stop driving the
        // material when the finger rests, even if it is still touching.
        const duration = Math.min(.18, source.buffer.duration/source.playbackRate.value)
        const offset = rand(film)*Math.max(0,source.buffer.duration-duration*source.playbackRate.value)
        envelope.gain.value = 0
        envelope.gain.setValueAtTime(0, at)
        envelope.gain.linearRampToValueAtTime(gain, at+.026)
        envelope.gain.setTargetAtTime(0, at+duration*.47, .024)
        source.start(at,offset)
        v.end=at+duration
        source.stop(v.end)
      } else {
        envelope.gain.value = gain
        source.start(at)
      }
    }

    switch (type) {
      case 'touch':
        play('rustle', 3.0)
        if (surface === 'shell') play('give', .47, 1.18)
        if (wet) play(surface === 'juice' ? 'release' : 'fold', .79, 1.2-.24*soft)
        break
      case 'burst': {
        // One rupture drives the brittle attack and wet body on the same
        // clock. Nearby simultaneous segments share the weight of the hit.
        const strength = .54 + .46*clamp((now-lastBurst)/.15)
        lastBurst = now
        play('shell', .67*strength, 1.22)
        play('press', 1.42*strength, 1.16)
        play('core', .53*strength, 1.26)
        play('spray', 1.24*strength, .86, .009, pan*.32)
        play('fold', .85*strength, 1.14, .034, .10)
        play('slide', 1.27*strength, 1.32, .067, .07, true)
        play('grit', .45*strength, 1.33, .024+rand()*.025, -.15)
        play('scatter', .42*strength, 1.34, .047+rand()*.024, .19)
        play('film', 3*strength, 1.08)
        break
      }
      case 'crack': {
        // Dry, diminishing accents from the original bank, without restarting
        // the first impact, wet opening or spray. One attack per broken plate.
        const size = (.56+.44*clamp(power))*(.47+.53*clamp((now-lastChip)/.08))
        lastChip = now
        if (level === 2) {
          play('grit', .89*size, 1.31)
        } else {
          play('split', (level ? 1.08 : 1.28)*size, level ? 1.48 : 1.27)
          play('grit', (level ? .74 : .95)*size, 1.22+rand()*.28, .003, -.12)
          if (!level) play('flakes', .86*size, 1.28, .009, .13)
        }
        break
      }
      case 'cancel':
        hands.delete(id)
        for (const v of voices) if (v.id === id && v.stroke) fade(v)
        break
      case 'splash':
        if (now-lastSplash > .064) {
          lastSplash = now
          play('drop', profile.film ? .84 : 1.21, .87)
        }
        break
      case 'edge':
        if (profile.film && now-lastEdge > .19) {
          lastEdge = now
          play('tension', 2.6, 1.24)
        }
        break
      case 'rub':
        if (distance <= 0) break
        hand.fold += distance
        if (profile.film && hand.fold > .08 && now-lastFilm > .094) {
          play('film', 2.5, 1.06, 0, .11, true)
          hand.fold = 0
          lastFilm = now
        }
        if (!wet) break
        hand.travel += distance
        if (now >= hand.next) {
          play('paste', .99-.49*soft, 1.2-.29*soft, 0, -.1, true)
          if (soft > .12 || surface === 'juice') play('slide', .47+.54*soft, 1.1, 0, .06, true)
          if (surface === 'pulp' && soft < .54) play('grain', .38*(1-soft)**3, 1.18, 0, .17, true)
          hand.next = now+.065+.03*rand()
        }
        if (hand.travel >= .104+.05*soft && now >= hand.accent) {
          play(surface === 'juice' || rand() < soft ? 'release' : 'fold', 1.04, 1.24-.29*soft, 0, .08, true)
          hand.travel = 0
          hand.accent = now+.12+.06*rand()
        }
        break
      case 'release':
        hands.delete(id)
        for (const v of voices) if (v.id === id && v.stroke) fade(v)
        if (wet) play('release', .39, 1.08)
        play('rustle', .82, 1.03)
        if (profile.film) play('film', .84, 1.12, .011+rand(true)*.019, .12, true)
        break
    }
  }

  function dispose() {
    if (disposed) return
    disposed = true
    reset()
    bank.clear()
    ctx?.close()
  }
  return {prepare, unlock, resumeAudio:()=>LabPlayer.resumeAudio(ctx), mode, event, mute, reset, dispose}
}

;
// Approved mandarin and ruptured flesh, embedded for local file previews.
const mandarinAtlas='assets/fd3167288040ceb6.webp'

;
// Project the reference onto the individual segments. Accumulate pulp and
// juice thickness separately, so moving droplets merge where they really meet.
async function createMandarinRenderer(canvas,atlas,wrapper) {
  const [fruit,film]=await Promise.all([atlas,wrapper].map(LabPlayer.decodeImage))
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false})
  if(!gl)throw Error('此浏览器没有开启 WebGL 2，请在支持 WebGL 的浏览器中打开。')
  const cleanup=[]
  function program(vertex,fragment){
    const program=gl.createProgram()
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+source)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    cleanup.push(()=>gl.deleteProgram(program))
    const uniforms=new Map()
    return {use:()=>gl.useProgram(program),loc(name){
      if(!uniforms.has(name))uniforms.set(name,gl.getUniformLocation(program,name))
      return uniforms.get(name)
    }}
  }
  function texture(unit,image){
    const tex=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,tex)
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    if(image)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
    cleanup.push(()=>gl.deleteTexture(tex))
    return tex
  }
  texture(0,fruit)
  await new Promise(resolve=>setTimeout(resolve,0))
  texture(1,film)
  await new Promise(resolve=>setTimeout(resolve,0))
  const layers=[2,3,4,5].map(unit=>texture(unit))
  function target(indices) {
    const fbo=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
    const slots=indices.map((index,i)=>{
      const slot=gl.COLOR_ATTACHMENT0+i
      gl.framebufferTexture2D(gl.FRAMEBUFFER,slot,gl.TEXTURE_2D,layers[index],0)
      return slot
    })
    gl.drawBuffers(slots)
    cleanup.push(()=>gl.deleteFramebuffer(fbo))
    return ()=>{
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
  }
  const fruitLayer=target([0]), wetLayers=target([1,2]), sugarLayer=target([3])
  // The stage defines one unit. The drawing surface includes the screen
  // around it, so escaping spray keeps its trajectory past the old square.
  const view=new Float32Array(4)
  let size=0,filmHaze=0
  function resize(budget){
    const box=canvas.getBoundingClientRect(), stage=canvas.parentElement.getBoundingClientRect()
    const density=budget.density(Math.max(devicePixelRatio,1.45),Math.min(960/stage.width,
      Math.sqrt(1820000/(box.width*box.height)),4096/Math.max(box.width,box.height)))
    const width=Math.round(box.width*density),height=Math.round(box.height*density)
    size=stage.width*density
    view.set([stage.width/box.width,stage.height/box.height,
      (stage.left+stage.width/2-box.left)/box.width,(stage.top+stage.height/2-box.top)/box.height])
    if(canvas.width===width&&canvas.height===height)return
    canvas.width=width
    canvas.height=height
    for(const [i,tex] of layers.entries()){
      gl.activeTexture(gl.TEXTURE2+i)
      gl.bindTexture(gl.TEXTURE_2D,tex)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
    }
    gl.viewport(0,0,width,height)
  }
  function buffer(data,fields,dynamic=false) {
    const vao=gl.createVertexArray(),vbo=gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
    gl.bufferData(gl.ARRAY_BUFFER,data,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW)
    const stride=fields.reduce((a,b)=>a+b)
    let off=0
    fields.forEach((n,i)=>{
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride*4,off*4)
      off+=n
    })
    cleanup.push(()=>{gl.deleteBuffer(vbo);gl.deleteVertexArray(vao)})
    return count=>{
      gl.bindVertexArray(vao)
      if(dynamic&&count){
        gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
        gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,count*stride)
      }
    }
  }

  // A curved radial mesh per wedge. Finger pressure dents the surface and
  // pushes its neighbors up. Normals come from the deformed 3D positions.
  const project=`
    uniform vec4 view;
    vec4 project(vec2 p){
      return vec4(2.*((p-.5)*view.xy+view.zw)-1.,0.,1.);
    }
  `
  const solid=program(project+`
    layout(location=0) in vec2 pos;
    layout(location=1) in vec2 uv;
    layout(location=2) in vec2 polar;
    uniform vec3 grips[5];
    uniform vec4 opened;
    uniform vec2 axis;
    out vec2 coord,local;
    out vec3 world;
    out float dent;
    void main(){
      vec2 p=pos;
      float z=.19*sqrt(max(.0,1.-polar.y*polar.y))+.012*sin(polar.x*3.14159);
      dent=0.;
      for(int i=0;i<5;i++){
        vec2 d=pos-grips[i].xy;
        float pressure=grips[i].z*exp(-56.*dot(d,d));
        dent+=pressure;
        p+=d*pressure*.32;
        z-=pressure*.081;
      }
      p.y+=dent*.027;
      world=vec3(p,z);
      coord=uv;local=polar;
      // The exposed inner bed stays attached at the navel. Dragging
      // advects the surface fibres relative to the remaining shell.
      if(opened.x>.5){
        vec2 q=pos-opened.zw*(.4+polar.y*.6);
        vec2 d=q-vec2(.535,.452);
        float len=dot(d,axis), side=dot(d,vec2(-axis.y,axis.x));
        vec2 patchUV=vec2(329.-len*404.+97.*side,762.-side*520.+len*265.);
        patchUV+=vec2(6.*sin(59.*len+side*9.),8.*sin(36.*len-side*27.));
        patchUV+=axis*22.;
        coord=patchUV/vec2(1402.,1122.);
      }
      gl_Position=project(p);
    }
  `,`
    uniform highp sampler2D photo;
    uniform vec2 torn;
    uniform vec4 opened;
    in vec2 coord,local;
    in vec3 world;
    in float dent;
    out vec4 frag;
    void main(){
      vec3 col=texture(photo,coord).rgb;
      vec3 area=cross(1024.*dFdx(world),1024.*dFdy(world));
      vec3 n=area*inversesqrt(max(1e-10,dot(area,area)));
      if(opened.x>.5){
        col=mix(col,vec3(.96,.46,.035)+.22*(col-.6),opened.y*.83);
        col*=.82+.13*sin(local.x*3.14159)-.23*dent;
        frag=vec4(col,.67);
        return;
      }
      float rim=min(local.x+1.-torn.x,1.-local.x+1.-torn.y);
      float lip=1.-smoothstep(.004,.033,rim);
      float spec=pow(max(0.,dot(n,normalize(vec3(-.42,-.34,1.)))),48.);
      col*=1.-.24*dent-.26*exp(-rim*19.);
      col+=vec3(1.,.92,.78)*(.24*lip+.38*spec*min(1.,dent*3.));
      frag=vec4(col,1.);
    }
  `)
  const vertices=[]
  for(let i=0;i<9;i++){
    for(let r=0;r<22;r++)for(let t=0;t<16;t++){
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        const a=(t+u)/16,b=(r+v)/22,p=Mandarin.point(i,a,b)
        vertices.push(p.x,p.y,((p.x-.5)/Mandarin.scale+Mandarin.cx)/fruit.width,
          ((p.y-.5)/Mandarin.scale+Mandarin.cy)/fruit.height,a,b)
      }
    }
  }
  const mesh=buffer(new Float32Array(vertices),[2,2,2]),count=vertices.length/54
  const touch=new Float32Array(15)
  function drawFruit(sim){
    fruitLayer()
    mesh()
    solid.use()
    gl.uniform4fv(solid.loc('view'),view)
    gl.uniform3fv(solid.loc('grips'),touch)
    for(const {i,broken} of sim.parts){
      const s=sim.parts[i]
      gl.uniform2f(solid.loc('axis'),Math.cos(s.angle),Math.sin(s.angle))
      gl.uniform4f(solid.loc('opened'),+broken,s.mash,s.shearX,s.shearY)
      gl.uniform2f(solid.loc('torn'),+sim.parts[(i+8)%9].broken,+sim.parts[(i+1)%9].broken)
      gl.drawArrays(gl.TRIANGLES,i*count,count)
    }
  }

  const particleVertex=project+`
    layout(location=0) in vec4 pos;
    layout(location=1) in vec4 state;
    uniform float pixels;
    out vec4 material;
    out vec2 direction;
    void particle(){
      gl_Position=project(pos.xy-vec2(0.,pos.z*.68));
      gl_PointSize=2.65*pos.w*pixels;
      material=vec4(state.yzw,pos.z);
      direction=vec2(cos(state.x),sin(state.x));
    }
  `
  const puddle=program(particleVertex+`
    uniform float loose,phase;
    out vec2 pool;
    void main(){
      particle();
      pool=vec2(1.,0.);
      if(state.w>.01 && loose>0.){
        // Let adjacent drops fan out together as the film lifts. Bound
        // the offset to keep each simulated contact inside its wet patch.
        float spread=loose*(1.-smoothstep(.001,.015,pos.z));
        vec2 v=pos.xy-.5;
        float theta=atan(v.y,v.x+.00001);
        float wave=sin(7.*theta+phase+.6*sin(3.*theta-phase))+.45*sin(11.*theta-phase);
        float reach=spread*(wave+.4*(state.y-.5))*smoothstep(.1,.3,length(v));
        float stretch=spread*(.08+.20*state.y);
        float width=clamp(1.+.05*spread+.45*reach,.87,1.36);
        gl_PointSize*=(1.+stretch)*width;
        pool=vec2((1.+stretch)/(1.-.25*stretch),.45*stretch*width);
        float offset=min(pos.w,.042)*clamp(.85*reach,-.56,.66);
        gl_Position.xy+=2.*view.xy*v/max(.36,length(v))*offset;
      }
    }
  `,`
    uniform highp sampler2D photo;
    in vec4 material;
    in vec2 direction;
    in vec2 pool;
    layout(location=0) out vec4 depth;
    layout(location=1) out vec4 pulp;
    void main(){
      vec2 p=(gl_PointCoord-vec2(.5))*vec2(2.65,-2.65);
      vec2 q=mat2(direction.x,-direction.y,direction.y,direction.x)*p;
      float seed=material.x, mash=material.y, wet=step(.01,material.z);
      q.y*=1.+.23*(1.-mash)*(1.-wet);
      float air=smoothstep(.003,.018,material.w)*wet;
      q*=vec2(1.-air*.28,1.+air*.39);
      q.y*=pool.x*(1.+q.x*pool.y);
      float d=dot(q,q);
      float landed=wet*(1.-air);
      float w=max(0.,1.-(.76-.14*landed)*d);
      if(w<=0.)discard;
      // A shallow skirt adds to nearby liquid before shading the free edge.
      // Fine spray loses its raised bead highlight on contact.
      float liquid=mix(.265*material.z,.163-.127*material.z,landed);
      float h=w*w*mix(.163,liquid,wet);
      depth=vec4(wet,1.-wet,mash,min(1.,material.w*36.))*h;
      pulp=vec4(0.);
      if(wet<.5){
        // Small patches of exposed fruit around the torn membrane in the atlas.
        vec2 center=mix(vec2(216.,915.),vec2(317.,743.),seed)+vec2(9.*sin(seed*18.),4.);
        vec3 c=texture(photo,(center+q*31.)/vec2(textureSize(photo,0))).rgb;
        pulp=vec4(c,1.)*(h*w*w*1.32);
      }
    }
  `)
  // Clusters of elongated juice sacs stay on the moving pulp, and recede
  // as that particle is ground down. Broken film and sugar sit above them.
  const sacs=program(project+`
    layout(location=0) in vec4 pos;
    layout(location=1) in vec4 state;
    uniform float pixels;
    out vec3 cluster;
    void main(){
      float a=state.x;
      gl_Position=project(pos.xy-vec2(0.,pos.z*.68));
      gl_PointSize=(.79+.42*state.y)*pos.w*pixels;
      if(state.w>.01||state.z>.94)gl_Position.x=4.;
      cluster=vec3(a,state.y,state.z);
    }
  `,`
    in vec3 cluster;
    out vec4 frag;
    void main(){
      vec2 xy=(gl_PointCoord-.5)*vec2(2.,-2.);
      float seed=cluster.y;
      float a=cluster.x;
      vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*xy;
      p.y+=.11*p.x*p.x;
      float d=2.,shine=0.,shade=0.;
      for(int j=-1;j<=1;j++){
        float t=float(j),s=sin(seed*103.+t*15.5);
        if(j!=0&&sin(seed*75.+t*6.)>.37)continue;
        vec2 q=(p-vec2(.29*s,t*(.33+.08*s)))*vec2(1.88+.48*s,4.75+1.15*s);
        q.y+=.35*s*q.x;
        q.y*=1.-.28*q.x;
        float r=length(q);
        if(r<d){
          d=r;shade=.54+.35*s-.3*q.y;
          shine=1.-smoothstep(.04,.34,length((q+vec2(.16,.42))*vec2(.54,1.)));
        }
      }
      if(d>=1.)discard;
      float rim=smoothstep(.62,.97,d);
      vec3 c=mix(vec3(.83,.31,.014),vec3(1.,.60,.058),shade);
      c+=vec3(1.,.94,.74)*(.62*shine+.082*rim);
      float alpha=(1.-smoothstep(.68,1.,d))*(.22+.18*seed)*(1.-cluster.z);
      frag=vec4(c,alpha);
    }
  `)
  const flakes=program(particleVertex+'void main(){particle();}',`
    in vec4 material;
    in vec2 direction;
    out vec4 frag;
    void main(){
      float seed=material.x;
      vec2 p=(gl_PointCoord-.5)*vec2(2.65,-2.65);
      vec2 q=mat2(direction.x,-direction.y,direction.y,direction.x)*p;
      q.y+=.23*q.x*q.x;
      float load=material.z;
      float tilt=.65+.25*sin(seed*30.+material.w*35.)+.11*load;
      q.y/=tilt;
      // A thin curved sugar plate with irregular, chipped, refractive edges.
      float edge=max(max(-q.x-.71,.59*q.x+q.y-.61),max(-q.y+.25*q.x-.63,q.x-.90));
      edge=max(max(edge,-q.y-.68*q.x-.89),.78*q.x-q.y-.92);
      edge+=.026*sin(19.*q.x+seed*47.)*sin(11.*q.y);
      float aa=clamp(fwidth(edge)*.66,.016,.13);
      if(edge>aa)discard;
      float line=1.-smoothstep(.0,aa+.025,abs(edge+.035));
      float shadow=1.-smoothstep(.0,aa+.061,abs(edge+.088));
      float light=.5+.5*direction.y;
      float band=1.-smoothstep(.0,.118,abs(q.y+q.x*.18+light-.52));
      float side=smoothstep(.34,.85,.49+.41*sin(seed*26.+q.y*3.+q.x*4.));
      float flash=1.-smoothstep(.0,.10,abs(q.x+.33+.31*q.y+seed*.33));
      float pane=1.-smoothstep(.0,.054,abs(q.y-.28*q.x+.15));
      float highlight=smoothstep(.18,.23,q.x-q.y*.29)*(1.-smoothstep(.39,.43,q.x-q.y*.29));
      float shine=clamp(.37*highlight+.33*pane*light+line*(.15+.79*side)+band*.52+.18+.24*q.y+.58*flash*light,0.,1.);
      // A loaded plate catches the light along its stress line before release.
      float seam=abs(q.x+.26*q.y+.038*sin(16.*q.y+seed*72.)+.17*(seed-.5));
      float fissure=(1.-smoothstep(.0,aa+.018,seam))*smoothstep(.15,.86,load);
      shine=clamp(shine+.11*line+.85*fissure+.12*load,0.,1.);
      frag=vec4(mix(vec3(.37,.16,.025),vec3(1.,.99,.95),shine)*(1.-shadow*.28*(1.-line)),
        (.26+.59*shine+.32*shadow)*(1.-smoothstep(-aa,aa,edge))*(1.-.95*material.y));
    }
  `)
  const data=new Float32Array(9*86*8)
  const bind=buffer(data,[4,4],true)
  function scatter(shader,particles,loose){
    if(!particles.length)return
    let k=0
    for(const p of particles){
      data[k++]=p.x;data[k++]=p.y;data[k++]=p.z
      data[k++]=p.radius*(p.kind==='chip'?1-.65*p.mash:1)
      data[k++]=p.angle;data[k++]=p.seed;data[k++]=p.mash;data[k++]=p.kind==='juice'?1/(p.footprint*p.footprint):p.stress||0
    }
    shader.use();bind(particles.length)
    if(shader===puddle){
      // The first particle stays in the batch until reset. Reuse its seed
      // for a stable contour without drawing from the simulation's RNG.
      gl.uniform1f(shader.loc('loose'),loose)
      gl.uniform1f(shader.loc('phase'),particles[0].seed*2*Math.PI)
    }
    gl.uniform4fv(shader.loc('view'),view)
    gl.uniform1f(shader.loc('pixels'),size)
    gl.drawArrays(gl.POINTS,0,particles.length)
  }
  const finish=program(`
    out vec2 uv;
    void main(){
      vec2 t=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      uv=t; gl_Position=vec4(t.x*2.-1.,1.-2.*t.y,0.,1.);
    }
  `,`
    uniform highp sampler2D skin,field,grains,flakes,plastic;
    uniform vec3 grips[5];
    uniform float haze,wrap;
    uniform vec4 view;
    in vec2 uv;
    out vec4 frag;
    float noise(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float smoothNoise(vec2 p){
      vec2 a=floor(p),b=fract(p);
      b=b*b*(3.-2.*b);
      return mix(mix(noise(a),noise(a+vec2(1.,0.)),b.x),
                 mix(noise(a+vec2(0.,1.)),noise(a+vec2(1.)),b.x),b.y);
    }
    void main(){
      vec2 u=(uv-view.zw)/view.xy+.5;
      vec4 solid=texture(skin,uv), juice=texture(field,uv), glass=texture(flakes,uv);
      vec3 c=solid.rgb;
      float cover=step(.42,solid.a);
      float crust=step(.9,solid.a);
      float bed=cover-crust;
      float oil=juice.r, flesh=juice.g;
      float seed=noise(gl_FragCoord.xy);
      if(oil+flesh>.004){
        // Reuse the normal samples for a continuous meniscus across drops.
        vec2 delta=view.xy*mix(.0042,.0024,smoothstep(0.,.04,flesh));
        vec2 left=texture(field,uv-vec2(delta.x,0.)).rg;
        vec2 right=texture(field,uv+vec2(delta.x,0.)).rg;
        vec2 top=texture(field,uv-vec2(0.,delta.y)).rg;
        vec2 bottom=texture(field,uv+vec2(0.,delta.y)).rg;
        vec2 slope=vec2(dot(left-right,vec2(.62,1.)),dot(top-bottom,vec2(.62,1.)));
        oil=.4*oil+.15*(left.r+right.r+top.r+bottom.r);
        vec3 n=normalize(vec3(slope*mix(23.,10.,smoothstep(.01,.19,oil+flesh)),1.));
        vec3 l=normalize(vec3(-.42,-.47,.91));
        float spec=pow(max(0.,dot(n,l)),42.);
        float rim=smoothstep(.09,.57,length(n.xy));
        float shine=pow(max(0.,dot(n,normalize(vec3(.5,.58,.38)))),12.);
        float mask=smoothstep(.005,.015,oil);
        float meniscus=1.-smoothstep(.0,.012,abs(oil-.022));
        float glint=spec*.78+rim*(.08+shine*.58);
        // Amber-orange body, paler highlights and a thin translucent edge.
        vec3 liquid=mix(vec3(1.,.47,.016),vec3(1.,.592,.032),smoothstep(.035,.52,oil));
        liquid*=.90+.09*dot(l,n)+.046*smoothNoise(u*76.);
        float curl=abs(dot(n.xy,vec2(.79,.42))+.17);
        float sparkle=(1.-smoothstep(.005,.043,curl))*(.84+.16*seed);
        float facing=max(0.,dot(n.xy,vec2(-.7,-.71)))/max(.12,length(n.xy));
        float line=meniscus*(.08+.46*pow(facing,4.)+.23*sparkle);
        float surface=1.-smoothstep(.028,.105,oil+flesh);
        float reflection=glint*(.15+.42*surface)+line+.1*sparkle*rim*surface;
        liquid+=vec3(1.,.945,.81)*reflection;
        float mist=clamp(.435+.105*smoothstep(.022,.36,oil)+.52*juice.a+reflection,0.,1.);
        // On the clear tabletop coverage already fades the edge. Tint
        // the fruit underneath only where the liquid actually overlaps.
        float film=mix(smoothstep(0.,.005,oil),.22*mask,cover);
        c=mix(c,liquid,film);
        cover=max(cover,mask*mist);
        if(flesh>.006){
          vec4 base=texture(grains,uv);
          float mash=clamp(juice.b/max(.01,flesh),0.,1.);
          vec3 pulp=mix(vec3(.93,.43,.031),base.rgb/max(.001,base.a),smoothstep(.019,.12,base.a));
          float textureLight=smoothNoise(u*213.+7.);
          float weave=smoothNoise(u*61.+slope*1.6);
          float fibre=smoothNoise(vec2(u.x*210.+u.y*72.,u.y*46.)+slope*6.);
          vec3 paste=vec3(1.,.49,.047)*(.83+.13*weave+.09*fibre+.08*textureLight);
          pulp=mix(pulp,paste,mash*.56);
          pulp*=.76+.2*dot(n,l)+.088*smoothNoise(u*44.);
          float sheen=smoothstep(.65,.79,fibre*.48+weave*.35+textureLight*.17);
          pulp+=vec3(1.,.91,.68)*(glint*.38+.13*sheen+.022*textureLight);
          float alpha=smoothstep(.012,.063,flesh+.013*(textureLight-.5));
          float core=smoothstep(.022,.142,length(u-vec2(.536,.452)));
          float occlusion=bed*(.08+.38*core)*(1.-.6*mash)+crust*(.52+.29*textureLight);
          c=mix(c,pulp,alpha*(1.-occlusion));
          cover=max(cover,alpha);
        }
      }
      // The fast raised stream and the falling beads cross the pulp.
      if(juice.a>.01 && oil>.01){
        float jet=smoothstep(.01,.175,juice.a);
        vec3 fountain=mix(vec3(1.,.56,.035),vec3(1.,.87,.46),smoothstep(.045,.48,juice.a));
        c=mix(c,fountain,jet*.77);
      }
      if(glass.a>.0){
        c=c*(1.-glass.a)+glass.rgb;
        cover=max(cover,glass.a);
      }
      if(wrap>0.){
        // The loose sheet bows away from the surface. The upper corners
        // seat first and the travelling crease flattens towards the base.
        float slack=1.-wrap;
        vec2 b=(u-.5)/vec2(.94,.81);
        float wave=sin(7.*b.x+5.*wrap)+.32*sin(16.*b.y);
        float corner=smoothstep(-.51,.89,b.x+b.y);
        float lift=slack*(.25+.96*corner);
        b.y+=lift*(.115+.023*wave+.10*b.y*b.y);
        b.x+=lift*(.071+.024*sin(12.*b.y)-.19*b.x);
        float front=.69*b.y+.31*b.x+.59-1.23*wrap+.029*wave;
        float foldLine=exp(-220.*front*front)*sin(3.14159*wrap);
        b+=vec2(.021,.049)*foldLine*sin(b.x*9.+wrap*6.);
        float contact=smoothstep(-.16,.2,-front);
        float opacity=smoothstep(0.,.38,wrap)*(.08+.92*contact);
        float edge=max(abs(b.x),abs(b.y));
        // The weld is still open while the juice bank is being gathered.
        // Seat the bottom seam last, after the advancing fold has passed.
        float seam=smoothstep(.392,.457,edge);
        float closed=smoothstep(.64+.19*corner,.99,wrap);
        opacity*=mix(1.,closed,seam);
        float pin=1.-smoothstep(.36,.465,edge);
        float pull=0.,ridge=0.;
        for(int i=0;i<5;i++){
          vec2 d=u-grips[i].xy;
          float r=length(d);
          float amount=grips[i].z*(1.-smoothstep(.03,.35,r));
          float angle=atan(d.y,d.x+.00001);
          float fold=sin(angle*11.+r*13.+2.*sin(3.*angle)+.62*sin(7.*angle+25.*r));
          fold*=.67+.33*smoothstep(-.55,.7,sin(4.*angle-r*4.+.4));
          b+=amount*d*(.19+.065*fold)*pin;
          ridge+=smoothstep(.86,1.,fold)*amount*smoothstep(.01,.09,r);
          pull=max(pull,amount);
        }
        float load=smoothstep(.26,.415,edge)*min(.6,oil+flesh);
        b-=b*load*.017;
        b+=pin*.005*vec2(sin(u.y*44.+u.x*19.),sin(u.x*55.-u.y*11.));
        float bag=opacity*(1.-smoothstep(.47,.484,edge));
        float filmLight=texture(plastic,.5+b).r;
        float reflection=abs(b.y+.218*b.x+.16+.04*pull+.15*b.x*b.x);
        float window=(1.-smoothstep(.01,.026,reflection))*(1.-smoothstep(.035,.29,abs(b.x+.17)));
        float amount=clamp((.51-.16*seam)*filmLight+.084*window+.14*ridge+.11*load,0.,1.);
        amount=min(.66,amount+.23*foldLine)*opacity*(1.-smoothstep(.48,.495,edge));
        vec3 room=vec3(.88,.9,.96);
        float alpha=max(cover,max(bag*.13,amount));
        c=(c*cover*(1.-amount)+room*amount+vec3(.16,.125,.12)*bag*.13*(1.-cover)*(1.-amount))/max(alpha,.001);
        c=mix(c,room,haze*cover*bag);
        cover=alpha;
      }
      frag=vec4(clamp(c+(seed-.5)*.012,0.,1.)*cover,cover);
    }
  `)
  finish.use()
  for(const [i,name] of ['plastic','skin','field','grains','flakes'].entries())gl.uniform1i(finish.loc(name),i+1)
  function draw(sim){
    touch.fill(0)
    let index=0
    for(const f of sim.fingers.values()){
      if(index===touch.length)break
      touch[index++]=f.x;touch[index++]=f.y;touch[index++]=f.surface?f.pressure:0
    }
    drawFruit(sim)
    wetLayers()
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE)
    scatter(puddle,sim.bodies,1-sim.film)
    gl.disable(gl.BLEND)
    sugarLayer()
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    scatter(sacs,sim.bodies)
    scatter(flakes,sim.chips)
    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.bindVertexArray(null)
    finish.use()
    gl.uniform4fv(finish.loc('view'),view)
    gl.uniform1f(finish.loc('wrap'),sim.film)
    gl.uniform1f(finish.loc('haze'),filmHaze)
    gl.uniform3fv(finish.loc('grips'),touch)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  return {draw,resize,mode(v){if(v.film)filmHaze=v.haze},dispose(){for(const release of cleanup)release()}}
}

;
LabPlayer.register('mandarin',async ({canvas,tip,onBurst,audioContext,initialMute})=>{
  const budget=LabPlayer.renderBudget()
  const audio=createMandarinAudio()
  if(!initialMute)audio.prepare(audioContext)
  const paint=await createMandarinRenderer(canvas,mandarinAtlas,filmSrc).catch(error=>{
    audio.dispose()
    throw error
  })
  let frame=0,last=0,carry=0,opened=0
  function signal(e) {
    if(e.type==='touch')audio.unlock()
    audio.event(e)
    if(e.type==='crack'){
      tip(e.level===0?'小片还能再按一次':e.level===1?'来回揉，把糖屑揉进果肉':'再压一压果肉，挤出橘汁')
    }
    if(e.type==='burst'){
      if(!opened++)onBurst()
      tip(opened===9?'点碎剩下的糖片，来回揉果肉':'再点亮晶晶的糖片，把它压碎')
      canvas.dispatchEvent(new CustomEvent('burst',{detail:{x:e.x,y:e.y,count:opened}}))
    }
  }
  const sim=Mandarin.create(mandarinModes.wrapped.physics,signal)
  // Reset and mute also run at mount. Only prime the audio device on
  // an actual gesture, so the first squeeze need not start it from cold.
  function primeSound(){
    if(navigator.userActivation?.isActive)audio.unlock()
  }
  const resizeBuffer=()=>paint.resize(budget)
  const draw=()=>paint.draw(sim)
  function animate(now) {
    frame=0
    if(budget.sample(now-last))resizeBuffer()
    carry+=Math.min(.064,Math.max(0,(now-last)/1000))
    last=now
    while(carry>=1/120){sim.step(1/120);carry-=1/120}
    if(!sim.active&&budget.rest())resizeBuffer()
    draw()
    if(sim.active)frame=requestAnimationFrame(animate)
  }
  function wake(){
    if(frame)return
    last=performance.now()
    frame=requestAnimationFrame(animate)
  }
  const modes=LabPlayer.createModes(mandarinModes,{
    visual(profile,bare){
      paint.mode(profile)
      sim.setBoundary((bare?mandarinModes.bare:mandarinModes.wrapped).physics)
    },
    audio:audio.mode
  })
  return {
    position(e){
      const box=canvas.parentElement.getBoundingClientRect()
      return {x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height}
    },
    down(id,x,y){if(!sim.down(id,x,y))return false;wake();return true},
    move(id,x,y){sim.move(id,x,y);wake()},
    up(id,interrupted){sim.up(id,interrupted);wake()},
    cancel(){sim.cancel();audio.reset();wake()},
    reset(){
      sim.reset();audio.reset();primeSound()
      opened=carry=0
      tip('按住一瓣，捏破透明糖壳')
      wake()
    },
    resize(){resizeBuffer();draw();wake()},
    prepareAudio:audio.prepare,
    resumeAudio:audio.resumeAudio,
    // The context already exists from mount and pays the device cost there.
    warmAudio:false,
    setMuted(value){audio.mute(value);if(!value)primeSound()},
    setUnwrapped(bare){
      // Use the packaging gesture to resume a suspended device before the first squeeze.
      audio.unlock()
      modes.setUnwrapped(bare)
      // Initial mode selection precedes audio readiness and framebuffer resize.
      wake()
    },
    dispose(){cancelAnimationFrame(frame);audio.dispose();paint.dispose()}
  }
})
