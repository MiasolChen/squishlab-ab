const mandarinModes = {
  wrapped: {
    physics:{sealed:true, minX:.077, maxX:.923, minY:.136, maxY:.864, drag:4.25, spread:2.12, slope:.54},
    visual:{film:true, haze:.045}, audio:{film:true, treble:-4.5}
  },
  bare: {
    physics:{sealed:false, drag:3.55, spread:2.32, slope:.87},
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
  // The lobes share their end points. Shape is sampled once for a
  // fruit, then the mesh, touch outlines and unopened sacs all use it.
  function shape(p,form,r){
    const x=p.x-.5,y=p.y-.5
    const a=atan2(y,x),distance=hypot(x,y)
    // Ease the outer rings toward a round shoulder. Keep the offset
    // navel, curved seams and a little dip between adjacent lobes.
    const round=1+.7*r**4*(.324*r/Math.max(.01,distance)-1)
    const bulge=distance*(.023*cos(3*a+form.phase)+.012*sin(5*a-form.phase))
    return {x:.5+x*(form.width*round+bulge+form.lean*y)+form.skew*y,
            y:.5+y*(form.height*round+bulge-form.lean*x)+form.lean*x*x}
  }
  function point(i,t,r,form) {
    const [ax,ay,mx,my,bx,by,dx,dy]=seams[i]
    const [ex,ey,nx,ny]=seams[(i+1)%seams.length]
    const s=1-t, k=4*r*(1-r)
    function axis(o,a,b,d,e,m,n) {
      const end=s*s*s*a+3*s*s*t*b+3*s*t*t*d+t*t*t*e
      return o+(end-o)*r+k*(s*(m-(o+a)*.5)+t*(n-(o+e)*.5))
    }
    const p=map(axis(384,ax,bx,dx,ex,mx,nx),axis(216,ay,by,dy,ey,my,ny))
    return form?shape(p,form,r):p
  }
  function section(i,form) {
    const rim=[], mid=point(i,.5,.69,form)
    const tip=point(i,.47,.21+.035*sin(form.phase+3*i),form)
    const join={...tip,peel:.145+.092*(.5+.5*sin(form.phase+i*2.4)),slack:hypot(tip.x-navel.x,tip.y-navel.y)+.019,stress:0,broken:false}
    for(let j=0;j<=12;j++)rim.push(point(i,0,j/12,form))
    for(let j=1;j<=16;j++)rim.push(point(i,j/16,1,form))
    for(let j=11;j>0;j--)rim.push(point(i,1,j/12,form))
    return {i,form,rim,mid,join,branches:0,angle:atan2(mid.y-.5,mid.x-.5),branch:0,fibre:0,broken:false,cuts:[],remaining:[],juice:62,mash:0,reserve:10,crackX:0,crackY:0,strain:0,kick:0}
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

  // Signed tear distance in the resting fruit. The hit test and the
  // renderer sample the same ragged opening, even after another press.
  function reach(c,x,y){
    const dx=x-c.x,dy=y-c.y
    const u=dx*c.dirX+dy*c.dirY,v=dy*c.dirX-dx*c.dirY
    const a=atan2(v,u)
    const tooth=.12*sin(3*a+c.phase)+.085*sin(7*a-c.phase)+.041*sin(17*a+c.phase)
    return Math.max(.91*hypot(dx,dy),hypot(u*(u>0? .82:1.17),v*c.width)*(1+tooth))
  }
  function opening(s,x,y){
    if(!s.broken)return -1
    if(!s.remaining.length)return 1
    let depth=-1
    let freed=-1
    for(const c of s.cuts){
      depth=Math.max(depth,c.limit-reach(c,x,y))
      freed=Math.max(freed,c.limit+.05-hypot(x-c.x,y-c.y))
    }
    // Cut the film back to the actual bed of sacs from the first bite.
    // No global mask change on the second tap. A frayed tip is local.
    if(depth<0){
      let nearest=Infinity
      for(const p of s.remaining)nearest=Math.min(nearest,(p.x-x)**2+(p.y-y)**2)
      const edge=sqrt(nearest)-.046
      depth=Math.max(depth,s.settling ? edge : Math.min(edge,freed))
      if(s.frayed)depth=Math.max(depth,Math.min(edge+.012,.079-hypot(x-navel.x,y-navel.y)))
    }
    return depth
  }
  // Remember choices across new bags. A repeat never forces the first
  // choice of a fixed rotation, even if the eligible subset changes.
  function choices(random){
    const history=new Map()
    return (name,pool)=>{
      const prev=history.get(name)||[]
      let available=pool.filter(v=>!prev.includes(v))
      if(available.length<2)available=pool.filter(v=>v!==prev[0])
      if(!available.length)available=pool
      const selected=available[Math.floor(random()*available.length)]
      history.set(name,[selected,prev[0]])
      return selected
    }
  }

  const entropy=()=>globalThis.crypto?.getRandomValues(new Uint32Array(1))[0]??Date.now()
  function sequence(seed){
    return ()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  }
  function create(initial,send=()=>{},random=Math.random,artSeed=entropy(),formSeed=entropy()) {
    const parts=[],fingers=new Map(),bodies=[],chips=[]
    let bounds=initial, splashDelay=0, edgeDelay=0, pourDelay=0, awake=0
    const choose=choices(random)
    // Shape and surface detail each have their own stream. Neither a
    // crease nor an extra touch changes the next fruit in the bag.
    const look=choices(sequence(artSeed))
    const grow=sequence(formSeed), variety=choices(grow)
    const pith={},links=[],veins=[]
    const tissue=sequence(formSeed^0x6f25a93)
    const inner=sequence(formSeed^0x52eb12a)
    const fibre=sequence(formSeed^0x5cb143a9), strands=sequence(artSeed^0x180ab36)
    function newFruit(){
      const width=variety('width',[.966,.99,1.014,1.038,1.062])
      const form={width,height:width/(1.006+grow()*.034),
        lean:variety('lean',[-.033,-.016,0,.016,.033]),
        phase:grow()*2*PI,skew:(grow()-.5)*.024}
      for(let i=0;i<seams.length;i++)parts[i]=section(i,form)
      links.length=veins.length=0
      Object.assign(pith,point(0,0,0,form),{kind:'pith',radius:.028,vx:0,vy:0,
        mash:0,loose:false,seed:strands(),grip:null})
    }
    newFruit()
    function crackPattern(f,s){
      if(f.loaded===s)return
      f.loaded=s
      s.branch=look(s.broken?'rim':'intact',s.broken
        ? [0,1,2,3,4,5]:[3,4,5,6,7,8,9,10])
    }
    const jitter = ()=>random()-.5
    const wake = (time=.52)=>{awake=Math.max(awake,time)}
    const dist = (p,x,y)=>hypot(p.x-x,p.y-y)
    function hit(x,y) {
      if(links.length&&dist(pith,x,y)<pith.radius+.009)return {surface:'pith'}
      const whole=parts.find(s=>inside(s,x,y))
      if(whole&&opening(whole,x,y)<0)return {surface:'shell',part:whole}
      let nearest=Infinity, part, wet=false
      for(const p of bodies){
        const d=dist(p,x,y)/p.radius
        if(p.kind==='juice'){
          const k=1+p.stretch
          if(wet||d>1.13*k)continue
          const dx=x-p.x,dy=y-p.y
          const c=cos(p.angle),s=sin(p.angle)
          wet=hypot((c*dx+s*dy)/k,(c*dy-s*dx)*k)<1.13*p.radius
        }else{
          const contact=Math.min(d,dist(p.tail,x,y)/p.radius)
          if(contact<=1.05&&contact<nearest){nearest=contact;part=p.part}
        }
      }
      if(part)return {surface:'pulp',part}
      const plate=chips.find(p=>p.canSplit&&dist(p,x,y)<p.radius*.85)
      if(plate)return {surface:'chip',part:plate.part}
      if(wet)return {surface:'juice'}
      if(bounds.sealed&&film>.1&&x>=bounds.minX-.04&&x<=bounds.maxX+.04&&y>=bounds.minY-.032&&y<=bounds.maxY+.032)return {surface:'film'}
    }
    function event(type,f,power,surface=f.surface,distance=0,amount=0) {
      send({type,id:f.id,x:f.x,y:f.y,surface,power:clamp(power),mash:f.part?.mash||0,distance,amount})
    }
    let film=initial.sealed?1:0,from=film,elapsed=0,duration=0
    let squeeze=0,foldSound=false
    // Project only the part outside each weld. Integrating the remaining
    // distance also allows a live drag or a reversal to start anywhere.
    function gather(p,seed){
      for(const [axis,lo,hi,v] of axes){
        const low=bounds[lo]+p.radius,high=bounds[hi]-p.radius
        const gap=p[axis]-clamp(p[axis],low,high)
        if(!gap)continue
        const delta=gap*squeeze
        p[axis]-=delta
        if(p[v]*gap>0)p[v]*=1-squeeze
        if(p.kind){
          // Unequal depths and sideways slip leave overlapping layers.
          const slip=Math.sign(gap)*Math.min(Math.abs(delta),.013)
          p[axis]-=slip*(.06+.28*seed)
          p[axis==='x'?'y':'x']+=Math.abs(slip)*(seed-.5)*.41
          if(p.kind==='chip')p.angle+=slip*(seed-.5)*9
          if(!foldSound&&Math.abs(delta)>.00055&&film>.19){
            event('gather',p,.34+Math.abs(delta)*28,'film')
            foldSound=true
          }
        }
      }
    }
    function advanceFilm(dt){
      squeeze=0
      if(!duration)return
      const old=film
      elapsed+=dt
      const t=clamp(elapsed/duration)
      film=from+(Number(bounds.sealed)-from)*t*t*(3-2*t)
      if(bounds.sealed)squeeze=clamp((film-old)/Math.max(1e-9,1-old))
      if(t>=1){duration=0;film=Number(bounds.sealed)}
    }
    function confine(p,packing=false) {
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
        if(p.kind==='juice'){
          // An impermeable weld kills the normal velocity. Some of the
          // pressure runs along the seam instead of bouncing off the film.
          if(!packing&&sign*p[v]>0){
            const tangent=v==='vx'?'vy':'vx'
            p[tangent]+=Math.abs(p[v])*(p.seed-.5)*1.06
            p.head=Math.max(p.head,Math.abs(p[v])*.42)
          }
          p.vz=Math.min(0,p.vz)
          if(sign*p[v]>0)p[v]=0
        }else if(sign*p[v]>0)p[v]*=-.15
      }
    }
    const axes=[['x','minX','maxX','vx'],['y','minY','maxY','vy']]
    function setBoundary(next) {
      if(bounds===next)return
      const previous=bounds
      bounds=next
      from=film
      elapsed=0
      duration=from===Number(next.sealed) ? 0 : next.sealed ? .24+.37*(1-from) : .18+.39*from
      foldSound=false
      for(const p of bodies.concat(chips)){
        if(bounds.sealed){
          p.released=0
        }else if(previous.sealed&&from>0){
          const wet=p.kind==='juice'
          // Lifting the seal releases the whole bank of liquid, including
          // juice that has already lost its initial impact velocity.
          for(const [axis,lo,hi,v] of axes){
            const sign=p[axis]<(previous[lo]+previous[hi])*.5?-1:1
            const gap=sign*(previous[sign<0?lo:hi]-p[axis])-p.radius
            const bank=from*clamp(1-Math.abs(gap)/(.028+p.radius))
            if(!bank)continue
            const speed=bank*(wet ? .14+.41*p.seed+Math.min(.41,p.head)
              : (p.kind==='chip' ? .21 : .38)*(.65+.65*p.seed))
            if(sign*p[v]>=speed)continue
            p[v]+=sign*(speed-Math.max(0,sign*p[v]))
            p[v==='vx'?'vy':'vx']+=speed*.51*sin(41*p.seed)
            if(!wet)continue
            p.run=Math.max(.42+.31*p.seed,p.run)
            // The released front needs a moment to fan out before
            // droplets from the same jet exchange momentum again.
            p.released=.15
          }
          p.head=0
        }
      }
      wake(1.23)
    }
    function launch(part,kind,from,angle,speed,radius,lift) {
      const p={part,kind,age:0,run:0,head:0,footprint:1,stretch:0,x:from.x,y:from.y,z:.001,vx:cos(angle)*speed,vy:sin(angle)*speed,
        vz:lift,radius,spin:jitter()*9,angle:angle+jitter()*.7,seed:random(),mash:0}
      confine(p)
      ;(kind==='chip'?chips:bodies).push(p)
      return p
    }
    // Distribute finite pulp pockets over the curved wedge. Outer rows
    // cover more surface, so most of the sacs are near the outside.
    function fill(s){
      for(let i=0;i<36;i++){
        const t=(i%6+.1+.8*random())/6
        const r=sqrt((Math.floor(i/6)+.18+.73*random())/6)
        // Keep the unwarped surface point when a pocket leaves its wedge.
        s.remaining.push({...point(s.i,t,r,s.form),source:point(s.i,t,r)})
      }
    }
    function fracture(s,f,first){
      if(first&&!s.remaining.length)fill(s)
      const active=f.speed>.45
      const span=choose(first?'break':'extend',first
        ? (active?[10,13,16,19,22]:[9,11,13,15,17,19])
        : (s.mash>.45?[2,3,4,6]:[4,6,7,9,12]))
      const angle=s.angle+choose('bias',[-1.2,-.71,-.29,.13,.64,1.17])+jitter()*.32
      const cut={x:f.x,y:f.y,dirX:cos(angle),dirY:sin(angle),
        width:choose('width',[.8,.92,1.06,1.19,1.35]),phase:random()*2*PI}
      const score=p=>reach(cut,p.x,p.y)
      const local=s.remaining.slice().sort((a,b)=>score(a)-score(b))
      // Never jump the gap to the next surviving island of glaze.
      const rim=f.surface!=='shell' ? .094 : first ? .14 : .108
      const count=Math.min(span,local.filter(p=>score(p)<rim).length)
      if(!count)return []
      const pockets=local.slice(0,count)
      s.remaining=s.remaining.filter(p=>!pockets.includes(p))
      const last=score(pockets.at(-1)), next=local[count]
      cut.limit=Math.min(rim,last+.021,next?(last+score(next))*.5:Infinity)
      s.cuts.push(cut)
      return pockets
    }
    function spray(s,pockets,power,angle){
      // Draw a single outlet arrangement for this pressure impulse.
      // Each slit then sheds one connected stream and a fringe of drops.
      const left=Math.round(62*s.remaining.length/36)
      const released=s.juice-left
      s.juice=left
      const style=choose('spray',released<10?[0,1,2]:
        bounds.sealed?[0,1,2,3,4]:[0,1,2,3,4,5])
      const [spread,ratio,lanes,speed]=[
        [.31,.56,1,1.31],[1.64,.24,1,.78],[.69,.49,1,1.02],
        [.56,.53,2,1.09],[1.13,.48,2,.91],[1.42,.62,3,.97]
      ][style]
      const jets=Math.floor(released*ratio)
      const mist=Math.floor((released-jets)*(.23+.24*random()))
      // Pockets are ordered outwards from the pressure point. Raised
      // juice escapes through the newly opened throat, never the back.
      const from=(limit=pockets.length)=>pockets[Math.floor(random()*Math.min(limit,pockets.length))]
      const tilt=angle+choose('flow',[-.55,-.23,.02,.28,.59])+jitter()*.21
      for(let lane=0;lane<lanes;lane++){
        const total=Math.floor((lane+1)*jets/lanes)-Math.floor(lane*jets/lanes)
        const a=tilt+spread*((lane+.5)/lanes-.5)
        const origin=from(3),curve=jitter()*.34
        const pace=speed*(.85+.35*random()),phase=random()*PI
        for(let j=0;j<total;j++){
          const t=(j+1)/total
          const pulse=sin(phase+t*13)+.55*jitter()
          const p=launch(s,'juice',origin,a+curve*t,
            (.13+2.52*t)*power*pace*(1+.075*pulse),
            (.018-.009*t)*(1+.25*pulse),(.22+.84*t)*(1+.18*pulse))
          p.jet=true
          p.outlet=origin
          p.leading=j===0
        }
      }
      for(let j=0;j<released-jets;j++){
        const fine=j<mist,origin=fine?from(3):from()
        const p=launch(s,'juice',origin,tilt+jitter()*(spread+.69),
          (fine?1.57+random()*1.75:.25+random()*.87)*power,
          fine? .003+random()*.008:.019+random()*.015,
          fine? .32+random()*.87:.06+random()*.23)
        if(!fine&&(j===mist||random()<.12))p.root=origin
      }
    }
    function crack(s,pockets,angle,power){
      // The same area of sugar may lift in a broad curl or break into
      // many fine splinters. Only the broad plates can crack a second time.
      const n=pockets.length
      const chunk=choose('plates',n<7?[2,3,4]:[2,3,4,5,7])
      const count=Math.ceil(n/chunk)
      const large=Math.min(count,Math.max(1,Math.round(n/(chunk+4))))
      const weights=Array.from({length:count},(_,i)=>(i<large?1:.105)*(.58+.83*random()))
      const scale=.00059*n/weights.reduce((a,b)=>a+b)
      for(let i=0;i<count;i++){
        const origin=pockets[Math.floor(i*n/count)]
        const radius=sqrt(weights[i]*scale)
        const wide=radius>.037
        const p=launch(s,'chip',origin,angle+jitter()*3.6,
          (.1+random()*.75)*power*(wide? .83:1.61),radius,.24+random()*.91)
        p.spin*=wide?2.7:4
        p.canSplit=wide
      }
    }
    // Pair neighbouring pockets in the unbroken fruit, never whatever
    // happens to touch after mixing. Both ends always belong to mobile pulp.
    function weave(s,start){
      const fresh=bodies.slice(start)
      const near=bodies.slice(0,start).filter(p=>p.tail&&
        (p.part===s||[1,8].includes(Math.abs(p.part.i-s.i))))
      const candidates=[]
      for(const p of fresh){
        for(const q of near){
          const d=dist(p.source,q.source.x,q.source.y)
          if(d>.102||d<.018||dist(p,q.x,q.y)>.127)continue
          const cross=p.part!==q.part
          const lead=p===fresh[0]||q===fresh[0]||p===fresh[1]||q===fresh[1]
          candidates.push({p,q,cross,score:d+.029*tissue()-(cross ? .05 : 0)-(lead ? .026 : 0)})
        }
        near.push(p)
      }
      let count=0
      for(const {p,q,cross} of candidates.sort((a,b)=>a.score-b.score)){
        if(s.branches>=7||count>=Math.ceil(fresh.length/4))break
        if(p.twigs>=2||q.twigs>=2)continue
        const seed=tissue()
        veins.push({p,q,cross,seed,rest:dist(p,q.x,q.y)+.009+.018*seed,
          give:.047+.073*tissue(),stress:0,broken:false,age:0})
        p.twigs++;q.twigs++;s.branches++;count++
      }
    }
    function drawTogether(dt){
      for(const v of veins){
        if(v.broken){v.age+=dt;continue}
        const {p,q}=v,dx=q.x-p.x,dy=q.y-p.y,d=hypot(dx,dy)
        v.stress=clamp((d-v.rest)/v.give)
        if(!v.stress)continue
        if(v.stress>=1){
          v.broken=true
          v.length=d
          v.angle=atan2(dy,dx)
          v.turnP=p.angle;v.turnQ=q.angle
          if(fingers.size&&p.age>.13&&q.age>.13)event('fray',{x:p.x+dx*.5,y:p.y+dy*.5},.38+.34*v.seed,'pith',d,.45)
          continue
        }
        if(v.stress>.23)p.root=q.root=null
        // Transmit a damped tug across the local membrane. A slack
        // branch neither repels its neighbours nor returns them home.
        const rate=((q.vx-p.vx)*dx+(q.vy-p.vy)*dy)/d
        const force=dt*Math.sqrt(v.stress)*clamp(8.6+rate*2,0,12)/d
        p.vx+=dx*force;p.vy+=dy*force
        q.vx-=dx*force;q.vy-=dy*force
      }
    }
    // Each opened wedge exposes its own pair of fibres. The two roots
    // are moving sacs, never the tip of the original mesh.
    function connect(s,start){
      if(pith.loose||s.join.broken)return
      for(const [i,p] of bodies.slice(start,start+2).entries()){
        const rest=dist(pith,p.x,p.y)+.011+.009*fibre()
        const neighbour=parts[(s.i+(i?1:8))%9]
        const rim=point(s.i,i,.29+.16*p.seed,s.form)
        const seam={rim,neighbour,reach:dist(p,rim.x,rim.y)+.065+.042*p.seed,peeled:neighbour.broken}
        links.push({p,part:s,seam,rest,give:(i ? .13 : .075)+.032*fibre(),
          seed:strands(),width:i ? .0029 : .0042,stress:0,broken:false,
          angle:s.angle,age:0,split:.32+.36*strands()})
      }
      // Fan out through separate sacs, from the inner shoulder to the rim.
      // These extra strands slip under a finger instead of moving as one tuft.
      const sacs=bodies.slice(start+2).sort((a,b)=>dist(a,s.join.x,s.join.y)-dist(b,s.join.x,s.join.y))
      const n=Math.min(4,sacs.length)
      for(let i=0;i<n;i++){
        const p=sacs[Math.floor((i+inner()*.65)*sacs.length/n)]
        if(i===0){
          p.x+=.68*(s.join.x-p.x)
          p.y+=.68*(s.join.y-p.y)
          p.tail.x=p.x;p.tail.y=p.y
          p.root=null
          p.vx*=.23;p.vy*=.23
        }
        links.push({p,part:s,deep:true,rest:dist(pith,p.x,p.y)+.012+inner()*.016,
          give:.28-.041*i+inner()*.035,seed:inner(),width:.0024+.0011*inner(),
          stress:0,broken:false,angle:s.angle,age:0,split:.27+.46*inner()})
      }
    }
    // Once both seams have split, the remaining fruit no longer holds
    // the dome up. Let neighbouring clumps settle at their own positions,
    // with their sugar and juice, without another snap or pressure jet.
    function settle(s,dt){
      if(!s.broken||!s.remaining.length||!parts[(s.i+8)%9].broken||!parts[(s.i+1)%9].broken)return
      s.slump=(s.slump??-.19)+dt
      if(s.slump<0)return
      s.settling=true
      s.slump=-.074
      const cut=s.cuts.at(-1)
      const origin=s.remaining.reduce((a,b)=>dist(a,cut.x,cut.y)<dist(b,cut.x,cut.y)?a:b)
      const loose=s.remaining.filter(p=>dist(p,origin.x,origin.y)<.076)
      s.remaining=s.remaining.filter(p=>!loose.includes(p))
      const start=bodies.length
      const a=s.angle+.64*jitter()
      for(const sac of loose){
        const p=launch(s,'pulp',sac,a,.16+.14*random(),.043+.009*random(),0)
        p.source=sac.source;p.turn=p.angle;p.twigs=0
        p.tail={x:sac.x,y:sac.y,radius:p.radius}
      }
      weave(s,start)
      const left=Math.round(62*s.remaining.length/36)
      for(let i=0;i<s.juice-left;i++)launch(s,'juice',loose[i%loose.length],a,.044,.016,0)
      s.juice=left
      const chip=launch(s,'chip',origin,a,.24,sqrt(.00059*loose.length),.04)
      chip.canSplit=chip.radius>.037
      wake(.86)
    }
    function burst(f) {
      const s=f.part
      if(!s||f.struck.has(s))return
      f.struck.add(s)
      const first=!s.broken
      const pockets=fracture(s,f,first)
      if(!pockets.length)return
      crackPattern(f,s)
      if(first)s.fibre=look('pulp',[0,1,2,3,4,5,6,7])
      s.broken=true
      s.crackX=f.x;s.crackY=f.y;s.kick=1;s.strain=0
      const amount=pockets.length/36
      const power=clamp((first? .58:.39)+amount*.43+.22*clamp(f.speed/2))
      const a=s.angle+choose('thrust',[-.58,-.3,0,.27,.65])+jitter()*.21
      const drag=choose('fibre',[.23,.38,.54,.67])
      const start=bodies.length
      for(const [i,origin] of pockets.entries()){
        const p=launch(s,'pulp',origin,a+jitter()*1.8,
          (.09+.62*random())*power,.046+random()*.016,random()*.16)
        // A wet sac has a leading lobe and a trailing end. Both move,
        // but the thin end lags behind the spray and the fingertip.
        p.twigs=0
        p.source=origin.source
        p.turn=p.angle
        p.tail={x:origin.x,y:origin.y,radius:p.radius}
        confine(p.tail,true)
        // Leave the first real sac at the bite, even for a narrow tip.
        if(i===0){
          p.x=f.x;p.y=f.y
          p.root={x:f.x,y:f.y}
          confine(p)
        }else if(random()<drag)p.root=origin
      }
      if(first)connect(s,start)
      weave(s,start)
      spray(s,pockets,power,s.angle)
      crack(s,pockets,a,power)
      f.surface='pulp'
      event(first?'burst':'tear',f,power,'pulp',0,amount)
      wake(1.22)
    }
    // Repressing a torn wedge spends its local reserves. Pulp stays
    // movable when dry, but never restocks juice or a sugar plate.
    function repress(f){
      const s=f.part
      if(!s||f.struck.has(s))return
      // A loose plate consumes the press before the soft layer below.
      if(chips.some(p=>p.canSplit&&p.age>.13&&dist(p,f.x,f.y)<p.radius+.018)){
        f.struck.add(s)
        return
      }
      const before=s.cuts.length
      if(inside(s,f.x,f.y))burst(f)
      f.struck.add(s)
      if(before!==s.cuts.length)return
      const drops=Math.min(s.reserve,choose('squeeze',s.mash>.55?[0,1,2]:[1,2,3,4]))
      const a=s.angle+choose('drip',[-1.12,-.46,.09,.7,1.18])
      const strength=(.42+random()*.31)*(1-.45*s.mash)
      for(let i=0;i<drops;i++){
        launch(s,'juice',f,a+jitter()*.56,(.87+random()*1.3)*strength,
          .011+random()*.012,.12+random()*.43)
      }
      s.reserve-=drops
      s.mash=clamp(s.mash+.04*strength)
      for(const p of bodies){
        if(p.part!==s||p.kind!=='pulp')continue
        const push=clamp(1-dist(p,f.x,f.y)/.14)*strength
        p.vx+=cos(a)*push;p.vy+=sin(a)*push
        p.mash=clamp(p.mash+.35*push)
      }
      event('squeeze',f,strength,'pulp',0,drops/4)
      wake(.81)
    }
    // A second press fractures a large plate into smaller splinters.
    // Conserve projected sugar area and never refill a consumed plate.
    function splinter(p,f) {
      p.canSplit=false
      const r=p.radius
      const count=choose('splinters',r>.051?[2,3,4,5]:[2,3,4])
      const arc=p.angle+PI*jitter()
      const shares=Array.from({length:count},()=>.27+random())
      const area=r*r/shares.reduce((a,b)=>a+b)
      p.radius=sqrt(shares[0]*area)
      p.spin+=jitter()*32
      p.vz=.31+random()*.22
      for(let i=1;i<count;i++){
        const piece=launch(p.part,'chip',p,arc+2*PI*(i+jitter()*.53)/count,
          .29+.45*random(),sqrt(shares[i]*area),.32+random()*.33)
        piece.spin+=jitter()*37
      }
      event('crush',f,r*12,'chip')
      wake()
    }
    function down(id,x,y) {
      const h=hit(x,y)
      if(!h||fingers.has(id))return false
      const f={...h,x,y,tx:x,ty:y,id,age:0,load:0,struck:new Set(),speed:0,pressure:0,travel:0}
      f.fold=look('film',[.25,1.12,2.53,3.27,4.71,5.45])
      f.roll=look('roll-'+h.surface,[.12,.74,1.35,1.89,2.33,2.93])
      f.nextFold=.075
      f.target=f.roll
      fingers.set(id,f)
      if(h.surface==='pith'&&pith.grip===null)pith.grip=id
      event('touch',f,.48)
      wake()
      return true
    }
    function move(id,x,y) {
      const f=fingers.get(id)
      if(f){f.tx=x; f.ty=y; wake()}
    }
    function up(id) {
      const f=fingers.get(id)
      if(!f)return
      if(f.surface==='shell'&&f.age<.095&&f.travel<.02&&opening(f.part,f.x,f.y)<0)burst(f)
      else if(f.age<.056&&f.travel<.02){
        if(f.surface==='pulp')repress(f)
        const piece=chips.find(p=>p.canSplit&&p.age>.13&&dist(p,f.x,f.y)<p.radius+.018)
        if(piece)splinter(piece,f)
      }
      event('release',f,.27+.28*f.pressure)
      if(pith.grip===id)pith.grip=null
      fingers.delete(id)
      wake()
    }
    function cancel(){pith.grip=null;fingers.clear();wake()}
    function limitFibre(p){
      const length=dist(p.tail,p.x,p.y)
      const limit=p.radius*(1.26-.32*p.mash)
      if(length>limit){
        p.tail.x=p.x+(p.tail.x-p.x)*limit/length
        p.tail.y=p.y+(p.tail.y-p.y)*limit/length
      }
    }
    function coupling(d){
      const t=clamp((.15-d)/.087)
      return t*t*(3-2*t)
    }
    // Move the pulp already under the pad before sampling the next
    // contact. The centre travels with the finger, the fringe slips.
    function pull(f,dx,dy){
      if(pith.grip===f.id){
        const oldX=pith.x,oldY=pith.y
        pith.x+=dx;pith.y+=dy
        pith.vx=pith.vy=0
        confine(pith,true)
        pith.mash=clamp(pith.mash+dist(pith,oldX,oldY)*.48)
        pith.radius=.028-.012*pith.mash
      }
      // A pinched sac keeps its grip across a seam until the fibres
      // part or the pad slips off. Two fingers may hold opposite ends.
      if(!f.bundle&&f.surface==='pulp'){
        const near=links.filter(l=>!l.deep&&!l.broken&&dist(l.p,f.x,f.y)<.081)
        if(near.length)f.bundle=near
      }
      // Rubbing across the navel can free membrane tips from already
      // torn wedges. Keep every tip that still supports an intact sac.
      if(f.travel>.03&&dist(navel,f.x,f.y)<.074){
        for(const s of parts)if(s.broken)s.frayed=true
      }
      for(const p of bodies){
        if(p.z>.007)continue
        const lifted=pith.grip===f.id&&pith.loose
        const front=coupling(dist(p,f.x,f.y)-(lifted ? .018 : 0))
        const back=p.tail?coupling(dist(p.tail,f.x,f.y)):0
        const grip=Math.max(front,back)
        if(!grip)continue
        // Ties are to individual sacs. Never move the shared jet outlet
        // or pull untouched fibres from another part of the segment.
        if(p.root&&grip>.12&&f.travel*grip>.009)p.root=null
        // The wet underside of loose pith takes a film of juice with it.
        if(lifted&&p.kind==='juice'){
          p.x+=dx*front*.48;p.y+=dy*front*.48
          confine(p)
        }
        if(p.kind!=='pulp')continue
        const pinched=f.bundle?.some(l=>l.p===p&&!l.broken)
        const carry=pinched?1:grip*(1-.22*(1-grip)*p.seed)
        p.x+=dx*carry
        p.y+=dy*carry
        p.tail.x+=dx*back*.72
        p.tail.y+=dy*back*.72
        confine(p.tail,true)
        const slip=1-.78*grip
        p.vx*=slip;p.vy*=slip
        confine(p)
        limitFibre(p)
      }
    }
    function press(f,dt) {
      const dx=f.tx-f.x,dy=f.ty-f.y,d=hypot(dx,dy)
      f.speed=d/dt
      f.age+=dt
      f.pressure=clamp(f.age*9)
      const prev=f.travel
      f.travel+=d
      if(f.travel>=f.nextFold&&f.surface){
        f.nextFold=f.travel+.091
        f.target=look('knead',[.14,.81,1.29,1.95,2.59,3.03])
      }
      f.roll+=(f.target-f.roll)*(1-Math.exp(-d*24))
      // Walk a fast pointer through the same contour used by slower strokes.
      const steps=Math.max(1,Math.ceil(Math.min(d,2)/.026))
      for(let i=0;i<steps;i++){
        if(f.bundle&&!f.bundle.some(l=>!l.broken&&dist(l.p,f.x,f.y)<.12))f.bundle=null
        if(d&&(f.surface==='pulp'||pith.grip===f.id||f.bundle))pull(f,dx/steps,dy/steps)
        f.x+=dx/steps; f.y+=dy/steps
        const h=pith.grip===f.id&&dist(pith,f.x,f.y)<.068?{surface:'pith'}:hit(f.x,f.y)
        if(h?.surface==='pith'&&pith.grip===null&&f.travel<.035)pith.grip=f.id
        if(f.surface!==h?.surface||f.part!==h?.part)f.load=0
        f.surface=h?.surface; f.part=h?.part
        if(f.surface==='pulp'&&f.age>=.055&&f.travel<.026)repress(f)
        if(f.surface==='shell'&&!f.struck.has(f.part)){
          f.load+=(dt+d*2.3)/steps
          const s=f.part
          crackPattern(f,s)
          s.strain=clamp(f.load/.094)
          s.crackX=f.x;s.crackY=f.y
          // The shell gives very little until the fracture threshold.
          f.pressure=.26*s.strain*s.strain
          if(f.load>=.094){burst(f);f.pressure=1.18}
        }
        if(!h||(!d&&f.age>.125))continue
        const amount=Math.min(.036,d/steps),push=amount?amount*.96:dt*.16
        for(const p of bodies.concat(chips)){
          const rx=p.x-f.x,ry=p.y-f.y,dist=hypot(rx,ry)
          if(dist>.132)continue
          if(p.canSplit&&p.age>.13&&dist<p.radius+.019&&(amount>.003||f.age>=.055)){
            splinter(p,f)
          }
          const k=(1-dist/.132)**2
          const mud=p.kind==='pulp',wet=p.kind==='juice'
          // On an isolated wet patch the finger carries the surface
          // forward. Pressing on pulp still squeezes juice to either side.
          const sweep=wet&&amount&&f.surface==='juice'
          if(wet&&p.z>.004)continue
          const radial=mud? .34:sweep? .4:1
          const drag=wet&&!sweep? .37:.74
          if(wet&&amount&&k>.08)p.run=Math.max(.54,p.run)
          const force=push*k*(wet?30:13)
          p.vx+=force*(radial*rx/(dist+.002)+drag*dx/(d+.0001))
          p.vy+=force*(radial*ry/(dist+.002)+drag*dy/(d+.0001))
          if(mud||(p.kind==='chip'&&!p.canSplit)){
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
    // Slack fibres exert no force. Tension is relative to surviving
    // fruit, never a spring to the original centre.
    function tension(dt){
      let fx=0,fy=0,loaded=0
      // The membrane of a closed wedge shares the pull until its tip
      // peels off. Once opened, the mobile sacs carry tension.
      const travel=dist(pith,navel.x,navel.y)
      if(!pith.loose)for(const s of parts){
        const j=s.join
        if(s.broken||j.broken)continue
        const dx=j.x-pith.x,dy=j.y-pith.y,d=hypot(dx,dy)
        // Even the near side peels away gradually as the core rolls past it.
        const give=.056+.018*cos(s.angle*4)+(s.i%2===0 ? .079 : 0)
        j.stress=clamp(Math.max((d-j.slack)/give,(travel-j.peel+.032)/.032))
        if(!j.stress)continue
        if(j.stress>=1){
          j.broken=true
          event('pluck',j,.51,'pith',0,.56)
          continue
        }
        const force=j.stress*dt*.87/d
        fx+=dx*force;fy+=dy*force
      }
      for(const l of links){
        const seam=l.seam
        if(seam&&!seam.peeled){
          const {rim,neighbour,reach}=seam
          if(neighbour.broken||dist(l.p,rim.x,rim.y)>reach)seam.peeled=true
        }
        if(l.broken){l.age+=dt;continue}
        const p=l.p,dx=p.x-pith.x,dy=p.y-pith.y,d=hypot(dx,dy)
        const before=l.stress
        if(d>.001)l.angle=atan2(dy,dx)
        l.stress=clamp((d-l.rest)/l.give)
        if(!l.stress)continue
        const x=dx/d,y=dy/d
        if(l.stress>.17)p.root=null
        if(l.stress>=1){
          l.broken=true
          l.turn=p.angle
          l.length=d
          p.vx+=x*.083;p.vy+=y*.083
          pith.vx-=x*.046;pith.vy-=y*.046
          event('pluck',{x:pith.x+dx*l.split,y:pith.y+dy*l.split,part:l.part},
            .51+.32*clamp((1-before)/dt*.14),'pith',0,l.width/.0042)
          wake(.63)
          continue
        }
        if(before<.33&&l.stress>=.33&&fingers.size)event('strain',p,.45+l.stress*.4,'pith',d-l.rest,l.stress)
        const force=l.stress*dt
        let held=false
        for(const f of fingers.values())if(f.bundle?.includes(l)){held=true;break}
        const yieldRate=held ? .64 : l.deep ? 3.2 : 5.4
        p.vx-=x*force*yieldRate;p.vy-=y*force*yieldRate
        const share=l.deep ? .24 : 1
        fx+=x*force*share;fy+=y*force*share;loaded+=share
      }
      if(pith.grip===null){
        const mass=1+loaded*.16
        const response=links.length>6 ? 3.65 : 2.46
        const damping=Math.exp(-dt*20)
        pith.vx=(pith.vx+fx*response/mass)*damping
        pith.vy=(pith.vy+fy*response/mass)*damping
        pith.x+=pith.vx*dt;pith.y+=pith.vy*dt
        confine(pith)
      }
      if(parts.every(s=>s.broken||s.join.broken))pith.loose=true
    }
    // Local pressure relaxation on the tabletop. Juice spreads more easily
    // than the interlocking pulp. Airborne drops only couple on landing.
    // Spatial hash in world coordinates. Crossing a screen edge does not
    // destroy liquid or introduce a wall. Rewrapping recovers the same mass.
    const cells=new Map()
    const buckets=[]
    function relax(dt){
      cells.clear()
      let used=0
      for(const p of bodies){
        if(p.z>.007)continue
        const cell=Math.floor(p.x*18)+65536*Math.floor(p.y*18)
        for(const off of [-65537,-65536,-65535,-1,0,1,65535,65536,65537]){
          const near=cells.get(cell+off)
          if(!near)continue
          for(const q of near){
            const dx=p.x-q.x,dy=p.y-q.y,d2=dx*dx+dy*dy
            const flow=p.kind==='juice'&&q.kind==='juice'
            // Nearby layers exchange momentum. Keep the surface continuous
            // when a fingertip displaces the thinner leading edge.
            if(flow&&d2<.0025){
              const rate=p.released>0||q.released>0? .42:6
              const amount=dt*rate*(1-d2/.0025)
              const vx=(q.vx-p.vx)*amount,vy=(q.vy-p.vy)*amount
              p.vx+=vx;p.vy+=vy;q.vx-=vx;q.vy-=vy
            }
            const gap=(p.radius+q.radius)*(flow? .285:p.kind===q.kind? .326:.065)
            if(d2>=gap*gap)continue
            const d=sqrt(d2)+1e-6, k=(gap-d)*dt*105/d
            p.vx+=dx*k;p.vy+=dy*k;q.vx-=dx*k;q.vy-=dy*k
          }
        }
        let bucket=cells.get(cell)
        if(!bucket){
          bucket=buckets[used]??=[]
          used++
          bucket.length=0
          cells.set(cell,bucket)
        }
        bucket.push(p)
      }
    }
    function step(dt) {
      if(awake<=0&&!fingers.size)return false
      advanceFilm(dt)
      awake-=dt;edgeDelay-=dt;splashDelay-=dt;pourDelay-=dt
      for(const s of parts){
        settle(s,dt)
        s.strain=Math.max(0,s.strain-dt*7)
        s.kick=Math.max(0,s.kick-dt*5.6)
      }
      for(const f of fingers.values())press(f,dt)
      if(awake<=0)return false
      if(squeeze)gather(pith,pith.seed)
      drawTogether(dt)
      if(links.length)tension(dt)
      relax(dt)
      let flux=0,outlet,fastest=0
      for(const p of bodies.concat(chips)){
        const wet=p.kind==='juice', chip=p.kind==='chip'
        p.age+=dt
        p.z+=p.vz*dt
        p.vz-=dt*9.4
        if(bounds.sealed && p.z>.019){p.z+=(.019-p.z)*(duration?squeeze:1);p.vz=-.08}
        if(p.z<=0){
          if(wet&&p.z<0){
            p.run=p.jet? .58:.84
            if(p.jet&&!bounds.sealed){
              // Oblique impacts fan out. Tangential motion disperses the
              // individual drops without bending the freshly emitted jet.
              const side=p.spin*.12, vx=p.vx
              p.vx-=side*p.vy
              p.vy+=side*vx
            }
          }
          if(wet&&p.vz<-.62&&splashDelay<=0){
            event('splash',p,-p.vz*.68,'juice')
            splashDelay=.085
          }
          p.z=p.vz=0
        }
        // Larger juice drops wet the surface and flatten after landing.
        // Their mass is fixed. Fine spray beads keep their rounded meniscus.
        if(wet&&p.z===0){
          if(bounds.sealed)p.stretch*=duration?1-squeeze:0
          const base=p.radius/p.footprint
          const spread=clamp((base-.007)/.009)
          const target=1+(bounds.spread-1)*spread
          const growth=(target-p.footprint)*(1-Math.exp(-dt*11))
          p.run=Math.max(0,p.run-dt)
          if(p.released>0)p.released=Math.max(0,p.released-dt)
          p.head*=Math.exp(-dt*.92)
          if(!p.root)p.vy+=bounds.slope*spread*dt*clamp(p.run*2.5)
          const speed=hypot(p.vx,p.vy)
          if(p.age>.115&&p.run>0&&speed>.135&&!p.root){
            flux+=speed*base
            if(speed>fastest){fastest=speed;outlet=p}
          }
          // The front wets a longer path along the flow. Relax towards
          // a shorter mark as the water settles, retaining its direction.
          if(!bounds.sealed){
            const mark=(.06+.34*p.seed)*spread+clamp(speed*.8)*.53
            p.stretch+=(mark-p.stretch)*(1-Math.exp(-dt*14))
          }
          p.footprint+=growth
          p.radius=base*p.footprint
        }
        if(p.root){
          // Unstretched fibres keep freshly exposed pulp moist and attached.
          p.vx+=(p.root.x-p.x)*dt*(wet?57:171)
          p.vy+=(p.root.y-p.y)*dt*(wet?57:171)
        }
        if(wet&&p.vx*p.vx+p.vy*p.vy>.008){
          p.angle=atan2(p.vy,p.vx)
          if(p.z>0)p.stretch=clamp(hypot(p.vx,p.vy)*.36,0,.73)
        }
        const drag=p.z>0?1.1:wet?(p.root?9:bounds.drag+(p.run>0?0:9)):chip?10:12-p.mash*3
        // Packed pulp loses momentum against the seam instead of springing back.
        const packed=bounds.sealed&&p.tail&&!duration&&pith.loose
          ? clamp(1-Math.min(p.x-bounds.minX,bounds.maxX-p.x,p.y-bounds.minY,bounds.maxY-p.y)/.19) : 0
        const k=Math.exp(-dt*(drag+packed*35))
        p.vx=clamp(p.vx*k,-3,3);p.vy=clamp(p.vy*k,-3,3)
        p.x+=p.vx*dt;p.y+=p.vy*dt
        if(!wet)p.angle+=dt*(p.spin+(p.vx-p.vy)*2)
        p.spin*=k
        if(squeeze){
          gather(p,p.seed)
          if(p.tail)gather(p.tail,p.seed)
        }
        confine(p)
        if(p.tail){
          confine(p.tail,true)
          limitFibre(p)
        }
      }
      if(flux>.022&&pourDelay<=0){
        event('trickle',outlet,flux*3.2,'juice')
        pourDelay=.18
      }
      return true
    }
    function reset(){
      bodies.length=chips.length=0
      fingers.clear()
      newFruit()
      film=from=Number(bounds.sealed)
      duration=elapsed=squeeze=0
      awake=splashDelay=edgeDelay=pourDelay=0
    }
    return {parts,fingers,bodies,chips,pith,links,veins,down,move,up,cancel,step,reset,hit,setBoundary,
      get film(){return film},
      get active(){return awake>0}}
  }
  return {create,point,shape,opening,navel,scale,cx,cy}
})()
if (typeof module !== 'undefined') module.exports=Mandarin

;
// Mono 48 kHz takes from assets/foley.js. Keep sample history and sound
// variation local so a muted replay has exactly the same fruit physics.
function createMandarinAudio(seed = crypto.getRandomValues(new Uint32Array(1))[0]) {
  let ctx, tone, master, muted = false, disposed = false
  let profile = {film:false, treble:0}
  const streamed = typeof FOLEY_TAKES === 'function' ? FOLEY_TAKES({}) : null
  const hands = new Map(), voices = new Set(), bank = new Map()
  // Every action and material gets a private stream and history. Resetting
  // a bag clears voices, never the last picks. Tests can pass a session seed.
  const streams = new Map()
  function stream(key) {
    if (!streams.has(key)) {
      let state = seed
      for (const c of key) state = Math.imul(state ^ c.charCodeAt(0), 16777619)
      const random = () => {
        state = (state + 0x9e3779b9) | 0
        let n = Math.imul(state ^ state >>> 16, 0x21f0aaad)
        n = Math.imul(n ^ n >>> 15, 0x735a2d97)
        return ((n ^ n >>> 15) >>> 0) / 4294967296
      }
      const recent = []
      function draw(count, eligible) {
        // Leave at least two choices open, even in the three-take pools.
        let available = []
        for (let i=0; i<count; i++) {
          if (!recent.includes(i) && (!eligible || eligible.includes(i))) available.push(i)
        }
        if (eligible && available.length<2) available=eligible.filter(i=>i!==recent.at(-1))
        const chosen = available[Math.floor(random()*available.length)]
        recent.push(chosen)
        if (recent.length > Math.min(4, Math.floor(count/2))) recent.shift()
        return chosen
      }
      streams.set(key, {random, draw})
    }
    return streams.get(key)
  }
  const clamp = n => Math.max(0, Math.min(1, n))
  // Prepare the output device while WebGL is warming up. Only a user
  // gesture resumes a suspended context. Only a hit schedules a source.
  function prepare() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (disposed || !Audio) return
    if (!ctx) {
      ctx = new Audio({latencyHint:'interactive'})
      master = ctx.createGain()
      master.gain.value = muted ? 0 : 1
      const guard = ctx.createWaveShaper()
      guard.curve = Float32Array.from({length:4097}, (_, i) => {
        const x = i / 2048 - 1
        return Math.abs(x) < .8 ? x : Math.sign(x) * (.8 + .16 * Math.tanh((Math.abs(x)-.8)/.16))
      })
      master.connect(guard).connect(ctx.destination)
      tone = ctx.createBiquadFilter()
      tone.type = 'highshelf'
      tone.frequency.value = 2850
      tone.gain.value = profile.treble
      tone.connect(master)
    }
  }
  function unlock() {
    if(muted||disposed)return
    prepare()
    LabPlayer.resumeAudio(ctx)
  }

  // Each little fluid impact excites several short rising resonances. The
  // pressure event makes a fine spray, landing events make a few larger drops.
  function droplets(spray, index) {
    const {random:rand} = stream('water/'+spray+'/'+index)
    const density = spray ? 21+index*4 : 3+index
    const pitch = (spray ? 1250 : 770) * (1.17-.045*index)
    const b = ctx.createBuffer(1, spray ? 9600 : 5500, 48000)
    const samples = b.getChannelData(0)
    for (let j=0; j<density; j++) {
      const freq = pitch * (1 + 2.2*rand())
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
    return b
  }

  // Both fingers share the same per-action pools. Decode each take once.
  function pick(name, pool) {
    if (streamed?.[name]) {
      const takes=streamed[name]
      const index=pool.draw(name==='slide'?16:takes.length)
      return {buffer:takes[index%takes.length].buffer,index}
    }
    if (!bank.has(name)) {
      bank.set(name, (name === 'spray' || name === 'drop' ? Array(8).fill(null) : FOLEY_TAKES[name])
        .map(pcm => ({pcm})))
    }
    const takes = bank.get(name)
    // Two long recordings provide 16 distinct short wet strokes.
    const index = pool.draw(name === 'slide' ? 16 : takes.length)
    const take = takes[index % takes.length]
    if (!take.buffer) {
      if (take.pcm) {
        const raw = atob(take.pcm)
        take.buffer = ctx.createBuffer(1, raw.length/2, 48000)
        const data = take.buffer.getChannelData(0)
        for (let i=0; i<data.length; i++) {
          data[i] = ((raw.charCodeAt(2*i) << 16 | raw.charCodeAt(2*i+1) << 24) >> 16)/32768
        }
      } else take.buffer = droplets(name === 'spray', index)
    }
    return {buffer:take.buffer, index}
  }

  function fade(v) {
    const now = ctx.currentTime
    v.envelope.gain.cancelScheduledValues(now)
    v.envelope.gain.setTargetAtTime(0, now, .004)
    v.source.stop(Math.min(v.end,now+.022))
    voices.delete(v)
  }

  let lastBurst, lastCrush, lastSplash, lastEdge, lastFilm, lastStrain, lastPluck, lastFray
  function reset() {
    for (const v of voices) fade(v)
    hands.clear()
    lastBurst = lastCrush = lastSplash = lastEdge = lastFilm = -1
    lastStrain = lastPluck = lastFray = -1
  }
  reset()
  function mode(next) {
    profile = next
    if (!ctx) return
    tone.gain.setTargetAtTime(profile.treble, ctx.currentTime, .113)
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

  function event({type, x, surface, id, mash = 0, power = .6, distance = 0, amount = .52}) {
    if (!ctx || muted || disposed) return
    const now = ctx.currentTime
    const pan = (clamp(x)-.5)*1.32
    const force = .62 + .38*clamp(power)
    const soft = clamp(mash)
    const yieldSize = clamp(amount)
    const wet = surface === 'juice' || surface === 'pulp'
    if (type === 'touch' || (type === 'rub' && !hands.has(id))) {
      hands.set(id, {travel:0, fold:0, next:0, accent:0, remaining:0})
    }
    const hand = hands.get(id)
    // Recipes vary the distribution and number of chips or wet accents.
    // Draw only when the corresponding pressure or motion threshold fires.
    const recipe = part => stream(type+'/'+part)
    const jitter = part => recipe(part).random()

    function play(name, level, speed = 1, delay = 0, spread = 0, stroke = false, decay = 0) {
      const film = name === 'film' || name === 'rustle' || name === 'tension'
      if (film && !profile.film) return
      const source = ctx.createBufferSource(), envelope = ctx.createGain()
      const stereo = ctx.createStereoPanner(), at = now + delay
      const pool = recipe(name)
      const {buffer, index} = pick(name, pool)
      source.buffer = buffer
      source.playbackRate.value = speed * (.91 + pool.random()*.18)
      // Anchor the wet impact. Apply the same quarter-width to motion and chips.
      stereo.pan.value = name === 'core' || name === 'press' ? 0 : .25*(pan + spread)
      // The three shell recordings differ in first-attack energy.
      const trim = name === 'shell' ? ([1, 1.12, 1.34][index] ?? 1) : 1
      const mask = film ? .31+.69*clamp((now-lastPluck)/.111) : 1
      const gain = level * mask * trim * force / Math.sqrt(Math.max(1, hands.size))
      source.connect(envelope).connect(stereo).connect(film ? master : tone)
      const v = {source, envelope, film, strain:type==='strain', stroke:stroke && type !== 'trickle', id, end:Infinity}
      voices.add(v)
      source.onended = () => voices.delete(v)
      if (stroke) {
        // Short overlapping grains follow real motion. Stop driving the
        // material when the finger rests, even if it is still touching.
        const duration = Math.min(.18, source.buffer.duration/source.playbackRate.value)
        const phase = name === 'slide' ? (Math.floor(index/2)+pool.random())/8 : pool.random()
        const offset = phase*Math.max(0,source.buffer.duration-duration*source.playbackRate.value)
        envelope.gain.value = 0
        envelope.gain.setValueAtTime(0, at)
        envelope.gain.linearRampToValueAtTime(gain, at+(v.strain ? .062 : .026))
        envelope.gain.setTargetAtTime(0, at+duration*(v.strain ? .56 : .47), .024)
        source.start(at,offset)
        v.end=at+duration
        source.stop(v.end)
      } else {
        // Keep the wet onset synchronous. Give the first short cracks
        // room under the film before the body rises to its normal level.
        if (profile.film && (type === 'burst' || type === 'tear') && (name === 'press' || name === 'core' || name === 'spray')) {
          envelope.gain.setValueAtTime(.34*gain, at)
          envelope.gain.linearRampToValueAtTime(gain, at+.059)
        } else if (decay) {
          envelope.gain.setValueAtTime(gain,at)
          envelope.gain.setTargetAtTime(0,at+decay,.012)
        } else envelope.gain.value = gain
        source.start(at)
      }
    }

    switch (type) {
      case 'touch':
        play('rustle', 3.0, .94)
        if (surface === 'shell') play('give', .47, 1.18)
        if (surface === 'pith') play('grain', .47, 1.07, 0, 0, true)
        if (wet) play(surface === 'juice' ? 'release' : 'fold', .67, 1.2-.24*soft)
        break
      case 'strain': {
        // A short damp rasp as slack runs out. Resting under tension
        // cannot start new grains, even with two fingers on the fruit.
        if (!distance || now-lastStrain<.078) break
        lastStrain=now
        const pattern=recipe('fibres').draw(4)
        play('grain', 1.52, .95+.27*yieldSize, 0, 0, true)
        if (pattern!==1) play('pull', .74, 1.13, .006, -.04, true)
        if (pattern>=2) play('slide', .57, 1.3, .014, .06, true)
        break
      }
      case 'fray': {
        // Fine side fibres separate with a softer damp rasp than the main stem.
        if (now-lastFray<.116 || now-lastPluck<.072 || now-lastBurst<.15) break
        lastFray=now
        const pattern=recipe('membrane').draw(4)
        play('grain', 1.04*power, 1.13, 0, 0, false, .032)
        if (pattern!==0) play(pattern===1?'slide':'pull',.45*power,1.29,.008,.04,false,.039)
        if (pattern===3) play('grit',.34*power,1.43,.019,-.07,false,.021)
        break
      }
      case 'pluck': {
        // A filament parts at the break point. Its small wet tick is
        // independent of finger release and of the brittle shell.
        if (!yieldSize || now-lastPluck<.024) break
        const weight=(.68+.41*yieldSize)*(.56+.44*clamp((now-lastPluck)/.11))
        lastPluck=now
        for (const v of voices) if (v.strain || (v.film && v.stroke)) fade(v)
        const pattern=recipe('ends').draw(5)
        play('release', 1.35*weight, 1.48-.21*yieldSize, 0, 0, false, .043)
        if (pattern!==1) play('grit', .93*weight, 1.32, .003, .04, false, .024)
        if (pattern>=2) play('pull', .58*weight, 1.41, .008+jitter('fray')*.026, -.06, false, .044)
        if (pattern===4) play('grain', .56*weight, 1.27, .018, 0, true)
        break
      }
      case 'burst': {
        // One rupture drives the brittle attack and wet body on the same
        // clock. Nearby simultaneous segments share the weight of the hit.
        const crowded = 1-clamp((now-lastBurst-.15)/.26)
        const strength = .54 + .46*clamp((now-lastBurst)/.15)
        lastBurst = now
        // The hard leading edge and the fruit open together. A few chips
        // strike their neighbours before the finer trailing sugar settles.
        const bite = strength*(1-.28*crowded)*(profile.film ? 1.19 : 1)
        const width = .8+.46*yieldSize
        const pattern = recipe('fracture').draw(6)
        // A small opening can give a tight snap or a rapid brittle
        // flutter. A wider one can also expose a heavier wet impact.
        // These first milliseconds vary independently of the falling chips.
        const attack = recipe('onset').draw(6, yieldSize<.39 ? [0,1,2,3] :
          yieldSize>.58 ? [1,3,4,5] : [0,1,2,3,4,5])
        // shell rate, shell weight, wet weight, plate delay, shell decay
        const [rate,edge,wetLevel,gap,decay] = [
          [1.58,1.12,.67,.068,.029], [1.26,1.05,1.28,.009,.057],
          [1.47,1.08,.95,.026,.038], [1.41,1.15,.87,.002,.047],
          [1.20,1.12,1.56,.047,.080], [1.33,1.09,1.18,.019,.034]
        ][attack]
        play('shell', edge*bite, rate, 0, 0, false, decay)
        play('press', wetLevel*strength*width*(1-.19*crowded), 1.32-.22*yieldSize)
        play('spray', 1.38*strength*width, .97, .005, pan*.32)
        if (attack===1 || attack===4) play('core', .82*strength*(1-.33*crowded), 1.14)
        if (attack===2 || attack===5) play('fissure', .82*bite, 1.29, attack===2 ? .014 : .033, .11)
        if (attack===3) play('grit', 1.27*bite, 1.36, .007, .12)
        if (attack===4) play('pull', .79*strength, 1.12, .017, .08)
        play('plate', (attack===0 ? .58 : 1.12)*bite, 1.31, gap, -.09)
        if (pattern !== 1 && pattern !== 4)
          play('split', 1.28*bite, 1.24, gap+.012+jitter('splitGap')*.043, .14)
        if (pattern !== 2 && pattern !== 3)
          play('scatter', 1.06*strength, 1.36, .026+jitter('scatterGap')*.074, -.19)
        if (pattern >= 2 && yieldSize > .26)
          play('flakes', 1.17*strength, 1.17, .09+jitter('flakesGap')*.068, .22)
        if (profile.film) {
          const crease = recipe('crease').draw(4)
          play('film', 2.13*strength, 1.08, [.032,.052,.068,.041][crease])
          if (crease >= 2) play('rustle', 1.13*strength, 1.17, .082+jitter('filmGap')*.036, .11)
        }
        break
      }
      case 'tear': {
        // The broken lip opens a little farther, with no full shell hit.
        if (!yieldSize) break
        const size = (.62+.66*yieldSize)*(1-.33*soft)
        const pattern = recipe('fray').draw(5)
        play('split', 1.34*size, 1.22)
        play('pull', 1.27*size, 1.19-.17*soft)
        if (pattern < 3) play('grit', 1.21*size, 1.28, .008+jitter('gritGap')*.039, .12)
        if (pattern%2 === 0 && soft < .72) play('scatter', .91*size, 1.29, .023, -.13)
        if (pattern !== 2) play('spray', size, 1.04, .01, .14)
        play('film', 1.58*size, 1.13, .029)
        break
      }
      case 'squeeze': {
        // Only fresh compression or juice displacement makes a new sound.
        if (!yieldSize) break
        const size = .52+.58*Math.sqrt(yieldSize)
        const pattern = recipe('pulp').draw(5)
        play('fold', 1.11*size, 1.33-.29*soft)
        if (pattern <= 1 && soft < .66) play('pull', .71*size, 1.29, .013, -.09)
        if (pattern === 1 || pattern >= 3) play('slide', .87*size, 1.21, .012, .09, true)
        if (pattern !== 1 && pattern !== 3) play('drop', .79*size, .96, .014+jitter('dropGap')*.06, -.12)
        play('rustle', 1.64*size, 1.05)
        break
      }
      case 'crush': {
        // Only a newly broken fragment emits this event. Nearby chips share
        // a softer accent, never the whole shell's impact or wet opening.
        const size = (.4+.6*clamp(power)) * (.45+.55*clamp((now-lastCrush)/.094))
        lastCrush = now
        play('split', 1.21*size, 1.33)
        const pattern = recipe('chips').draw(4)
        if (pattern !== 0) play('grit', .98*size, 1.36, .006+jitter('gritGap')*.035, -.11)
        if (pattern !== 1) play('flakes', 1.14*size, 1.23, .022+jitter('flakeGap')*.053, .15)
        if (pattern === 3) play('scatter', .62*size, 1.4, .019)
        break
      }
      case 'trickle': {
        // A moving rivulet has a broad, soft wet surface under the high
        // droplets. Its tail is driven by flow and survives lifting a finger.
        if (power <= 0) break
        const flow = Math.sqrt(clamp(power))
        // Thin out the resonant spray after the jet lands. Keep a few
        // irregular, higher droplets above a fading sheet of liquid.
        const tail = clamp((now-lastBurst-.19)/.27)
        play('slide', (1.56-.67*tail)*flow, 1.28, 0, -.07, true)
        const pattern = recipe('stream').draw(3)
        if (pattern !== 0) play('spray', (1.26-.84*tail)*flow, .71+.24*tail, .007, .14)
        if (pattern !== 1) play('drop', (.86-.34*tail)*flow, .88+.17*tail, .046+jitter('dropGap')*.065, -.13)
        break
      }
      case 'splash':
        if (now-lastSplash > .064) {
          lastSplash = now
          play('drop', profile.film ? .84 : 1.21, .87)
        }
        break
      case 'gather':
        if(profile.film)play('rustle',1.38*power,.95,0,.08)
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
        if (surface==='pith') {
          if (now>=hand.next) {
            play('grain', .72, 1.25, 0, -.04, true)
            play('slide', .53, 1.12, 0, .04, true)
            hand.next=now+.078+.036*jitter('pith')
          }
          break
        }
        if (!wet) break
        hand.travel += distance
        hand.remaining -= distance
        if (now >= hand.next) {
          // Hold a texture over a length of real travel. More crushed sacs
          // shift the choices from granular folds to a smooth wet glide.
          if (hand.remaining<=0 || hand.surface!==surface) {
            const pool = surface==='juice' ? [3,4,5] : soft<.32 ? [0,1,2,3] :
              soft<.64 ? [1,2,3,4] : [2,3,4,5]
            hand.texture = recipe('texture').draw(6,pool)
            hand.remaining = .16+.18*jitter('stretch')
            hand.surface = surface
          }
          const [body,water,grains,pace] = [
            [1.1,0,.71,.096],[.76,.37,.84,.062],[1.12,.45,0,.088],
            [.66,.93,.31,.074],[.54,1.18,0,.102],[.32,1.41,0,.064]
          ][hand.texture]
          if (surface==='pulp') play('paste', body*(1-.45*soft), 1.2-.29*soft, 0, -.1, true)
          if (water) play('slide', water*(.87+.22*soft), 1.1, 0, .06, true)
          if (grains && surface==='pulp' && soft<.55)
            play('grain', grains*(1-soft)**2, 1.18, 0, .17, true)
          hand.next = now+pace+.021*jitter('strokeGap')
        }
        if (hand.travel >= .086+.05*soft+.014*hand.texture && now >= hand.accent) {
          play(surface === 'juice' || jitter('softness') < soft ? 'release' : 'fold', 1.04, 1.24-.29*soft, 0, .08, true)
          hand.travel = 0
          hand.accent = now+.12+.06*jitter('accentGap')
        }
        break
      case 'release':
        hands.delete(id)
        for (const v of voices) if (v.id === id && v.stroke) fade(v)
        if (wet) play('release', .39, 1.08)
        play('rustle', .82, 1.03)
        if (profile.film) play('film', .84, 1.12, .011+jitter('filmGap')*.019, .12, true)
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
    uniform vec4 grips[5];
    uniform float height;
    out vec2 coord,local;
    out vec3 world;
    out float dent;
    void main(){
      vec2 p=pos;
      float z=height*sqrt(max(.0,1.-polar.y*polar.y))+.012*sin(polar.x*3.14159);
      dent=0.;
      for(int i=0;i<5;i++){
        vec2 d=pos-grips[i].xy;
        vec2 roll=vec2(cos(grips[i].w),sin(grips[i].w));
        float side=dot(d,roll);
        float pressure=grips[i].z*exp(-110.*dot(d,d)-62.*side*side)*(1.-smoothstep(.09,.155,length(d)));
        p+=roll*side*.15*pressure;
        dent+=pressure;
        p+=d*pressure*.32;
        z-=pressure*.081;
      }
      p.y+=dent*.027;
      world=vec3(p,z);
      coord=uv;local=polar;
      gl_Position=project(p);
    }
  `,`
    uniform sampler2D photo,breaks;
    uniform float wedge;
    uniform vec2 axis;
    uniform vec4 fracture;
    uniform float pattern;
    in vec2 coord,local;
    in vec3 world;
    in float dent;
    out vec4 frag;
    // A slit has a dark inner face and a much thinner lit edge.
    vec3 slit(vec3 col,float d,float strength,float width){
      float line=1.-smoothstep(.0003,.0023,abs(d)/width);
      float side=1.-smoothstep(.0004,.0036,abs(d-.0025*width)/width);
      col*=1.-.61*side*strength;
      return mix(col,vec3(1.,.977,.9),line*strength);
    }
    float depthAt(float i,vec2 p){
      vec2 uv=(p*95.+.5)/96.;
      uv.x=(uv.x+mod(i,9.))/9.;
      return texture(breaks,uv).r-.5;
    }
    void main(){
      float depth=depthAt(wedge,local);
      // Torn regions are drawn only by the moving pulp and juice.
      if(depth>.0)discard;
      vec3 col=texture(photo,coord).rgb;
      vec3 n=normalize(cross(dFdx(world),dFdy(world)));
      // Short hairlines grow from the loaded point and lose their
      // reflection as the individual sugar plates lift off.
      float stress=max(smoothstep(.025,.61,fracture.z),fracture.w);
      if(stress>.001){
        vec2 v=world.xy-fracture.xy;
        // Unequal paths turn and fork at different distances from
        // contact. Each wedge follows its own outward direction.
        float start=atan(axis.y,axis.x)+.39*fracture.x+pattern*1.37;
        float rays=3.+mod(pattern,4.);
        for(int i=0;i<6;i++){
          float k=float(i);
          if(k>=rays)break;
          float phase=start*3.+k*7.7+pattern;
          float a=start+6.283*k/rays+.44*sin(phase);
          vec2 along=vec2(cos(a),sin(a));
          float t=dot(v,along);
          float join=.044+.017*sin(phase*2.);
          float d=dot(v,vec2(-along.y,along.x));
          d+=.004*sin(92.*t+phase)*smoothstep(.0,.025,t)+.0012*sin(504.*t);
          d+=.47*cos(phase)*max(0.,t-join);
          float reach=stress*(.105+.032*cos(phase));
          float load=stress*step(0.,t)*(1.-smoothstep(reach*.64,reach,t));
          col=slit(col,d,load,1.22-.44*clamp(t*7.,.0,1.));
          if(mod(k+pattern,3.)<1.5 && t>join){
            float tooth=d+(.94+.22*sin(phase))*(t-join);
            col=slit(col,tooth,load*.89,.74);
          }
        }
      }
      // The fracture ends in the intact coating next door. Leave the
      // final short branch in place until that segment also gives way.
      float before=depthAt(wedge-1.,vec2(1.,local.y));
      float after=depthAt(wedge+1.,vec2(0.,local.y));
      float rim=min(before>.0?local.x:1.,after>.0?1.-local.x:1.);
      // A little pulp stays in the torn inner wall. Break up the smooth
      // radial edge while retaining the outer line of the hard glaze.
      float rough=sin(local.y*54.+wedge)*.009+sin(local.y*136.+pattern)*.006
        +sin(local.y*391.)*.003;
      rim-=rough+.014;
      if(rim<-.012)discard;
      // A newly exposed sugar lip inside the wedge catches a sliver of
      // light, then falls into shadow where the film still holds it down.
      float edge=(1.-smoothstep(.0,.104,-depth));
      col*=1.-.32*(1.-smoothstep(.015,.17,-depth));
      col+=vec3(1.,.96,.85)*edge*(.35+.25*sin(local.y*82.+local.x*43.));
      if(rim<.47){
        float side=local.x<.5?1.:-1.;
        float root=.67+.12*sin(axis.x*8.+axis.y*4.+side*9.);
        float path=local.y-root+side*(rim*.32-.48*max(0.,rim-.19));
        path+=.013*sin(rim*25.+root*35.)+.004*sin(rim*118.);
        float fade=1.-smoothstep(.21,.46,rim);
        col=slit(col,path*.31,fade*.92,.99);
        if(rim>.13)col=slit(col,(path-.71*(rim-.13))*.31,fade*.56,.75);
      }
      float glint=.5+.5*sin(49.*local.y+3.4*sin(19.*local.y)+8.*local.x);
      float lip=(1.-smoothstep(.005,.029,rim))*(.22+.78*glint);
      float spec=pow(max(0.,dot(n,normalize(vec3(-.42,-.34,1.)))),48.);
      col*=1.-.24*dent-.19*exp(-rim*19.);
      col+=vec3(1.,.92,.78)*(.47*lip+.38*spec*min(1.,dent*3.));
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
  const positions=new Float32Array(vertices)
  const mesh=buffer(positions,[2,2,2],true),count=vertices.length/54
  let currentForm
  function bindFruit(form){
    if(form===currentForm){mesh();return}
    currentForm=form
    // Source UVs stay on the original mandarin while the lobes change.
    for(let k=0;k<positions.length;k+=6){
      const p=Mandarin.shape({x:vertices[k],y:vertices[k+1]},form,vertices[k+5])
      positions[k]=p.x
      positions[k+1]=p.y
    }
    mesh(positions.length/6)
  }
  // Cache signed opening depth per wedge in its own curved coordinates.
  // Each patch is uploaded on fracture only. The untouched atlas remains
  // visible and hittable right up to the torn edge.
  const tile=96
  const openings=texture(6)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,tile*9,tile,0,gl.RED,gl.UNSIGNED_BYTE,null)
  solid.use()
  gl.uniform1i(solid.loc('breaks'),6)
  const previous=Array(9)
  const depth=new Uint8Array(tile*tile)
  function syncOpening(s){
    const last=s.cuts.at(-1)
    const cached=previous[s.i]
    if(cached?.cut===last&&cached?.frayed===s.frayed&&cached?.left===s.remaining.length)return
    previous[s.i]={cut:last,frayed:s.frayed,left:s.remaining.length}
    if(!last)depth.fill(0)
    else for(let j=0;j<tile;j++)for(let i=0;i<tile;i++){
      const p=Mandarin.point(s.i,i/(tile-1),j/(tile-1),s.form)
      const value=Mandarin.opening(s,p.x,p.y)
      depth[j*tile+i]=Math.max(0,Math.min(255,128+value*3900))
    }
    gl.activeTexture(gl.TEXTURE6)
    gl.bindTexture(gl.TEXTURE_2D,openings)
    gl.texSubImage2D(gl.TEXTURE_2D,0,s.i*tile,0,tile,tile,gl.RED,gl.UNSIGNED_BYTE,depth)
  }
  const shellTouch=new Float32Array(20),touch=new Float32Array(20),folds=new Float32Array(5)
  function drawFruit(sim){
    for(const s of sim.parts)syncOpening(s)
    fruitLayer()
    bindFruit(sim.parts[0].form)
    solid.use()
    gl.uniform4fv(solid.loc('view'),view)
    gl.uniform1f(solid.loc('height'),.19*sim.parts[0].form.height)
    gl.uniform4fv(solid.loc('grips'),shellTouch)
    for(const s of sim.parts){
      if(s.broken&&!s.remaining.length)continue
      const i=s.i
      gl.uniform2f(solid.loc('axis'),Math.cos(s.angle),Math.sin(s.angle))
      gl.uniform4f(solid.loc('fracture'),s.crackX,s.crackY,s.strain,s.kick)
      gl.uniform1f(solid.loc('wedge'),i)
      gl.uniform1f(solid.loc('pattern'),s.branch)
      gl.drawArrays(gl.TRIANGLES,i*count,count)
    }
  }

  const particleVertex=project+`
    layout(location=0) in vec4 pos;
    layout(location=1) in vec4 state;
    uniform float pixels;
    out vec4 material;
    out vec2 direction;
    void main(){
      gl_Position=project(pos.xy-vec2(0.,pos.z*.68));
      // Stretch wet particles along their trajectory. The reciprocal
      // transverse scale below keeps the projected area constant.
      float stretch=state.w>.01?state.z:0.;
      gl_PointSize=2.65*pos.w*pixels*(1.+stretch);
      material=vec4(state.yzw,pos.z);
      direction=vec2(cos(state.x),sin(state.x));
    }
  `
  const puddle=program(particleVertex,`
    uniform sampler2D photo;
    in vec4 material;
    in vec2 direction;
    layout(location=0) out vec4 depth;
    layout(location=1) out vec4 pulp;
    void main(){
      vec2 p=(gl_PointCoord-vec2(.5))*vec2(2.65,-2.65);
      vec2 q=mat2(direction.x,-direction.y,direction.y,direction.x)*p;
      float seed=material.x, wet=step(.01,material.z);
      float mash=material.y*(1.-wet);
      float air=smoothstep(.001,.015,material.w)*wet;
      if(wet>.5){
        float stretch=1.+material.y;
        q.y*=stretch*stretch;
        q.y+=.16*(seed-.5)*q.x*q.x;
        q.y*=1.+.18*q.x;
      }else{
        // Pulled fibres taper the detached pieces towards the torn end.
        q.y*=1.+(.24+.22*seed)*(1.-mash)+.24*q.x;
        q.y+=.13*sin(q.x*4.+seed*27.)+.041*sin(q.x*13.+seed*51.);
      }
      float d=dot(q,q);
      d+=wet*(1.-air)*(.055*sin(q.y*6.+seed*61.)*sin(q.x*5.+seed*26.)
        +.013*sin(q.y*16.+seed*8.)*sin(q.x*12.+seed*26.));
      float w=max(0.,1.-.76*d);
      if(w<=0.)discard;
      float pulpDepth=material.z<-.5 ? .066 : .097;
      float h=w*w*mix(pulpDepth,.265*material.z,wet);
      depth=vec4(wet,1.-wet,mash,air)*h;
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
  // Transfer the pale branching membrane from the original atlas onto
  // each detached sac. Leave orange pulp and specular sugar in their own layers.
  const membrane=program(project+`
    layout(location=0) in vec4 pos;
    layout(location=1) in vec4 patchData;
    uniform float pixels;
    out vec4 remnant;
    out float radius;
    void main(){
      gl_Position=project(pos.xy-vec2(0.,pos.z*.68));
      gl_PointSize=2.*pos.w*pixels;
      radius=pos.w;
      remnant=patchData;
    }
  `,`
    uniform sampler2D photo;
    uniform vec4 mapping;
    in vec4 remnant;
    in float radius;
    out vec4 frag;
    void main(){
      vec2 q=(gl_PointCoord-.5)*vec2(2.,-2.);
      float a=remnant.z;
      vec2 local=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
      vec2 uv=mapping.xy+(remnant.xy-.5+local*radius)*mapping.zw;
      vec4 texel=texture(photo,uv);
      float pale=smoothstep(.29,.61,texel.b)*smoothstep(.52,.82,texel.g);
      // Reject broad white reflections on the sugar. Narrow, cream
      // coloured veins have a darker orange neighbour on at least one side.
      vec2 dx=vec2(.006*mapping.z,0.),dy=vec2(0.,.006*mapping.w);
      float nearBlue=min(min(texture(photo,uv+dx).b,texture(photo,uv-dx).b),
                         min(texture(photo,uv+dy).b,texture(photo,uv-dy).b));
      pale*=smoothstep(.04,.25,texel.b-nearBlue)*(1.-smoothstep(.79,.94,texel.b));
      float organic=1.-smoothstep(.46,.98,length(q));
      float opacity=pale*organic*texel.a*(.95-.53*remnant.w);
      frag=vec4(mix(texel.rgb,vec3(1.,.85,.63),.27),opacity);
    }
  `)
  membrane.use()
  gl.uniform1i(membrane.loc('photo'),0)
  gl.uniform4f(membrane.loc('mapping'),Mandarin.cx/fruit.width,Mandarin.cy/fruit.height,
    1/(Mandarin.scale*fruit.width),1/(Mandarin.scale*fruit.height))
  // Tapered ribbons under the sugar flakes and the film. All the fibres
  // in a strand follow the same changing pair of material points.
  const thread=program(project+`
    layout(location=0) in vec2 pos;
    layout(location=1) in vec4 detail;
    out vec4 fibre;
    void main(){
      gl_Position=project(pos);
      fibre=detail;
    }
  `,`
    in vec4 fibre;
    uniform sampler2D matter;
    out vec4 frag;
    void main(){
      float side=fibre.x,t=fibre.y,phase=fibre.w;
      float twist=sin(t*22.+phase+.7*sin(49.*t));
      float vein=sin(12.*side+twist*1.7+phase);
      float light=.62-.26*side+.11*twist+.13*vein;
      vec3 c=mix(vec3(.86,.44,.17),vec3(1.11,1.06,.91),light);
      c+=vec3(.21,.20,.19)*smoothstep(.44,1.,vein+.4*twist);
      float edge=1.-smoothstep(.54,1.,abs(side));
      // Pulp partially covers damp fibres. Keep the strands suspended
      // across an opening bright enough to read on a phone.
      vec2 uv=gl_FragCoord.xy/vec2(textureSize(matter,0));
      float flesh=texture(matter,uv).g;
      float buried=smoothstep(.008,.155,flesh);
      c*=mix(vec3(1.),vec3(1.,.91,.76),buried);
      frag=vec4(c,edge*fibre.z*(1.-.48*buried));
    }
  `)
  thread.use()
  gl.uniform1i(thread.loc('matter'),3)
  // Each of the 54 connections can have two frayed ends and a finer
  // filament at each end. A few short overlapping fibres form the core.
  const steps=20
  const ribbons=new Float32Array((54*4+18*3+10+9*21+63*6)*steps*6*6)
  const bindThreads=buffer(ribbons,[2,4],true)
  function drawPith({pith:c,links,parts,veins}){
    if(!links.length)return
    let k=0
    function vertex(x,y,side,t,opacity,phase){
      ribbons[k++]=x;ribbons[k++]=y
      ribbons[k++]=side;ribbons[k++]=t
      ribbons[k++]=opacity;ribbons[k++]=phase
    }
    function strand(x,y,dx,dy,width,bend,phase,alpha,loose){
      const length=Math.hypot(dx,dy)
      if(length<.002||alpha<.01)return
      const nx=-dy/length,ny=dx/length
      let ax,ay,bx,by,last
      for(let j=0;j<=steps;j++){
        const t=j/steps,span=4*t*(1-t)
        const fan=loose?t*t:span
        const wave=Math.sin(8*t+phase)+.34*Math.sin(21*t+phase*3)
        const offset=bend*(span+.29*fan*wave)+width*wave*(.48+.44*fan)
        const px=x+dx*t+nx*offset,py=y+dy*t+ny*offset
        const taper=loose?1-t*t:1-.26*span
        const radius=width*taper*(1+.24*wave+.16*Math.sin(37*t+phase))
        const w=Math.max(.86/size,radius)
        const opacity=alpha*Math.min(1,radius*size/.86,.48+18*t,(loose?0:.52)+18*(1-t))
        const lx=px-nx*w,ly=py-ny*w,rx=px+nx*w,ry=py+ny*w
        if(j){
          vertex(ax,ay,-1,t-1/steps,last,phase)
          vertex(bx,by,1,t-1/steps,last,phase)
          vertex(lx,ly,-1,t,opacity,phase)
          vertex(lx,ly,-1,t,opacity,phase)
          vertex(bx,by,1,t-1/steps,last,phase)
          vertex(rx,ry,1,t,opacity,phase)
        }
        ax=lx;ay=ly;bx=rx;by=ry;last=opacity
      }
    }
    // Veins wrap around the wet sacs. A membrane thins to a single strand
    // under load, then leaves two frayed ends that rotate with the pulp.
    for(const v of veins){
      const {p,q,seed,stress}=v,phase=seed*61
      const worn=1-.38*(p.mash+q.mash)
      if(!v.broken){
        const x=p.x,y=p.y-p.z*.68,dx=q.x-x,dy=q.y-q.z*.68-y
        const bend=(seed>.5?1:-1)*(.012+.019*seed)*(1-.88*stress)
        const width=(.006+.002*seed)*(1-.52*stress)
        const alpha=(.59+.27*stress)*worn
        strand(x,y,dx,dy,width*2.4,bend,phase,alpha*.29,false)
        strand(x,y,dx,dy,width,bend,phase,alpha,false)
        strand(x,y,dx,dy,width*.54,bend*.48,phase+4,alpha*.83,false)
        const norm=Math.max(.001,Math.hypot(dx,dy))
        const bx=x+dx*.5-dy*bend/norm,by=y+dy*.5+dx*bend/norm
        strand(bx,by,.29*dx-.2*dy,.29*dy+.2*dx,width*.64,-.008,phase+1,alpha,true)
      }else{
        const recoil=Math.exp(-v.age*14)
        for(const end of [p,q]){
          const turn=end===p?p.angle-v.turnP:q.angle-v.turnQ+Math.PI
          const a=v.angle+turn+Math.sin(phase)*(1-recoil)
          const reach=.5*v.length*recoil+end.radius*(.55+.5*seed)*(1-recoil)
          const dx=reach*Math.cos(a),dy=reach*Math.sin(a),y=end.y-end.z*.68
          const bend=reach*(.16+.24*Math.sin(phase+turn))
          const alpha=worn*(.54+.34*recoil)
          strand(end.x,y,dx,dy,.009,bend,phase,alpha*.39,true)
          strand(end.x,y,dx,dy,.0046,bend,phase+1,alpha,true)
          strand(end.x,y,.75*dx-.25*dy,.75*dy+.25*dx,.003,-bend*.5,phase+2,alpha*.76,true)
        }
      }
    }
    // Each lobe has a folded common stem. Its fork follows the surviving
    // sacs, with a brief handover as each branch curls back.
    const forks=[]
    for(const s of parts){
      const group=links.filter(l=>l.part===s)
      let x=0,y=0,total=0,load=0
      for(const l of group){
        const w=(l.deep ? .55 : 1)*(l.broken?Math.exp(-l.age*24):1)
        x+=(l.p.x-c.x)*w;y+=(l.p.y-l.p.z*.68-c.y)*w
        total+=w;load+=w*l.stress
      }
      if(total>.015){
        const phase=s.angle*19+c.seed*11
        const weight=Math.min(1,total*2)
        const t=(.35+.11*Math.sin(phase))*weight/total
        const dx=x*t,dy=y*t
        const fold=.012*Math.sin(phase)*(1-load/total)
        const rx=c.x+c.radius*.73*Math.cos(s.angle+phase*.12)
        const ry=c.y+c.radius*.48*Math.sin(s.angle)
        const fx=c.x+dx+fold,fy=c.y+dy-fold
        const opacity=(.47+.36*load/total)*weight
        strand(rx,ry,fx-rx,fy-ry,.013,fold,phase,opacity*.48,false)
        strand(rx,ry,fx-rx,fy-ry,.0066,fold*.71,phase+2,opacity,false)
        strand(rx,ry,fx-rx,fy-ry,.003,-fold*.3,phase+3,opacity*.86,false)
        forks[s.i]={x:fx,y:fy,group}
      }
      const j=s.join
      if(!s.broken&&!j.broken&&!c.loose&&j.stress>.01){
        const dx=j.x-c.x,dy=j.y-c.y,phase=s.angle*13
        const bend=.021*(1-j.stress)*Math.sin(phase)
        strand(c.x,c.y,dx,dy,.0048,bend,phase,.74*j.stress,false)
        strand(c.x,c.y,dx-.13*dy,dy+.13*dx,.0026,bend*.45,phase+1,.43*j.stress,false)
      }
      // Short loose fibres follow the surviving edge, not the empty
      // silhouette of a segment which has already been pulled away.
      if(s.broken&&!s.remaining.length)continue
      for(const side of [0,1]){
        const neighbour=parts[(s.i+(side?1:8))%9]
        if(!neighbour.broken)continue
        for(let i=0;i<4;i++){
          const phase=neighbour.fibre*7.4+i*17+s.i*2
          const t=.18+.173*i+.055*Math.sin(phase)
          const edge=Mandarin.point(s.i,side,t,s.form)
          if(Mandarin.opening(neighbour,edge.x,edge.y)<0||Mandarin.opening(s,edge.x,edge.y)>0)continue
          const a=s.angle+(side?1:-1)*1.45+.6*Math.cos(phase)
          const reach=.042+.023*Math.sin(phase*3)
          const dx=reach*Math.cos(a),dy=reach*Math.sin(a)
          strand(edge.x-dx*.38,edge.y-dy*.38,dx,dy,.009,.009*Math.sin(phase),phase,.31,true)
          strand(edge.x-dx*.38,edge.y-dy*.38,dx,dy,.004,.009*Math.sin(phase),phase,.86,true)
        }
      }
    }
    for(const l of links){
      const p=l.p,phase=l.seed*37
      // Two side membranes extend the original seams into the first
      // opening. After peeling, the loose end rides on its own sac.
      if(l.seam){
        const {rim,peeled}=l.seam
        const x=p.x,y=p.y-p.z*.68
        const dx=peeled ? p.radius*Math.cos(p.angle) : rim.x-x
        const dy=peeled ? p.radius*Math.sin(p.angle) : rim.y-y
        const bend=(.012+.016*l.seed)*(l.seed>.5?1:-1)
        const alpha=(peeled ? .7 : .96)*(1-.5*p.mash)
        strand(x,y,dx,dy,.0067,bend,phase,alpha,peeled)
        strand(x,y,dx,dy,.0036,bend*.56,phase+3,alpha*.83,peeled)
        strand(x+.24*dx,y+.24*dy,.49*dx-.24*dy,.49*dy+.24*dx,.0039,bend*.6,phase+2,alpha,true)
      }
      const fork=forks[l.part.i]||c
      // Side filaments leave the surviving stem at staggered distances.
      // Follow its curve and transfer the fork back as its parent recoils.
      let rootX=fork.x,rootY=fork.y
      if(l.deep&&fork.group){
        const parent=fork.group[l.seed>.5?1:0]
        const dx=parent.p.x-fork.x,dy=parent.p.y-parent.p.z*.68-fork.y
        const d=Math.max(.001,Math.hypot(dx,dy))
        const t=(.19+.58*((l.seed*7)%1))*(parent.broken?Math.exp(-parent.age*13):1)
        const bend=Math.min(.063,d*.36)*(1-.79*parent.stress)*(parent.seed*2-1)*1.48
        const offset=bend*4*t*(1-t)/d
        rootX+=dx*t-dy*offset
        rootY+=dy*t+dx*offset
      }
      if(!l.broken){
        const dx=p.x-rootX,dy=p.y-p.z*.68-rootY
        const sag=Math.min(.063,Math.hypot(dx,dy)*.36)*(1-.79*l.stress)
        const bend=sag*(l.seed*2-1)*(l.deep ? 1 : 1.48)
        const width=l.width*(1.87-.83*l.stress)
        const lifted=Math.min(1,l.stress*2.4)
        const alpha=(l.deep ? .22+.45*lifted : .93)*(.87+.09*lifted)*(1-(.47-.32*lifted)*p.mash)
        strand(rootX,rootY,dx,dy,width,bend,phase,alpha,false)
        strand(rootX,rootY,dx,dy,width*.55,bend+sag*.32,phase+2,alpha*(.32+.38*lifted),false)
      }else{
        // Recoil first follows the line of pull, then curls towards each
        // end independently. A later rub cannot draw a new bridge.
        const recoil=Math.exp(-l.age*(8+6*l.seed))
        for(const tip of [false,true]){
          const base=tip?p:c
          const x=tip?p.x:rootX,y=tip?p.y:rootY
          const worn=1-.51*base.mash
          const reach=l.length*(tip?1-l.split:l.split)*.72
          const length=reach*recoil+(.041+.043*l.seed)*worn*(1-recoil)
          const a=l.angle+(tip?Math.PI+p.angle-l.turn:0)+(.32+.94*Math.sin(phase))*(1-recoil)
          const dx=length*Math.cos(a),dy=length*Math.sin(a)
          const bend=.45*length*(1-recoil)*Math.sin(phase*2.3)
          const width=l.width*(1.7-.52*recoil)
          const alpha=(tip ? .88 : .23+.39*recoil)*worn*(l.deep ? (tip ? .72 : .29)+.28*recoil : 1)
          strand(x,y,dx,dy,width,bend,phase,alpha,true)
          strand(x,y,dx*.76-dy*.17,dy*.76+dx*.17,width*.61,-bend,phase+1,alpha*.77,true)
        }
      }
    }
    // A folded strip follows the first exposed seam. Avoid a radial tuft
    // appearing over every intact wedge on first contact.
    const a=links[0].part.angle+.4*Math.sin(c.seed*21)
    const dx=c.radius*Math.cos(a),dy=c.radius*Math.sin(a)
    for(let i=0;i<4;i++){
      const phase=c.seed*31+2.1*i
      const shift=.28*Math.sin(phase)
      const x=c.x-.6*dx+dy*shift,y=c.y-.6*dy-dx*shift
      strand(x,y,dx*(1.4+.19*i),dy*(1.4+.19*i),c.radius*(.29-.047*i),
        c.radius*(.31+.26*Math.sin(phase)),phase,.28-.12*c.mash,true)
    }
    thread.use();bindThreads(k/6)
    gl.uniform4fv(thread.loc('view'),view)
    gl.drawArrays(gl.TRIANGLES,0,k/6)
  }
  const flakes=program(particleVertex,`
    uniform sampler2D skin;
    in vec4 material;
    in vec2 direction;
    out vec4 frag;
    void main(){
      float seed=material.x;
      vec2 p=(gl_PointCoord-.5)*vec2(2.65,-2.65);
      vec2 q=mat2(direction.x,-direction.y,direction.y,direction.x)*p;
      float curve=.13+.22*seed;
      q.y+=curve*(q.x*q.x-.2);
      float tilt=.69+.21*sin(seed*30.+material.w*42.);
      q.y/=tilt;
      // Unequal facets chip out of a curved wafer. The bright face,
      // internal reflection and contact shadow vary with its orientation.
      float a=atan(q.y,q.x+.00001);
      float edge=length(q)-1.08;
      for(int i=0;i<6;i++){
        float turn=float(i)*1.0472;
        float t=fract(sin(turn*7.+seed*41.6)*721.93);
        vec2 face=vec2(cos(turn+.46*t),sin(turn+.46*t));
        float d=dot(q,face)-(.4+.48*t);
        edge=max(edge,d+.11*(t-.5)*dot(q,q));
      }
      edge+=.012*sin(19.*a+seed*32.)+.006*sin(35.*a+seed*54.);
      float aa=clamp(fwidth(edge)*.59,.011,.116);
      if(edge>.19+aa)discard;
      float inside=1.-smoothstep(-aa,aa,edge);
      float rim=1.-smoothstep(.0,aa+.041,abs(edge+.039));
      float bevel=1.-smoothstep(.0,aa+.071,abs(edge+.101));
      vec2 normal=normalize(vec2(dFdx(edge),dFdy(edge))+.00001);
      float light=dot(normal,vec2(-.8,-.6));
      float scatter=.71+.29*sin(a*5.+seed*29.+.65*sin(a*12.));
      float bright=smoothstep(-.27,.62,light)*scatter;
      float internal=smoothstep(.73,.99,-light)*scatter;
      float glint=abs(q.y+.24*q.x+.46*direction.x-.14*seed);
      float reflection=(1.-smoothstep(.02,.17,glint))*(.68+.32*direction.y);
      float tip=1.-smoothstep(.0,.043,abs(glint-.21));
      float shine=clamp(.066+rim*(.032+1.09*bright)+.22*bevel*internal
        +.68*reflection*(.73+.27*scatter)+.14*tip*scatter+.10*max(0.,q.y),0.,1.);
      vec2 uv=gl_FragCoord.xy/vec2(textureSize(skin,0));
      vec2 refraction=(normal*rim+.58*q+direction*.58)*(.006+.012*material.w);
      vec4 below=texture(skin,uv+refraction);
      vec3 through=mix(vec3(.71,.48,.29),below.rgb,below.a);
      vec3 sugar=mix(through,vec3(1.,.975,.914),shine);
      sugar*=1.-.25*bevel*(1.-bright)-.26*rim*max(0.,-light);
      float contact=(1.-smoothstep(.0,.19,edge))*max(0.,-light)*.28;
      float alpha=mix(contact,.29+.71*shine+.35*rim*scatter,inside);
      frag=vec4(mix(vec3(.13,.044,.002),sugar,inside),clamp(alpha,0.,1.)*(1.-material.y));
    }
  `)
  flakes.use()
  gl.uniform1i(flakes.loc('skin'),2)
  // Each sac shares its thickness between two moving samples. Airborne
  // jets can add up to four more samples along each thinning neck.
  const data=new Float32Array(9*(108+36+4*62)*8)
  const bind=buffer(data,[4,4],true)
  function scatter(shader,particles){
    if(!particles.length)return
    let k=0
    for(let i=0;i<particles.length;i++){
      const p=particles[i]
      if(shader===membrane){
        if(!p.source)continue
        data[k++]=p.x;data[k++]=p.y;data[k++]=p.z
        data[k++]=p.radius
        data[k++]=p.source.x;data[k++]=p.source.y
        data[k++]=p.angle-p.turn;data[k++]=p.mash
        continue
      }
      if(shader===puddle&&p.jet&&p.z>0&&p.age<.14){
        const last=p.leading?p.outlet:particles[i-1]
        const dx=last.x-p.x,dy=last.y-p.y,dz=(last.z||0)-p.z
        const spacing=Math.hypot(dx,dy-.68*dz)
        const neck=Math.min(1,(.14-p.age)/.07)*Math.max(0,1-spacing*8)
        const count=Math.min(4,Math.floor(spacing/.008))
        for(let j=1;j<=count&&neck>.09;j++){
          const t=j/(count+1)
          data[k++]=p.x+t*dx;data[k++]=p.y+t*dy;data[k++]=p.z+t*dz
          data[k++]=p.radius*.73*neck
          data[k++]=p.angle;data[k++]=p.seed;data[k++]=.55;data[k++]=.86
        }
      }
      data[k++]=p.x;data[k++]=p.y;data[k++]=p.z
      data[k++]=p.radius*(p.kind==='chip'?1-.65*p.mash:1)
      const wet=p.kind==='juice'
      const seed=p.tail?(p.seed+.137*p.part.fibre)%1:p.seed
      data[k++]=p.angle;data[k++]=seed
      data[k++]=wet?p.stretch:p.mash
      data[k++]=wet?1/(p.footprint*p.footprint):0
      if(p.tail&&shader===puddle){
        data[k++]=p.tail.x;data[k++]=p.tail.y;data[k++]=0;data[k++]=p.radius
        data[k++]=p.angle+.31;data[k++]=seed
        data[k++]=p.mash;data[k++]=-1
      }
    }
    shader.use();bind(k/8)
    gl.uniform4fv(shader.loc('view'),view)
    gl.uniform1f(shader.loc('pixels'),size)
    gl.drawArrays(gl.POINTS,0,k/8)
  }
  const finish=program(`
    out vec2 uv;
    void main(){
      vec2 t=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      uv=t; gl_Position=vec4(t.x*2.-1.,1.-2.*t.y,0.,1.);
    }
  `,`
    uniform highp sampler2D skin,field,grains,flakes,plastic;
    uniform vec4 grips[5];
    uniform float folds[5];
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
    float heightAt(vec2 p){
      vec2 a=texture(field,p).rg;
      return dot(a,vec2(.62,1.));
    }
    void main(){
      vec2 u=(uv-view.zw)/view.xy+.5;
      vec4 solid=texture(skin,uv), juice=texture(field,uv), glass=texture(flakes,uv);
      vec3 c=solid.rgb;
      float crust=step(.9,solid.a);
      float cover=crust;
      float water=juice.r, flesh=juice.g;
      float seed=noise(gl_FragCoord.xy);
      if(water+flesh>.004){
        vec2 delta=.0024*view.xy;
        vec2 slope=vec2(heightAt(uv-vec2(delta.x,0.))-heightAt(uv+vec2(delta.x,0.)),
                        heightAt(uv-vec2(0.,delta.y))-heightAt(uv+vec2(0.,delta.y)));
        vec3 n=normalize(vec3(slope*mix(23.,10.,smoothstep(.01,.19,water+flesh)),1.));
        vec3 l=normalize(vec3(-.42,-.47,.91));
        float spec=pow(max(0.,dot(n,l)),42.);
        float rim=smoothstep(.09,.57,length(n.xy));
        float shine=pow(max(0.,dot(n,normalize(vec3(.5,.58,.38)))),12.);
        float mask=smoothstep(.003,.012,water);
        // Give the edge of a flat sheet a narrow, broken reflection.
        // Normalize by the local height gradient so a steep droplet and
        // a shallow pool both catch a fine line of light.
        float gradient=length(slope);
        float meniscus=1.-smoothstep(.0,.41,abs(water-.013)/max(.012,gradient));
        float glint=spec*.78+rim*(.08+shine*.58);
        // Amber-orange body, paler highlights and a thin translucent edge.
        vec3 liquid=mix(vec3(1.,.54,.034),vec3(1.,.665,.115),smoothstep(.024,.35,water));
        liquid*=.90+.09*dot(l,n)+.046*smoothNoise(u*76.);
        float curl=abs(dot(n.xy,vec2(.79,.42))+.17);
        float sparkle=(1.-smoothstep(.005,.043,curl))*(.84+.16*seed);
        float sheen=smoothNoise(u*55.+n.xy*.42);
        vec2 facing=slope/max(.001,gradient);
        float light=max(0.,dot(facing,vec2(-.54,-.84)));
        float line=meniscus*(.16+.72*light+.31*sparkle)*(.15+1.11*sheen);
        float bead=smoothstep(.019,.108,gradient);
        float reflected=glint*(.44+.59*bead)+line+.23*sparkle*rim;
        liquid+=vec3(.97,.97,1.)*reflected;
        // Thin, transparent centre. Do not paint a dense yellow core
        // around each sample where neighbouring drops meet.
        float tint=.093+.174*smoothstep(.0,.075,water)+.13*bead+.033*sheen;
        float mist=clamp(tint+reflected+.97*juice.a,0.,1.);
        float film=mask*(1.-cover*.78);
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
          float occlusion=crust*(.68+.24*textureLight);
          c=mix(c,pulp,alpha*(1.-occlusion));
          cover=max(cover,alpha);
        }
      }
      // The fast raised stream and the falling beads cross the pulp.
      if(juice.a>.01 && water>.01){
        float jet=smoothstep(.003,.075,juice.a);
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
          float angle=atan(d.y,d.x+.00001)+folds[i]+.22*grips[i].w;
          float lines=8.+floor(folds[i]);
          float fold=sin(angle*lines+r*(10.+folds[i])+2.*sin(3.*angle)+.62*sin(7.*angle+25.*r));
          fold*=.67+.33*smoothstep(-.55,.7,sin(4.*angle-r*4.+.4));
          b+=amount*d*(.19+.065*fold)*pin;
          ridge+=smoothstep(.86,1.,fold)*amount*smoothstep(.01,.09,r);
          pull=max(pull,amount);
        }
        float load=smoothstep(.26,.415,edge)*min(.6,water+flesh);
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
      folds[index/4]=f.fold
      touch[index++]=f.x;touch[index++]=f.y
      touch[index++]=f.surface?f.pressure:0
      touch[index++]=f.roll
    }
    // Pressure in an open cavity bends the bag, not the surviving shell.
    shellTouch.set(touch)
    let grip=2
    for(const f of sim.fingers.values()){
      if(grip>=shellTouch.length)break
      if(f.surface!=='shell')shellTouch[grip]=0
      grip+=4
    }
    drawFruit(sim)
    wetLayers()
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE)
    scatter(puddle,sim.bodies)
    gl.disable(gl.BLEND)
    sugarLayer()
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    scatter(sacs,sim.bodies)
    scatter(membrane,sim.bodies)
    drawPith(sim)
    scatter(flakes,sim.chips)
    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.bindVertexArray(null)
    finish.use()
    gl.uniform4fv(finish.loc('view'),view)
    gl.uniform1f(finish.loc('wrap'),sim.film)
    gl.uniform1f(finish.loc('haze'),filmHaze)
    gl.uniform4fv(finish.loc('grips'),touch)
    gl.uniform1fv(finish.loc('folds'),folds)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  return {draw,resize,mode(v){if(v.film)filmHaze=v.haze},dispose(){for(const release of cleanup)release()}}
}

;
LabPlayer.register('mandarin',async ({canvas,tip,onBurst})=>{
  const budget=LabPlayer.renderBudget(undefined,true)
  const audio=createMandarinAudio()
  audio.prepare()
  const paint=await createMandarinRenderer(canvas,mandarinAtlas,filmSrc).catch(error=>{
    audio.dispose()
    throw error
  })
  let frame=0,last=0,carry=0,opened=0
  function signal(e) {
    if(e.type==='touch')audio.unlock()
    audio.event(e)
    if(e.type==='burst'){
      if(!opened++)onBurst()
      tip(opened===9?'捏住果芯往外拖，把果肉揉散':'捏住裂口往外拉，慢慢扯开橘络')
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
      wake()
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
    up(id){sim.up(id);wake()},
    cancel(){sim.cancel();audio.reset();wake()},
    reset(){
      sim.reset();audio.reset();primeSound()
      opened=carry=0
      tip('按住一瓣，捏破透明糖壳')
      wake()
    },
    resize(){resizeBuffer();draw();wake()},
    resumeAudio:audio.resumeAudio,
    // The context already exists from mount and pays the device cost there.
    warmAudio:false,
    setMuted(value){audio.mute(value);if(!value)primeSound()},
    setUnwrapped(bare){
      // Use the packaging gesture to resume a suspended device before the first squeeze.
      audio.unlock()
      modes.setUnwrapped(bare)
    },
    dispose(){cancelAnimationFrame(frame);audio.dispose();paint.dispose()}
  }
})
