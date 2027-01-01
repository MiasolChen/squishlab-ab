const LIVE_STEMS=[],FOLEY_TAKES=webSounds.rub
;
const [filmSrc,claySrc]=[]
;
// Local coordinates: x across the slice, y up from the dish, z towards the tip.
// Weld all six patches so the caramel and cut faces share their boundary.
function basqueModel(seed = 0) {
  const nodes = [], indices = [], columns = [], shared = new Map()
  const width = 72, length = 72, height = 28
  // Smooth material variations fixed to the curd, with no repeating bands.
  function fleck(x,z) {
    const a=Math.floor(x),b=Math.floor(z)
    const hash=(i,j)=>{
      const s=Math.sin(i*73.15+j*19.71+seed)*3419.29
      return s-Math.floor(s)-.5
    }
    const fade=t=>t*t*(3-2*t)
    const u=fade(x-a),v=fade(z-b)
    return (hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v
  }
  // Irregular ridges impressed by the parchment, continuous across the lip.
  function parchment(u,h){
    let relief=.011*Math.sin(9*u+seed+1.3*h)
    for(let i=0;i<8;i++){
      const phase=i*4.73+seed
      const center=-.91+i*.26+.044*Math.cos(phase*2)+.29*(h-.5)*Math.sin(phase)
      const d=(u-center+.014*Math.sin(6*h+phase))/(.035+.018*(1-h))
      relief+=(.022+.012*Math.cos(phase+h*3))*
        (Math.exp(-d*d)-.6*Math.exp(-((d-1.4)**2)))
    }
    return relief
  }
  function vertex(i,j,k) {
    const key = (i*(length+1)+j)*(height+1)+k
    if (shared.has(key)) return shared.get(key)
    const u = 2*i/width-1, t = j/length, h = k/height
    const rim = Math.exp(-((1-t)**2)*62)
    const soft = .16 + .84*(1-rim)
    const cream = soft*(1-.75*t)*Math.sin(Math.PI*h)**.7
    const round = .022*(Math.abs(h*2-1)**10 + t**24)
    const fold = .017*fleck(6*t+u,4*h)+.005*fleck(14*t,9*h)
    const foot = (1-t)**2 * Math.exp(-((h-.14)**2)*14)
    const x = u*(.016+.54*t-round*t+(.081+fold)*cream+.083*foot)
    const pleat=t>.6?parchment(u,h)*t**14:0
    const z = .89-1.56*t+.18*t*u*u-pleat + .032*t**12*Math.abs(u)**8
      + .08*cream*(1-t)**6 + .11*foot - (.015+.076*cream+.052*foot)*(1-t)**5*u*u
    const rise = .49+.096*t+.063*rim+.52*pleat-.235*(1-t)**5
    const wrinkle = .008*fleck(7*x,7*z)+.003*fleck(17*x,17*z)
    const y = h*(rise + wrinkle*(.5+rim) - .018*u**12) + .012*(1-h)**10*u**8
    shared.set(key,nodes.length)
    const col=columns[j*(width+1)+i] ||= {
      x:u*(.016+.54*t),z:.89-1.56*t+.18*t*u*u,soft,u,t,damage:0,dent:0,ooze:0,dragX:0,dragZ:0,
      // Fixed weak spots in the baked skin travel with the crumb.
      seam:.126*fleck(6*x,6*z)+.052*fleck(13*x,13*z)
    }
    // A thin baked cap puckers most near the raised parchment rim.
    const blister=h<.8?0:Math.max(0,fleck(10*x+z,6*z)+.65*fleck(15*x,12*z))
    const cap=h**9*(.25+.75*t*t)*(.021*fleck(8*x,11*z)+.14*blister**1.6)
    nodes.push({x,y,z,u,t,h,soft,cream,col,cap})
    if(h===1) col.center=nodes[nodes.length-1]
    return nodes.length-1
  }
  function patch(cols,rows,at,reverse) {
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
      const a=at(i,j), b=at(i+1,j), c=at(i,j+1), d=at(i+1,j+1)
      if(reverse)indices.push(a,c,b,b,c,d)
      else indices.push(a,b,c,b,d,c)
    }
  }
  for (const end of [0,1]) {
    patch(width,length,(i,j)=>vertex(i,j,height*end),!end)
    patch(width,height,(i,k)=>vertex(i,length*end,k),end)
    patch(length,height,(j,k)=>vertex(width*end,j,k),!end)
  }
  return {nodes,columns,indices:new Uint16Array(indices)}
}
if (typeof module !== 'undefined') module.exports = basqueModel

;
// A second rest pose on the same welded grid. Switching wrappers leaves
// column wear, connected paste, view and the original crust untouched.
function basqueWrap(slice,seed,enabled){
  if(!!slice.matcha===enabled)return
  slice.matcha=enabled
  const bell=x=>Math.exp(-x*x)
  const turn=Math.sin(seed)*.02
  for(const v of slice.nodes){
    if(!v.baked){
      const {u,t,h}=v
      v.baked=[v.x,v.y,v.z]
      // Rounded shoulders turn continuously from the sloping top onto
      // the drape. Carry the extra width down to the foot of the skin.
      const side=u**8,heel=t**7,nose=(1-t)**5
      const arch=h**5,foot=(1-h)**8
      const belly=.029*Math.sin(2.4*h+.48)
      const radius=.059*arch+.041*foot
      const rim=.102*side+(.091*heel+.079*nose)*(1-.86*side)
      const phase=seed+u
      const slack=((1-h)*(1+.8*h))*(.91+.09*Math.cos(phase))
      const s=t+.083*(1-h)+turn
      const gather=(at,w)=>{
        const d=(s-at)/w
        return .052*bell(d)-.046*bell(d-1.23)
      }
      const pleats=slack*(gather(.205,.058)+gather(.57,.087)+gather(.9,.061)
        +.012*Math.sin(11*t+3*h+phase))
      // Closely gathered folds at the nose and a wider tuck at the heel.
      const offset=u+.33*h+turn*3
      const tip=slack*(.055*bell((offset-.22)*5)-.038*bell((offset-.47)*7)
        +.041*bell((offset+.31)*4)-.024*bell(offset*7))
      const back=slack*(.025*Math.sin(u*10+h*3+seed)+.018*Math.sin(u*16-h*4))
      const x=u*(.184+.397*t+belly-radius-.062*heel*u**4+.018*Math.sin(t*3)+pleats*u**2)
      const z=.839-1.55*t+.118*t*u*u-.084*nose*u*u+
        (nose-heel)*(belly-radius)+nose*tip+heel*(.039*side+back)
      const y=h*(.504+.081*t+.049*heel-.048*bell((t-.66)*5)*(1-u**4)
        +.012*side+.004*Math.sin(5*u+6*t+seed))-rim*arch + rim*.23*foot
      v.wrapped=[x,y,z]
    }
    const pose=enabled?v.wrapped:v.baked
    v.x=pose[0];v.y=pose[1];v.z=pose[2]
    if(v.h===1){
      const c=v.col
      c.base ||= [c.x,c.z]
      c.x=enabled?v.x:c.base[0]
      c.z=enabled?v.z:c.base[1]
    }
  }
}
if(typeof module!=='undefined')module.exports=basqueWrap

;
function basqueMochi(slice,paste,onFold){
  const surface=slice.silk={nodes:[],indices:new Uint16Array(),isSilk:true}
  const strands=new Set()
  const clamp=t=>Math.max(0,Math.min(1,t))
  const smooth=t=>clamp(t)**2*(3-2*clamp(t))
  const row=Math.sqrt(slice.columns.length)-1
  let serial=0,shared=null
  function grip(pad,x,y){
    const i=Math.round((pad.u+1)*row/2)+Math.round(pad.t*row)*(row+1)
    const root=pad.paste?null:slice.columns[i]
    const phase=++serial*2.4
    const strand={pad,root,x,y,ox:x,oy:y,peak:0,elapsed:0,phase,edge:0,droop:0,
      threads:pad.paste?1:2+Number(Math.sin(phase)>.82)}
    pad.stretch=0
    strands.add(strand)
    return strand
  }
  function move(s,x,y){
    s.x=x;s.y=y
    const length=s.pad.stretch=Math.hypot(x-s.ox,y-s.oy)
    if(s.landed!=null && length<s.landed+.048){
      s.landed=Math.min(s.landed,length)
      return
    }
    if(s.landed!=null){
      // The next pull starts with the previous fold rolled into its grain.
      s.phase+=2.4
      s.landed=null
    }
    if(length>s.peak){
      s.peak=length
      s.dirX=(x-s.ox)/length
      s.dirY=(y-s.oy)/length
    }
    // A long outward stroke must come all the way back to the material.
    if(s.peak>.28 && length<Math.min(.095,s.peak*.32))s.returning=length
  }
  function imprint(s,view,x,z){
    const c=Math.cos(view.yaw),sn=Math.sin(view.yaw)
    const dx=c*s.dirX+sn*s.dirY,dz=sn*s.dirX-c*s.dirY
    // Deposit a bent ridge in the same local grid as the dent. A second
    // pull folds that edge into the next one rather than resetting the skin.
    for(const col of slice.columns){
      const a=col.x-x,b=col.z-z
      const u=a*dx+b*dz,v=b*dx-a*dz
      const edge=u-.77*v*v+.045*Math.sin(8*v+s.phase)
      const bump=Math.max(0,1-edge*edge/.028-v*v/.098)
      if(bump>0)col.rice=Math.min(1,(col.rice||0)*.64+bump*bump)
    }
    paste.fold(x,z,dx,dz)
    onFold(s.pad,s.x)
    s.landed=s.returning??s.pad.stretch
    s.edge=0
    s.droop=0
    s.peak=0
    s.returning=null
  }
  // Reuse vertex storage on successive frames, including a stationary hold.
  const pool=[],faces=[]
  let count=0
  function tube(rows,sides,point){
    const start=count
    for(let i=0;i<=rows;i++){
      for(let j=0;j<sides;j++){
        const index=count++,next=j+1<sides?index+1:index+1-sides
        const v=pool[index] ||= {}
        point(v,i/rows,2*Math.PI*j/sides)
        if(i)faces.push(index-sides,next-sides,index,index,next-sides,next)
      }
    }
    for(let j=2;j<sides;j++){
      const end=start+sides*rows
      faces.push(start,start+j,start+j-1,end,end+j-1,end+j)
    }
  }
  // Keep a circular section normal to the bend. A hanging filament
  // flares into both shoulders, while a tap has one free tapered end.
  function fibre(x,y,z,dx,dy,dz,curve,width,phase,c,sn,a,b,{free=0,sag=0,tea=0}){
    const length=Math.max(.001,Math.hypot(dx,dy))
    const nx=-dy/length,ny=dx/length
    let cx,cy,rx,ry
    tube(16,8,(v,t,angle)=>{
      const w=4*t*(1-t)
      if(angle===0){
        const slope=4-8*t
        const arc=curve*(.75+.42*t)
        const drop=free?.081*length:sag*(1.26-.52*t)
        const turn=arc*slope+.42*curve*w
        const vx=dx+nx*turn,vy=dy+ny*turn-drop*slope+(free?0:.52*sag*w)
        const norm=Math.max(.001,Math.hypot(vx,vy))
        rx=-vy/norm;ry=vx/norm
        cx=x+t*dx+nx*arc*w
        cy=y+t*dy+(ny*arc-drop)*w
      }
      const r=width*(free?.08+1.78*(1-t)**3:.61+3.4*(1-w)**2)
      const sx=cx+rx*r*Math.cos(angle),sy=cy+ry*r*Math.cos(angle)
      const foot=free?0:1-smooth(t/.31)
      const near=z+t*dz+r*Math.sin(angle)-(free?.068:.124)*length*(1-w)**2-.079*foot
      const d=a*near-b*(sy+.18*a)
      v.x=c*sx-sn*d;v.z=sn*sx+c*d;v.y=Math.max(.012,a*(sy+.18*a)+b*near)
      v.u=Math.cos(angle);v.t=t;v.h=.8;v.phase=phase
      v.tea=tea*foot
      v.alpha=free?free*.75*smooth((1-t)*1.55):.62*smooth(w*2.2)*(1-.86*foot)
    })
  }
  // Peel from the lower side of the actual silhouette. Keep that side
  // through changes in direction until this fold has landed.
  function fringe(hand,c,sn,a,b){
    const {x,z,tx,ty,phase,s}=hand
    const length=Math.hypot(tx,ty)
    // The narrow shoulder peels sooner and carries the longer thread.
    // Keep the other one bedded in the edge until it is stretched further.
    const buried=hand.edge?.5+.5*Math.sin(phase):0
    const start=.5+.39*buried
    if(length<start)return
    const ex=tx/length,ey=ty/length
    s.edge ||= hand.edge||(Math.abs(ex)>.1?-Math.sign(ex):Math.sin(phase)<0?1:-1)
    const sign=s.edge
    const closing=smooth((s.peak-s.pad.stretch)/Math.max(.3,s.peak*.65))
    const strength=smooth((length-start)/.46)*(1-closing)*hand.w
    if(strength<.01)return
    const sx=c*x+sn*z,sy=a*(hand.y-.18)-b*(c*z-sn*x)
    const lo=.255+.08*buried,hi=.79+.04*Math.cos(phase)-.09*buried
    let l,r,lmax=-Infinity,rmax=-Infinity
    for(const grid of [slice,slice.loose]){
      if(!grid?.lifted || grid.absorbed)continue
      for(const v of grid.nodes){
        if(!v.pull || grid.paste && v.Y<.03)continue
        const px=v.X??v.x,pz=v.Z??v.z
        const d=c*pz-sn*px,py=v.Y??v.y
        const u=c*px+sn*pz+v.lx-sx,w=a*(py-.18)-b*d+v.ly-sy
        const t=(u*ex+w*ey)/length
        const edge=sign*(w*ex-u*ey)
        if(edge<0 || edge>.39)continue
        const score=edge-4.4*length*(t-lo)**2-.8*Math.max(0,.17-v.pull)
        const tip=edge-4.4*length*(t-hi)**2
        if(score>lmax){lmax=score;l={u,w,d:b*py+a*d+v.ld,tea:grid.paste?.38+.62*v.tea:1}}
        if(tip>rmax){rmax=tip;r={u,w,d:b*py+a*d+v.ld}}
      }
    }
    if(l && r && (r.u-l.u)*ex+(r.w-l.w)*ey>.25){
      const span=Math.hypot(r.u-l.u,r.w-l.w)
      const inset=.034+.02*buried+.085*(1-strength)
      // The centre drains after the fingers stop. Slack settles against
      // the fold as the shoulders approach, before the next imprint.
      const sag=Math.min(.255,span*(.085+.15*s.droop+.05*closing))*strength
      const bow=sign*span*(.037+.043*s.droop)*strength
      const tuck=.035,root=inset+tuck
      fibre(sx+l.u+sign*ey*root,sy+l.w-sign*ex*root,l.d,
        r.u-l.u-sign*ey*tuck,r.w-l.w+sign*ex*tuck,r.d-l.d,
        bow,(.009-.003*buried)*strength,phase,c,sn,a,b,{sag,tea:l.tea})
    }
  }
  // Carry the original triangles, including the inner filling. Projection
  // offsets feed both WebGL and the next hit test. Rest positions, colour
  // and the mass in each parcel stay in their own material coordinates.
  function carry(hands,c,sn,a,b){
    const l=hands[0],r=hands[1]||l
    const turn=shared?.turn||0,phase=shared?.phase||0
    const drape=shared?.drape||0
    const ux=l?r.x-l.x:0,uz=l?r.z-l.z:0
    const length=Math.max(.001,Math.hypot(ux,uz))
    const nx=ux/length,nz=uz/length
    const together=l?Math.min(l.w,r.w):0
    const joint=together*smooth(length/.21)
    // A released thumb ceases to attract its end of the sheet gradually.
    // Matching the one-hand field here avoids a cut on the final frame.
    const span=l&&r!==l?(together+turn)/Math.max(.001,l.w+turn,r.w+turn):0
    const run=turn*(.83-.24*joint)
    const weight=joint*drape
    const skew=.18*Math.cos(phase)+.1*turn
    const lean=l?Math.sin(l.phase+(r.phase-l.phase)*(r.w>l.w?1-span:0)):0
    const single=1-joint
    const bias=single*lean
    let lateral=0
    if(l && r!==l){
      const across=c*ux+sn*uz
      l.edge=l.ty*across>0?1:-1
      r.edge=r.ty*across>0?-1:1
      // At dish height the skin still gives between two parting fingers.
      // A parallel push or a high lift must not double this deflection.
      const spread=Math.abs(l.s.x-r.s.x)-Math.abs(l.s.ox-r.s.ox)
      const rise=Math.max(0,l.s.y-l.s.oy,r.s.y-r.s.oy)
      lateral=joint*smooth((spread-.12)/.95)*(1-smooth((rise-.12)/.61))
    }
    for(const grid of [slice.loose,slice]){
      if(!grid?.nodes)continue
      grid.lifted=!!(l&&(l.w+r.w+turn>.001))
      if(!grid.lifted || grid.absorbed)continue
      for(const v of grid.nodes){
        const x=(v.X??v.x)-l.x,z=(v.Z??v.z)-l.z
        const t=clamp((x*nx+z*nz)/length)
        const u=t*span+(r.w>l.w?1-span:0)
        const dx=x-ux*u,dz=z-uz*u
        const y=v.Y??v.y
        const arc=4*u*(1-u)
        const mix=smooth(u)
        const strength=l.w+(r.w-l.w)*mix
        const phaseShift=Math.sin(5*u+phase)
        const width=.42+joint*(.065+.035*phaseShift)+.045*arc+.067*run
        // A low island of crushed skin cannot peel all the way through
        // a taller lifted filling. Leave it seated until it can be gripped.
        const scale=smooth((y-.004)/(grid.paste?.095:.154))
        const seat=l.y+(r.y-l.y)*mix
        const lower=grid.paste?0:Math.max(0,seat-y)*.55
        const near=1-(dx*dx+dz*dz+lower*lower)/(width*width)
        const w=scale*smooth(near*(1.065+.072*joint))
        v.pull=w
        if(!w)continue
        const side=(z*nx-x*nz)/width
        const belly=arc*arc*(1+skew*(2*u-1))
        const offset=(seat-y)*(.6-.09*joint)
        const lag=1-smooth((w-.68)/.3)*(1-arc**3)
        const sx=l.tx+(r.tx-l.tx)*mix+lag*(l.lagX+(r.lagX-l.lagX)*mix)
        const delay=l.lagY+(r.lagY-l.lagY)*mix
        // The underside trails the fingers; the crown must not spring up
        // through the sagging filling when the fingers stop.
        const trail=delay<0?1-.93*joint*w:1-.89*span*w
        const sy=l.ty+(r.ty-l.ty)*mix+lag*delay*trail
        const tension=l.tension+(r.tension-l.tension)*mix
        const skirt=4*w*(1-w)
        const throat=skirt*tension
        const across=c*dx+sn*dz
        const drift=-sn*dx+c*dz
        const squeeze=(.53-.075*joint+.225*single*tension)*throat
        // A heavy, slightly off-centre pocket drains into a rounded foot.
        // Let it spread toward the viewer as the middle loses height.
        const high=clamp(sy*1.45)
        const sag=belly*w*(lateral*(.068+.105*drape)+joint*tension*(.078+.19*Math.max(0,sy))+
          weight*(.105+.274*high)*(.99+.18*phaseShift+.21*side))
        const foot=skirt*weight*(.58+.42*arc)
        const gathered=joint*tension*w*arc*(.046+.06*drape)*Math.sin(8*u+phase+1.7*side)
        // On reversal the far side rises first and rolls over the near
        // edge. Keep the two crests offset as the slack settles inwards.
        const bend=run*w*(.81+.29*arc+.19*phaseShift)
        const twist=side+.14*Math.sin(6*u+phase)+arc*(.14-.38*turn)
        const fold=Math.exp(-((twist+.18)**2)*9)
        const roll=Math.exp(-((twist-.41)**2)*17)
        // Feed a thick curl down the front of the same surface. It moves
        // past the marbling as the thumb stops, then tucks beneath it.
        const wave=Math.sin(7*u+phase+2*side)
        // Roll the front of the grip out toward the eye, then back under
        // the raised rim. The crest is above the narrowest part of the neck.
        const front=smooth((drift+.015)/.16)*(.63+.37*arc)
        const seam=w-.75+.1*drape+.09*turn+.086*(joint*wave+bias)
        const curl=front*Math.max(0,1-9*seam*seam)**2
        const under=front*Math.max(0,1-16*(seam+.31)**2)**2
        const lip=curl*(tension+.54*turn)
        const hollow=under*(tension+.6*turn)
        const waist=skirt*(.44+.56*arc)*tension
        const sweep=waist*.056*joint*wave+single*throat*((.19-.29*w)*lean+.065*Math.min(1,Math.max(-1,sx)))*(1.48-w)
        // Round the powder-coated shoulder into a single bite. Ease away
        // the original cut face as it leaves the cake, retaining the grip.
        const crown=single*tension*smooth((w-.27)/.56)
        const cap=grid.paste?0:crown*(.08-1.45*across*across-.6*(b*(y-seat)+a*drift))
        // Pin the bite at the finger, not the entire rim. Twist the
        // underside of each bite through the cream at a different rate.
        const cuff=joint*w*tension
        const tuck=arc*bend
        const crest=cuff*(.5+.5*wave)
        v.cream=.79*lip+crest*(.59+.54*arc)+.62*tuck*fold+.45*single*throat
        v.shadow=.79*hollow+.4*tuck*roll
        v.lx=w*sx+.105*bend*phaseShift-squeeze*across+gathered+.048*lip*(joint*wave+bias)+.15*tuck*fold+
          sweep-.19*waist*(sx-l.tx*.5-r.tx*.5)-.26*crown*w*across
        v.ly=w*(sy+offset*strength)+bend*(.069+.127*fold+.044*roll)+squeeze*b*drift-sag+
          foot*(.084+.039*phaseShift)-lip*(.068+.052*(joint*wave+bias))+.026*hollow-.18*tuck*fold+
          cuff*(.48*drift*wave+.077*arc*wave-.064*side)-.091*single*throat*high
        v.ld=w*(l.near+(r.near-l.near)*mix)+bend*((.185+.255*arc)*fold+.291*roll)-squeeze*a*drift+
          .7*sag+.17*foot+(.236+.028*single)*lip-.074*hollow+.122*crest+.18*tuck+cap
        v.thin=clamp(throat+.64*joint*tension*arc**3*w-.39*lip)
      }
    }
    if(l)fringe(l,c,sn,a,b)
    if(r!==l)fringe(r,c,sn,a,b)
  }
  function step(dt,view){
    if(!strands.size)return false
    const c=Math.cos(view.yaw),sn=Math.sin(view.yaw),a=Math.cos(view.tilt),b=Math.sin(view.tilt)
    faces.length=count=0
    let moving=false
    const hands=[]
    for(const s of strands){
      const p=s.pad
      if(p.cancelled){p.lifting=0;strands.delete(s);continue}
      // Sweep only while the loaded fold is down on the seated dish.
      // A lift, a camera turn or sliding the dish cannot draw a wipe.
      if(p.held && view.plate===1 && s.y-s.oy<.068){
        const dx=s.x-s.ox,dz=(s.oy-s.y)/b
        const x=p.x+.93*(dx*c-dz*sn),z=p.z+.93*(dx*sn+dz*c)
        if(s.lastX===null){
          p.brushX=x;p.brushZ=z
        }else if(s.lastX!==s.x || s.lastY!==s.y)paste.sweep(p,x,z)
        s.lastX=s.x;s.lastY=s.y
      }else{
        p.brushX=p.brushZ=null
        s.lastX=s.lastY=null
      }
      const node=p.contact||s.root?.center
      const x=node?.X??p.seatX??p.x,z=node?.Z??p.seatZ??p.z
      const y=Math.max(.009,node?.Y||0,paste.heightAt(x,z))
      if(s.returning!=null){
        imprint(s,view,x,z)
        move(s,s.x,s.y)
      }
      const long=s.peak>.19 || p.stretch>.19 || p.stroke>.22
      if(!p.held){
        moving=true
        s.elapsed+=dt
        if(s.elapsed>=(long?.34:.28)){
          p.lifting=0
          if(s.peak>.19)imprint(s,view,x,z)
          strands.delete(s)
          continue
        }
      }
      const drop=smooth(s.elapsed/(long?.34:.28))
      const d=c*z-sn*x
      const sx=c*x+sn*z,sy=a*(y-.18)-b*d
      const reach=Math.hypot(s.x-view.x-sx,s.y-view.y-view.center-sy)
      // Sparse touch samples may go straight from a taut sheet to both
      // resting points. Unload the two shoulders over several frames,
      // keeping them coupled until the weight has rolled onto the base.
      const target=smooth((p.stretch-.014)/.18)
      const landing=shared && (shared.l===s || shared.r===s) &&
        (shared.paid>.21 || shared.turn>.01 || s.landed!=null)
      const ease=landing?Math.exp(-dt*(17+4*Math.cos(s.phase)))*(1-smooth((p.stretch-.19)/.25)):0
      s.clutch=target+((s.clutch??target)-target)*ease
      if(Math.abs(s.clutch-target)>.001)moving=true
      const w=(1-drop)*s.clutch
      const tension=w*smooth((reach-.22)/.96)
      const slack=w*smooth((p.stretch-.42)/.72)
      s.droop=slack+(s.droop-slack)*Math.exp(-dt*(slack>s.droop?4.8:12))
      if(Math.abs(slack-s.droop)>.002)moving=true
      p.lifting=w
      if(!long && !p.held && s.landed==null){
        // A tap leaves free, tapering tips. A long pull keeps both ends
        // attached. Stagger the short tips so they settle at different times.
        const tips=strands.size>1?1:s.threads
        for(let i=0;i<tips;i++){
          const hop=Math.sin(Math.PI*Math.min(1,drop**.62*(1+i*.22)))
          if(hop<.001)continue
          const offset=(2*i+1-tips)*.035
          const lean=Math.sin(s.phase+i*3)
          fibre(sx+offset,sy-.012,b*y+a*d,.068*lean*hop,.145*hop*(1+.26*lean),.16*hop,.024*lean*hop,
            .019*hop,s.phase,c,sn,a,b,{free:hop})
        }
      }
      // Follow the pointer ray to the lifted bite, not to the dish plane.
      const near=w*Math.min(.69,.16+.36*reach)
      const plane=Math.max(.42,1-(view.lens||0)*(b*y+a*d+near))
      const px=w*((s.x-view.x)*plane-sx),py=w*((s.y-view.y-view.center)*plane-sy)
      const tx=s.tx=px+((s.tx??px)-px)*ease
      const ty=s.ty=py+((s.ty??py)-py)*ease
      // The leading edge follows the finger. The lower curd follows
      // later, at slightly different rates on the two sides of a fold.
      const lag=(p.held || landing) && (s.peak>.19 || shared?.turn>.01 || s.landed!=null)
        ?Math.exp(-dt*(15+5*Math.sin(s.phase))):0
      s.followX=tx+lag*((s.followX??tx)-tx)
      s.followY=ty+lag*((s.followY??ty)-ty)
      const limit=Math.max(1,Math.hypot(s.followX-tx,s.followY-ty)/.34)
      const lagX=(s.followX-tx)/limit,lagY=(s.followY-ty)/limit
      if(Math.abs(lagX)+Math.abs(lagY)>.001)moving=true
      hands.push({x,z,y,w,tension,s,phase:s.phase,tx,ty,lagX,lagY,near})
    }
    // A new grab can arrive before the previous fingers have finished
    // settling. Never make it wait behind two released contacts.
    if(hands.length>2)hands.sort((a,b)=>Number(b.s.pad.held)-Number(a.s.pad.held))
    const [l,r]=hands
    if(l&&r){
      const pull=Math.max(l.s.pad.stretch*l.w,r.s.pad.stretch*r.w)
      if(shared?.l!==l.s || shared.r!==r.s){
        shared={l:l.s,r:r.s,phase:l.phase,paid:pull,turn:0,stack:0,load:0,drape:0}
      }
      // Slack outlives a reversal. The two fingers can already be moving
      // apart again while the lower layer is still settling.
      const layer=shared
      // Roll the previous overlap into a new bias on the next outward
      // stroke. Even a very fast re-grab should not rotate it in one tick.
      layer.phase+=(l.s.phase-layer.phase)*(1-Math.exp(-dt*7))
      // Two successive relaxations let a quick lift carry a full handful
      // before gravity draws the cream down. No extra mesh or substeps.
      const load=smooth((Math.min(l.s.pad.stretch,r.s.pad.stretch)-.14)/.89)
      layer.load+=(load-layer.load)*(1-Math.exp(-dt*(load>layer.load?7:15)))
      layer.drape+=(layer.load-layer.drape)*(1-Math.exp(-dt*(layer.load>layer.drape?2.8:6)))
      if(Math.abs(load-layer.load)+Math.abs(layer.load-layer.drape)>.002)moving=true
      layer.paid=Math.max(pull,pull+(layer.paid-pull)*Math.exp(-dt*4.4))
      const slack=smooth((layer.paid-pull)/.53)
      layer.turn+=(slack-layer.turn)*(1-Math.exp(-dt*(slack>layer.turn?15:6.4)))
      // Ease the rolled lip into the fingers instead of immediately
      // stamping two new holes as the pinch returns home.
      layer.turn=Math.min(layer.turn,1-smooth((Math.max(l.s.elapsed,r.s.elapsed)-.14)/.2))
      if(layer.turn>.001){
        moving=true
        for(const h of [l,r])h.s.pad.lifting=Math.max(h.w,layer.turn)
      }
      const gain=layer.turn*(1-smooth(pull/.61))*(1-layer.stack)*(1-Math.exp(-dt*14))
      const ux=r.x-l.x,uz=r.z-l.z,len=Math.hypot(ux,uz)
      if(gain>.0001 && len>.025 && paste.pleat){
        paste.pleat((l.x+r.x)/2,(l.z+r.z)/2,ux/len,uz/len,len,layer.phase,gain)
        layer.stack+=gain
      }
      if(pull>.52)layer.stack=0
    }else shared=null
    carry(hands,c,sn,a,b)
    surface.nodes=pool.slice(0,count)
    surface.indices=new Uint16Array(faces)
    return moving
  }
  function cancel(){
    slice.lifted=false
    if(slice.loose)slice.loose.lifted=false
    for(const s of strands)s.pad.lifting=0
    strands.clear()
    shared=null
    surface.nodes=[]
    surface.indices=new Uint16Array()
  }
  return {grip,move,step,cancel}
}
if(typeof module!=='undefined')module.exports=basqueMochi

;
// Project after calculating normals. The picker consumes these exact screen
// positions and uses view depth to undo perspective on material attributes.
function basqueProject(mesh,lens,ox,oy){
  mesh.lens=lens
  if(!lens)return
  const data=mesh.data
  for(let i=0;i<data.length;i+=9){
    const w=Math.max(.42,1-lens*data[i+2])
    data[i]=ox+(data[i]-ox)/w
    data[i+1]=oy+(data[i+1]-oy)/w
  }
}
if(typeof module!=='undefined')module.exports=basqueProject

function basqueRenderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if(!gl) throw Error('此浏览器需要支持 WebGL 2')
  const program=gl.createProgram()
  function shader(type,code,target=program){
    const s=gl.createShader(type)
    gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+code)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(target,s)
    gl.deleteShader(s)
  }
  // One light above the left shoulder. The dish and both moving meshes
  // use the same light space, including while the dish slides away.
  const lightSpace=`
    uniform vec2 origin;
    vec3 fromLight(vec3 p){
      p.xy-=origin;
      return vec3(dot(p,vec3(.8944,.4472,0.)),
                  dot(p,vec3(-.2,.4,-.8944)),
                  dot(p,vec3(.4,-.8,-.4472)))*vec3(.49,.49,.28);
    }`
  shader(gl.VERTEX_SHADER,`
    layout(location=0) in vec3 view;
    layout(location=1) in vec3 rest;
    layout(location=2) in vec3 material;
    layout(location=3) in float crushed;
    out float damage, height, cavity, brokenCrumb;
    layout(location=4) in vec3 level;
    layout(location=5) in vec3 smoothNormal;
    out vec3 surfaceNormal;
    out vec3 grainPosition;
    uniform vec4 orientation;
    out vec3 lightCoord;
    ${lightSpace}
    uniform vec2 scale;
    uniform vec3 lens;
    out vec3 p,q,m;
    void main(){
      surfaceNormal=smoothNormal;
      height=level.x; cavity=level.y; brokenCrumb=level.z;
      float w=max(.42,1.-view.z*lens.z);
      damage=crushed; p=vec3(lens.xy+(view.xy-lens.xy)*w,view.z);q=rest;m=material;
      lightCoord=fromLight(p)*.5+.5;
      // Invert only the camera transform for fine detail. The large veins
      // keep their original material coordinates, even on a very thin pull.
      vec2 local=p.xy-lens.xy+vec2(0.,.18*orientation.z);
      float d=dot(vec2(p.z,-local.y),orientation.zw);
      grainPosition=vec3(dot(vec2(local.x,-d),orientation.xy),
        dot(vec2(local.y,p.z),orientation.zw),dot(vec2(d,local.x),orientation.xy));
      gl_Position=vec4(view.xy*scale*w,-view.z*(lens.z>0.?.14:.25),w);
    }`)
  shader(gl.FRAGMENT_SHADER,`
    in float damage, height, cavity, brokenCrumb;
    in vec3 p,q,m,surfaceNormal,grainPosition;
    in vec3 lightCoord;
    out vec4 color;
    uniform float seed;
    uniform sampler2D powderMap;
    uniform highp sampler2DShadow occluders;
    uniform highp sampler2D distances;
    uniform bool paste,chocolate,matcha,silk;
    // Contact shadows are narrow. Increase the penumbra and admit more
    // bounce light as the lip lifts away from the receiving surface.
    float shadeAt(vec3 normal){
      vec3 s=lightCoord;
      if(any(greaterThan(abs(s.xy-.5),vec2(.496))))return 0.;
      float facing=dot(normal,vec3(-.4,.8,.4472));
      vec2 gradient=vec2(dot(normal,vec3(.8944,.4472,0.)),dot(normal,vec3(-.2,.4,-.8944)));
      gradient*=.57*sign(facing)/max(.23,abs(facing));
      s.z-=.002+.004*(1.-abs(facing));
      float gap=max(0.,s.z-texture(distances,s.xy).r);
      float soft=smoothstep(.0,.135,gap);
      float radius=.0042+.019*soft;
      float lit=texture(occluders,s)*2.;
      vec2 tap=vec2(.91,.26)*radius;
      for(int i=0;i<8;i++){
        lit+=texture(occluders,vec3(s.xy+tap,s.z+dot(gradient,tap)));
        tap=mat2(-.686,.629,-.629,-.686)*tap;
      }
      return (1.-lit*.1)*(.86-.41*soft);
    }
    float hash(vec2 a){
      vec3 v=fract(a.xyx*.1031);
      v+=dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    float noise(vec2 a){
      vec2 f=fract(a),i=floor(a);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
        mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    float curdNoise(vec3 r){
      // Sample three planes so exposed steep walls have no stretched streaks.
      // Rotate the sampling frame away from the slice and the grid.
      vec3 a=mat3(2.,-2.,1.,1.,2.,2.,-2.,-1.,2.)*r/3.;
      return (noise(a.xy)+noise(a.yz)+noise(a.zx))/3.;
    }
    // Isotropic pores for the paste, without crossed streaks on a side wall.
    float flecks(vec3 a){
      vec2 stepZ=vec2(37.,59.);
      vec2 plane=a.xy+floor(a.z)*stepZ;
      return mix(noise(plane),noise(plane+stepZ),smoothstep(0.,1.,fract(a.z)));
    }
    // Convert the relief gradient into view-space slopes at any zoom.
    vec3 relief(vec3 n,float h){
      vec2 slope=vec2(dFdx(h),dFdy(h))/max(vec2(.0001),vec2(length(dFdx(p)),length(dFdy(p))));
      return normalize(n-vec3(clamp(slope,-.65,.65),0.));
    }
    // The nearest two seeds define a brittle, uneven seam. Use a flat
    // sheet wrapped over the heel so the same seam crosses the lip.
    vec2 fracture(vec2 a){
      vec2 cell=floor(a),f=fract(a);
      float nearest=8.,second=8.,tone=0.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec2 offset=vec2(x,y), id=cell+offset;
        vec2 r=offset+.06+.88*vec2(hash(id),hash(id+17.3))-f;
        float d=dot(r,r);
        if(d<nearest){second=nearest;nearest=d;tone=hash(id-4.3);}
        else second=min(second,d);
      }
      return vec2(sqrt(second)-sqrt(nearest),tone);
    }
    // Skewed shards with a snapped edge sunk slightly into the curd.
    vec3 chips(vec3 rgb, vec2 a, float size, float coverage){
      vec2 id=floor(a);
      float r=hash(id+4.67), angle=6.283*hash(id-2.2);
      vec2 b=fract(a)-.5+.18*(vec2(hash(id),r)-.5);
      b=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*b;
      float w=(.15+.19*r)*size;
      float d=max(max(abs(b.x)-w,abs(b.y-.28*b.x)-w*(.51+.27*r)),
        max(dot(b,vec2(-.77,.88))-.68*w,dot(b,vec2(.93,-.6))-.84*w));
      float aa=clamp(.58*fwidth(d),.009,.07);
      float visible=coverage*smoothstep(.42,.66,hash(id+7.));
      vec3 chunk=mix(vec3(.156,.052,.027),vec3(.36,.128,.06),r+.35*b.y);
      float lip=clamp(dFdy(d)/max(.001,fwidth(d)),0.,1.);
      chunk+=vec3(.23,.115,.067)*lip*(1.-smoothstep(.0,aa+.022,abs(d+.026)));
      chunk*=.84+.28*noise(a*11.);
      rgb*=1.-.54*visible*(1.-smoothstep(.0,.056+aa,d));
      return mix(rgb,chunk,visible*(1.-smoothstep(-aa,aa,d)));
    }
    // Read the same local dish coordinates that the loaded curd sweeps.
    vec3 teaPlate(float r,float shade,vec3 n,vec3 light){
      vec2 a=q.xz+seed;
      float coarse=noise(a*13.);
      float halo=texture(powderMap,q.xz/2.2+.5).r*(.29+.68*noise(a*3.)+.35*coarse);
      float dust=smoothstep(.81,1.09,hash(floor(a*289.))+.54*halo);
      float powder=(.047+.95*dust)*halo*.82;
      float rim=smoothstep(.88,1.1,r);
      vec3 plate=vec3(.118,.113,.104)*(.85+.25*dot(n,light)+.22*hash(floor(a*415.)));
      plate+=rim*(.085+.08*n.x+.035*n.z)+.23*exp(-abs(r-1.094)*195.);
      return mix(plate,vec3(.53,.67,.068)*(.62+coarse*.56),clamp(powder,0.,1.))*(.27+.73*shade);
    }
    vec3 teaSkin(vec3 n,vec3 light){
      vec3 a=grainPosition+seed;
      float grit=flecks(a*182.);
      float powder=flecks(a*93.);
      float bloom=curdNoise(a*18.);
      float edge=smoothstep(.58,.99,m.z+.137*(bloom-.5)+.19*(grit-.5));
      float torn=smoothstep(.26,.52,damage+.22*(bloom-.5)+.12*(powder-.5));
      float ivory=.64*smoothstep(.18,.36,damage+.11*(bloom-.5))*(1.-torn);
      ivory=max(ivory,smoothstep(.12,.73,cavity));
      float deep=smoothstep(.52,.8,damage+.17*(bloom-.5))*(1.-smoothstep(.54,.98,m.y));
      float dust=edge*(1.-torn)*(1.-.93*brokenCrumb);
      vec3 skin=mix(vec3(.714,.745,.428),vec3(.454,.572,.047),edge);
      skin+=vec3(.13,.095,.034)*(bloom-.48);
      skin=mix(skin,vec3(1.,.956,.775),ivory);
      vec3 filling=mix(vec3(.525,.625,.145),vec3(.315,.428,.037),deep);
      vec3 rgb=mix(skin,filling,torn);
      rgb=mix(rgb,vec3(.29,.415,.052),m.x*smoothstep(.42,.83,powder+.4*grit));
      float grain=(grit-.5)*.4+(powder-.5)*.58;
      float rough=.055+.78*dust+(.8*torn-.57*deep)*(1.-.9*brokenCrumb);
      vec3 detail=relief(n,rough*(.0058*grain+.002*bloom));
      float lit=dot(detail,normalize(vec3(-.9,.82,.46)));
      float rim=pow(1.-clamp(n.z,0.,1.),3.);
      vec3 halfDir=normalize(light+vec3(0.,0.,1.));
      float luster=pow(max(0.,dot(detail,halfDir)),32.);
      float key=pow(max(0.,dot(detail,normalize(vec3(-.74,.12,.76)))),10.);
      rgb*=.789+.47*lit+.025*grain+.05*rim-.10*dust*smoothstep(-.3,.57,q.x);
      rgb*=1.+grain*(.082+.45*rough);
      rgb+=vec3(1.,.98,.806)*(luster*(.26+.16*deep)+.19*key+.06*rim)*(1.-.93*dust);
      rgb*=.55+.45*smoothstep(.0,.113,height);
      return rgb-.76*max(vec3(0.),rgb-.86);
    }
    vec4 stretched(vec3 rgb,vec3 n,float alpha){
      float thin=paste?damage:brokenCrumb;
      vec3 tint=mix(vec3(.72,.81,.397),vec3(1.,.972,.849),smoothstep(.43,.9,rgb.r));
      if(!paste)tint=mix(tint,vec3(.95,.964,.7),.68*smoothstep(.04,.48,cavity));
      float shine=pow(max(0.,dot(n,normalize(vec3(-.35,.46,.81)))),24.);
      float soft=pow(max(0.,dot(n,normalize(vec3(.54,.22,.84)))),9.);
      float underside=smoothstep(.05,.83,-n.y);
      rgb=mix(rgb,tint*(.84+.16*n.y+.075*soft)+.18*shine,.67*thin);
      rgb*=1.-vec3(.39,.45,.52)*shadeAt(n)*(1.-.45*thin);
      rgb*=1.-vec3(.18,.21,.26)*underside;
      alpha*=1.-.21*thin*thin;
      return vec4(min(rgb,vec3(1.))*alpha,alpha);
    }
    void main(){
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));
      vec3 light=normalize(vec3(-.45,.76,.62));
      if(silk){
        vec3 normal=normalize(surfaceNormal);
        if(normal.z<0.)normal=-normal;
        float shine=pow(max(0.,dot(normal,normalize(light+vec3(0.,0.,1.)))),15.);
        vec3 sugar=mix(vec3(.66,.75,.36),vec3(.98,.973,.84),.45+.29*sin(q.z));
        sugar=mix(sugar,vec3(.52,.63,.18),q.x);
        color=vec4(cavity*min(vec3(1.),sugar*(.9+.18*dot(light,normal))+.22*shine),cavity);
        return;
      }
      if(!paste && m.x< -2.5){
        float face=smoothstep(.68,.8,m.z);
        float brokenEdge=smoothstep(.25,.7,m.z)*(1.-face);
        vec3 piece=mix(vec3(.29,.088,.045),vec3(.455,.172,.090),m.y);
        piece*=.67+.46*dot(n,light)+.14*noise(q.xz*150.);
        float flash=pow(max(0.,dot(n,normalize(light+vec3(0.,0.,1.)))),38.);
        vec3 cut=mix(vec3(.145,.051,.024),vec3(.52,.235,.119),brokenEdge);
        color=vec4(mix(cut,piece+vec3(.24,.187,.145)*flash,face),1.);
        return;
      }
      if(!paste && m.x< -1.5){
        float r=length(q.xz);
        float shade=smoothstep(-.08,.17,max(abs(q.x)-.32+.32*q.z,abs(q.z)-.73));
        if(matcha){
          color=vec4(teaPlate(r,1.-.94*shadeAt(n),n,light),1.);
          return;
        }
        float rim=smoothstep(.91,1.1,r);
        float lum=.072+.052*dot(n,light)+.077*rim+.024*hash(floor(q.xz*320.));
        color=vec4(vec3(.91,.94,1.)*lum*(.43+.57*shade),1.);
        return;
      }
      if(paste){
        float edge=smoothstep(.011,.011+max(.008,fwidth(q.y)*1.08),q.y);
        if(edge<=0.) discard;
        n=matcha?normalize(surfaceNormal):normalize(vec3(m.x,damage,m.z));
        if(matcha && n.z<0.)n=-n;
        // The coarse relief and fine pores both ride with the curds. A
        // compressed print is smoother than the surrounding torn shoulders.
        vec3 uv=mat3(2.,-2.,1.,1.,2.,2.,-2.,-1.,2.)*(q+seed)/3.;
        vec3 finePos=matcha?grainPosition+seed:uv;
        float grain=flecks(finePos*128.);
        float crumb=flecks(finePos*54.);
        float clump=flecks(uv*23.);
        float fold=flecks(uv*9.);
        float fine=(grain-.5)*.74, coarse=(crumb-.5)*.74;
        float loose=height*(.28+.72*height);
        float sandy=smoothstep(.42,.94,brokenCrumb);
        float body=smoothstep(.02,.16,q.y);
        float pore=1.-smoothstep(.18,.385,crumb+.26*fine);
        float pit=1.-smoothstep(.18,.37,grain+.33*coarse);
        float grainTop=smoothstep(.54,.78,grain+.3*coarse);
        // The toasted skin fragments into chips with dry, pale broken edges.
        float mark=m.y+.26*(clump-.5)+.25*coarse+.19*(fold-.5)+.15*fine;
        float flakes=smoothstep(.315,.41,mark)*smoothstep(.025,.10,q.y);
        flakes*=1.-sandy*smoothstep(.405,.65,clump-.51*coarse+.13*fine);
        vec3 toast=mix(vec3(.885,.55,.257),vec3(.44,.135,.026),smoothstep(.32,.7,mark));
        vec3 cheese=mix(vec3(1.,.848,.65),vec3(1.,.91,.784),body);
        cheese=mix(cheese,vec3(1.,.707,.395),.42*smoothstep(.16,.46,mark));
        cheese=mix(cheese,toast,flakes);
        if(chocolate){
          cheese=mix(vec3(.506,.245,.145),vec3(.735,.415,.271),.38+.35*clump+.21*fold);
          cheese*=1.+.28*coarse+.12*fine;
        }
        float mochi=0.;
        if(matcha){
          // Strata follow the advected curd, down to the fine white veins.
          float vein=m.y+.41*sin(1.86*m.y)+.34*(fold-.5)+.16*coarse;
          mochi=smoothstep(-.47,.66,sin(vein)+.24*sin(vein*2.4)+.09*coarse);
          vec3 tea=mix(vec3(.358,.463,.075),vec3(.56,.69,.204),sandy);
          float foldover=smoothstep(.08,.67,height+.12*(fold-.5));
          float milk=mix(mochi*mix(.32,.91,sandy),.92,foldover);
          cheese=mix(tea,vec3(.965,.938,.838),milk);
          // Fresh dust catches on the ridges. Reworked powder disperses
          // into the white bands without erasing their marbling.
          float picked=m.x*smoothstep(.26,.79,.53*crumb+.61*grain+.24*fold)*(1.-.88*damage);
          cheese=mix(cheese,vec3(.39,.547,.099),m.z*(.38+.41*mochi));
          cheese=mix(cheese,vec3(.285,.405,.04)*(.66+.65*grain),picked*.95);
          flakes=0.;
        }
        float shadow=smoothstep(.035,.82,cavity);
        float clusters=.55+.73*smoothstep(.18,.73,clump+.34*(fold-.5));
        float grit=.085+.81*clusters*loose*mix(.55,1.,body*sandy);
        if(matcha)grit=.12+.22*(1.-mochi);
        if(chocolate)grit*=.48+.56*smoothstep(.26,.86,height);
        float lumps=smoothstep(.23,.66,clump+.43*coarse);
        float reliefHeight=.006*fold+.003*clump+grit*(.008*lumps+.009*crumb+.003*grain-.003*pore);
        vec3 detail=relief(n,reliefHeight);
        // Small grains catch diffuse light on one side and shade the next.
        // Keep the cavities warm without a continuous glossy coating.
        float diffuse=.702+.305*dot(mix(n,detail,.82),light)+.068*(fold-.5);
        float shade=.12*pore+.058*pit+.075*(1.-lumps);
        float fleck=1.+grit*(.12*fine+.087*coarse+.067*grainTop);
        vec3 rgb=cheese*diffuse*fleck*(1.-vec3(.44,.89,1.34)*shade*grit);
        float glint=pow(max(0.,dot(detail,normalize(light+vec3(0,0,1)))),52.);
        float cream=1.-sandy;
        rgb+=vec3(1.,.97,.9)*glint*(.018+.032*flakes+.13*cream);
        if(chocolate){
          vec2 a=mat2(.86,.5,-.5,.86)*q.xz+seed;
          float chipBody=smoothstep(.032,.108,q.y);
          float pepper=smoothstep(.39,.65,clump+.24*fold-.12);
          rgb=chips(rgb,a*8.6+.8,.52+.35*m.y,chipBody*pepper*(.36+.52*m.y));
        }
        if(matcha){
          float luster=pow(max(0.,dot(n,normalize(vec3(-.33,.54,.84)))),14.);
          rgb+=vec3(1.,.969,.817)*(.068*glint+mochi*(.076*luster+.046*glint));
          rgb*=mix(vec3(1.),vec3(.61,.59,.45),shadow);
        }else rgb*=mix(vec3(1.),vec3(.64,.49,.37),shadow);
        rgb*=mix(.5,1.,smoothstep(.002,.073,q.y));
        color=matcha?stretched(rgb,n,edge):vec4(min(rgb,vec3(1.,.99,.96))*edge,edge);
        return;
      }
      if(height<0.)discard;
      float back=smoothstep(.989,.9999,m.y);
      n=normalize(surfaceNormal);
      if(n.z<0.) n=-n;
      if(matcha){
        color=stretched(teaSkin(n,light),n,1.);
        return;
      }
      // Toast stays on the original skin. New curd detail uses all three
      // axes of the deformed surface, even where the skin folds vertically.
      float sag=smoothstep(.025,.24,q.y-height)*smoothstep(.015,.24,damage);
      vec3 pos=vec3(q.x,height,q.z)+seed;
      vec2 uv=q.xz+seed;
      float grain=curdNoise(pos*146.);
      float pores=curdNoise(pos*59.);
      float broken=curdNoise(pos*16.);
      float mottled=noise(uv*4.)*.52+noise(uv*11.)*.27+noise(uv*29.)*.14+grain*.07;
      float crust=smoothstep(.933,.99,m.z+.022*(pores-.5));
      float wet=(1.-smoothstep(.32,.78,m.y+.13*(mottled-.5)))*smoothstep(.02,.24,m.z);
      float toast=smoothstep(.12,.73,mottled-.075*smoothstep(.82,1.,m.y));
      vec3 caramel=mix(vec3(.98,.475,.064),vec3(.28,.041,.007),toast);
      caramel*=.75+.31*grain+.20*pores;
      vec3 curd=mix(vec3(1.,.867,.66),vec3(1.,.905,.72),wet);
      float crumb=(grain-.5)*.15+(pores-.5)*.16-.109*(1.-smoothstep(.22,.39,pores));
      curd*=1.+mix(crumb,.071*(grain-.5)+.043*(pores-.5),wet);
      curd*=1.-.46*step(.845,curdNoise(pos*79.))*wet;
      float baked=smoothstep(.04,1.,m.z+.44*(mottled-.5));
      vec3 skin=mix(vec3(1.,.79,.49),vec3(.79,.34,.075),baked);
      skin=mix(skin,vec3(.38,.096,.025),smoothstep(.72,.99,m.z+.16*(pores-.5)));
      skin*=.88+.14*grain+.13*(pores-.5)+.13*mottled;
      float edge=damage+sag*.18+.18*(pores-.5)+.16*(mottled-.5)+.56*(broken-.5);
      float ripped=smoothstep(.46,.57,edge)*smoothstep(.02,.2,damage);
      float flakes=smoothstep(.58,.79,curdNoise(pos*17.)*1.15+.105*(grain-.5));
      float mixed=smoothstep(.38,.92,damage);
      float bits=flakes*max(.92*sag,mixed)*smoothstep(.42,.9,m.z);
      wet=max(wet,ripped);
      vec3 filling=mix(vec3(.99,.86,.65),vec3(.96,.78,.55),mixed*.42);
      curd=mix(curd,filling*(.90+.18*grain+.13*(pores-.5)+.72*crumb+.13*(broken-.5)),ripped);
      crust=max(crust*(1.-ripped),bits);
      back*=1.-ripped;
      if(chocolate){
        float cap=max(back,crust);
        // The smooth sweep of the knife gives way to a rougher baked edge.
        float band=m.z-.21*m.y+.17*m.y*m.y+.032*noise(uv*4.);
        float sweep=smoothstep(.05,.25,band)*(1.-smoothstep(.61,.9,band));
        float core=sweep*(1.-smoothstep(.61,.99,m.y))*(1.-ripped);
        float streak=noise(vec2(m.y*3.+seed,band*13.));
        vec3 cocoa=mix(vec3(.455,.206,.127),vec3(.654,.345,.231),core);
        cocoa*=.945+.11*streak+.062*smoothstep(.53,.56,band)-.08*smoothstep(.56,.66,band)+.05*(broken-.5)+mix(1.45,.28,core)*crumb;
        cocoa=mix(cocoa,vec3(.636,.314,.186)*(1.+1.6*crumb+.16*(broken-.5)),ripped);
        vec3 shell=mix(vec3(.655,.238,.084),vec3(.248,.065,.027),toast);
        shell*=.93+.13*pores+.12*(grain-.5);
        shell*=1.-.22*back;
        vec3 base=mix(cocoa,shell,cap);
        float rough=mix(1.-.81*core,.22,cap);
        float reliefH=(.004*grain+.009*pores+.008*broken)*rough;
        n=relief(n,reliefH);
        vec3 halfDir=normalize(light+vec3(0,0,1));
        float spot=pow(max(0.,dot(n,halfDir)),74.);
        float window=pow(max(0.,dot(n,normalize(vec3(.35,.69,.63)))),38.);
        float refl=pow(1.-clamp(n.z,0.,1.),3.);
        float gloss=.022+.03*core+.56*cap;
        vec3 rgb=base*(.775+.34*dot(n,light))*(.7+.3*smoothstep(0.,.12,height));
        rgb+=vec3(1.,.897,.804)*gloss*(spot+.42*window+.15*refl);
        if(cavity>.015 && cap>.04){
          float angle=1.21*seed;
          mat2 rotation=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          vec2 a=rotation*vec2(q.x,q.z-.635*(1.-m.z))*(9.2+1.32*sin(seed))+seed*13.;
          vec2 cell=fracture(a+.124*vec2(pores,grain));
          float strength=smoothstep(.025,.43,cavity+.06*(broken-.5));
          float gap=.011+.096*cavity;
          float aa=clamp(.5*fwidth(cell.x),.014,.089);
          float seam=1.-smoothstep(gap-aa,gap+aa,cell.x);
          float bevel=smoothstep(gap-aa,gap+.018,cell.x)*(1.-smoothstep(gap+.018,gap+.115,cell.x));
          float lit=clamp(.5+4.*dFdy(cell.x)-2.*dFdx(cell.x),0.,1.);
          vec3 shard=rgb*(.71+.64*cell.y);
          shard+=vec3(.415,.214,.129)*bevel*lit;
          vec3 inside=mix(vec3(.105,.024,.009),cocoa*.79,smoothstep(.48,.95,cavity)*broken);
          rgb=mix(rgb,mix(shard,inside,seam),strength*cap);
        }
        color=vec4(rgb,1.);
        return;
      }
      vec3 base=mix(mix(curd,skin,back),caramel,crust);
      float gloss=max(max(wet*.24,crust*.68),back*.27);
      float speck=step(.827,curdNoise(pos*132.))*(1.-crust)*wet;
      base*=1.-.33*speck;
      vec2 bump=vec2(grain-.5,pores-.5)*mix(.68,.32,gloss)+crust*.42*(grain-.5);
      n=relief(n,(.004*grain+.011*pores+.013*broken)*(1.-.75*gloss));
      n=normalize(n+vec3(bump,0.));
      float diffuse=.659+.35*dot(n,light);
      float spec=pow(max(0.,dot(n,normalize(light+vec3(0,0,1)))),65.);
      float glint=pow(max(0.,dot(n,normalize(vec3(-.19,.77,.63)))),86.)
        *smoothstep(.56,.76,grain);
      float sheen=pow(1.-max(n.z,0.),3.);
      float window=pow(max(0.,dot(n,normalize(vec3(.34,-.31,.89)))),22.);
      vec3 rgb=base*diffuse*(.78+.22*smoothstep(0.,.17,q.y))
        +(.03+.44*gloss)*spec+gloss*glint + gloss*.094*sheen + wet*(1.-crust)*window*(.014+.048*smoothstep(.64,.85,grain));
      color=vec4(min(rgb,vec3(.99,.956,.89)),1.);
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const scale=gl.getUniformLocation(program,'scale'), seed=gl.getUniformLocation(program,'seed')
  const lens=gl.getUniformLocation(program,'lens')
  const origin=gl.getUniformLocation(program,'origin')
  const orientation=gl.getUniformLocation(program,'orientation')
  gl.uniform1i(gl.getUniformLocation(program,'distances'),1)
  gl.uniform1i(gl.getUniformLocation(program,'occluders'),2)
  const paste=gl.getUniformLocation(program,'paste'), chocolate=gl.getUniformLocation(program,'chocolate')
  const silk=gl.getUniformLocation(program,'silk')
  const matcha=gl.getUniformLocation(program,'matcha')
  const vertices=gl.createBuffer(), elements=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,vertices)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements)
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12)
  }
  const damage=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,damage)
  gl.enableVertexAttribArray(3)
  gl.vertexAttribPointer(3,1,gl.FLOAT,false,0,0)
  const levels=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,levels)
  gl.enableVertexAttribArray(4)
  gl.vertexAttribPointer(4,3,gl.FLOAT,false,0,0)
  const normals=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,normals)
  gl.vertexAttribPointer(5,3,gl.FLOAT,false,0,0)
  gl.enable(gl.DEPTH_TEST)
  const powder=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,powder)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([255]))
  let dishMap,revision
  function updateDish(map){
    if(!map || (map===dishMap && revision===map.version))return
    gl.bindTexture(gl.TEXTURE_2D,powder)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,map.size,map.size,0,gl.RED,gl.UNSIGNED_BYTE,map.pixels)
    dishMap=map
    revision=map.version
  }

  // Render the deformed triangles once from the light. Sample a single
  // small depth image both as distances and as filtered depth comparisons.
  const shadowSize=320
  let lightProgram,lightOrigin,lightCut,depthMap,lightFrame,comparison
  function createLight(){
    lightProgram=gl.createProgram()
    shader(gl.VERTEX_SHADER,`
      layout(location=0) in vec3 view;
      layout(location=1) in vec3 rest;
      layout(location=4) in vec3 level;
      uniform bool loose;
      out float above;
      ${lightSpace}
      void main(){
        above=loose?rest.y-.011:level.x;
        gl_Position=vec4(fromLight(view),1.);
      }`,lightProgram)
    shader(gl.FRAGMENT_SHADER,`
      in float above;
      void main(){if(above<0.)discard;}`,lightProgram)
    gl.linkProgram(lightProgram)
    if(!gl.getProgramParameter(lightProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(lightProgram))
    lightOrigin=gl.getUniformLocation(lightProgram,'origin')
    lightCut=gl.getUniformLocation(lightProgram,'loose')
    depthMap=gl.createTexture()
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D,depthMap)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,shadowSize,shadowSize)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D,depthMap)
    comparison=gl.createSampler()
    gl.samplerParameteri(comparison,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
    gl.samplerParameteri(comparison,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.samplerParameteri(comparison,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.samplerParameteri(comparison,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.samplerParameteri(comparison,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.bindSampler(2,comparison)
    gl.activeTexture(gl.TEXTURE0)
    lightFrame=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,lightFrame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depthMap,0)
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('无法创建麻薯投影')
  }
  function cast(mesh){
    gl.uniform1i(lightCut,!!mesh.paste)
    gl.bindBuffer(gl.ARRAY_BUFFER,levels)
    gl.bufferData(gl.ARRAY_BUFFER,mesh.level,gl.DYNAMIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices)
    gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.DYNAMIC_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.DYNAMIC_DRAW)
    gl.drawElements(gl.TRIANGLES,mesh.indices.length,mesh.paste?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,0)
  }

  // Accumulate area-weighted faces in view coordinates. Adjacent patches
  // share vertices, so light crosses the edge without triangular stripes.
  function skinNormals(mesh){
    const {indices,data,nodes}=mesh
    if(mesh.normals?.length!==nodes.length*3)mesh.normals=new Float32Array(nodes.length*3)
    const out=mesh.normals
    out.fill(0)
    for(let j=0;j<indices.length;j+=3){
      const a=indices[j]*9,b=indices[j+1]*9,c=indices[j+2]*9
      const x=data[b]-data[a],y=data[b+1]-data[a+1],z=data[b+2]-data[a+2]
      const u=data[c]-data[a],v=data[c+1]-data[a+1],w=data[c+2]-data[a+2]
      const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
      for(let k=j;k<j+3;k++){
        const i=indices[k]*3
        out[i]+=nx
        out[i+1]+=ny
        out[i+2]+=nz
      }
    }
  }

  const plate=[], triangles=[]
  for(const [r,y] of [[0,-.012],[.91,-.012],[1.01,.014],[1.09,.064],[1.11,.06],[1.11,.027],[1.05,-.045],[.87,-.092]]){
    for(let i=0;i<128;i++){
      const a=i*Math.PI/64, k=plate.length
      plate.push({x:r*Math.cos(a),y,z:r*Math.sin(a),u:-2,t:0,h:0})
      const b=i===127?k-127:k+1
      if(k>=128) triangles.push(k,b,k-128,b,b-128,k-128)
    }
  }
  const dish={nodes:plate,indices:new Uint16Array(triangles)}
  function prepare(mesh,camera,offset){
    const {nodes}=mesh
    if(mesh.data?.length!==nodes.length*9){
      mesh.data=new Float32Array(nodes.length*9)
      mesh.level=new Float32Array(3*nodes.length)
      mesh.wear=new Float32Array(nodes.length)
    }
    const data=mesh.data
    const wear=mesh.wear
    const {yaw,tilt}=camera
    const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(tilt),b=Math.sin(tilt)
    for(let i=0,k=0;i<nodes.length;i++){
      const v=nodes[i], x=v.X??v.x, z=v.Z??v.z
      const split=camera.chocolate&&v.split?v.split:0
      const lift=split&&split*(.008+.23*v.col.seam)*v.h**6
      const y=(v.Y??v.y)+(camera.chocolate&&v.col?(v.cap+lift)*(1-v.col.dent):0)
      mesh.level[3*i]=mesh.paste?(camera.matcha?v.rice+.5*v.lip:v.grain):y
      mesh.level[3*i+1]=mesh.isSilk?v.alpha:mesh.paste?v.shade||0:camera.matcha?v.col?.rice||0:split
      mesh.level[3*i+2]=camera.matcha&&!mesh.paste?(mesh.lifted&&v.pull?v.thin:0):v.broken||0
      wear[i]=v.col?v.col.dent*(1-v.col.seam):0
      const d=c*z-s*x
      const pull=mesh.lifted && v.pull
      if(pull && mesh.paste){
        mesh.level[3*i]+=.83*v.cream
        mesh.level[3*i+1]+=.77*v.shadow
      }else if(pull && mesh.columns)mesh.level[3*i+1]+=.72*v.cream
      data[k++]=c*x+s*z+offset.x+(pull?v.lx:0)
      const screenY=a*(y-.18)-b*d+offset.y
      if(camera.plate===0 && screenY< -1.06 && y>.02)camera.lowEdge=true
      data[k++]=screenY+camera.center+(pull?v.ly:0)
      data[k++]=b*y+a*d+(pull?v.ld:0)
      if(mesh.isSilk){
        data[k++]=v.tea;data[k++]=0;data[k++]=v.phase
      }else{
        const blend=v.col?.dent||0
        data[k++]=mesh.paste?v.x+.55*v.driftX:v.x+blend*(x-v.x)
        data[k++]=mesh.paste?y:v.y
        data[k++]=mesh.paste?v.z+.55*v.driftZ:v.z+blend*(z-v.z)
      }
      if(mesh.paste){
        const normalDepth=c*v.nz-s*v.nx
        data[k++]=camera.matcha?v.dust:c*v.nx+s*v.nz
        data[k++]=camera.chocolate?v.bits:camera.matcha?v.phase??0:v.t
        data[k++]=camera.matcha?v.tea:b+a*normalDepth
        wear[i]=camera.matcha?(pull?v.thin:0):a-b*normalDepth
      }else{
        // The wrapper uses its four supporting curds until it settles
        // into the same marbled paste. The dish keeps its negative id.
        const p=camera.matcha && v.col?.support
        data[k++]=p?((p[0].coat||0)+(p[1].coat||0)+(p[2].coat||0)+(p[3].coat||0))*.25:v.u
        data[k++]=v.t; data[k++]=v.h
      }
    }
    if(mesh.columns||mesh.isSilk||mesh.paste&&camera.matcha)skinNormals(mesh)
  }
  function draw(mesh,camera,offset){
    const {indices,data,wear}=mesh
    if(mesh.columns||mesh.isSilk||mesh.paste&&camera.matcha){
      gl.enableVertexAttribArray(5)
      gl.bindBuffer(gl.ARRAY_BUFFER,normals)
      gl.bufferData(gl.ARRAY_BUFFER,mesh.normals,gl.DYNAMIC_DRAW)
    }else gl.disableVertexAttribArray(5)
    basqueProject(mesh,camera.lens,offset.x,offset.y+camera.center)
    gl.uniform3f(lens,offset.x,offset.y+camera.center,camera.lens)
    gl.bindBuffer(gl.ARRAY_BUFFER,levels)
    gl.bufferData(gl.ARRAY_BUFFER,mesh.level,gl.DYNAMIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER,damage)
    gl.bufferData(gl.ARRAY_BUFFER,wear,gl.DYNAMIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices)
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    gl.uniform1i(paste,mesh.paste?1:0)
    gl.uniform1i(silk,mesh.isSilk?1:0)
    if(mesh.paste||mesh.isSilk||mesh.lifted){
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    }
    // Gauge already represents the full cross section. Do not add the back
    // surface again as the tube rolls across the camera.
    if(mesh.isSilk)gl.enable(gl.CULL_FACE)
    gl.drawElements(gl.TRIANGLES,indices.length,mesh.paste?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,0)
    if(mesh.isSilk)gl.disable(gl.CULL_FACE)
    if(mesh.paste||mesh.isSilk||mesh.lifted)gl.disable(gl.BLEND)
  }
  return {
    paint(mesh,camera){
      camera.lowEdge=false
      const cake=!mesh.absorbed || !mesh.data,curds=mesh.loose.indices.length
      if(cake)prepare(mesh,camera,camera)
      if(curds)prepare(mesh.loose,camera,camera)
      if(camera.matcha){
        if(!lightProgram)createLight()
        gl.bindFramebuffer(gl.FRAMEBUFFER,lightFrame)
        gl.viewport(0,0,shadowSize,shadowSize)
        gl.clear(gl.DEPTH_BUFFER_BIT)
        gl.useProgram(lightProgram)
        gl.uniform2f(lightOrigin,camera.x,camera.y+camera.center)
        if(cake)cast(mesh)
        if(curds)cast(mesh.loose)
        gl.bindFramebuffer(gl.FRAMEBUFFER,null)
        gl.useProgram(program)
        gl.uniform2f(origin,camera.x,camera.y+camera.center)
        gl.uniform4f(orientation,Math.cos(camera.yaw),Math.sin(camera.yaw),Math.cos(camera.tilt),Math.sin(camera.tilt))
      }
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(scale,2*camera.size/canvas.width,2*camera.size/canvas.height)
      gl.uniform1f(seed,camera.seed)
      gl.uniform1i(chocolate,camera.chocolate?1:0)
      gl.uniform1i(matcha,camera.matcha?1:0)
      if(camera.plate>0){
        if(camera.matcha)updateDish(mesh.powder)
        const offset={x:(camera.plate-1)*(canvas.width/camera.size*.5+1.2),y:0}
        prepare(dish,camera,offset)
        draw(dish,camera,offset)
        gl.clear(gl.DEPTH_BUFFER_BIT)
      }
      // A fully transferred slice has no visible triangles. Keep the
      // initial projection for callers checking that the view is ready.
      if(cake)draw(mesh,camera,camera)
      if(curds){
        draw(mesh.loose,camera,camera)
        if(camera.chocolate){
          const chips=mesh.loose.shards()
          if(chips.indices.length){prepare(chips,camera,camera);draw(chips,camera,camera)}
        }
      }
      if(camera.matcha && mesh.silk.indices.length){
        prepare(mesh.silk,camera,camera)
        draw(mesh.silk,camera,camera)
      }
    },
    dispose(){
      if(lightProgram){
        gl.deleteSampler(comparison)
        gl.deleteTexture(depthMap)
        gl.deleteFramebuffer(lightFrame)
        gl.deleteProgram(lightProgram)
      }
      gl.deleteTexture(powder)
      gl.deleteBuffer(normals)
      gl.deleteBuffer(levels)
      gl.deleteBuffer(damage)
      gl.deleteBuffer(vertices)
      gl.deleteBuffer(elements)
      gl.deleteProgram(program)
    }
  }
}

;
// Pick the nearest visible triangle, retaining its material coordinates even
// when another finger rotates the dish or the custard moves under the pad.
function basquePick({data,indices,nodes,loose,paste,absorbed,lens},x,y) {
  if(absorbed)return loose?.data && loose.indices.length?basquePick(loose,x,y):undefined
  let depth=-Infinity, hit
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*9,b=indices[i+1]*9,c=indices[i+2]*9
    const dx=x-data[a],dy=y-data[a+1]
    const bx=data[b]-data[a],by=data[b+1]-data[a+1]
    const cx=data[c]-data[a],cy=data[c+1]-data[a+1]
    const det=bx*cy-by*cx
    if(Math.abs(det)<1e-10) continue
    let v=(dx*cy-dy*cx)/det,w=(dy*bx-dx*by)/det,u=1-v-w
    if(Math.min(u,v,w)<-1e-6) continue
    if(lens){
      u/=Math.max(.42,1-lens*data[a+2])
      v/=Math.max(.42,1-lens*data[b+2])
      w/=Math.max(.42,1-lens*data[c+2])
      const sum=u+v+w
      u/=sum;v/=sum;w/=sum
    }
    const z=data[a+2]*u+data[b+2]*v+data[c+2]*w
    if(z<=depth) continue
    const height=k=>nodes[k/9].Y??nodes[k/9].y
    if(height(a)*u+height(b)*v+height(c)*w<(paste?.011:0)) continue
    depth=z
    hit={damage:0,paste:!!paste}
    if(!paste)hit.contact=nodes[(u>=v&&u>=w?a:v>=w?b:c)/9]
    for(const [k,wgt] of [[a,u],[b,v],[c,w]]) hit.damage+=wgt*(nodes[k/9].col?.damage||0)
    for(const key of ['x','y','z','soft','u','h','t'])
      hit[key]=nodes[a/9][key]*u+nodes[b/9][key]*v+nodes[c/9][key]*w
  }
  if(loose?.data && loose.indices.length){
    const edge=basquePick(loose,x,y)
    if(edge && edge.depth>depth) return edge
  }
  if(hit) hit.depth=depth
  return hit
}

// Keep fracture on the material, not in screen space. One contact can
// raise its peak load or reach new shell, never advance by frame count.
function basqueCrust(mesh){
  const shell=mesh.nodes.filter(v=>v.h===1 || v.t===1)
  for(const v of shell)v.split=0
  return function crack(pad,hit){
    if(!hit || hit.paste || (hit.h<.91 && hit.t<.968))return
    const force=pad.force??.42
    const radius=(.118+.153*force)*(.81+.19*hit.soft)
    const peak=pad.peak ||= new Map()
    let fresh=0,crumb=0
    for(const v of shell){
      if(v.split>=1 || v.col.dent>.68)continue
      const d2=((v.x-hit.x)**2+(v.z-hit.z)**2+(v.y-hit.y)**2)/(radius*radius)
      if(d2>=1)continue
      const load=(.34+.84*force)*(1-d2)*(1+v.col.seam)
      // Two overlapping fingers share the same load while both are down.
      const other=v.owner?.held && v.owner!==pad ? v.owner.peak.get(v) : 0
      const last=Math.max(peak.get(v)||0,other)
      peak.set(v,Math.max(load,last))
      if(load<=last)continue
      v.owner=pad
      const before=v.split
      v.split=Math.min(1,before+load-last)
      // A row near the tip contains more vertices per cm than the heel.
      const area=v.h===1?.1+v.t:1
      if(before<.19 && v.split>=.19)fresh+=area
      else if(before<.81 && v.split>=.81)crumb+=area
    }
    if(fresh || crumb)return {fresh,crumb}
  }
}

function basqueGel(mesh,onTear=()=>{}){
  const pads=new Set()
  let lastFold=-1,lastPlate,lastSkin,quiet=false
  const row=Math.sqrt(mesh.columns.length)
  // Compare with the supporting crumb a short distance inside the cut faces.
  // A paper-thin flap with broken neighbours folds into the paste. Only
  // direct damage counts as a loss of support, so folds cannot propagate.
  for(const [i,c] of mesh.columns.entries()){
    const inset=Math.min(15,Math.round(4/(.18+c.t)))
    const across=i%row
    const along=Math.floor(i/row)
    c.inside=mesh.columns[i+(across<row/2?inset:-inset)]
    c.outside=mesh.columns[i+Math.max(-across,Math.min(row-1-across,across<row/2?-inset:inset))]
    c.next=mesh.columns[i+row*Math.min(5,row-1-along)]
    c.prev=mesh.columns[i-row*Math.min(5,along)]
    if(c.t>.85)c.foot=mesh.columns[i-11*row]
  }
  function press(point){
    const fold=lastFold=(lastFold+1+Math.floor(Math.random()*5))%6
    const pad={...point,age:0,fold,dx:0,dz:0,load:0,flow:0,spread:0,held:true}
    pads.add(pad)
    return pad
  }
  // Compact support is important: pressing forever must never erode a distant rim.
  function crush(p,amount){
    let fresh=0
    const pull=Math.hypot(p.dx,p.dz)
    for(const c of mesh.columns){
      if(c.damage>=1) continue
      const dx=c.x-p.x,dz=c.z-p.z
      // Soft cheese yields towards the open nose, never back into the heel.
      const forward=Math.max(0,dz)*Math.max(0,1-1.9*p.t)
      const reach=mesh.matcha?.202:.165
      const q=1-(dx*dx+(dz-forward)**2)/reach
      if(q<=0) continue
      const old=c.damage
      c.damage=Math.min(1,old+amount*q*q*(.22+.78*c.soft))
      if(pull){
        const drag=(c.damage-old)*Math.min(1,.33/pull)
        c.dragX+=p.dx*drag
        c.dragZ+=p.dz*drag
      }
      if(old<.31+c.seam && c.damage>=.31+c.seam) fresh++
    }
    if(fresh && !p.cancelled) onTear(p,fresh)
  }
  function step(dt,plate){
    let moving=false
    const ease=time=>1-Math.exp(-dt/time)
    for(const p of pads){
      // Even down/up within one display frame gets an attack and a release.
      const before=p.age
      p.age+=dt
      const force=p.force??.5
      const down=p.held || (!p.cancelled && before<.067)
      const target=down ? .48+1.04*force : 0
      const compress=age=>Math.min(.62,Math.max(0,age-.21))
      const work=(before===0 && !p.cancelled ? .126 : 0)
        +(p.held?(compress(p.age)-compress(before))*.78:0)
      if(work>0) crush(p,work*(.62+.76*force))
      p.load+=(target-p.load)*ease(target?.049:.046+.049*p.soft)
      p.flow+=(p.load-p.flow)*ease(.105)
      p.spread+=(p.flow-p.spread)*ease(.165)
      if(Math.abs(target-p.spread)<.001 && Math.abs(target-p.load)<.001){
        if(!p.held) pads.delete(p)
      }else moving=true
    }
    // Elastic compression releases first. The displaced custard keeps creeping
    // after lift and settles at the local permanent yield, never at a global pose.
    // Free kneading usually moves only the loose filling. Reuse a settled
    // slice until a load, coating, plate or supported column changes.
    let changed=!quiet || pads.size>0 || lastPlate!==plate || lastSkin!==mesh.matcha
    const sink=ease(.093),creep=ease(.26)
    for(const c of mesh.columns){
      if(c.rice!==c.lastRice){c.lastRice=c.rice;changed=true}
      if(c.ooze===1){
        if(!c.transferred)changed=true
        continue
      }
      // The parchment edge can outlast the two strips of cake holding
      // it upright. Fold that lip down even if the finger missed its tip.
      // Use the original damage, never the neighbours' resulting dents.
      let lip=0
      if(c.foot && c.foot.damage>.28){
        const lost=Math.min(1,(c.foot.damage-.28)/.48)
        const torn=Math.min(1,c.prev.damage*7)
        lip=lost*torn*Math.min(1,(c.t-.85)*12)
      }
      if(!c.damage && !lip)continue
      const edge=Math.min(1,Math.max(0,(Math.abs(c.u)-.57)*3.5))
      const across=Math.min(c.inside.damage,c.outside.damage+edge)
      const along=Math.min(c.next.damage+Math.max(0,(c.t-.84)*8),c.prev.damage+Math.max(0,(.14-c.t)*8))
      // A small worked island on the cut face may still be supported by
      // its own close neighbours. Check just beyond it on all three sides.
      // Let it join the moving crumb through the usual local ooze transfer.
      if(edge && c.damage){
        const surrounding=Math.min(c.inside.inside.damage,c.prev.prev.damage,c.next.next.damage)
        const detached=Math.min(1,Math.max(0,(surrounding-.62)*5))
        lip=Math.max(lip,detached*edge*Math.min(1,c.damage*4))
      }
      // A worked remnant between samples has no rigid footing once
      // all four parcels underneath it have moved into the loose mesh.
      if(c.damage>0 && c.support?.every(p=>p.mass===p.capacity))lip=1
      // The exposed cream can take the next press before the weakened
      // wrapper beneath it. Knead only that local skin into its curds.
      if(mesh.matcha && c.damage>0 && c.support && lip<1){
        let worked=0,released=0
        for(const p of c.support){
          if(!p.mass)continue
          released+=p.mass/p.capacity
          if(!p.packed)continue
          const contact=Math.max(0,1-((p.x-c.x)**2+(p.z-c.z)**2)/.125)
          worked+=p.packed*contact
        }
        const wear=Math.max(across,along)
        const worn=Math.max(0,Math.min(1,(wear-.6)*4))
        const loose=worn*Math.min(1,c.damage*2)
        const mix=worked*Math.min(.78,3.9*c.damage)
        // One last grain in any of the four parcels used to pin an
        // entire flap upright. Ease it into the curds as their average
        // transfer rises from 55% to 75%. Require direct wear on both
        // the flap and the adjacent cake, never another flap's dent.
        const detached=Math.min(1,c.damage*3.5,(wear-.35)*5,(released*.25-.55)*5)
        lip=Math.max(lip,loose,detached,Math.min(1,c.damage+mix))
      }
      const unsupported=Math.max(0,Math.max(across,along)-c.damage)
      const target=Math.max(lip,c.dent,Math.min(1,c.damage+unsupported*Math.min(1,c.damage*5.5)))
      if(target===c.ooze)continue
      changed=true
      c.dent+=(target-c.dent)*sink
      c.ooze+=(c.dent-c.ooze)*creep
      if(target-c.ooze<.0005)c.dent=c.ooze=target
      else moving=true
    }
    if(!changed)return moving
    const reuse=quiet && !pads.size && lastPlate===plate && lastSkin===mesh.matcha
    lastPlate=plate
    lastSkin=mesh.matcha
    quiet=!pads.size
    // Buried vertices still use the neighbouring dents for their projection.
    mesh.absorbed=true
    for(const c of mesh.columns){
      c.transferred=c.ooze===1 && c.dent===1
      if(!c.transferred)mesh.absorbed=false
      const buried=c.transferred && c.prev.dent===1 && c.next.dent===1
      c.cached=reuse && c.buried && buried
      c.buried=buried
    }
    for(const v of mesh.nodes){
      if(v.col.cached)continue
      if(mesh.absorbed)v.pull=0
      let pressure=0,crease=0,side=0,front=0,x=0,z=0,roll=0
      for(const p of pads){
        const weight=p.load*(.35+.65*p.soft)
        const dx=v.x-p.x,dz=v.z-p.z
        const near=Math.max(0,1-(dx*dx+dz*dz)/.18)
        if(!near)continue
        const pull=weight*near*near*(.25+.75*v.h)
        pressure=Math.max(pressure,weight*near**3*(.68+.32*p.h))
        if(v.h>.79 && near>.06){
          // One asymmetric compression lip; no radial oscillation.
          const skew=dx*Math.cos(p.fold)+dz*Math.sin(p.fold)
          crease+=weight*near*(1-near)*(1+skew+3*v.col.seam)
          if(p.matcha){
            // The thumb sinks into the skin, displacing a soft lip around
            // the print. It rolls towards the short stroke, then relaxes.
            const edge=Math.max(0,1-((near-.72-.13*skew)/.22)**2)
            const aim=Math.max(-.65,Math.min(.65,23*(dx*p.dx+dz*p.dz)))
            roll+=weight*edge*edge*(.87+aim+.42*skew)
          }
        }
        x+=pull*(p.dx-.14*p.u*(1-p.h))
        z+=pull*p.dz
        const out=p.soft*(1-.42*p.u*v.u)*(mesh.matcha?.52:1)
        side+=out*(.53*p.flow+.47*p.spread)*Math.min(1,near*4.3)
        front+=out*p.spread*near*(1-v.t)
      }
      const c=v.col,d=c.dent
      const lobes=1+.57*c.seam
      const filling=lobes*v.soft*(1-v.h**2)*(.54+.56*Math.sin(Math.PI*v.h))
      const released=Math.max(0,c.ooze-.08*v.t)
      const tuck=1-Math.min(1,d*d*1.55)
      const ooze=Math.min(1,4*released)*(1-v.t)**3
      const bulge=(mesh.matcha?.68:1)*filling*Math.tanh(1.18*side+.37*front+4.4*released*(1-v.t)**2)*tuck
      const remaining=1-d*d
      v.X=v.x+v.soft*.28*Math.tanh(x/.28)*remaining+v.u*.191*bulge*(.44+.56*Math.min(1,v.t*6))
      v.Z=v.z+v.soft*.28*Math.tanh(z/.28)*remaining+(.127*bulge*(1-.64*v.u*v.u)+.029*front/(1+front))*(1-v.t)**2
      v.Y=v.y*(1-.55*v.soft*Math.tanh(pressure*1.12)-.08*bulge)+.032*crease*v.soft*Math.max(0,5*v.h-4)
      // Short folds bunch around the fingertip, then relax with the load.
      if(pressure>0 && v.h>.83){
        const buckle=c.seam*7
        v.Y+=.012*buckle*4*pressure*(1-pressure)*remaining*((v.h-.83)/.17)
      }
      if(d>0){
        const fold=4*d*(1-d)
        const spread=released*(.58+.42*Math.sin(Math.PI*v.h))
        v.Y=v.Y*(1-.78*d-.22*c.ooze**3)+v.h*fold*(.012+.09*c.seam)-.026*c.ooze**6
        v.X+=.085*spread*v.u*tuck*(.7+.3*lobes)*(.45+.55*Math.min(1,v.t*5))+.4*c.dragX*fold
        // Fold the weakened flank towards the exposed centre.
        const lean=v.h*v.h*Math.max(0,c.inside.dent-d)*Math.min(1,4*d)
        v.X-=v.u*(.078*d*d+.21*lean)*(mesh.matcha?.34:1)
        // Soften only worked ridges which stand above both neighbours.
        const ridge=Math.max(0,Math.min(c.prev.dent,c.next.dent)-d)
        const thin=Math.max(0,Math.abs(v.u)*5-4)*Math.min(1,d*8)
        v.Y*=1-.46*lean-.32*thin*ridge
        v.Z+=.105*ooze*(1-v.h)*tuck
        v.Z+=.14*spread*(.6-v.t)+.115*d*v.h*(c.prev.dent-c.next.dent)+.4*c.dragZ*fold
        if(mesh.matcha){
          // A soft unsupported lip turns under, rather than staying up
          // like a shard. Only the immediately worked strip can yield.
          const sag=Math.max(0,c.inside.dent-d,c.prev.dent-d,c.next.dent-d)
          v.Y*=1-.62*sag*Math.min(1,d*4)
        }
      }
      if(mesh.matcha){
        // A free corner of the wrapper drapes over the depressed shoulder.
        // This changes the fold height only, never the neighbour's wear.
        if(c.foot){
          const corner=Math.min(1,(c.t-.85)*8)*Math.min(1,Math.max(0,(Math.abs(v.u)-.59)*3))
          const behind=.5*(c.foot.inside.dent+c.prev.inside.dent)
          const drop=Math.max(.88*behind,.38*c.prev.dent+.26*c.foot.dent+.22*c.inside.dent+.14*c.inside.inside.dent)
          v.Y*=1-corner*Math.max(0,drop-.63*d)*(1-d*d)
        }
        v.Y+=.081*Math.min(1.54,roll)*Math.max(0,(v.h-.79)/.21)*(1-d)
        if(c.rice)v.Y+=.113*c.rice*v.h*(1-d*d)*(1-.51*Math.min(1,pressure))
      }
      const r=Math.sqrt(v.X*v.X+v.Z*v.Z)
      if(plate && r>.85){
        const squeeze=plate*(r-.85-.16*Math.tanh((r-.85)/.16))
        v.X*=1-squeeze/r
        v.Z*=1-squeeze/r
        v.Y+=squeeze*(.06+.22*v.h)*remaining*tuck
      }
    }
    return moving
  }
  return {press,step,drag(p,distance){crush(p,2.85*distance*(.8+.4*(p.force??.5)))}}
}
if(typeof module!=='undefined') module.exports={basqueGel,basquePick,basqueCrust}

;
// Each sampled patch owns its share of the cheese from the start. Transfer it
// locally as the crumb yields. The remaining crust stays in the same mesh.
function basquePaste(slice){
  const mesh=slice.loose={nodes:[],indices:[],paste:true}
  const cell=.027
  const clamp=x=>Math.min(1,Math.max(0,x))
  const smooth=x=>clamp(x)**2*(3-2*clamp(x))
  // Dense centre, wide falloff. The surrounding skirt stays attached during
  // a short pull and supplies material for the neck on a longer one.
  const traction=(r,grip)=>1-smooth((r-.38*grip)/(.38+grip*.32))
  const pads=new Set(), particles=[]
  // A compact address table covers the dish and normal free pulls. Switch
  // to sparse keys for distant pieces, without clamping the unwrapped toy.
  const active=[],pool=[],slots=new Array(256*256).fill(null),distant=new Map()
  let stride=256,origin=128*256+128,sparse=false
  const key=(i,j)=>origin+j*stride+i
  const get=k=>sparse?distant.get(k):slots[k]
  const offsets=s=>[6,-6,6*s,-6*s,4*s+4,4*s-4,-4*s+4,-4*s-4]
  let shoulders=offsets(stride)
  const n=Math.sqrt(slice.columns.length)-1
  let total=0,volume=0
  const grain=(x,z)=>{
    const t=Math.sin(53.71*x+81.17*z+slice.columns[0].seam*32)*4123.16
    return t-Math.floor(t)
  }
  for(let j=1;j<n;j+=3) for(let i=1;i<n;i+=3){
    const c=slice.columns[j*(n+1)+i]
    const capacity=(.14+c.t)*(.49+.12*c.t)
    total+=capacity
    // Neighbouring curds bunch along short, interrupted folds in the skin.
    // Their offsets, colour and grip move with the material through a tear.
    const along=j+4*c.u+98*c.seam+2.4*Math.sin(6*c.u+9*c.t)
    const band=Math.round(along/11)
    const group=Math.floor((i+grain(band,1)*13)/14)
    const bend=grain(group,band)
    const offset=along-11*band
    const flake=grain(group+3,band+3)
    particles.push({
      c,x:c.x,z:c.z,capacity,mass:0,dust:0,tea:0,bits:1,packed:0,print:0,offsetX:0,offsetZ:0,vx:0,vz:0,
      dx:.078*(bend-.5)+.032*(grain(i,j)-.5),
      dz:.011*offset+.062*(grain(group+1,band)-.5),
      radius:.189+.035*bend+.024*grain(i,j),
      stretch:0,fold:0,axisX:1,axisZ:0,releaseX:0,releaseZ:0,
      chip:.25+.34*grain(i+4,j),
      edgeX:.27*(grain(i-1,j)-.5),edgeZ:.27*(grain(i+1,j)-.5),
      skew:.67*(grain(group,band+1)-.5),
      crumb:1.65*(bend-.5)+.67*(grain(j,i)-.5),
      flake:flake>.54 && Math.abs(offset)<3 ? .68+.60*grain(j,i) : .04*grain(i,j)
    })
  }
  for(const p of particles) p.capacity*=.435/total
  // Neighbouring patches of the original slice retain a yielding web.
  // A slack link does nothing at rest. A taut one draws out the shoulder
  // behind the finger, then lets go under a deliberate long tear.
  const links=[]
  const columns=Math.ceil((n-1)/3)
  // The slice samples more densely than the paste. Keep the four
  // supporting parcels of each intervening vertex, including the rim.
  const lower=i=>Math.max(0,Math.min(columns-2,Math.floor((i-1)/3)))
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const a=lower(j)*columns+lower(i)
    const c=slice.columns[j*(n+1)+i]
    c.support=[particles[a],particles[a+1],particles[a+columns],particles[a+columns+1]]
  }
  for(let i=0;i<particles.length;i++){
    const left=i%columns>0,above=i>=columns
    const link=j=>links.push({a:particles[i],b:particles[j],joined:false,slack:.108})
    if(left)link(i-1)
    if(above)link(i-columns)
    if(left&&above)link(i-columns-1)
    if(above&&(i+1)%columns)link(i-columns+1)
  }
  function bind(dt){
    const stiffness=1-Math.exp(-dt*20)
    for(const pair of links){
      const {a,b}=pair
      if(!a.mass || !b.mass)continue
      const x=b.x-a.x,z=b.z-a.z,r2=x*x+z*z
      if(r2<.14*.14){
        pair.joined=true
        if(r2<.085*.085)pair.slack=.108
      }
      if(!pair.joined || r2<pair.slack*pair.slack)continue
      if(r2>.24*.24 && (a.tear || b.tear)){
        pair.joined=false
        continue
      }
      const length=Math.sqrt(r2)
      // Longer strokes leave a longer resting neck after the elastic part
      // recoils. Tighten the link again when its ends are folded together.
      if(a.held || b.held)pair.slack+=clamp(dt*4)*(Math.min(.154,length)-pair.slack)
      const pull=(1-pair.slack/length)*stiffness*Math.min(1,5*a.mass/a.capacity,5*b.mass/b.capacity)
      const share=a.held!==b.held?(a.held ? .14 : .86):b.mass/(a.mass+b.mass)
      a.x+=x*pull*share
      a.z+=z*pull*share
      b.x-=x*pull*(1-share)
      b.z-=z*pull*(1-share)
    }
  }
  function transfer(){
    for(const p of particles){
      const {c}=p
      const fraction=Math.max(0,(c.ooze-.15)/.85)
      const mass=p.capacity*fraction
      if(mass<=p.mass)continue
      const added=mass-p.mass
      volume+=added
      // Blend newly extruded cheese into the existing lobe without pulling
      // previously kneaded pieces back to their rest position.
      const dx=.216*c.u*(1-.42*c.t)+.74*c.dragX+p.dx
      const dz=.156*(1-c.t)**2-.023*c.z+.65*c.dragZ+p.dz
      p.x+=(c.x+dx*(.38+.62*fraction)-p.x)*added/mass
      p.z+=(c.z+dz*(.38+.62*fraction)-p.z)*added/mass
      p.mass=mass
      settle=Math.max(settle,.25)
    }
  }
  // At the start of a fold, a thin flap can be touching a different
  // part of the slice than its original neighbours. Carry it on that
  // thicker shoulder until release, without bridging empty space.
  function seams(grips){
    const edges=[]
    for(const g of grips){
      const {x,z}=g.p
      g.depth=get(key(Math.round(x/cell),Math.round(z/cell)))?.y||0
    }
    for(const a of grips){
      if(a.depth>.16)continue
      let anchor,closest=.255**2
      for(const b of grips){
        if(b.depth<a.depth+.017)continue
        const d=(a.x-b.x)**2+(a.z-b.z)**2
        if(d<closest){anchor=b.p;closest=d}
      }
      if(anchor)edges.push({tip:a.p,anchor,slack:Math.sqrt(closest)})
    }
    return edges
  }
  function press(hit){
    const grips=[]
    // Only compression directly under the pad drives the existing sound.
    let mass=0,packed=0
    for(const p of particles){
      const r=Math.hypot(hit.x-p.x,hit.z-p.z)
      const grip=.213+.045*p.crumb
      if(p.mass && r<.68){
        const local=p.mass/(1+(r/grip)**6)
        mass+=local
        packed+=local*p.packed
        const weight=traction(r,grip)
        grips.push({p,firm:p.packed,weight,initial:weight,core:r<grip,x:p.x-hit.x,z:p.z-hit.z})
      }
    }
    const pad={...hit,paste:true,grips,pullX:0,pullZ:0,tear:0,soft:1,damage:1,
      seams:seams(grips),gripMass:mass,packed:mass?packed/mass:0,held:true,age:0,flow:0,load:0}
    pads.add(pad)
    return pad
  }
  // A texel stores the remaining powder on the dish. The same units are
  // carried by the curds, first as loose specks, then as mixed-in tea.
  function fillDish(){
    const size=128,pixels=new Uint8Array(size*size)
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const r=Math.hypot(i+.5-size/2,j+.5-size/2)*2.2/size
      pixels[j*size+i]=Math.round(255*(1-smooth((r-.67)/.375)))
    }
    slice.powder={size,pixels,version:0}
  }
  // Density at which half of the cream is covered by powder.
  const coverage=(amount,capacity)=>amount/(capacity*900000+amount)
  function knead(p,work){
    if(!p.dust || !work)return
    const mixed=p.dust*(1-Math.exp(-work*2.75))
    p.dust-=mixed
    p.tea+=mixed
    p.coat=coverage(p.dust,p.capacity)
  }
  function sweep(pad,x,z){
    const ox=pad.brushX??pad.x,oz=pad.brushZ??pad.z
    pad.brushX=x;pad.brushZ=z
    const dx=x-ox,dz=z-oz,length=Math.hypot(dx,dz)
    if(!slice.matcha || !slice.powder || !pad.held || length<.001)return
    const force=clamp(pad.force??.5)
    const radius=(pad.paste?.144:.087)+.105*force
    // Keep the powder on the part that actually touched it. Before
    // extrusion those parcels also support the unbroken outer skin.
    const contacts=[]
    let weight=0
    for(const p of particles){
      if(pad.paste && !p.mass)continue
      const u=p.x-(pad.seatX??pad.x),v=p.z-(pad.seatZ??pad.z)
      const near=1-(u*u+v*v)/.085
      if(near<=0)continue
      const w=near*near*p.capacity
      weight+=w
      contacts.push({p,w})
    }
    if(!weight)return
    // Sweep the entire contact path even when touch events are sparse.
    const {pixels,size}=slice.powder,k=size/2.2
    const at=x=>Math.max(0,Math.min(size-1,Math.floor(x*k+size/2)))
    const i0=at(Math.min(x,ox)-radius),i1=at(Math.max(x,ox)+radius)
    const j0=at(Math.min(z,oz)-radius),j1=at(Math.max(z,oz)+radius)
    let taken=0
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const idx=j*size+i,available=pixels[idx]
      if(!available)continue
      const u=(i+.5-size/2)/k-ox,v=(j+.5-size/2)/k-oz
      const along=(u*dx+v*dz)/length,side=(u*dz-v*dx)/length
      if(Math.abs(side)>=radius)continue
      const span=Math.sqrt(radius*radius-side*side)
      const travel=Math.min(length,along+span)-Math.max(0,along-span)
      if(travel<=0)continue
      const pickup=(pad.paste?1:.24)*(2+force*4.5)*(.46+.96*grain(i,j))*(span/radius)
      const amount=Math.round(available*(1-Math.exp(-pickup*travel)))
      pixels[idx]-=amount
      taken+=amount
    }
    if(!taken)return
    slice.powder.version++
    for(const {p,w} of contacts){
      p.dust+=taken*w/weight
      p.coat=coverage(p.dust,p.capacity)
    }
    settle=Math.max(settle,.16)
  }
  function insert(k,i,j){
    const index=active.length
    const v=pool[index] ||= {soft:1,u:0,h:1,nx:0,nz:0,Y:0,phase:0,round:0,shade:0,shoulder:0,t:0,grain:0}
    v.k=k;v.x=i*cell;v.z=j*cell;v.index=-1
    v.y=v.driftX=v.driftZ=v.roll=v.flake=v.bits=v.crumb=v.packed=v.print=v.tip=0
    v.broken=v.rollX=v.rollZ=v.rice=v.lip=v.pleat=v.dust=v.tea=0
    active.push(v)
    if(sparse)distant.set(k,v)
    else slots[k]=v
    return v
  }
  function spread(){
    // The previous frame is still sampled by transport up to this point.
    if(sparse)distant.clear()
    else for(const v of active)slots[v.k]=null
    active.length=0
    // Leave room for the longest kernel (28 cells) and the normal stencil.
    const far=particles.some(p=>p.mass && (Math.abs(p.x)>2.4 || Math.abs(p.z)>2.4))
    if(far!==sparse){
      sparse=far
      stride=far?1000000:256
      origin=far?0:128*256+128
      shoulders=offsets(stride)
    }
    // Two overlapping compact kernels. Ridges from adjacent lobes coalesce on contact.
    for(const p of particles){
      if(!p.mass)continue
      const radius=p.radius+.038*p.packed
      const stretch=1+.96*p.stretch
      const width=1-.23*p.stretch
      const scale=4/(Math.PI*radius*radius*stretch*width)
      const ax=p.axisX,az=p.axisZ
      const along=1/(radius*stretch)**2,across=1/(radius*width)**2
      const reachX=Math.ceil(1.30*radius*Math.hypot(stretch*ax,width*az)/cell)
      const reachZ=Math.ceil(1.30*radius*Math.hypot(stretch*az,width*ax)/cell)
      const driftX=p.c.x-p.x,driftZ=p.c.z-p.z
      const chipSize=.0029+.0078*p.chip
      const free=Math.min(1,3*p.mass/p.capacity)
      // Cream comes out first. More of the crumb shows as this patch
      // breaks down, or when a finger folds it back through the cream.
      const broken=Math.max(smooth((p.c.ooze-.37)/.61)*(.54+.46*smooth(p.c.t*2)),
        smooth(p.fold*1.8+p.packed))
      // Convert local powder per unit of curd into optical density.
      const dust=coverage(p.dust,p.capacity)
      const tea=coverage(p.tea,4.2*p.capacity)
      const rice=p.rice||0,layer=p.layer||0,fold=p.fold
      const cx=Math.round(p.x/cell),cz=Math.round(p.z/cell)
      for(let j=cz-reachZ;j<=cz+reachZ;j++){
        const dz=j*cell-p.z
        for(let i=cx-reachX;i<=cx+reachX;i++){
          const dx=i*cell-p.x
          const x=dx*ax+dz*az,z=dz*ax-dx*az
          const q=1-x*x*along-z*z*across
          if(q<=-.68 || (lastPlate===1 && (i*i+j*j)*cell*cell>1.04**2))continue
          const k=key(i,j)
          const v=get(k)||insert(k,i,j)
          // A smaller, offset curd rides on the soft base of each fold.
          const u=x/stretch+p.edgeX,w=z/width+p.edgeZ+u*p.skew
          const tip=Math.max(0,1-(u*u*.71+w*w*1.52)/chipSize)*Math.min(1,(q+.68)*3.7)
          v.tip=Math.max(v.tip,tip*p.chip*free)
          const base=(q+.68)/1.68
          const h=p.mass*(scale*(.41*base*base+.59*Math.max(0,q*q*q))+tip*tip*tip*p.chip*83)
          // Advect the toasted streaks with the gel instead of projecting
          // them onto the counter. Compress the grain along the pull.
          v.y+=h
          const strain=x*(1/stretch-1)
          v.driftX+=h*(driftX+strain*ax)
          v.driftZ+=h*(driftZ+strain*az)
          // A rolled lip and a shallow crease follow the turning finger.
          if(fold){
            const lip=z/width+.52*x*x-.049*p.crumb
            const high=Math.max(0,1-146*(lip-.042)**2)
            const trough=Math.max(0,1-216*(lip+.052)**2)
            v.roll+=h*fold*(high*high-.78*trough*trough)
          }
          if(slice.matcha){
            v.rice+=h*rice
            v.dust+=h*dust
            v.tea+=h*tea
            if(layer>.001){
              // Carry the two ridges and their shared valley in the curd's
              // own coordinates so they travel with the next grab.
              const across=p.hem+dz*p.hx-dx*p.hz
              const upper=Math.max(0,1-((across+.067)/.164)**2)
              const lower=Math.max(0,1-((across-.156)/.138)**2)
              const crease=Math.max(0,1-((across-.059)/.065)**2)
              v.pleat+=h*layer*(upper*upper+.78*lower*lower-.52*crease)
            }
            v.rollX+=h*fold*ax
            v.rollZ+=h*fold*az
          }
          v.flake+=h*p.flake*Math.max(0,.24+.89*q)
          v.bits+=h*p.bits
          v.crumb+=h*p.crumb
          v.broken+=h*broken
          v.packed+=h*p.packed*smooth((q-.03)*6)
          if(p.print>.001){
            // Retain the fingertip hollow on the particles that moved with it.
            const x=(dx+p.offsetX)/.166,z=(dz+p.offsetZ)/.204+.21*x
            const inside=Math.max(0,1-x*x-z*z)
            v.print+=h*p.print*inside*inside
          }
        }
      }
    }
  }
  // Small torn facets in material coordinates. Interpolate across cells so
  // the relief can travel through a pull without popping on the fixed grid.
  // Local material noise repeatedly samples the same lattice corners.
  const lattice=new Float64Array(128*128).fill(NaN)
  function corner(x,z){
    if(x< -64 || x>=64 || z< -64 || z>=64)return grain(x,z)
    const i=x+64+(z+64)*128
    if(Number.isNaN(lattice[i]))lattice[i]=grain(x,z)
    return lattice[i]
  }
  function facets(x,z){
    const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j)
    const a=corner(i,j)*(1-u)+corner(i+1,j)*u
    const b=corner(i,j+1)*(1-u)+corner(i+1,j+1)*u
    return a+(b-a)*v
  }
  function relaxSurface(){
    // Spread tall concentrations over their shoulders, preserving total volume.
    let integrated=0
    for(const v of active){
      v.t=v.flake/v.y
      v.bits/=v.y
      v.driftX/=v.y
      v.driftZ/=v.y
      v.roll/=v.y
      if(slice.matcha){
        v.rice/=v.y
        v.dust/=v.y
        v.tea/=v.y
        v.pleat/=v.y
        v.rollX/=v.y
        v.rollZ/=v.y
      }
      // Ridges belong to the captured crumbs so they move with a fold.
      v.packed/=v.y
      v.print/=v.y
      v.broken/=v.y
      const ridge=v.crumb/v.y
      const mound=v.y/(.435+v.y)
      v.y=slice.matcha?mound*(1+.068*ridge+.36*v.roll+.03*v.tip+.72*v.rice)
        :mound*(1+.154*ridge+.52*v.roll+.184*v.tip*(1-.68*v.packed))
      let load=0,lip=0
      for(const pad of pads){
        const dx=(v.x-pad.x-pad.pullX)/.181
        const dz=(v.z-pad.z-pad.pullZ)/.215+.21*dx
        const r2=dx*dx+dz*dz
        const contact=pad.load*(1-.87*(pad.lifting||0))
        load=Math.max(load,contact*Math.max(0,1-r2)**2)
        if(pad.matcha && r2<2.5){
          // Raised edges meet between two nearby thumbs. The inner fold
          // goes pale where the filling turns out from under the green skin.
          const rise=Math.max(0,1-((r2-1.16-.29*dz)/1.08)**2)
          lip+=contact*rise*rise*(1-.27*dz)
        }
      }
      // Push the height lost in a groove onto the surrounding shoulders.
      const pressed=v.y*(1-(1-.41*v.packed)*(1-.61*load)*(1-v.print))
      v.y-=pressed
      if(slice.matcha){
        v.lip=Math.min(1.4,lip)*(1-.6*clamp(load))
        v.y*=1+.365*v.lip+.79*v.pleat*(1-.69*clamp(load))
      }
      v.shoulder=pressed*.125
      v.grain=v.broken*(1-.79*clamp(v.print+.34*v.packed+.8*load))
    }
    for(const v of active){
      const k=v.k
      const support=Math.min(1,v.y/.18)
      let raised=0
      for(const offset of shoulders)raised+=get(k+offset)?.shoulder||0
      v.y+=raised*support*support*(3-2*support)
      // Round the contact edge before the mesh meets the ceramic lip.
      if(lastPlate>.92){
        const wall=1.035+(1-lastPlate)*4
        v.y*=smooth((wall*wall-v.x*v.x-v.z*v.z)/.238)
      }
      integrated+=v.y*cell*cell
    }
    // Keep the mass used for settling smooth. Only the exposed crust of
    // each fold has a ragged profile, shared by the renderer and picker.
    let exposed=0
    for(const v of active){
      v.y*=volume/integrated
      const x=v.x+.74*v.driftX,z=v.z+.74*v.driftZ
      const lump=facets(8*x-3*z,8*z+3*x)-.5
      const chip=facets(16*x+6*z,16*z-6*x)-.5
      const relief=.084*lump+.042*chip+.072*(v.tip-.19)
      if(slice.matcha){
        // Follow the folded parcels, not the screen or a planar stripe
        // texture. The same phase raises the milk layers and shades seams.
        const u=v.x+.48*v.driftX,w=v.z+.48*v.driftZ
        const bend=.13*Math.sin(5.7*u-2.6*w+slice.columns[0].seam*12)
          +.09*Math.sin(6.6*w+3.3*u)+.067*v.roll+.146*(facets(4*u,4*w)-.5)
        const twist=3.1*(v.rollZ-.72*v.rollX)+3.8*v.rice+1.45*v.lip+2.9*v.pleat
        v.phase=12*(.57*u+.84*w+bend)+twist+.49*v.y
        const cream=Math.sin(v.phase+.41*Math.sin(1.86*v.phase))
        const crease=Math.max(0,1-2.85*(cream+.59)**2)
        const roll=.031*cream-.032*crease+.028*v.rice
        v.Y=v.y+(.38*v.grain*relief+roll)*smooth(v.y/.185)
      }else v.Y=v.y+v.grain*relief*Math.min(1,v.y/.097)
      exposed+=v.Y*cell*cell
    }
    if(slice.matcha){
      // Smooth the patch boundaries before differentiation. Keep the
      // pressed hollow, round off isolated tips and renormalise volume.
      for(let pass=0;pass<2;pass++){
        for(const v of active){
          const k=v.k
          v.round=.35*v.Y+.1625*((get(k-1)?.Y||0)+(get(k+1)?.Y||0)
            +(get(k-stride)?.Y||0)+(get(k+stride)?.Y||0))
        }
        exposed=0
        for(const v of active){
          v.Y=v.round
          exposed+=v.Y*cell*cell
        }
      }
    }
    for(const v of active)v.Y*=volume/exposed
    const height=k=>get(k)?.Y||0
    for(const v of active){
      const k=v.k
      v.nx=(height(k-1)-height(k+1))/(2*cell)
      v.nz=(height(k-stride)-height(k+stride))/(2*cell)
      // Occlusion along the troughs between neighbouring folds.
      let shade=0
      for(const d of shoulders)shade+=Math.max(0,Math.min(.135,height(k+d)-v.Y))
      v.shade=shade
    }
  }
  let triangles=new Uint32Array(0)
  function surface(){
    const nodes=mesh.nodes
    nodes.length=0
    if(triangles.length<active.length*6)triangles=new Uint32Array(active.length*8)
    let count=0
    for(const v of active){
      if(v.y<.00004) continue
      v.index=nodes.length
      nodes.push(v)
    }
    for(const v of active){
      const k=v.k
      const a=v.index,b=get(k+1)?.index,c=get(k+stride)?.index,d=get(k+stride+1)?.index
      if(a>=0 && b>=0 && c>=0){
        triangles[count++]=a;triangles[count++]=b;triangles[count++]=c
      }
      if(b>=0 && c>=0 && d>=0){
        triangles[count++]=b;triangles[count++]=d;triangles[count++]=c
      }
    }
    mesh.indices=triangles.subarray(0,count)
  }
  // Thin pieces ride on individual parcels, not the stretched surface UVs.
  // Fit each piece to the same two triangles used by the picker. Sink the
  // rim into the crumb and cant one corner up from the contact shadow.
  const flakes=particles.filter(p=>p.flake>.64 && p.chip>.52)
  const shards={nodes:[],indices:new Uint16Array(0)}
  function sample(x,z){
    if(!sparse && (Math.abs(x)>125*cell || Math.abs(z)>125*cell))return 0
    x/=cell;z/=cell
    const i=Math.floor(x),j=Math.floor(z),u=x-i,w=z-j,k=key(i,j)
    const b=get(k+1)?.Y||0,c=get(k+stride)?.Y||0
    return u+w<1 ? (get(k)?.Y||0)*(1-u-w)+b*u+c*w :
      (get(k+stride+1)?.Y||0)*(u+w-1)+b*(1-w)+c*(1-u)
  }
  // Track the loaded rice as the mound moves, including after one finger
  // lets go. A weighted centre can land inside a gap between two lobes.
  function seat(pad){
    let mass=0,x=0,z=0
    for(const g of pad.grips){
      const w=g.weight*g.weight*g.p.mass
      x+=g.p.x*w;z+=g.p.z*w;mass+=w
    }
    if(!mass)return
    x/=mass;z/=mass
    if(sample(x,z)<.035){
      let best=Infinity
      for(const {p} of pad.grips){
        const distance=(p.x-x)**2+(p.z-z)**2
        if(distance>=best || sample(p.x,p.z)<.035)continue
        best=distance
        pad.seatX=p.x;pad.seatZ=p.z
      }
    }else{
      pad.seatX=x;pad.seatZ=z
    }
  }
  mesh.shards=()=>{
    const nodes=shards.nodes,indices=[]
    nodes.length=0
    for(const p of flakes){
      if(!p.mass || p.bits<.06)continue
      const h=sample(p.x,p.z)
      const size=smooth((h-.052)/.084)*smooth(p.mass/p.capacity)*Math.sqrt(p.bits)
      if(size<.12)continue
      const radius=size*(.048+.056*(p.flake-.68)*1.66)
      const angle=8*p.crumb+p.skew+.35*p.axisZ
      const ax=radius*Math.cos(angle),az=radius*Math.sin(angle)
      const tint=(p.chip-.52)*13
      const origin=nodes.length
      nodes.push({x:p.x,z:p.z,y:h+.007*size,u:-3,t:tint,h:1})
      for(let j=0;j<5;j++){
        const theta=j*1.257+.37*p.skew
        const r=.82+.24*Math.sin(4*theta+24*p.edgeX)
        const u=Math.cos(theta)*r,v=Math.sin(theta)*r*(.53+.27*tint)
        const x=p.x+u*ax-v*az,z=p.z+u*az+v*ax
        const floor=sample(x,z)
        // One thin snapped face above the clay, one dark cut edge below.
        const y=Math.min(floor+.019*size,h+.72*(floor-h)+size*(.003+.019*u))
        nodes.push({x,z,y:Math.max(.002,y),u:-3,t:tint,h:.86+.12*u})
        nodes.push({x,z,y:Math.max(.001,Math.min(floor-.003,y-.009*size)),u:-3,t:tint,h:0})
        const a=origin+1+2*j,b=origin+1+2*((j+1)%5)
        indices.push(origin,a,b,a,b,b+1,b+1,a+1,a)
      }
    }
    shards.indices=new Uint16Array(indices)
    return shards
  }
  // Under tension a parcel elongates along the stroke. Keep a small
  // recoverable displacement separate from the permanent fold.
  function tow(p,dx,dz,weight){
    const length=Math.hypot(dx,dz)
    if(!length || weight<=0)return
    p.vx+=dx*weight
    p.vz+=dz*weight
    const direction=dx*p.axisX+dz*p.axisZ<0?-1:1
    const turn=1-Math.exp(-length*12*weight)
    const x=p.axisX+(direction*dx/length-p.axisX)*turn
    const z=p.axisZ+(direction*dz/length-p.axisZ)*turn
    const norm=Math.hypot(x,z)
    p.axisX=x/norm
    p.axisZ=z/norm
    p.fold+=(1-p.fold)*(1-Math.exp(-length*weight*3))
    p.stretch+=(1-p.stretch)*(1-Math.exp(-length*weight*3.4))
    p.releaseX+=dx*weight*.16
    p.releaseZ+=dz*weight*.16
    const limit=Math.max(1,Math.hypot(p.releaseX,p.releaseZ)/.105)
    p.releaseX/=limit
    p.releaseZ/=limit
    if(weight>.4)p.held=true
  }
  let settle=0,lastPlate,spill=0
  function step(dt,plate){
    if(slice.matcha && !slice.powder)fillDish()
    transfer()
    if(!volume || (settle<=0 && !pads.size && plate===lastPlate))return false
    let hands=0
    for(const pad of pads)if(pad.held)hands++
    for(const p of particles)p.held=p.tear=false
    for(const pad of pads){
      const down=pad.held||(!pad.cancelled&&pad.age<.065)
      pad.age+=dt
      if(!down&&pad.load<.001)pads.delete(pad)
      const before=pad.load
      const pressure=.49+1.02*(pad.force??.5)
      pad.load+=((down?Math.min(1.28,pressure):0)-pad.load)*(1-Math.exp(-dt*16))
      pad.flow+=(pad.load-pad.flow)*(1-Math.exp(-dt*9))
      // A seated piece sticks to the dish under a short push. There is
      // enough shear to fold the top before the base tears away.
      const resistance=pad.matcha?.66-.23*plate:1-.31*plate
      let dx=(pad.dx||0)*resistance,dz=(pad.dz||0)*resistance
      if(pad.matcha){
        // Once the skin lifts, most extra travel stretches the threads.
        // Apply the difference of two offsets so a return stroke unwinds
        // the same displacement even if it contains fewer input events.
        pad.reachX=(pad.reachX||0)+dx
        pad.reachZ=(pad.reachZ||0)+dz
        const distance=Math.hypot(pad.reachX,pad.reachZ)
        const gain=.18+.82/Math.sqrt(1+(distance/.39)**2)
        dx=pad.reachX*gain-pad.pullX
        dz=pad.reachZ*gain-pad.pullZ
      }
      if(dx || dz || Math.abs(before-pad.load)>.0001) settle=Math.max(settle,.46)
      pad.pullX+=dx
      pad.pullZ+=dz
      // A short pull stretches the bridge. Beyond yield the captured core
      // detaches and the neck retracts to the nearest side of the tear.
      const length=Math.hypot(pad.pullX,pad.pullZ)
      // Keep continuous strain until the neck thins. A far pull can
      // still break it; changing direction alone cannot reset a tear.
      if(hands>1)pad.pinch=true
      const limit=pad.pinch?2.12:1.08
      if(!pad.matcha)pad.tear=Math.max(pad.tear,smooth((length-limit-.52*plate)/.69))
      const travel=Math.hypot(dx,dz)
      const work=.70*Math.max(0,pad.load-before)+.95*pressure*travel
      const press=Math.max(0,pad.load-before)*Math.max(0,1-length*3)
      for(const g of pad.grips){
        // Grip can carry a whole lump, but compression stops at the pad.
        const footprint=Math.max(0,1-(g.x/.225)**2-((g.z+.18*g.x)/.264)**2)**2
        if(pad.chocolate && work>0 && footprint>0){
          const broken=Math.min(g.p.bits,work*footprint*(.32+.6*g.p.chip))
          g.p.bits-=broken
          pad.crushed=(pad.crushed||0)+broken*g.p.mass
        }
        g.p.packed=Math.min(1,g.p.packed+work*footprint)
        if(press && g.core){
          // The imprint travels in material coordinates. Reworking a lump
          // shifts the old mark instead of stacking separate circular stamps.
          const add=press*(.24+.34*(pad.force??.5))
          const mix=add/(g.p.print+add)
          g.p.offsetX+=(g.x-g.p.offsetX)*mix
          g.p.offsetZ+=(g.z-g.p.offsetZ)*mix
          g.p.print=Math.min(.56,g.p.print+add)
        }
        if(travel)g.p.print*=Math.exp(-2.15*travel*g.weight)
        if(pad.matcha)knead(g.p,work*g.weight)
        if(pad.matcha && g.p.rice)g.p.rice*=Math.exp(-3.4*work*g.weight)
        if(pad.matcha && g.p.layer)g.p.layer*=Math.exp(-3.65*work*g.weight)
        // Once packed, repeated taps only displace the edge elastically.
        const compress=(pad.load-before)*(.2+(down ? .17*(1-g.firm)**2 : 0))
        const p=g.p
        p.vx+=g.x*compress*g.weight
        p.vz+=(g.z+.021*footprint)*compress*g.weight
        if(down && g.weight>.4)p.held=true
        if(pad.tear>.18 && g.core)p.tear=true
        if(!travel && !pad.tear)continue
        const yieldTo=(1-Math.exp(-dt*14))*(g.initial+pad.tear*((g.core?1:0)-g.initial)-g.weight)
        tow(p,dx,dz,g.weight)
        p.vx+=pad.pullX*yieldTo
        p.vz+=pad.pullZ*yieldTo
        g.weight+=yieldTo
      }
      pad.dx=pad.dz=0
    }
    // The plate holds back the soft centre. Releasing it unloads stored
    // pressure gradually, strongest at the two low sides of the mound.
    const change=plate-(lastPlate??plate)
    const seating=change>0?change/(1-lastPlate):0
    spill=change>0?0:Math.min(1,spill-change)
    const flow=spill*(1-Math.exp(-dt*3.6))*(1-plate)
    spill-=flow
    if(spill<.003)spill=0
    if(spill || change)settle=Math.max(settle,.48)
    lastPlate=plate
    settle-=dt
    const ease=1-Math.exp(-dt*20)
    const height=i=>get(i)?.y||0
    for(const p of particles){
      if(!p.mass)continue
      if(p.returning){
        const fold=p.returning*(1-Math.exp(-dt*11))
        p.rice=Math.min(1,(p.rice||0)+fold)
        p.returning=p.returning-fold<.001?0:p.returning-fold
      }
      const k=key(Math.round(p.x/cell),Math.round(p.z/cell))
      // Relax steep piles into adjacent valleys. Leave low ridges and
      // fingertip marks in place once they are below the yield stress.
      if(settle>0 && height(k)>.235){
        const slope=clamp((height(k)-.235)*9)*dt*1.88
        p.vx+=slope*(height(k-4)-height(k+4))
        p.vz+=slope*(height(k-4*stride)-height(k+4*stride))
      }
      if(!p.held){
        const recoil=1-Math.exp(-dt*8)
        p.vx-=p.releaseX*recoil
        p.vz-=p.releaseZ*recoil
        p.releaseX*=1-recoil
        p.releaseZ*=1-recoil
        p.stretch*=Math.exp(-dt*2.85)
      }
      if(flow && !p.held){
        const r=Math.hypot(p.x,p.z)
        const head=clamp(height(k)*4+.16)
        const side=.5+.5*Math.sin(5*p.x-2.3*p.z+p.c.seam*4)
        const amount=flow*head*(.47+.23*side)*smooth((1.24-r)/.47)
        p.vx+=amount*(p.x+.16)
        p.vz+=amount*(p.z+.28)
      }
      p.x+=ease*p.vx
      p.z+=ease*p.vz
      p.vx*=1-ease
      p.vz*=1-ease
      if(!plate)continue
      // As the dish slides in, gather the outside first. At a seated rim
      // cancel only outward motion so the finger can sculpt along the arc.
      const r=Math.hypot(p.x,p.z)
      if(r>.59){
        const gathered=r-seating*.84*(r-.59)
        const reach=plate===1?Math.min(.81,gathered):gathered
        const x=p.x/r,z=p.z/r
        p.x=x*reach
        p.z=z*reach
        if(reach>=.81){
          const outward=Math.max(0,x*p.vx+z*p.vz)*plate
          p.vx-=x*outward
          p.vz-=z*outward
        }
      }
    }
    if(settle>0){
      bind(dt)
      for(const pad of pads){
        if(pad.tear || Math.hypot(pad.pullX,pad.pullZ)<.06)continue
        for(const {tip,anchor,slack} of pad.seams){
          const x=anchor.x-tip.x,z=anchor.z-tip.z
          const length=Math.hypot(x,z)
          if(length<=slack)continue
          const pull=(1-slack/length)*(1-Math.exp(-dt*33))
          tip.x+=x*pull
          tip.z+=z*pull
        }
      }
    }
    spread()
    relaxSurface()
    surface()
    for(const pad of pads)if(pad.matcha)seat(pad)
    return settle>0
  }
  function pleat(x,z,hx,hz,length,phase,amount){
    const reach=Math.min(.82,.34+length*.47)
    for(const p of particles){
      if(!p.mass)continue
      const along=((p.x-x)*hx+(p.z-z)*hz)/reach
      const across=(p.z-z)*hx-(p.x-x)*hz-.082*Math.sin(4*along+phase)+.067*along*along
      const weight=Math.max(0,1-along*along-(across/.39)**2)
      if(!weight)continue
      const gain=weight*amount
      const blend=gain/((p.layer||0)+gain)
      p.hx=(p.hx||0)*(1-blend)+hx*blend
      p.hz=(p.hz||0)*(1-blend)+hz*blend
      p.hem=(p.hem||0)*(1-blend)+across*blend
      p.layer=Math.min(1.35,(p.layer||0)+gain*1.45)
      p.print*=1-gain
    }
    settle=Math.max(settle,.3)
  }
  function fold(x,z,axisX,axisZ){
    for(const p of particles){
      if(!p.mass)continue
      const u=(p.x-x)*axisX+(p.z-z)*axisZ
      const v=(p.z-z)*axisX-(p.x-x)*axisZ
      const weight=clamp(1-u*u/.21-v*v/.14)
      if(!weight)continue
      // The returned lip rides on these curds and can be lifted again.
      // It redistributes height before both volume normalisation passes.
      const lip=Math.max(0,1-(u-.83*v*v)**2/.028-v*v/.13)
      // Keep the grain and its axis through contact. Rotating all the
      // kernels to face the released thumb flips the entire stripe at once.
      p.returning=Math.min(1,(p.returning||0)+lip*lip)
      knead(p,.21*weight)
      p.print*=1-.85*lip
      p.fold+=(1-p.fold)*weight*.24
      p.vx+=v*axisZ*weight*.21
      p.vz-=v*axisX*weight*.21
    }
    settle=Math.max(settle,.33)
  }
  return {step,press,particles,fold,pleat,sweep,heightAt:sample,get volume(){return volume}}
}
if(typeof module!=='undefined') module.exports=basquePaste

;
const basqueModes={
  wrapped:{physics:{travel:0},visual:{plate:1},audio:{ceramic:true}},
  bare:{physics:{travel:.88},visual:{plate:0},audio:{ceramic:false}}
}

;
// Each layer has its own shuffle. The tail holds the most recent takes,
// so a new round cannot immediately repeat the end of the previous one.
function basqueTakePool(key,count,seed){
  for(const c of key)seed=Math.imul(seed^c.charCodeAt(0),16777619)
  const order=Array.from({length:count},(_,i)=>i)
  // Keep the few fully audible long tails apart even when short taps
  // consume several other cuts between two holds.
  const gap=key==='settle' && count>=16 ? count-3 : Math.min(4,Math.floor(count/2))
  let remaining=count,recent=0
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const eligible=Math.min(remaining,count-recent)
    const index=Math.floor(seed/4294967296*eligible)
    const take=order[index]
    order.copyWithin(index,index+1)
    order[count-1]=take
    if(--remaining===0)remaining=count
    if(recent<gap)recent++
    return take
  }
}

// A crinkly skin, a short crunch as the crumb gives way, then the
// sticky, yielding sound of the loose cheese folding over itself.
function basqueAudio(){
  let ctx,output,quiet=false,ceramic=true,nextRub=0,nextTear=0,nextFold=0
  const streamed=typeof FOLEY_TAKES==='function'?FOLEY_TAKES({}):null
  const picks={}, buffers=new Map(), voices=new Set()
  // Muting and changing the number of voices must not change the next slice.
  let seed=Math.floor(Math.random()*4294967296)
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  let slimeSeed=seed^0xa47d3125
  const slimeRandom=()=>((slimeSeed=(Math.imul(slimeSeed,1664525)+1013904223)>>>0)/4294967296)
  let mochiSeed=seed^0x37e2a59c
  const mochiRandom=()=>((mochiSeed=(Math.imul(mochiSeed,1664525)+1013904223)>>>0)/4294967296)
  function unlock(device){
    const Audio=window.AudioContext||window.webkitAudioContext
    if(quiet || !Audio) return
    if(!ctx){
      try{ctx=device||new Audio({latencyHint:'interactive'})}catch{return}
      output=ctx.createGain()
      output.gain.value=1.68
      output.connect(ctx.destination)
    }
    LabPlayer.resumeAudio(ctx)
    return {context:ctx,input:output}
  }
  function decode(key,i){
    const pcm=new Int16Array(Uint8Array.from(atob(FOLEY_TAKES[key][i]),c=>c.charCodeAt(0)).buffer)
    const channels=/^(slime|choc|mochi)/.test(key)?2:1
    const buffer=new AudioBuffer({numberOfChannels:channels,length:pcm.length/channels,sampleRate:48000})
    for(let c=0;c<channels;c++){
      const ch=buffer.getChannelData(c)
      for(let j=0;j<ch.length;j++)ch[j]=pcm[j*channels+c]/32768
    }
    buffers.set(key+i,buffer)
  }
  for(const [key,clips] of Object.entries(streamed||FOLEY_TAKES)){
    picks[key]=basqueTakePool(key,clips.length,seed)
    if(!streamed)clips.forEach((_,i)=>decode(key,i))
  }
  const originalTails=basqueTakePool('settle',8,seed)
  // A separate gain follows the finger without cancelling the short sample
  // envelope. Pressure changes only affect this contact's voices.
  const weight=pad=>pad?.force??.5
  const levelFor=pad=>.23+1.32*weight(pad)
  const toneFor=(pad,hz)=>hz*(.76+.48*weight(pad))
  function play(key,level,x,rate,cutoff,tail,pad){
    if(!ctx || quiet || level<.015) return
    if(pad?.matcha && key!=='mochiFold'){
      // Two pads squeezing together share the same mass of rice.
      for(const v of voices)if(v.pad!==pad && v.pad?.matcha && v.pad.held){
        level*=.68
        break
      }
    }
    // Preserve the soft attack and sticky release already in the stereo takes.
    const slime=key.startsWith('slime'), shell=key.startsWith('choc')
    const thin=shell && key!=='chocCrumb'
    const draw=slime?slimeRandom:key.startsWith('mochi')?mochiRandom:random
    const i=key==='settle' && !pad?.chocolate ? originalTails() : picks[key]()
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    const filter=ctx.createBiquadFilter(),pan=ctx.createStereoPanner()
    source.buffer=streamed?streamed[key][i].buffer:buffers.get(key+i)
    const now=ctx.currentTime
    const glide=key==='slimeGlide'||key==='slimeDrag'||key==='mochiPull'
    const speed=rate*(thin || slime && !glide ? .98+.04*draw() : .93+.14*draw())
    const duration=tail==null?source.buffer.duration/speed:Math.min(source.buffer.duration/speed,tail*(.9+.2*random()))
    source.playbackRate.value=speed
    const strength=ctx.createGain()
    strength.gain.value=pad?levelFor(pad):1
    filter.frequency.value=toneFor(pad,cutoff)
    filter.Q.value=-1
    pan.pan.value=.25*Math.max(-1,Math.min(1,x))
    const attack=key==='mochiClay' ? .026+.032*draw() : key==='mochiPress' ? .042 :
      shell ? .0014 : glide || key==='settle' ? .062 : slime || key==='grain' ? .004 : .012
    const decay=thin ? duration-.014 : shell ? duration*.81 : glide ? duration*.59 : slime ? duration-.035 : duration*.53
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(level,now+attack)
    gain.gain.setValueAtTime(level,now+decay)
    gain.gain.linearRampToValueAtTime(0,now+duration)
    source.connect(filter).connect(gain).connect(strength).connect(pan).connect(output)
    const voice={source,gain,key,pad,strength,filter,cutoff}
    voices.add(voice)
    source.onended=()=>voices.delete(voice)
    source.start(now,0)
    source.stop(now+duration)
  }
  // Each pad reads its own material, including the path just worked since
  // the last triangle pick. Returning to an intact corner restores fine folds.
  const packed=p=>p.paste?1:Math.min(1,Math.max(0,(p.damage-.05)*1.95+p.stroke*1.6))
  // A separated curd holds less material under the same fingertip.
  const fullness=p=>Math.min(1,(p.gripMass??.08)/.08)
  const dragKey=p=>p.paste||p.chocolate ? 'slimeGlide' : 'slimeDrag'
  function sticky(p,key,level,x,rate=1){
    const paired=[...voices].some(v=>v.pad && v.pad!==p && v.pad.held)
    const size=fullness(p)
    const cutoff=key==='slimeDrag'?3900:key==='slimeGlide'?1420+460*size:8500+1400*size
    play(key,level*(paired ? .72 : 1)*(.58+.42*size),x,rate,cutoff,null,p)
  }
  // Start once as the pad sinks. A steady hold settles to silence without a
  // loop. Pushing harder can renew it after the previous compression ends.
  function settle(p){
    if([...voices].some(v=>v.pad===p && v.key==='settle'))return
    const snow=packed(p)
    play('settle',.72+.12*snow,0,.94-.15*p.soft-.05*snow,6500-1600*p.soft-1900*snow,null,p)
  }
  function compactRice(p){
    if([...voices].some(v=>v.pad===p && v.key==='mochiPress'))return
    // The rim resists and the already worked centre yields a softer, shorter grain.
    const edge=1-p.soft
    play('mochiPress',.42+.16*edge-.11*packed(p),0,.91+.10*edge,3800+900*edge,null,p)
  }
  // Only the exposed front contains filling. The heel stays powdery even
  // as it gives way. After mixing, read compression from the grabbed curds.
  const filling=p=>p.paste?0:Math.max(0,Math.min(1,(.61-(p.t??0))*4))
  function knead(p,x,level){
    const firm=p.packed??0
    const mass=.68+.32*fullness(p)
    play('mochiClay',level*mass*(1-.26*firm)*(.89+.22*mochiRandom()),x,
      1.04-.11*weight(p)-.06*firm,3750-1500*firm,null,p)
  }
  function stop(onlyKey,contact,fade=.012){
    for(const {source,gain,key,pad} of voices){
      // A moving finger stops rubbing immediately. Already snapped pieces
      // finish settling, unless the whole gesture is cancelled or muted.
      if(contact && (pad!==contact || key.startsWith('choc') || key==='mochiFold'))continue
      if(onlyKey && key!==onlyKey)continue
      if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(ctx.currentTime)
      else gain.gain.cancelScheduledValues(ctx.currentTime)
      gain.gain.setTargetAtTime(0,ctx.currentTime,fade)
      source.stop(ctx.currentTime+5*fade)
    }
  }
  return {
    unlock, resumeAudio:()=>LabPlayer.resumeAudio(ctx),
    mode(profile){
      ceramic=profile.ceramic
      if(!ceramic) stop('grain')
    },
    crack(p,{fresh,crumb}){
      if(!ctx || quiet)return
      const now=ctx.currentTime, force=weight(p)
      const newArea=p.freshArea=(p.freshArea||0)+fresh
      const crushed=p.crumbArea=(p.crumbArea||0)+crumb
      if(now<p.nextCrack)return
      const moved=(p.stroke||0)-(p.crackAt||0)>.095
      const rising=force>(p.crackForce??0)+.34
      if(p.nextCrack && !moved && !rising)return
      const shell=Math.max(.1,1-1.73*(p.damage||0))
      // A fresh press gets the chocolate snap. Continuous travel keeps
      // the softer breaks so each flake doesn't sound like a new landing.
      const travel=p.nextCrack && moved && !rising
      if(newArea>72 && force>.22){
        const ringing=travel && [...voices].some(v=>v.pad===p &&
          (v.key==='chocSnap'||v.key==='chocTravel'))
        if(ringing)play('chocFlake',.39,p.pan,1.055-.08*force,8600,null,p)
        else if(travel)play('chocTravel',.61,p.pan,1.05-.105*force,10500,null,p)
        else play('chocSnap',p.nextCrack ? .60 : .78,p.pan,1.05-.105*force,10500,null,p)
      }else if(crushed>24){
        play('chocCrumb',.40*shell*Math.min(1,.35+crushed/150),p.pan,.93,3400+1900*shell,null,p)
      }else if(newArea>10){
        play(travel?'chocFlake':'chocTick',.62*shell,p.pan,1.055-.08*force,8600,null,p)
      }else return
      p.crackForce=force
      p.crackAt=p.stroke||0
      p.nextCrack=now+.087+.055*random()
      p.crumbArea=p.freshArea=0
    },
    residue(p,x){
      if(!ctx || quiet || p.crushed<p.crushAt || p.crunched)return
      p.crunched=true
      play('chocCrumb',.31,x,.91+.11*random(),4900,null,p)
    },
    tear(p,fresh){
      if(!ctx || quiet || p.stroke>.073 || fresh<3 || ctx.currentTime<nextTear) return
      nextTear=ctx.currentTime+.18
      const force=Math.min(1,fresh/50)
      if(p.matcha)return play('mochiCream',.32*force*filling(p),p.pan,.94,3100,null,p)
      play('crinkle',.23*force*(1-.65*packed(p)),p.pan,.88+.13*p.soft,5600,.165,p)
    },
    pressure(p,x,measured){
      if(!ctx || quiet)return
      const now=ctx.currentTime
      for(const v of voices)if(v.pad===p){
        v.strength.gain.setTargetAtTime(levelFor(p),now,p.paste && levelFor(p)<v.strength.gain.value ? .048 : .019)
        v.filter.frequency.setTargetAtTime(toneFor(p,v.cutoff),now,.026)
      }
      // A fresh squeeze after a pause also speaks at a stationary point.
      p.lightest=Math.min(p.lightest,p.force)
      if((measured || p.paste) && p.force-p.lightest>.27 && now-p.lastPress>(p.paste ? .31 : .24) && p.stroke<.073){
        p.lastPress=now
        p.lightest=p.force
        // The second squeeze is already in contact. Avoid a new landing attack.
        if(p.matcha)return p.paste?knead(p,x,.37):compactRice(p)
        if(p.paste)return sticky(p,'slimeFold',p.chocolate?.42:.56,x)
        play(packed(p)>.42?'compact':'crease',.42,x,.87,4900,.25,p)
        settle(p)
      }
    },
    press(p,x){
      p.lightest=weight(p)
      p.lastPress=ctx?.currentTime||0
      p.stroke=0
      p.nextRub=0
      if(p.matcha){
        if(p.paste)return knead(p,x,.50)
        const worn=packed(p)*filling(p)
        play('mochiDust',.55*(1-worn),x,1,4950,null,p)
        play('mochiCream',.38*worn,0,.96,3350,null,p)
        return
      }
      if(p.paste){
        if(p.chocolate)p.crushAt=.0024+.008*random()
        const press=fullness(p)<.78 && weight(p)<.84?'slimeFold':'slimePress'
        return sticky(p,weight(p)>.5?press:'slimeTap',.70,x)
      }
      const snow=p.chocolate ? Math.max(packed(p),Math.min(1,2.6*p.damage)) : packed(p)
      const edge=1-p.soft
      if(!p.chocolate)play('crinkle',.72*(1-snow),x,.86+.14*p.soft,7400,.31,p)
      play('crease',(p.chocolate?.26:.38+.21*edge)*(1-snow),x,.94,7800,.21,p)
      play('snow',.18+.45*snow+.15*edge,0,.80+.14*edge,3900,.34,p)
      play('compact',.37*snow,x,.84,4600,.27,p)
    },
    flow(p){
      if(p.paste || p.stroke>.073)return
      if(p.matcha)return compactRice(p)
      const snow=packed(p)
      settle(p)
      play('compact',.17+.26*snow+.12*(1-p.soft),0,.72+.16*random(),3700,.32,p)
    },
    rub(p,x,speed){
      if(!ctx || quiet || (!p&&!ceramic)) return
      if(p){
        if(ctx.currentTime<p.nextRub)return
        if(p.matcha){
          // Overlap short, independently shuffled pulls only while the finger moves.
          // A taut, thinning sheet makes less sound even at the same speed.
          const tension=Math.min(1,(p.stretch||0)/1.3)
          // A short kneading stroke continues the initial squeeze. Leave
          // its attack intact and let longer travel speak over its tail.
          if(p.paste && tension<.16){
            if(ctx.currentTime-p.lastPress<.14)return
            p.nextRub=ctx.currentTime+.18+.087*mochiRandom()-.04*speed
            return knead(p,x,.18+.12*speed)
          }
          if(!p.nextRub)stop(null,p,.024)
          p.nextRub=ctx.currentTime+.19+.052*mochiRandom()-.052*speed
          play('mochiPull',(.34+.17*speed)*(1-.55*tension),x,.88+.15*tension,3500+1250*tension,null,p)
          return
        }
        // Crossfade out of the landing once. Long travel should not retrigger
        // the crackle of the skin or switch to a peeling sound.
        if(!p.nextRub)stop(null,p)
        p.nextRub=ctx.currentTime+.225+.065*slimeRandom()-.05*speed
        const softness=p.paste?1:.48+.52*packed(p)
        // Only the plain slice needs a drier drag. Preserve the shell and paste beds.
        return sticky(p,dragKey(p),(.24+.15*speed)*softness,x,.84+.11*speed)
      }
      if(ctx.currentTime<nextRub)return
      nextRub=ctx.currentTime+.126+.073*random()-.023*speed
      play('grain',.13,x,.67,1120,.24)
    },
    // Only an actual landing during the sheet animation triggers this layer.
    fold(p,x){
      if(!p.matcha || p.cancelled || !ctx || quiet || ctx.currentTime<nextFold)return
      nextFold=ctx.currentTime+.105
      play('mochiFold',ceramic?.48:.42,x,.97,ceramic?3600:3000,null,p)
      play('mochiCream',.09*filling(p),x,.94,3050,null,p)
    },
    release(p,x){
      if(p.matcha){
        if(p.stroke>.073)return stop(null,p,.024)
        stop('mochiPress',p,.032)
        play('mochiLift',p.paste?.21:.32,x,.95,4200,null,p)
        return
      }
      // Let single taps finish. Only damp this finger's moving layers.
      if(p.stroke>.073){
        stop(null,p,dragKey(p)==='slimeDrag' ? .021 : .012)
        return
      }
      if(p.paste)return
      stop('settle',p,.036)
      const snow=packed(p)
      // Once the compression has died away, lifting should not click again.
      const lift=Math.max(0,1-Math.max(0,(p.age??0)-.45)*1.7)
      play('crease',lift*(.12+.15*p.load)*(1-snow),x,1.05,5100,.115,p)
      play('snow',lift*.19*p.load*snow,x,.89,3100,.135,p)
    },
    setMuted(value){quiet=value;if(value) stop()},
    cancel(){stop();nextFold=0},
    dispose(){stop();ctx?.close();buffers.clear()}
  }
}

;
LabPlayer.register('basque',({canvas,tip,onBurst})=>{
  const budget=LabPlayer.renderBudget()
  const renderer=basqueRenderer(canvas),sound=basqueAudio(),contacts=new Map()
  const view={plate:1,size:1,x:0,y:0,lens:0}
  let anchor,mesh,gel,paste,mochi,crack,frame,previous,travel,goal
  function hint(){
    if(view.matcha){
      const knead=goal?'贴盘推过抹茶粉 · 折回来揉进夹心':'按住折回再拉 · 双指拉开绿白细丝'
      tip(paste?.volume>.025?knead:'轻点起丝 · 长拖拉开麻薯 · 滑动空白处旋转')
    }
    else if(paste?.volume>.025) tip(goal?'沿盘边推揉芝士泥 · 撤盘让软心摊开':'慢拉出厚带 · 折回来揉，拉远可分团')
    else if(view.chocolate)tip(goal?'轻点裂壳 · 拖开软心 · 滑动盘沿旋转':'全屏揉捏 · 滑动空白处旋转')
    else tip(goal?'轻点回弹，拖开软心，揉碎厚边 · 拖动盘沿旋转':'全屏揉捏 · 滑动空白处旋转')
  }
  const modes=LabPlayer.createModes(basqueModes,{
    visual(profile,bare){
      anchor=null
      goal=profile.plate
      travel=(bare?basqueModes.bare:basqueModes.wrapped).physics.travel
      hint()
    },
    audio:sound.mode
  })
  function wake(){
    if(!frame){
      previous=performance.now()
      frame=requestAnimationFrame(tick)
    }
  }
  function tick(now){
    if(budget.sample(now-previous))resizeBuffer()
    const dt=Math.min(.05,Math.max(.001,(now-previous)/1000))
    previous=now
    const delta=goal-view.plate
    view.plate+=Math.sign(delta)*Math.min(Math.abs(delta),dt*2.35)
    if(goal){
      const ratio=delta>0?Math.max(0,1-dt*2.35/delta):0
      view.x*=ratio
      view.y*=ratio
    }
    for(const f of contacts.values()){
      if(!f.pad || f.measured)continue
      // A constant 0.5 is common on screens without a pressure sensor.
      f.speed*=Math.exp(-dt*9)
      const target=.42+.31*Math.min(1,f.pad.age/.38)+.26*f.speed
      const force=f.pad.force+(target-f.pad.force)*(1-Math.exp(-dt*22))
      setForce(f,force)
    }
    let moving=gel.step(dt,view.plate)
    const before=paste.volume
    moving=paste.step(dt,view.plate)||moving
    if(view.matcha)moving=mochi.step(dt,view)||moving
    if(before<=.025&&paste.volume>.025)hint()
    for(const f of contacts.values()){
      if(f.pad?.crushed)sound.residue(f.pad,f.x)
      if(f.pad && !f.sounded && f.pad.flow>.39){
        sound.flow(f.pad,f.x)
        f.sounded=true
      }
    }
    if(!moving&&view.plate===goal&&budget.rest())resizeBuffer()
    renderer.paint(mesh,view)
    canvas.classList.toggle('low-edge',view.lowEdge)
    frame=moving||view.plate!==goal?requestAnimationFrame(tick):0
  }
  function lift(pad,cancelled=false){
    pad.held=false
    pad.cancelled=cancelled
    if(pad.peak)for(const v of pad.peak.keys())if(v.owner===pad)v.owner=null
  }
  function cancel(){
    for(const f of contacts.values())if(f.pad)lift(f.pad,true)
    anchor=null
    contacts.clear()
    mochi?.cancel()
    sound.cancel()
    wake()
  }
  function reset(){
    cancel()
    Object.assign(view,{x:0,y:0,yaw:-.79,tilt:.62,plate:goal,seed:Math.random()*8})
    mesh=basqueModel(view.seed)
    basqueWrap(mesh,view.seed,!!view.matcha)
    paste=basquePaste(mesh)
    mochi=basqueMochi(mesh,paste,sound.fold)
    crack=basqueCrust(mesh)
    let intact=true
    gel=basqueGel(mesh,(pad,fresh)=>{
      if(!pad.chocolate)sound.tear(pad,fresh)
      if(intact){intact=false;onBurst?.()}
    })
    hint()
  }
  function resizeBuffer(){
    const ratio=budget.density(devicePixelRatio,2)
    const width=Math.round(canvas.clientWidth*ratio),height=Math.round(canvas.clientHeight*ratio)
    if(canvas.width!==width)canvas.width=width
    if(canvas.height!==height)canvas.height=height
    // Frame the dish inside the stage, but leave the entire viewport drawable.
    const stage=canvas.parentElement.getBoundingClientRect()
    view.unit=Math.min(stage.width*.46,stage.height*.46,canvas.clientWidth*.434)
    view.size=view.unit*ratio
    view.center=(canvas.clientHeight/2-stage.top-stage.height/2)/view.unit
  }
  function resize(){
    anchor=null
    resizeBuffer()
    renderer.paint(mesh,view)
    wake()
  }
  const px=x=>(x-.5)*canvas.clientWidth/view.unit
  const py=y=>(.5-y)*canvas.clientHeight/view.unit
  function loadShell(f,hit){
    if(!view.chocolate)return
    f.shellHit=hit
    const change=crack(f.pad,hit)
    if(change)sound.crack(f.pad,change)
  }
  function setForce(f,force,traveling=false){
    if(Math.abs(f.pad.force-force)<.004)return
    f.pad.force=force
    if(!traveling && f.shellHit)loadShell(f,f.shellHit)
    sound.pressure(f.pad,f.x,f.measured)
  }
  function down(id,u,v,pressure){
    const x=px(u),y=id==='key'?view.center:py(v)
    let hit=mesh.data && basquePick(mesh,x,y)
    // On an oblique view the far wall replaces a dimple under the cursor.
    // Repeated taps keep loading that dimple until it becomes loose cheese.
    if(hit&&!hit.paste&&!contacts.size){
      if(anchor && Math.hypot(x-anchor.x,y-anchor.y)<.075){
        const damage=anchor.column.damage
        hit=damage<1?{...anchor.hit,damage}:{...anchor.hit,paste:true,damage:1}
      }else{
        const n=Math.sqrt(mesh.columns.length)-1
        const column=mesh.columns[Math.round(hit.t*n)*(n+1)+Math.round((hit.u+1)*n/2)]
        anchor={x,y,hit,column}
      }
    }else anchor=null
    const pad=hit?(hit.paste?paste:gel).press(hit):null
    const measured=pressure!=null && pressure!==.5
    const now=performance.now()
    if(pad)pad.force=measured?pressure:.42
    contacts.set(id,{x,y,pad,distance:0,lastRub:now,lastMove:now,speed:0,measured})
    sound.unlock()
    if(pad){
      pad.pan=x
      pad.matcha=!!view.matcha
      if(pad.matcha){
        pad.stroke=0
        contacts.get(id).strand=mochi.grip(pad,x,y)
      }
      pad.chocolate=!!view.chocolate
      loadShell(contacts.get(id),hit)
      sound.press(pad,x)
    }
    wake()
    return true
  }
  function move(id,u,v,pressure){
    const f=contacts.get(id)
    if(!f) return
    const x=px(u),y=py(v),dx=x-f.x,dy=y-f.y
    const dist=Math.hypot(dx,dy)
    if(f.pad){
      if(pressure!=null && (f.measured || pressure!==.5)){
        f.measured=true
        setForce(f,pressure,dist>0)
        wake()
      }else if(!f.measured){
        const now=performance.now()
        f.speed=Math.min(1,dist*235/Math.max(5,now-f.lastMove))
        f.lastMove=now
        setForce(f,Math.max(f.pad.force,.42+.43*f.speed),true)
      }
    }
    if(!dist) return
    f.x=x; f.y=y
    if(f.pad)f.pad.stroke+=dist
    if(f.strand)mochi.move(f.strand,x,y)
    if(!f.pad||anchor&&Math.hypot(x-anchor.x,y-anchor.y)>.075)anchor=null
    if(!f.pad){
      view.yaw+=dx*3.25
      view.tilt=Math.max(.27,Math.min(1.43,view.tilt+dy*1.6))
    }else if(f.pad.paste){
      const c=Math.cos(view.yaw),s=Math.sin(view.yaw)
      const forward=-dy/Math.sin(view.tilt)
      f.pad.dx=(f.pad.dx||0)+dx*c-forward*s
      f.pad.dz=(f.pad.dz||0)+dx*s+forward*c
    }else{
      const count=[...contacts.values()].filter(c=>c.pad).length
      const carry=travel*(view.matcha?.23:1)/count
      view.x+=dx*carry
      view.y+=dy*carry
      const c=Math.cos(view.yaw),s=Math.sin(view.yaw)
      const local=1-carry*.8
      const pad=f.pad
      pad.pan=x
      pad.dx+=local*(dx*c+dy*s/Math.sin(view.tilt))
      pad.dz+=local*(dx*s-dy*c/Math.sin(view.tilt))
      if(pad.matcha){
        // Let the coating take up tension once it has lifted. Otherwise a
        // very long free pull folds the distant cake wall right through itself.
        const stretch=Math.max(1,Math.hypot(pad.dx,pad.dz)/.116)
        pad.dx/=stretch
        pad.dz/=stretch
      }
      const hit=basquePick(mesh,x,y)
      // A free length of film adds tension, not more cuts to a distant base.
      const load=view.matcha ? (hit && !hit.paste ? .54 : .027) : 1
      gel.drag(pad,Math.min(.46,dist)*load)
      loadShell(f,hit)
      if(hit&&!hit.paste){
        const follow=1-Math.exp(-dist*local*5)
        for(const key of ['x','z','t','u','soft','damage']) pad[key]+=(hit[key]-pad[key])*follow
        pad.dx*=1-follow
        pad.dz*=1-follow
      }
    }
    f.distance+=dist
    if(f.distance>.073){
      const now=performance.now()
      sound.rub(f.pad,x,Math.min(1,300*f.distance/Math.max(8,now-f.lastRub)))
      f.lastRub=now
      f.distance=0
    }
    wake()
  }
  function up(id){
    const f=contacts.get(id)
    if(f?.pad){
      lift(f.pad)
      sound.release(f.pad,f.x)
    }
    contacts.delete(id)
    wake()
  }
  return {
    skins:[{id:'original',label:'原味',name:'流心巴斯克'},
      {id:'chocolate',label:'脆皮巧克力',name:'脆皮巧克力巴斯克'},
      {id:'matcha',label:'抹茶麻薯',name:'抹茶麻薯巴斯克',guide:[
        ['touch','轻点起丝','轻按再抬起，看麻薯拉出细丝。连按尖端，挤出浓抹茶夹心。'],
        ['stretch','拉长折回','从软褶往外拖，越拉越薄。手指不用抬起，沿原路折回就能再拉。'],
        ['drag','蘸粉揉入','沿盘底推过抹茶粉，折回来揉进夹心。反复按压厚尾也能把它揉散。'],
        ['drag','转动视角','滑动盘沿或空白处转动。撤盘后可在全屏拉开。']
      ]}],
    setSkin(id){
      view.chocolate=id==='chocolate'
      view.matcha=id==='matcha'
      view.lens=view.matcha?.16:0
      basqueWrap(mesh,view.seed,view.matcha)
      anchor=null
      hint()
      wake()
    },
    supportsPressure:true,prepareAudio:sound.unlock,
    down,move,up,cancel,reset,resize,setMuted:sound.setMuted,resumeAudio:sound.resumeAudio,
    setUnwrapped(bare){modes.setUnwrapped(bare);wake()},
    dispose(){
      cancelAnimationFrame(frame)
      sound.dispose()
      renderer.dispose()
    }
  }
})
