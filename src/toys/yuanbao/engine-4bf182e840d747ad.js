const mangoPouch={image:"assets/c61717d0ad36b2f0.webp",clips:webSounds.other({})},yuanbaoMedia={glaze:"assets/bae5bb8515be46ed.webp",fibers:"assets/5a5b416f084bd843.webp",audio:{clips:webSounds.rub({}),wrappedRub:0.89}}
;
const [filmSrc,claySrc]=["assets/c61717d0ad36b2f0.webp","assets/bae5bb8515be46ed.webp","assets/5a5b416f084bd843.webp"]
;
// Material coordinates for the approved 1254 px mango, including the short stem.
// Each fresh fruit has a new curve, cheek width and fracture network.
function mangoContour(variant){
  const outline=[]
  const [length,girth,bend]=[[1,1,0],[.914,1.08,.16],[1.038,.897,-.29]][variant]
  function point(x,y){
    const u=(x-627)/1254,v=(y-566)/1254
    const along=u*.77+v*.64,across=v*.77-u*.64
    const a=along*length,b=across*girth+bend*(along*along-.087)
    return {x:.5+.961*(.77*a-.64*b),y:.5+.961*(.64*a+.77*b)}
  }
  let x=190,y=216
  // Flatten the contour once, for both filling and shell geometry.
  function arc(ax,ay,bx,by,cx,cy,count=16){
    for(let i=0;i<count;i++){
      const t=i/count,s=1-t,A=s*s*s,B=3*t*s*s,C=3*t*t*s,D=t*t*t
      outline.push(point(A*x+B*ax+C*bx+D*cx,A*y+B*ay+C*by+D*cy))
    }
    x=cx;y=cy
  }
  arc(180,205,187,197,167,185,5);arc(150,170,191,121,216,129,7)
  arc(230,130,222,149,246,149,4);arc(387,46,578,39,711,152)
  arc(854,246,877,374,937,527)
  arc(981,639,1062,696,1131,800)
  arc(1210,904,1148,993,1015,1024)
  arc(862,1067,658,1047,493,970)
  arc(314,884,157,729,103,557)
  arc(68,438,86,317,190,216)
  // Map back to the original glaze even when a loose flake rolls over.
  function uv(p){
    const u=(p.x-.5)/.961,v=(p.y-.5)/.961
    const a=(.77*u+.64*v)/(.77**2+.64**2)/length
    const b=((.77*v-.64*u)/(.77**2+.64**2)-bend*(a*a-.087))/girth
    return [.5+.77*a-.64*b,566/1254+.64*a+.77*b]
  }
  return {outline,uv}
}

// One contour drives seeding, the cut-out, picking and every shard's UV.
function mangoSkin(variant,random,contour=mangoContour){
  const {outline,uv}=contour(variant),tiles=[]
  function inside(x,y){
    let hit=false
    for(let i=0,j=outline.length-1;i<outline.length;j=i++){
      const a=outline[i],b=outline[j]
      if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)hit=!hit
    }
    return hit
  }
  // Scattered weak spots leave broad sheets between short runs of flaws.
  // Close neighbours along a run cut narrow splinters across the sheet.
  const seeds=[]
  function flaw(x,y,gap){
    if(x<0||y<0||x>1||y>1||seeds.some(p=>(p.x-x)**2+(p.y-y)**2<gap*gap))return
    seeds.push({x,y})
  }
  for(let i=0;i<290;i++)flaw(random(),random(),.021)
  for(let i=0;i<41;i++){
    let x=random(),y=random(),a=random()*Math.PI*2
    const n=3+Math.floor(random()*4)
    for(let j=0;j<n;j++){
      flaw(x,y,.010)
      const length=.012+.019*random()
      a+=(random()-.5)*1.46
      x+=Math.cos(a)*length;y+=Math.sin(a)*length
    }
  }
  for(const a of seeds){
    let poly=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}]
    for(const b of seeds){
      const dx=b.x-a.x,dy=b.y-a.y
      if(a===b)continue
      const mx=a.x+dx/2,my=a.y+dy/2
      const out=[]
      let prev=poly[poly.length-1]
      if(!prev)break
      let s=(prev.x-mx)*dx+(prev.y-my)*dy
      for(const v of poly){
        const t=(v.x-mx)*dx+(v.y-my)*dy
        if((s>0)!==(t>0)){
          const f=s/(s-t)
          out.push({x:prev.x+f*(v.x-prev.x),y:prev.y+f*(v.y-prev.y)})
        }
        if(t<=0)out.push(v)
        prev=v;s=t
      }
      poly=out
    }
    if(poly.length<3)continue
    // Reject empty exterior cells. The renderer trims the few boundary
    // cells against the exact same outline rather than a polygonal hull.
    const samples=[a,...poly,...outline.filter(v=>
      poly.every((p,i)=>{const q=poly[(i+1)%poly.length];return (q.x-p.x)*(v.y-p.y)>=(q.y-p.y)*(v.x-p.x)}))]
    const inner=samples.filter(v=>inside(v.x,v.y)||outline.includes(v))
    if(!inner.length)continue
    const x=inner.reduce((s,p)=>s+p.x,0)/inner.length,y=inner.reduce((s,p)=>s+p.y,0)/inner.length
    tiles.push({faces:[face(poly,x,y)],seed:a,x,y,ox:x,oy:y,area:0,brace:0,stress:0,crack:0,open:0,wear:0,cover:0,
      limit:.72+.57*random(),angle:0,axis:random()*Math.PI*2,tilt:0,
      size:random(),vx:0,vy:0})
  }
  // Define the low edge in material space once. Pieces cut off later
  // inherit the same cream line, including any part already pressed under.
  function release(t,angle,distance){
    t.crack=1
    t.axis=angle+.54*Math.sin(t.axis)
    // A wide lip spanning the shoulder of the dent stays supported.
    // Keep the centre of the initial press clear and the fine grit loose.
    const width=Math.max(0,Math.min(1,(t.area-.0022)/.0026))
    t.brace=width*Math.max(0,Math.min(1,(distance-.018)/.062))
    const ax=Math.cos(t.axis),ay=Math.sin(t.axis)
    let low=Infinity,high=-Infinity
    for(const v of t.faces[0].poly){
      const z=(v.x-t.ox)*ax+(v.y-t.oy)*ay
      low=Math.min(low,z);high=Math.max(high,z)
    }
    const span=Math.max(.001,high-low)
    t.slopeX=ax/span;t.slopeY=ay/span;t.low=low/span
    // Closely spaced flaws buckle together. A thick lip can stay up
    // after the brittle splinters beside it have gone under.
    t.buckle=1.45+.52*Math.sin(24*t.ox-19*t.oy+angle)+.64*t.size
    const slip=.003+.017*t.size+.009*Math.cos(34*t.ox+31*t.oy)
    t.slipX=ax*slip;t.slipY=ay*slip
  }
  // The tile owns the cream underneath it even after the last bit of ice
  // has gone. Each exposed piece owns an independent patch of the glaze.
  function face(poly,x,y){
    const vertex=v=>({x:v.x,y:v.y,uv:uv(v)})
    const rim=[]
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length]
      rim.push(vertex(p))
      // Both sides trace the same chipped line in opposite directions.
      // Keep the convex corners for subsequent cuts through this face.
      const dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)
      if(len<.014||!inside((p.x+q.x)/2,(p.y+q.y)/2))continue
      const sign=(Math.abs(dx)>Math.abs(dy)?dx:dy)>0?1:-1
      const phase=(p.x+q.x)*231+(p.y+q.y)*419
      const n=Math.min(6,1+Math.floor(len/.012))
      for(let k=1;k<n;k++){
        const u=sign>0?k/n:1-k/n
        const s=(k+.17*sign*Math.sin(phase+u*17))/n
        const h=sign*Math.min(.006/len,.15)*Math.sin(Math.PI*u)*
          (.72*Math.sin(phase+u*4)+.37*Math.cos(phase*1.7+u*19))
        rim.push(vertex({x:p.x+s*dx-h*dy,y:p.y+s*dy+h*dx}))
      }
    }
    return {corners:poly,poly:rim,mid:vertex({x,y}),stage:0,age:0,cx:0,cy:0,
      dx:0,dy:0,twist:0,sink:0,shear:0,area:0}
  }
  function bury(t,f,x,y){
    // The edge nearest the finger goes under first. Store the slope on
    // the moving face so the cream line travels with it during a swipe.
    const dx=x-f.mid.x1,dy=y-f.mid.y1
    const a=dx*dx+dy*dy>.000002?Math.atan2(dy,dx):t.axis+t.angle
    const nx=Math.cos(a),ny=Math.sin(a)
    let lo=Infinity,hi=-Infinity
    const vertices=[...f.poly,f.mid]
    for(const v of vertices){
      v.edge=v.x1*nx+v.y1*ny
      lo=Math.min(lo,v.edge);hi=Math.max(hi,v.edge)
    }
    for(const v of vertices)v.edge=(hi-v.edge)/Math.max(.00001,hi-lo)
    f.sink=.001
  }
  function strike(t,f,x,y,drag=false){
    if(f.sink)return
    const stage=f.stage+1
    // Bias the split toward the impact, while leaving a grippable far lip.
    if(stage>(drag?1:2)||f.area<(stage===1 ? .00013 : .00032))return bury(t,f,x,y)
    const rx=x-f.mid.x1,ry=y-f.mid.y1
    const impact=Math.atan2(ry,rx)-t.angle-f.twist
    const a=t.axis+t.size*4.3+stage*1.63+f.twist+.46*Math.sin(impact)
    const nx=Math.cos(a),ny=Math.sin(a),halves=[[],[]]
    const along=p=>(p.x-f.mid.x)*nx+(p.y-f.mid.y)*ny
    const extent=f.corners.map(along)
    const offset=Math.min(Math.max(...extent)*.43,Math.max(Math.min(...extent)*.43,
      Math.hypot(rx,ry)*Math.cos(impact-a)*.78+.003*Math.sin(3*a)))
    const side=p=>along(p)-offset
    let prev=f.corners[f.corners.length-1],s=side(prev)
    for(const v of f.corners){
      const d=side(v)
      if((s>0)!==(d>0)){
        const r=s/(s-d)
        const cut={x:prev.x+r*(v.x-prev.x),y:prev.y+r*(v.y-prev.y)}
        halves[0].push(cut);halves[1].push(cut)
      }
      halves[d>0?1:0].push(v)
      prev=v;s=d
    }
    if(halves.some(poly=>poly.length<3))return bury(t,f,x,y)
    const children=halves.map((poly,i)=>{
      const x=poly.reduce((sum,p)=>sum+p.x,0)/poly.length
      const y=poly.reduce((sum,p)=>sum+p.y,0)/poly.length
      const c=face(poly,x,y)
      const sign=i?1:-1,shift=sign*(stage===1 ? .0058 : .0034)
      c.stage=stage
      c.dx=f.dx+shift*nx;c.dy=f.dy+shift*ny
      c.twist=f.twist+sign*(.12+.17*t.size)
      return c
    })
    t.faces.splice(t.faces.indexOf(f),1,...children)
  }
  // Only travel abrades a loose piece. A new face needs time to settle
  // before the same swipe can grind it again, even with coalesced events.
  function grind(t,x,y,dist){
    let cuts=0
    for(let i=t.faces.length-1;i>=0;i--){
      const f=t.faces[i]
      if(f.sink||f.age<.08+.035*f.stage)continue
      const reach=.088-.012*f.stage
      const r=Math.hypot(t.x+f.cx-x,t.y+f.cy-y)
      if(r>=reach)continue
      f.shear+=dist*(1-r/reach)*t.open
      if(f.shear<.038+.006*f.stage+(f.stage?0:.032*t.brace))continue
      if(!f.area)mangoProject(t,f,[])
      strike(t,f,x,y,true)
      cuts++
    }
    return cuts
  }
  // Read the same triangle fan as the display in reverse paint order.
  // Reproject in a headless simulation, or before a new cut's first draw.
  // A narrow seam can be pressed again without moving the fingertip.
  function pick(x,y,exposed){
    let best=null,nearest=.013**2
    for(let i=tiles.length-1;i>=0;i--){
      const t=tiles[i]
      if(Math.abs(x-t.x)>.12||Math.abs(y-t.y)>.12)continue
      for(let j=t.faces.length-1;j>=0;j--){
        const f=t.faces[j],m=f.mid
        if(f.sink)continue
        if(!exposed||m.x1==null)mangoProject(t,f,[])
        if(!f.area)continue
        let p=f.poly[f.poly.length-1]
        for(const q of f.poly){
          const dx=q.x1-p.x1,dy=q.y1-p.y1,ux=m.x1-p.x1,uy=m.y1-p.y1
          const det=dx*uy-dy*ux,rx=x-p.x1,ry=y-p.y1
          const a=(rx*uy-ry*ux)/det,b=(dx*ry-dy*rx)/det
          const direct=a>=0&&b>=0&&a+b<=1
          const u=direct?a:Math.max(0,Math.min(1,(rx*dx+ry*dy)/(dx*dx+dy*dy)))
          const v=direct?b:0
          const sx=p.x1+u*dx+v*ux,sy=p.y1+u*dy+v*uy
          const dist=(sx-x)**2+(sy-y)**2
          const covered=p.depth*(1-u-v)+q.depth*u+m.depth*v
          if(covered<.26&&(direct||t.crack&&dist<nearest)&&(!t.crack||!exposed||exposed(sx,sy,t.tilt))&&
              inside(p.x*(1-u-v)+q.x*u+m.x*v,p.y*(1-u-v)+q.y*u+m.y*v)){
            if(direct)return t.crack?{t,f}:null
            best={t,f};nearest=dist
          }
          p=q
        }
      }
    }
    return inside(x,y)?best:null
  }
  return {outline,tiles,uv,inside,pick,strike,grind,release}
}

// Shared screen-space geometry for touch and drawing. Each half tips and
// separates around its own centre, riding the original plate's support.
function mangoProject(t,f,pads){
  const a=t.open,tilt=t.tilt,mid=f.mid
  const scale=(1-.018*t.crack-a*(.07+.247*t.size*(1-.8*t.brace)))*(1-(.43+.36*t.size)*t.wear)
  const co=Math.cos(t.angle),si=Math.sin(t.angle)
  const ax=Math.cos(t.axis),ay=Math.sin(t.axis)
  const lift=Math.sin(tilt),loss=1-Math.cos(tilt)
  const kick=f.stage?Math.exp(-f.age*18):0
  const twist=f.twist*(1+kick),shrink=(1-.092*f.stage)*(1-.13*f.sink)
  const c=Math.cos(twist)*shrink,s=Math.sin(twist)*shrink
  function deform(v){
    const u=v.x-mid.x,w=v.y-mid.y
    const dx=(mid.x-t.ox+c*u-s*w)*scale+f.dx*(1+.5*kick)
    const dy=(mid.y-t.oy+s*u+c*w)*scale+f.dy*(1+.5*kick)
    const edge=dx*ax+dy*ay
    const bend=(loss*.89+.38*a*t.wear)*edge
    const bx=dx-bend*ax,by=dy-bend*ay
    let x=t.x+co*bx-si*by,y=t.y+si*bx+co*by
    let shade=0
    for(const p of pads){
      const rx=x-p.x,ry=y-p.y,r2=rx*rx+ry*ry
      if(r2>.057)continue
      const fall=p.amount*Math.exp(-r2*93)*(1-a*.8)
      x+=rx*fall*.355;y+=ry*fall*.355
      shade+=(-.14+(rx+ry)*4.8)*fall
      if(p.dimple&&!p.sheet)shade+=p.dimple(rx,ry,r2)*p.amount*(1-a)
    }
    v.x1=x;v.y1=y+lift*edge*.34
    v.depth=f.sink?1.42*f.sink-v.edge:-1
    if(t.cover){
      const height=(v.x-t.ox)*t.slopeX+(v.y-t.oy)*t.slopeY-t.low
      v.depth=Math.max(v.depth,1.42*t.cover-height)
    }
    v.light=shade+lift*((ax+ay)*.15-edge*5.4-.04)+twist*.41+kick*.28-f.sink*.10
  }
  deform(mid)
  f.cx=mid.x1-t.x;f.cy=mid.y1-t.y
  for(const v of f.poly)deform(v)
  let area=0,p=f.poly[f.poly.length-1]
  for(const q of f.poly){
    area+=(p.x1-mid.x1)*(q.y1-mid.y1)-(q.x1-mid.x1)*(p.y1-mid.y1)
    p=q
  }
  f.area=Math.abs(area)*.5
}

;
// Lagrangian parcels remain in the dessert from the first frame to the last.
// Resting skin anchors them. Rupture frees only the material under that plate.
function mangoModel(emit,random=Math.random,wrapped=false,recipe={}){
  const [longX,longY]=recipe.axis||[.77,.64]
  const N=208,K=120,O=(N-K)/2
  const mass=new Float32Array(N*N),packed=new Float32Array(N*N)
  const bed=new Float32Array(N*N),imprint=new Float32Array(N*N),yielded=new Float32Array(N*N)
  const pressure=new Float32Array(N*N),hands=new Map(),grains=[]
  const sat=x=>Math.max(0,Math.min(1,x))
  let skin,filling,variant=-1,settle=0,spread=0
  let goal=+wrapped,phase=goal,film=phase
  function setWrapped(value){goal=+!!value}
  // As on the sweet potato, transport the excess through the remaining
  // stroke. The former weld stops being a wall on the very first peel step.
  function constrain(q,gather,release){
    if(release){
      const dx=q.loadX*release,dy=q.loadY*release
      q.x+=dx;q.y+=dy;q.loadX-=dx;q.loadY-=dy
    }
    if(!gather)return
    const x=q.x-.5,y=q.y-.5
    // Fold the top layer over several rows of cream along the inner weld.
    const edgeX=.456-.035*sat((Math.abs(y)-.31)*10)**2
    const edgeY=.418-.035*sat((Math.abs(x)-.35)*10)**2
    const dx=Math.sign(x)*Math.max(0,Math.abs(x)-edgeX+.009*(1+q.side))*gather
    const dy=Math.sign(y)*Math.max(0,Math.abs(y)-edgeY+.009*(1+q.bias))*gather
    q.x-=dx;q.y-=dy
    // A neighbouring parcel can slide along the seal without rebounding.
    if(dx)q.loadX=Math.sign(dx)*Math.min(.071,Math.abs(q.loadX+dx*.64))
    else if(Math.abs(x)<.40)q.loadX=0
    if(dy)q.loadY=Math.sign(dy)*Math.min(.071,Math.abs(q.loadY+dy*.64))
    else if(Math.abs(y)<.36)q.loadY=0
    if(q.bx!=null){
      q.bx+=(Math.max(.5-edgeX,Math.min(.5+edgeX,q.bx))-q.bx)*gather
      q.by+=(Math.max(.5-edgeY,Math.min(.5+edgeY,q.by))-q.by)*gather
    }
  }
  // A pulled lip carries its neighbours. Leave the relaxed grains free
  // to roll, but keep the stretched cream continuous behind the finger.
  function bridge(q,r,rate){
    if(!r)return
    const dx=r.x-q.x,dy=r.y-q.y,d=dx*dx+dy*dy
    if(d<=.0001)return
    const pull=rate*.42*(1-.01/Math.sqrt(d))
    const a=pull*q.t.open,b=pull*r.t.open
    q.x+=dx*a;q.y+=dy*a;r.x-=dx*b;r.y-=dy*b
  }
  function splat(x,y,volume,compact){
    const u=x*K+O,v=y*K+O,i=u|0,j=v|0,k=i+j*N
    const fx=u-i,fy=v-j,a=volume*(1-fy),b=volume*fy
    mass[k]+=a*(1-fx);mass[k+1]+=a*fx;mass[k+N]+=b*(1-fx);mass[k+N+1]+=b*fx
    const c=compact*(1-fy),d=compact*fy
    packed[k]+=c*(1-fx);packed[k+1]+=c*fx;packed[k+N]+=d*(1-fx);packed[k+N+1]+=d*fx
  }
  function deposit(){
    mass.fill(0);packed.fill(0)
    for(const p of grains){
      splat(p.x,p.y,p.mass,p.mass*p.pack*.096)
      splat(p.bx,p.by,bed[p.k],imprint[p.k])
    }
  }
  function reset(){
    phase=film=goal
    hands.clear();grains.length=0;bed.fill(0);imprint.fill(0);yielded.fill(1)
    const grid=[]
    variant=variant<0?0:(variant+1+(random()<.5?1:0))%3
    skin=mangoSkin(variant,random,recipe.contour)
    for(let j=0;j<K;j++)for(let i=0;i<K;i++){
      const x=(i+.5)/K,y=(j+.5)/K
      if(!skin.inside(x,y))continue
      let t,d=Infinity,edge=Infinity
      for(const cell of skin.tiles){
        const r=(cell.seed.x-x)**2+(cell.seed.y-y)**2
        if(r<d){d=r;t=cell}
      }
      for(const p of skin.outline)edge=Math.min(edge,(x-p.x)**2+(y-p.y)**2)
      // The lower layer compacts against the table. The upper layer can
      // slide over it without sweeping the whole dessert out of reach.
      const k=i+O+(j+O)*N
      const along=(x-.5)*longX+(y-.5)*longY
      const across=(y-.5)*longX-(x-.5)*longY
      // A liberated flank spreads into a low, wider mound. Preserve slight
      // differences in individual lobes instead of enlarging the silhouette.
      const sx=-along*.125+.016*Math.sin(y*22+x*15)
      const sy=across*.32+.024*Math.sin(x*20+y*14)
      const volume=.53+.51*Math.sqrt(sat(Math.sqrt(edge)*4))
      bed[k]=volume*.435
      yielded[k]=0
      const q={x,y,ox:x,oy:y,bx:x,by:y,k,t,mass:volume-bed[k],pack:0,loadX:0,loadY:0,
        // The film bears across the cheeks more than along the long axis.
        // Its lower corner seats last. No strain passes through intact skin.
        seat:0,delay:.56*(y-.5)+.32*(x-.5),
        cinchX:(.5-x)*.061+across*.054,
        cinchY:(.5-y)*.078-across*.069-.009,
        spreadX:sx*longX-sy*longY,spreadY:sx*longY+sy*longX,
        bias:Math.cos(x*42+y*18)*Math.sin(y*53-x*17),side:Math.cos(33*x-25*y)}
      grains.push(q)
      grid[k]=q;q.left=grid[k-1];q.above=grid[k-N]
      t.area+=1/(K*K)
      const center=(x-t.ox)**2+(y-t.oy)**2
      if(!t.support||center<t.distance){t.support=q;t.distance=center}
    }
    filling=recipe.fill?.(grains,constrain)
    settle=spread=0;deposit()
  }
  function contact(x,y){
    let solid=false,soft=false
    for(const t of skin.tiles){
      if(t.open<.52&&(x-t.x)**2+(y-t.y)**2<.043**2){solid=true;break}
    }
    for(const p of grains){
      if((p.x-x)**2+(p.y-y)**2<.014**2||(p.bx-x)**2+(p.by-y)**2<.014**2){
        // A broad unbroken sheet can extend well beyond its centre.
        solid=solid||p.t.open<.52
        soft=true;break
      }
    }
    if(filling?.touch(x,y))return 'soft'
    return solid&&(skin.inside(x,y)||soft)?'touch':soft?'soft':null
  }
  function down(id,x,y,force,hit=skin.pick(x,y)){
    const kind=hit?'soft':contact(x,y)
    if(!kind||hands.has(id))return false
    const p={id,x,y,force,age:0,depth:0,travel:0,stroke:0,ux:0,uy:0,
      lastBreak:-10,chipLoad:0,nextChip:5,broken:kind==='soft',pressed:false,work:0,chip:!!hit}
    hands.set(id,p)
    emit(kind,p,force||.48)
    if(hit){
      const {t,f}=hit
      t.stress=Math.max(t.stress,.83)
      skin.strike(t,f,x,y)
      emit('chip',p,.42-.11*f.stage)
      p.lastBreak=0
    }
    push(p,0,0,.036)
    return true
  }
  // Stress accumulates with pressure and distance, not display refreshes.
  // Hold long enough to scoop a crater, but never auto-collapse the rest.
  function push(p,dx,dy,work){
    const dist=Math.hypot(dx,dy),level=p.depth
    // Re-pressing a flake bears on that one face. A stroke gradually
    // brings the surrounding, still attached crust back under the pad.
    // A short tap cuts just the flake. With a softer bed a sustained
    // press can reach the attached crust underneath the lifted flake.
    const through=recipe.chipDwell?sat((p.age-recipe.chipDwell)/.17):0
    const focus=p.chip?sat(1-(p.travel-.012)/.065)*(1-through):0
    const radius=(.147+.074*level+Math.min(.058,p.travel*.32))*(1-.74*focus)
    let broken=0,open=0,near=0,crumbs=0
    if(filling)near+=filling.push(p,dx,dy,work)
    for(const t of skin.tiles){
      const x=t.x-p.x,y=t.y-p.y,r2=x*x+y*y
      if(r2>radius*radius)continue
      const r=Math.sqrt(r2),w=1-r/radius
      if(r<.083&&t.open>.28)open++
      if(t.open<.97&&focus<1){
        const load=Math.max(w,1-Math.hypot(t.ox-p.x,t.oy-p.y)/radius)
        t.stress+=work*load*(.45+.85*load)/t.limit
        if(t.stress>=.365&&!t.crack){
          skin.release(t,Math.atan2(y,x),r);broken++
        }
      }
      if(t.open>.1){
        // Fractures travel beyond the pad. Only its small contact patch
        // can push loose shell under the cream. A nearby press can tip a
        // piece, but even repeated presses there should leave it playable.
        const load=w*t.open*(1-focus)
        const contact=sat((.084-r)/.048)
        const seat=Math.max(0,(.52-.40*t.brace)*(.16+.84*contact)-t.wear)
        const press=work*(.25+.30*t.size)*(1-.8*t.brace)*load*(.18+.82*contact)
        const slide=dist*2.3*load*contact
        t.wear=Math.min(.52,t.wear+Math.min(press,seat)+slide)
        if(dist&&t.open>.5)crumbs+=skin.grind(t,p.x,p.y,dist)
        // The free edge hinges away from the finger, then rides the cream.
        const tug=w*t.open*(1-.16*film)
        t.x+=dx*tug*.73;t.y+=dy*tug*.73
        t.angle+=tug*(x*dy-y*dx)*160
        t.vx+=tug*x*work*.34;t.vy+=tug*y*work*.34
      }
    }
    p.chipLoad+=broken+crumbs*.4
    const underChip=p.chip&&through>0&&broken&&p.lastBreak===0&&p.age>.213
    if(p.chipLoad>0&&(!p.broken||underChip||p.chipLoad>=p.nextChip&&dist>0&&p.age-p.lastBreak>.213)){
      const kind=!p.broken||broken&&p.chipLoad>=8&&p.stroke>.10&&p.age-p.lastBreak>.58?'crack':'chip'
      emit(kind,p,kind==='crack'?sat(.32+broken*.075+.29*level):sat(.16+.032*p.chipLoad))
      // Let the amount of new skin in the path vary the interval.
      p.nextChip=5+Math.min(9,Math.floor(p.chipLoad*.72))
      p.lastBreak=p.age;p.broken=true;p.chipLoad=0
    }
    // Move parcels out from under the finger and pile them up along its
    // travel. Keep a compressed floor at the bottom of the impression.
    const reach=(.112+.053*level)*(1-.55*focus*sat(1-p.age/.46))
    const ridgeBetween=hands.size===2&&recipe.pinch?.(p,hands)
    for(const q of grains){
      if(q.t.open<=.015)continue
      const bx=q.bx-p.x,by=q.by-p.y
      const rx=bx+.115*by,ry=by+.004*q.side
      const rr=(rx*rx+ry*ry*.82)/(reach*reach)*(1+.075*q.bias)
      if(rr<3.2&&dist){
        const tug=Math.max(0,1-rr/3.2)*q.t.open
        q.bx+=dx*tug*.28;q.by+=dy*tug*.28
      }
      if(rr<1.69){
        const u=Math.max(0,1-rr*1.79)
        const ridge=Math.exp(-((rr-.53)**2)*58)+.32*Math.exp(-((rr-.93)**2)*91)
        const front=dist?(bx*dx+by*dy)/reach/dist:0
        // Re-press leaves a silky trough, with a raised granular lip.
        const change=sat((work*.85+dist*25)*q.t.open)*sat((1.6-rr)*1.03)*sat(1+front*4.2)
        const target=1.04*u-ridge*(recipe.lip??1)*(.47+front*.83+.17*q.side)
        const profile=ridgeBetween?ridgeBetween(bx,by,target):target
        imprint[q.k]+=change*(profile-imprint[q.k])
        if(rr<.62)near++
      }
      const x=q.x-p.x,y=q.y-p.y,r2=x*x+y*y
      if(r2>reach*reach)continue
      const w=1-r2/(reach*reach),grip=q.t.open*w*w*(1-.16*film)
      if(w>.65)near++
      const flow=grip*(1-(recipe.resistance??.47)*q.pack)
      const out=(work*.228+dist*.68)*flow
      // A long swipe eventually slips off the cream, even when several
      // pointer samples arrive between solver steps.
      const carry=grip*(recipe.carry??.99)*sat((.357-Math.hypot(q.x-q.ox,q.y-q.oy))/.156)
      q.x+=out*x+dx*carry;q.y+=out*y+dy*carry
      filling?.fold(q,grip,work,dist,p,film)
      q.pack=sat(q.pack+grip*(work*.74+dist*4.4)*(1-q.pack))
    }
    if(filling?.burst(p))emit('pour',p,level)
    if((near>18||open>1)&&!p.pressed&&p.age>.085){
      emit('press',p,Math.max(.48,level));p.pressed=true
    }
    if(dist>0&&near>4){
      if(p.stroke>.062&&(dx*p.ux+dy*p.uy)<-.32*dist){
        emit('turn',p,level);p.stroke=0
      }
      p.ux=dx/dist;p.uy=dy/dist;p.stroke+=dist
    }
    settle=.45
    return near>4
  }
  function move(id,x,y,force){
    const p=hands.get(id)
    if(!p)return
    p.force=force
    const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy)
    if(!d)return
    const count=Math.ceil(d/.032)
    let moving=false
    for(let i=0;i<count;i++){
      p.travel+=d/count
      p.x+=dx/count;p.y+=dy/count
      moving=push(p,dx/count,dy/count,d/count*11)||moving
    }
    if(moving)emit('rub',p,sat(.27+p.depth*.34+d*14))
  }
  function up(id,cancel){
    const p=hands.get(id)
    if(!p)return
    emit(cancel?'cancel':'up',p,p.depth)
    hands.delete(id);settle=.46
  }
  function cancel(){hands.clear();settle=.46}
  function step(dt){
    const prev=film
    phase=goal?Math.min(1,phase+dt/.54):Math.max(0,phase-dt/.48)
    film=phase*phase*(3-2*phase)
    const release=film<prev?(prev-film)/prev:0
    const gather=goal?(film===1?1:(film-prev)/(1-prev)):0
    for(const p of hands.values()){
      p.age+=dt
      const reported=p.force!=null&&Math.abs(p.force-.5)>.005
      const drive=reported ? .32+.85*p.force : .92
      const depth=sat((.23+.77*sat(p.age/.49+p.travel*2))*drive)
      const strain=p.age*.22+Math.max(0,p.age-.135)*3.45+(reported?p.age*Math.max(0,drive-.85)*2:0)
      const total=(1-Math.exp(-strain))*3.02*drive
      const work=Math.max(0,total-p.work)
      p.work=Math.max(p.work,total);p.depth=depth
      if(work>.0001)push(p,0,0,work)
    }
    let released=0
    for(const t of skin.tiles){
      if(!t.crack)continue
      for(let i=t.faces.length-1;i>=0;i--){
        const f=t.faces[i]
        f.age+=dt
        if(f.sink&&(f.sink+=dt*5.6)>=1)t.faces.splice(i,1)
      }
      const want=sat((t.stress-.375)/.45)
      const dd=(want-t.open)*(1-Math.exp(-17*dt))
      t.open+=dd;released+=t.open
      const buried=sat((t.wear*t.buckle-.16)*1.46)
      t.cover+=(buried-t.cover)*(1-Math.exp(-dt*16))
      if(t.cover>.995)t.faces.length=0
      const flare=(1-t.wear)*dd
      t.x+=Math.cos(t.axis)*flare*.024+t.vx*dt
      t.y+=Math.sin(t.axis)*flare*.024+t.vy*dt
      t.vx*=Math.exp(-dt*15);t.vy*=Math.exp(-dt*15)
      t.angle+=flare*(t.size-.5)*1.95
      t.tilt+=(t.open*(.48+t.size*.66)*(1-.66*t.wear)*(1-.36*t.brace)-t.tilt)*(1-Math.exp(-16*dt))
      // A flake embedded in the cream follows a real moving parcel.
      const q=t.support
      if(q&&t.open>.58){
        const follow=(1-Math.exp(-dt*13))*t.open
        const inset=.018+.052*t.wear
        const slide=1-t.cover
        t.x+=follow*(q.x+(.5-q.x)*inset+t.slipX*slide-t.x)
        t.y+=follow*(q.y+(.5-q.y)*inset+t.slipY*slide-t.y)
        if(gather){
          t.x+=(Math.max(.053,Math.min(.947,t.x))-t.x)*gather
          t.y+=(Math.max(.093,Math.min(.907,t.y))-t.y)*gather
        }
      }
    }
    // The connected crust supports the shoulder until the nearby plates
    // unseat. Releasing them changes shape only where the skin has yielded.
    const target=sat((released/skin.tiles.length-.21)/.75)
    const advance=(target-spread)*(1-Math.exp(-dt*9))
    spread+=advance
    // Particle-to-grid pressure relaxation. Flow is local, yield-limited
    // and dissipative so finger tracks and ridges remain when released.
    deposit()
    for(let i=N+1;i<mass.length-N-1;i++){
      const rho=mass[i]*.36+.16*(mass[i-1]+mass[i+1]+mass[i-N]+mass[i+N])
      pressure[i]=Math.max(0,rho-1.10)
    }
    const rate=Math.min(1,dt*95)
    for(const q of grains){
      if(q.t.open<.015)continue
      const i=Math.round(q.x*K+O)+Math.round(q.y*K+O)*N
      // A yielding bridge draws adjacent cream into the wake of a stroke.
      // Motion stops with the displaced volume still heaped up.
      const drag=rate*q.t.open
      const ex=q.spreadX*spread*q.t.open,ey=q.spreadY*spread*q.t.open
      q.x+=advance*q.spreadX*q.t.open;q.y+=advance*q.spreadY*q.t.open
      // A lifted plate releases the surface immediately. The connected
      // lower bed can only stretch a little further than its neighbours,
      // otherwise the spread pulls a hole alongside an attached plate.
      const k=q.k,old=yielded[k]
      const limit=Math.min(yielded[k-1],yielded[k+1],yielded[k-N],yielded[k+N])+.055
      const next=Math.min(q.t.open,limit,old+.055*rate)
      yielded[k]=next
      const shift=advance*old+spread*(next-old)
      q.bx+=shift*q.spreadX;q.by+=shift*q.spreadY
      // Move both layers from their current positions, by the change in
      // local compression only. Reversing the film cannot replay the stroke.
      const contact=sat(film-3*film*(1-film)*q.delay)
      const seat=contact*next
      const dx=(seat-q.seat)*q.cinchX,dy=(seat-q.seat)*q.cinchY
      q.seat=seat
      q.bx+=dx;q.by+=dy;q.x+=dx;q.y+=dy
      const ax=q.ox+seat*q.cinchX,ay=q.oy+seat*q.cinchY
      const bx=ax+spread*next*q.spreadX,by=ay+spread*next*q.spreadY
      const ox=ax+ex,oy=ay+ey
      const slip=Math.hypot(q.bx-bx,q.by-by)
      const pull=drag*(.003+Math.max(0,slip-.028)*1.94)
      q.bx+=(bx-q.bx)*pull;q.by+=(by-q.by)*pull
      const stretch=Math.hypot(ox-q.x,oy-q.y)
      const back=drag*(.0009+Math.max(0,stretch-.123)*.038)
      q.x+=(ox-q.x)*back;q.y+=(oy-q.y)*back
      const relax=.00194*drag
      q.x+=relax*Math.tanh(pressure[i-1]-pressure[i+1])
      q.y+=relax*Math.tanh(pressure[i-N]-pressure[i+N])
    }
    if(released){
      for(const q of grains){
        bridge(q,q.left,rate)
        bridge(q,q.above,rate)
      }
    }
    if(gather||release)for(const q of grains)if(q.t.open>.015)constrain(q,gather,release)
    const flowing=filling?.step(dt,gather,release)
    settle-=dt
    return settle>0||phase!==goal||prev!==film||!!flowing
  }
  return {reset,down,move,up,cancel,step,setWrapped,get film(){return film},get filling(){return filling},contact,hands,grains,mass,packed,N,K,O,
    get spread(){return spread},get skin(){return skin}}
}

;
// The top crimp tears before the sleeve can move. The button finishes
// the same cut as a finger, including after a pause or lost contact.
function mangoSeal(change,detach,tear,bare=false){
  const duration=.29,releaseAt=.91
  let cut=0,side=1,lastSide=-1,grip=null,automatic=false
  function reset(){
    grip=null;automatic=false;cut=0;side=1
    detach(bare)
  }
  function start(id,x,y){
    if(bare||automatic||grip||y<-.083||y>.052||x<-.065||x>1.065)return false
    if(!cut){
      if(x>.18&&x<.82)return false
      side=x<.5?1:-1
    }
    const u=side===1?x:1-x
    if(u>cut+.18||u>.93)return false
    grip={id,start:Math.max(u,cut),from:cut}
    return true
  }
  function setBare(value,film=1){
    if(bare===value)return
    if(value&&!cut&&!grip&&film===1)side=-lastSide
    if(value)lastSide=side
    if(value&&film===1&&cut<releaseAt)tear?.(cut,side,(1-cut)*duration)
    bare=value;grip=null
    automatic=bare?film===1&&cut<1:cut>0
    change(bare)
    if(!bare||!automatic)detach(bare)
  }
  function move(id,x){
    if(grip?.id!==id)return false
    const u=side===1?x:1-x
    if(u>grip.start+.014){
      const next=Math.min(1,grip.from+(u-grip.start)*(1-grip.from)/(.99-grip.start))
      if(next<=cut)return true
      cut=next
      tear?.(cut,side)
      if(cut>=releaseAt)setBare(true)
    }
    return true
  }
  function step(dt,film){
    if(!automatic)return false
    if(bare){
      cut=Math.min(1,cut+dt/duration)
      if(cut===1){automatic=false;detach(true)}
    }else{
      // A fresh top seam comes up with the returning pouch.
      cut=film<.65?0:Math.max(0,cut-dt/.22)
      if(!cut)automatic=false
    }
    return automatic
  }
  return {reset,setBare,start,move,step,
    release(id){if(grip?.id===id||id==null)grip=null},
    get cut(){return cut},get side(){return side},get bare(){return bare}}
}

;
// Four scales of the height field: surface, compression, crumbs and contact shadow.
// A running box sum along each axis keeps the cost independent of blur radius.
function mangoSurface({N,K,O}){
  const map=new Uint8Array(N*N*4)
  const width=N/4,stretch=new Uint8Array(width*width)
  const scratch=new Float32Array(N*N),blur=new Float32Array(N*N)
  function pass(src,dst,r){
    const scale=1/(r*2+1)
    for(let k=0;k<N;k++){
      const row=k*N
      let sum=0
      for(let j=0;j<r;j++)sum+=src[row+j]
      for(let i=0;i<N;i++){
        if(i+r<N)sum+=src[row+i+r]
        if(i>r)sum-=src[row+i-r-1]
        dst[k+i*N]=sum*scale
      }
    }
  }
  function smooth(src,r){
    pass(src,scratch,r);pass(scratch,blur,r)
    return blur
  }
  function channel(ch,scale){
    for(let i=0;i<blur.length;i++)map[i*4+ch]=Math.min(255,Math.max(0,blur[i]*scale+(ch===1?63:0)+.5))
  }
  function update(model){
    smooth(model.packed,1);smooth(blur,1);channel(1,113)
    smooth(model.mass,1);channel(2,90)
    smooth(blur,2);smooth(blur,1);channel(0,112)
    smooth(blur,5);smooth(blur,5);channel(3,211)
    // Mark the moving cream, leaving the exact frosted silhouette alone.
    // Four neighbouring texels cover the lip even as it thins at a weld.
    stretch.fill(0)
    for(const q of model.grains){
      if(!q.t.crack)continue
      const d=(q.x-q.ox)**2+(q.y-q.oy)**2
      if(d<.000225)continue
      const i=Math.floor((q.x*K+O-1.5)/4),j=Math.floor((q.y*K+O-1.5)/4)
      const k=i+j*width,value=Math.min(255,(d-.000225)*127500)
      stretch[k]=Math.max(stretch[k],value)
      stretch[k+1]=Math.max(stretch[k+1],value)
      stretch[k+width]=Math.max(stretch[k+width],value)
      stretch[k+width+1]=Math.max(stretch[k+width+1],value)
    }
    return map
  }
  update.stretch=stretch
  update.width=width
  // The optional filling pass can reuse these buffers after the bed is mapped.
  update.smooth=smooth
  // Match the glaze shader's cream coverage using the last uploaded field.
  // Sampling here avoids a GPU readback when a fingertip touches the rim.
  update.exposed=(x,y,tilt)=>{
    const u=x*K+O,v=y*K+O,i=Math.floor(u),j=Math.floor(v),k=(i+j*N)*4
    const a=u-i,b=v-j
    const sample=k=>((map[k]*(1-a)+map[k+4]*a)*(1-b)+
      (map[k+N*4]*(1-a)+map[k+N*4+4]*a)*b)/255
    const mass=sample(k)
    return (tilt<=.15||mass>.084)&&mass-.38*(sample(k+1)-.247)<.66
  }
  return update
}

// Keep the mesh buffer between cuts. Each split adds two vertices to
// each side of the cut and keeps the tile's original draw order.
function mangoMesh(skin){
  const stride=9
  let vertices=new Float32Array(skin.tiles.length*8*3*stride)
  return pads=>{
    let cursor=0
    for(const t of skin.tiles)for(const f of t.faces){
      const {poly,mid}=f
      mangoProject(t,f,pads)
      if(cursor+poly.length*3*stride>vertices.length){
        const next=new Float32Array(vertices.length*2)
        next.set(vertices);vertices=next
      }
      function vertex(v,d,h){
        vertices[cursor++]=v.x1;vertices[cursor++]=v.y1
        vertices[cursor++]=v.uv[0];vertices[cursor++]=v.uv[1]
        vertices[cursor++]=d;vertices[cursor++]=v.light
        vertices[cursor++]=h;vertices[cursor++]=t.crack?1+t.tilt:0
        vertices[cursor++]=v.depth
      }
      for(let i=0;i<poly.length;i++){
        const p=poly[i],q=poly[(i+1)%poly.length]
        const dx=q.x1-p.x1,dy=q.y1-p.y1
        const len=Math.hypot(dx,dy)||1
        const h=(dx-dy)/len
        vertex(p,0,h);vertex(q,0,h)
        vertex(mid,Math.abs(dx*(mid.y1-p.y1)-dy*(mid.x1-p.x1))/len,h)
      }
    }
    return vertices.subarray(0,cursor)
  }
}

;
async function mangoRenderer(canvas,model,material){
  const sources=[material?.glaze||mangoGlaze,mangoPouch.image]
  if(material)sources.push(material.fibers)
  const [image,pouch,fibers]=await Promise.all(sources.map(LabPlayer.decodeImage))
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,depth:false})
  if(!gl)throw Error('请用支持 WebGL 2 的浏览器打开')
  const {N,K,O}=model
  const textures=[],programs=[],surface=mangoSurface(model)
  const pigment=material?.field(model)
  const pool=material?.pool?.(model,surface.smooth)
  function program(vert,frag){
    const p=gl.createProgram()
    for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+src)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(p,shader);gl.deleteShader(shader)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    gl.useProgram(p);programs.push(p)
    for(const [i,name] of ['field','skin','mask','grain','plastic','stretch','fibers','pigment'].entries()){
      gl.uniform1i(gl.getUniformLocation(p,name),i)
    }
    gl.uniform1i(gl.getUniformLocation(p,'windowMask'),material?8:2)
    if(pool)gl.uniform1i(gl.getUniformLocation(p,'pool'),9)
    return {p,scale:gl.getUniformLocation(p,'scale'),shadow:gl.getUniformLocation(p,'shadowPass'),spread:gl.getUniformLocation(p,'spread')}
  }
  const screen=`
    out vec2 pos;
    uniform vec2 scale;
    void main(){
      vec2 a=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(a,0,1);
      pos=vec2(.5)+a*.5/scale;
    }`
  const molten=pool&&program(screen,pool.shader)
  const cream=program(screen,`
    in vec2 pos;
    uniform sampler2D field,grain,stretch;
    uniform sampler2D fibers,pigment;
    uniform float spread;
    out vec4 color;
    vec4 at(vec2 p){return texture(field,p);}
    float heightAt(vec2 p){
      vec4 c=at(p);
      float grip=c.g-.247;
      return c.r+.24*(c.b-c.r)-.81*grip;
    }
    void main(){
      vec2 p=(pos*${K}.+${O}.5)/${N}.;
      if(any(greaterThan(abs(p-.5),vec2(.49))))discard;
      float shadow=at(p-vec2(.014,.034)).a;
      float close=at(p-vec2(.005,.007)).a;
      float shade=shadow*.27+close*.30;
      vec3 brown=vec3(.40,.17,.035);
      vec4 base=vec4(brown*shade,shade);
      vec4 m=at(p);
      float drawn=texture(stretch,p).r;
      if(m.b<.024&&m.r<mix(.08,.009,drawn)){color=base;return;}
      float pressed=smoothstep(.24,.434,m.g);
      vec3 frost=texture(grain,pos*2.87).rgb-.5;
      vec3 medium=texture(grain,pos*.8).rgb-.5;
      vec3 coarse=texture(grain,pos*.241).rgb-.5;
      vec3 fold=texture(grain,pos*.093).rgb-.5;
      float crust=1.-smoothstep(.43,.98,pressed);
      float rough=(.25+.75*crust)*${material?.roughness||'1.'};
      p+=(medium.xy*.0024+coarse.xy*.0046+frost.xy*.0011+fold.xy*.0085)*rough;
      // Oblique view: raised ribbons overlap their downslope edges.
      p.y+=.022*(heightAt(p)-.33);
      p.y+=.012*(heightAt(p)-.33);
      float d=1./${N}.;
      vec2 ex=vec2(d,0),ey=ex.yx;
      float l=heightAt(p-ex),r=heightAt(p+ex),u=heightAt(p-ey),b=heightAt(p+ey);
      float z=heightAt(p);
      vec2 slope=vec2(l-r,u-b);
      float pitch=smoothstep(.002,.2,length(slope));
      float curls=sin(z*52.+coarse.b*1.5+fold.r*4.)*pitch*rough;
      slope*=1.+.27*curls;
      float ridge=clamp((z*4.-l-r-u-b)*1.5,-.2,.2);
      vec3 normal=normalize(vec3(slope*9.+rough*(medium.xy*.53+frost.yz*.42+coarse.zy*.49+fold.xy*.37),1.));
      vec3 light=normalize(vec3(-.53,-.68,.82));
      float lit=dot(normal,light);
      float valley=max(0.,(at(p-6.*ey).r+at(p+6.*ey).r+at(p-6.*ex).r+at(p+6.*ex).r)*.25-m.r);
      float grainy=(frost.r*.118+medium.b*.082+coarse.r*.055)*rough;
      float occlusion=max(0.,heightAt(p-vec2(.017,.023))-z-.045);
      float value=.32+.42*lit+.43*(z-.37)+grainy+ridge-valley*.41-occlusion*.41+.08*curls;
      vec3 gel=mix(vec3(.69,.315,.047),vec3(1.,.815,.38),smoothstep(-.32,.47,value));
      gel=mix(gel,vec3(1.,.98,.782),smoothstep(.39,1.00,value));
      gel+=grainy*.33+max(0.,frost.b-.29)*rough*.52;
      gel+=vec3(.12,.085,.04)*pow(max(0.,dot(normal,normalize(vec3(-.37,-.39,1.)))),20.);
      // A thin lip dragged past the seal is still opaque ice cream. Let
      // the wider density sample carry its rim between individual grains.
      float edge=smoothstep(.101-.077*spread,.15-.067*spread,
        mix(m.b,m.r,.5)+medium.r*.026+frost.r*.016+coarse.g*.03*spread);
      float lip=max(mix(m.b,m.r,.73),.465*m.a*smoothstep(.01,.04,m.r));
      edge=mix(edge,smoothstep(.019,.046,
        lip+medium.r*.008+frost.r*.004+coarse.g*.009*spread),drawn);
      ${material?.finish||''}
      color=mix(base,vec4(gel,1.),edge);
    }`)
  const glaze=program(`
    layout(location=0) in vec4 xyuv;
    layout(location=1) in vec4 detail;
    layout(location=2) in float burial;
    uniform vec2 scale;
    uniform float shadowPass;
    out float depth;
    out vec2 st,contact;
    out vec4 v;
    void main(){
      v=detail;st=xyuv.zw;depth=burial;
      contact=(xyuv.xy*${K}.+${O}.5)/${N}.;
      vec2 offset=shadowPass*vec2(.002,.0037)*v.w;
      gl_Position=vec4((xyuv.xy+offset-.5)*2.*scale,0,1);
    }`,`
    in vec2 st,contact;
    in float depth;
    in vec4 v;
    out vec4 color;
    uniform float shadowPass;
    uniform sampler2D mask,skin,field,grain;
    void main(){
      float alpha=textureLod(mask,st,0.).a;
      vec4 cream=texture(field,contact);
      if(v.w>1.15)alpha*=smoothstep(.06,.15,cream.r);
      vec3 frost=texture(grain,st*1.73).rgb-.5;
      float lip=depth+.46*(cream.r-.4)+frost.g*.12+${material?.lipDepth||'0.'}*v.w;
      alpha*=1.-smoothstep(0.,.38,lip);
      if(alpha<.01)discard;
      if(shadowPass>.5){
        if(v.w==0.)discard;
        alpha*=.14;
        color=vec4(vec3(.39,.15,.02)*alpha,alpha);
        return;
      }
      vec3 c=texture(skin,st).rgb;
      c*=1.+v.y;
      ${material?.shellShade||''}
      if(v.w>0.){
        float rim=1.-smoothstep(.0001,.0022+frost.r*.0015,v.x);
        c=mix(c,vec3(1.,.643,.111),.21*smoothstep(1.,1.5,v.w));
        c+=.09*frost.r+.47*max(0.,frost.b-.30);
        // Cream catches on the underside of lifted edges. The deepest
        // fragments are partly buried rather than sitting on a flat decal.
        float pile=cream.r-.38*(cream.g-.247);
        alpha*=1.-.94*smoothstep(.45,.69,pile);
        c=mix(c,vec3(1.,.78,.33),smoothstep(.09,.32,v.y)*.41);
        c+=vec3(.16,.17,.14)*max(0.,v.y);
        c=mix(c,mix(vec3(.82,.424,.07),vec3(1.,.98,.77),smoothstep(-.90,.87,v.z)),rim*.59);
        c+=vec3(.035,.06,.035)*exp(-abs(v.x-.002)*740.);
        c=mix(c,vec3(1.,.89,.56),.74*smoothstep(-.08,.21,lip));
      }
      color=vec4(c*alpha,alpha);
    }`)
  // The serrated strip and the pillow move separately once the rip starts.
  const wrapper=program(screen,`
    in vec2 pos;
    uniform sampler2D plastic,field,stretch,windowMask;
    uniform float fit,cut,side;
    uniform vec4 fingers[5];
    uniform int count;
    out vec4 color;
    float jag(float x){
      return .0021*sin(246.*x)+.0016*sin(545.*x)+.0036*sin(37.*x);
    }
    // The open strip bends back from the travelling notch. Each torn lip
    // keeps its own edge and the teeth across the top remain intact.
    vec4 strip(vec2 u,float loose){
      float x=side*u.x;
      float behind=max(0.,cut-(.5+x/1.08));
      float fly=smoothstep(0.,.19,loose)*smoothstep(.88,1.,cut);
      float curve=behind*(.131+.032*sin(10.*x+4.*cut))+.22*fly;
      vec2 p=vec2(x-.058*behind*behind,u.y+curve);
      p.y+=.013*behind*sin(17.*x+9.*cut);
      vec2 uv=vec2(.5,.495)+vec2(p.x*side,p.y)/vec2(1.274,1.25);
      vec3 crimp=texture(plastic,uv).rgb;
      float edge=p.y+.457-jag(p.x*side);
      float alpha=smoothstep(.24,.42,crimp.g)*(1.-smoothstep(-.002,.002,edge));
      float glint=sin(32.*x+19.*cut)*.14+sin(11.*x-8.*cut)*.09;
      crimp+=glint*min(1.,behind*6.)+.24*exp(-abs(edge)*430.);
      return vec4(crimp,1.)*(alpha*.91*(1.-fly));
    }
    void main(){
      vec2 u=pos-.5;
      float loose=1.-fit;
      if(abs(u.x)>.6||u.y<-.96||u.y>.58+.35*loose)discard;
      vec4 torn=vec4(0.);
      if(u.y<-.42&&cut>0.)torn=strip(u,loose);
      vec2 fieldUV=(pos*${K}.+${O}.5)/${N}.;
      float mound=texture(field,fieldUV).a;
      float height=smoothstep(.01,.7,mound);
      float tension=texture(stretch,fieldUV).r*smoothstep(.04,.38,mound);
      float wave=sin(u.x*8.+4.*fit)+.33*sin(u.y*17.+u.x*5.);
      float lifted=sin(3.141593*fit);
      float peeled=smoothstep(0.,.08,cut);
      float behind=cut-(.5+side*u.x/1.08);
      float slack=peeled*smoothstep(0.,.42,behind);
      float split=-.457+jag(u.x);
      float mouth=split+.027*slack;
      // Draw the sleeve down over the same raised fruit, with the open
      // edge rolling faster than the slack lower corners.
      // One height along each column of the travelling fold. Looking up
      // each fragment independently would double back around a steep lip.
      float path=mouth+1.32*loose+lifted*(.055*sin(8.*u.x+4.*fit)+.11*side*u.x);
      vec2 ridgeUV=vec2(fieldUV.x,((path+.5)*${K}.+${O}.5)/${N}.);
      float ridge=smoothstep(.01,.7,texture(field,ridgeUV).a);
      float front=path-lifted*ridge*(.06+.014*texture(stretch,ridgeUV).r)-u.y;
      float curl=exp(-195.*front*front)*lifted;
      float unroll=(1.-peeled)*smoothstep(.67,.937,fit);
      float sheet=smoothstep(0.,.18,fit)*(1.-smoothstep(-.002,.002,front-.115*unroll));
      if(sheet<=.001&&front>.045){color=torn;return;}
      vec2 b=u;
      b.y-=.32*loose+.028*lifted*wave;
      b.x+=.051*loose*side-.067*lifted*u.x;
      b+=curl*vec2(.018,.031)*sin(9.*u.x+4.*fit);
      // The returning top crimp unfolds from the moving lip as it seats.
      b.y=mix(b.y,split-front,unroll*smoothstep(-.21,-.012,front));
      b.y-=.026*slack*(1.-smoothstep(-.46,-.21,b.y));
      float tug=exp(-abs(behind)*17.-abs(u.y-split)*19.)*peeled;
      b.x+=side*.024*tug;
      float edge=max(abs(b.x),abs(b.y));
      float pin=1.-smoothstep(.34,.465,edge);
      float pull=0.,crease=0.,trough=0.;
      for(int i=0;i<5;i++){
        if(i>=count)break;
        vec2 d=pos-fingers[i].xy;
        float r=length(d);
        float load=fingers[i].z*(1.-smoothstep(.025,.374,r));
        float a=atan(d.y,d.x+.00001)+fingers[i].w;
        // Each radial pleat has a narrow lit edge and a wider opposite
        // slope. A flat highlight alone disappears over pale ice cream.
        float rib=8.*a+sin(4.*a+r*8.)*1.36+.54*sin(5.*a-16.*r);
        float peak=sin(rib);
        float slope=sin(rib-.57);
        float tension=load*smoothstep(.014,.078,r)*(.24+.76*smoothstep(-.62,.89,sin(3.*a+7.*r)));
        b+=pin*d*load*(.27+.105*peak);
        crease+=tension*smoothstep(.82,.997,peak);
        trough+=tension*smoothstep(.64,.99,slope);
        pull=max(pull,load);
      }
      float swell=height*smoothstep(.22,.413,edge);
      // Pressure piles up where the pulled cream hits the seal. Let that
      // ridge lift the sheet and tension the nearby folds after release.
      float bank=tension*smoothstep(.24,.4,edge);
      b-=b*(.022*swell+.034*bank+.005*pull)*(1.-smoothstep(.39,.49,edge));
      b+=bank*.009*vec2(sin(61.*u.y+12.*u.x),sin(47.*u.x-9.*u.y));
      b+=pin*.004*vec2(sin(u.y*39.+u.x*21.),sin(u.x*47.-u.y*14.));
      // Retain the actual serrations, cloudy corners and side pleats.
      // Mask the photographed fruit in material coordinates, including
      // its highlight. The centre reflects only live folds and pressure.
      vec2 uv=vec2(.5,.495)+b/vec2(1.274,1.25);
      float waist=1.-smoothstep(.12,.46,abs(b.y));
      uv.x-=waist*(.014+.024*b.x);
      vec3 foil=texture(plastic,uv).rgb;
      vec2 ref=vec2(.5,.451)+(uv-.5)*1.224;
      float clear=smoothstep(.001,.21,textureLod(windowMask,ref,6.25).a);
      float panel=1.-smoothstep(.414,.45,max(abs(b.x),abs(b.y)));
      float outline=max(panel,smoothstep(.221,.33,foil.g));
      ${material?'outline*=smoothstep(-.562,-.555,b.y);':''}
      float ends=smoothstep(.445,.473,abs(b.y));
      float gleam=max(0.,foil.g-.20)/.8;
      float pleat=mix(gleam*(.53+.47*gleam),.014+.145*(1.-height),clear);
      float arc=b.y-.49*b.x+.165-.59*b.x*b.x+.044*pull+.022*swell;
      float window=exp(-arc*arc*2400.)*(1.-smoothstep(.02,.322,abs(b.x+.124)));
      float seam=exp(-abs(front)*390.)*(1.-unroll);
      float turn=front+.029+.004*wave+.003*sin(43.*u.x+5.*fit);
      float band=lifted*smoothstep(-.006,.001,turn);
      float glint=.52+.32*sin(24.*u.x-4.*fit)+.16*sin(63.*u.x);
      float roll=lifted*exp(-abs(turn)*295.)*(.32+.45*glint);
      float dark=.042+.055*swell+.21*trough+.16*curl+.25*band+.14*tug;
      float light=.046+pleat+${material?.windowShine||'.60'}*window+.038*swell+.48*crease+.04*bank;
      light+=.67*seam+roll+.19*band+.12*curl*glint+.16*tug;
      light=min(.94,light);
      float shade=dark*(1.-light);
      vec4 film=vec4(vec3(1.,.991,.985)*light+vec3(.31,.198,.108)*shade,light+shade);
      film=mix(film,vec4(foil,1.)*.92,ends);
      float shadow=.24*lifted*exp(-abs(front-.005)*72.)*(1.-sheet);
      color=torn+(1.-torn.a)*outline*(sheet*film+vec4(.20,.104,.044,1.)*shadow);
    }`)
  const filmFit=gl.getUniformLocation(wrapper.p,'fit')
  const cut=gl.getUniformLocation(wrapper.p,'cut'),side=gl.getUniformLocation(wrapper.p,'side')
  const fingers=gl.getUniformLocation(wrapper.p,'fingers[0]')
  const count=gl.getUniformLocation(wrapper.p,'count')
  const contacts=new Float32Array(20)
  function create(i,wrap=false){
    const tex=gl.createTexture()
    textures.push(tex)
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex)
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,k,wrap?gl.REPEAT:gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  }
  const rgba=gl.RGBA,type=gl.UNSIGNED_BYTE,target=gl.TEXTURE_2D
  create(0)
  gl.texImage2D(target,0,rgba,N,N,0,rgba,type,null)
  create(1)
  gl.texImage2D(target,0,rgba,rgba,type,image)
  gl.generateMipmap(target)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  function maskTexture(slot,shape){
    create(slot)
    const mask=document.createElement('canvas')
    mask.width=mask.height=image.width
    const ctx=mask.getContext('2d')
    ctx.beginPath()
    for(const v of shape.outline){
      const [u,w]=shape.uv(v)
      ctx.lineTo(mask.width*u,mask.height*w)
    }
    ctx.closePath();ctx.fill()
    gl.texImage2D(target,0,rgba,rgba,type,mask)
    gl.generateMipmap(target)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  }
  maskTexture(2,model.skin)
  create(3,true)
  const noise=new Uint8Array(256*256*4)
  for(let i=0;i<noise.length;i+=65536)crypto.getRandomValues(noise.subarray(i,i+65536))
  gl.texImage2D(target,0,rgba,256,256,0,rgba,type,noise)
  create(4)
  gl.texImage2D(target,0,rgba,rgba,type,pouch)
  gl.generateMipmap(target)
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  create(5)
  gl.texImage2D(target,0,gl.R8,surface.width,surface.width,0,gl.RED,type,null)
  if(material){
    create(6)
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(target,k,gl.MIRRORED_REPEAT)
    gl.texImage2D(target,0,rgba,rgba,type,fibers)
    gl.generateMipmap(target)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    create(7)
    gl.texImage2D(target,0,rgba,N,N,0,rgba,type,null)
    // Mask the fruit in the source photograph, independently of the new mould.
    maskTexture(8,mangoContour(0))
    if(pool){
      create(9)
      gl.texImage2D(target,0,gl.R8,N,N,0,gl.RED,type,null)
    }
  }
  gl.activeTexture(gl.TEXTURE0)
  const meshBuffer=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,meshBuffer)
  for(let j=0;j<3;j++){
    gl.enableVertexAttribArray(j)
    gl.vertexAttribPointer(j,j===2?1:4,gl.FLOAT,false,36,16*j)
  }
  let skin,mesh
  function draw(view,pads,seal){
    if(model.skin!==skin){skin=model.skin;mesh=mangoMesh(skin)}
    const data=mesh(pads)
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
    gl.texSubImage2D(target,0,0,0,N,N,rgba,type,surface(model))
    gl.activeTexture(gl.TEXTURE5)
    gl.texSubImage2D(target,0,0,0,surface.width,surface.width,gl.RED,type,surface.stretch)
    if(pigment){
      gl.activeTexture(gl.TEXTURE7)
      gl.texSubImage2D(target,0,0,0,N,N,rgba,type,pigment())
    }
    gl.activeTexture(gl.TEXTURE0)
    for(const layer of [cream,glaze]){
      gl.useProgram(layer.p)
      gl.uniform2f(layer.scale,view.unit/view.w,-view.unit/view.h)
      if(layer===cream){
        gl.uniform1f(layer.spread,model.spread)
        gl.disable(gl.BLEND);gl.drawArrays(gl.TRIANGLES,0,3)
      }else{
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
        for(const mode of [1,0]){
          gl.uniform1f(layer.shadow,mode);gl.drawArrays(gl.TRIANGLES,0,data.length/9)
        }
      }
    }
    // A breached filling runs over plates and remains under the sleeve.
    const liquid=pool?.update()
    if(liquid){
      gl.activeTexture(gl.TEXTURE9)
      gl.texSubImage2D(target,0,0,0,N,N,gl.RED,type,liquid)
      gl.activeTexture(gl.TEXTURE0)
      gl.useProgram(molten.p)
      gl.uniform2f(molten.scale,view.unit/view.w,-view.unit/view.h)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
    if(model.film>0){
      gl.useProgram(wrapper.p)
      gl.uniform2f(wrapper.scale,view.unit/view.w,-view.unit/view.h)
      gl.uniform1f(filmFit,model.film)
      gl.uniform1f(cut,seal?.cut||0)
      gl.uniform1f(side,seal?.side||1)
      const n=Math.min(5,pads.length)
      for(let i=0;i<n;i++){
        const p=pads[i]
        contacts[4*i]=p.x;contacts[4*i+1]=p.y
        contacts[4*i+2]=p.amount;contacts[4*i+3]=p.fold
      }
      gl.uniform1i(count,n)
      gl.uniform4fv(fingers,contacts)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
  }
  function dispose(){
    textures.forEach(t=>gl.deleteTexture(t))
    programs.forEach(p=>gl.deleteProgram(p))
    gl.deleteBuffer(meshBuffer)
  }
  function pick(x,y){
    if(skin===model.skin&&pool?.covers(x,y))return null
    return skin===model.skin?skin.pick(x,y,surface.exposed):model.skin.pick(x,y)
  }
  return {draw,pick,dispose}
}

;
// The approved mix was cut by material. A hand supplies the timing, not a clock.
function mangoAudio({clips:plastic={},rates={}}={},body=mangoFoley){
  const tracks={}, hands=new Map(), voices=new Set()
  let ctx, bus, rip, muted=false, disposed=false, wrapped=false
  let crackAt=-1, chipAt=-1, turnAt=-1, filmAt=-1, pourAt=-1
  const clamp=x=>Math.min(1,Math.max(0,x))

  function decode(take,sampleRate){
    const raw=atob(take)
    const pcm=new Int16Array(raw.length/2)
    const bytes=new Uint8Array(pcm.buffer)
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
    const b=new AudioBuffer({sampleRate,length:pcm.length/2,numberOfChannels:2})
    for(let i=0;i<2;i++){
      const data=b.getChannelData(i)
      for(let j=0;j<data.length;j++)data[j]=pcm[j*2+i]/32768
    }
    return b
  }
  // Separate random streams, shared across fingers and retained across fruit changes.
  for(const [name,takes] of Object.entries({...body.clips,...plastic})){
    let state=crypto.getRandomValues(new Uint32Array(1))[0]
    const rand=()=>(state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296
    const rate=rates[name]||body.rates?.[name]||body.rate
    const bank=takes.map(take=>take.buffer||decode(take,rate)), recent=[], left=[]
    // The end of one shuffle and the start of the next should sound as
    // varied as the middle, even if the fruit was replaced in between.
    const history=Math.floor(bank.length/2)
    function draw(){
      if(!left.length)left.push(...bank)
      const available=left.filter(b=>!recent.includes(b))
      const b=available[Math.floor(rand()*available.length)]
      left.splice(left.indexOf(b),1)
      recent.push(b)
      if(recent.length>history)recent.shift()
      return b
    }
    tracks[name]={draw,rand}
  }

  function prepare(device){
    if(disposed)return
    if(!ctx){
      const Device=window.AudioContext||window.webkitAudioContext
      if(!Device)return
      ctx=device||new Device({latencyHint:'interactive'})
      bus=ctx.createGain()
      const guard=ctx.createWaveShaper()
      guard.curve=Float32Array.from({length:4097},(_,i)=>{
        const x=i/2048-1
        return Math.abs(x)<=.7?x:Math.sign(x)*(.7+.22*Math.tanh((Math.abs(x)-.7)/.22))
      })
      bus.connect(guard).connect(ctx.destination)
    }
    if(!muted)LabPlayer.resumeAudio(ctx)
    return {context:ctx,input:bus}
  }

  function fade(v,seconds=.018){
    const now=ctx.currentTime
    if(v.end<=now)return
    v.gain.cancelScheduledValues(now)
    v.gain.setTargetAtTime(0,now,seconds)
    v.end=Math.min(v.end,now+seconds*5)
    v.source.stop(v.end)
  }
  function stop(){
    if(ctx)for(const v of voices)fade(v,.006)
    rip=null
    hands.clear()
    crackAt=chipAt=turnAt=filmAt=pourAt=-1
  }
  function play(kind,p,level,weight=1){
    const now=ctx.currentTime, pool=tracks[kind]
    const source=ctx.createBufferSource(), node=ctx.createGain(), pan=ctx.createStereoPanner()
    source.buffer=pool.draw()
    const rate=(.948+.066*pool.rand()+.046*level)*(wrapped&&kind==='pour' ? .88 : 1)
    source.playbackRate.value=rate
    const detail=kind==='chip'||kind==='crack'||kind==='touch'||kind==='film'||kind==='tear'
    pan.pan.value=(clamp(p.x)-.5)*(detail ? .43 : .16)
    const gain=node.gain
    gain.value=weight*(.66+.42*level)/Math.sqrt(Math.max(1,hands.size))
    const v={source,gain,pan:pan.pan,id:p.id,kind,end:now+source.buffer.duration/rate}
    voices.add(v)
    source.onended=()=>voices.delete(v)
    source.connect(node).connect(pan).connect(bus)
    source.start(now)
    return v
  }
  // Only forward travel renews a manual rip. The button supplies the
  // remaining travel time once, from the current notch to the far corner.
  function tear(cut,side,duration=0){
    if(muted||disposed||!wrapped||!tracks.tear)return
    if(ctx?.state!=='running')prepare()
    if(!ctx)return
    const now=ctx.currentTime,x=.5+(cut-.5)*side
    // Vary the overlap while pulling slowly so individual fibres don't
    // catch on a fixed beat. A button finish needs enough clip left.
    if(!rip||now>rip.next||now+duration>rip.end){
      if(duration)cancelTear()
      rip=play('tear',{x},.61,duration ? .62 : .51)
      rip.next=rip.end-(duration ? .072 : .084+.081*tracks.tear.rand())
    }
    const {gain,pan}=rip
    gain.cancelScheduledValues(now)
    gain.setTargetAtTime(duration ? .57 : .43,now,.01)
    gain.setTargetAtTime(0,now+Math.max(.054,duration-.034),.024)
    if(duration){
      pan.cancelScheduledValues(now)
      pan.setValueAtTime((x-.5)*.43,now)
      pan.linearRampToValueAtTime(side*.215,now+duration)
    }else pan.setTargetAtTime((x-.5)*.43,now,.024)
  }
  function cancelTear(){
    if(rip)fade(rip,.009)
    rip=null
  }
  function setWrapped(value,initial=false){
    if(value)cancelTear()
    if(wrapped===value)return
    wrapped=value
    rip=null
    if(initial||muted||disposed||!tracks.film)return
    prepare()
    if(!ctx)return
    for(const v of voices)if(plastic[v.kind]&&(wrapped||v.kind!=='tear'))fade(v,.012)
    filmAt=-1
    // Keep the material voices alive, including an active rub. Only the
    // loose sheet lifts away. Fade the last folds as the motion settles.
    const v=play(wrapped?'gather':'loosen',{x:.5},.61,wrapped ? .86 : .56)
    v.gain.setTargetAtTime(0,ctx.currentTime+(wrapped ? .455 : .396),.038)
  }
  function rustle(p,level,weight){
    if(!wrapped||!tracks.film||ctx.currentTime-filmAt<.103)return
    play('film',p,level,weight)
    filmAt=ctx.currentTime
  }
  function event(kind,p,level=.6){
    if(muted||disposed)return
    const down=kind==='touch'||kind==='soft'
    if((down||kind==='film')&&ctx?.state!=='running')prepare()
    if(!ctx)return
    const now=ctx.currentTime
    level=clamp(level)
    if(kind==='film'){rustle(p,level,.47);return}
    if(down){
      hands.set(p.id,{pressAt:-1,lastMove:-1,down:now,fold:0})
      play(kind,p,level)
      rustle(p,level,.42)
      return
    }
    const h=hands.get(p.id)
    if(!h)return
    if(kind==='up'||kind==='cancel'){
      const cancel=kind==='cancel'
      for(const v of voices){
        if(v.id!==p.id)continue
        if(cancel)fade(v,.008)
        else if(v.kind==='press'||v.kind==='rub')fade(v,.027)
      }
      if(!cancel&&h.work&&now-h.down>.15&&now-crackAt>.12){
        play('up',p,level,.74)
        rustle(p,level,.24)
      }
      hands.delete(p.id)
      return
    }
    if(kind==='crack'||kind==='chip'){
      // Each fracture includes its own flake tail. Only fresh damage emits these.
      if(kind==='crack'&&now-crackAt>.165){
        play('crack',p,level)
        crackAt=now
      }else if(now-crackAt>.135&&now-chipAt>.14){
        play('chip',p,level)
        chipAt=now
      }
    }else if(kind==='pour'&&tracks.pour&&now-pourAt>.18){
      pourAt=now
      play('pour',p,level,.86)
    }else if(kind==='press'&&now-h.pressAt>.255&&now-h.lastMove>.1){
      if(h.press)fade(h.press,.026)
      h.press=play('press',p,level)
      h.pressAt=now
      h.work=true
    }else if(kind==='turn'&&now-turnAt>.195){
      turnAt=now
      play('turn',p,level,.74)
    }else if(kind==='rub'){
      if(wrapped&&p.travel-h.fold>.13&&now-filmAt>.154){
        rustle(p,level,.32)
        h.fold=p.travel
      }
      if(h.press){
        fade(h.press,.043)
        h.press=null
      }
      // Crossfade by each take's real duration. Without travel the scheduled
      // decay closes the gesture even if the finger is still held down.
      let v=h.rub
      if(!v||now>v.end-.094||now-h.lastMove>.128){
        if(v)fade(v,.035)
        v=h.rub=play('rub',p,level,.16)
      }
      const strength=(.48+.63*level)/Math.sqrt(hands.size)*(wrapped?(body.wrappedRub??1):1)
      v.gain.cancelScheduledValues(now)
      v.gain.setTargetAtTime(strength,now,.019)
      v.gain.setTargetAtTime(0,now+.058,.03)
      v.pan.setTargetAtTime((clamp(p.x)-.5)*.16,now,.058)
      h.lastMove=now
      h.work=true
    }
  }
  return {
    prepare,event,tear,cancelTear,stop,setWrapped,
    resume(){if(!muted&&!disposed)prepare()},
    mute(value){muted=value;if(value)stop()},
    dispose(){disposed=true;stop();ctx?.close()}
  }
}

;
async function createMango({canvas,onBurst,onPouchChange},recipe={}){
  const sound=mangoAudio(mangoPouch,recipe.audio)
  let burst=false
  const model=mangoModel((kind,p,level)=>{
    if(!burst&&kind==='crack'){burst=true;onBurst?.()}
    sound.event(kind,p,level)
  },Math.random,!recipe.bare,recipe.physics)
  const view={},pads=new Map(),budget=LabPlayer.renderBudget()
  let frame=0,last=0
  const modes=LabPlayer.createModes({
    wrapped:{visual:true,audio:true},bare:{visual:false,audio:false}
  },{
    visual:wrapped=>model.setWrapped(wrapped),
    audio:wrapped=>sound.setWrapped(wrapped,!view.unit)
  })
  if(recipe.bare){modes.setUnwrapped(true);onPouchChange?.(true)}
  model.reset()
  const render=await mangoRenderer(canvas,model,recipe.material)
  const seal=mangoSeal(bare=>{
    if(bare){
      for(const [id,p] of pads)if(p.sheet)pads.delete(id)
    }else sound.cancelTear()
    onPouchChange?.(bare)
  },modes.setUnwrapped,sound.tear,!!recipe.bare)
  function onSheet(x,y){
    const v=Math.abs(y-.5)
    return !seal.bare&&model.film>.9&&v<=.542&&Math.abs(x-.5)<=.475+.065*(v/.5)**3
  }
  function resizeBuffer(){
    const dpr=budget.density(devicePixelRatio,Math.min(2,1460/Math.max(view.w,view.h)))
    canvas.width=Math.round(view.w*dpr);canvas.height=Math.round(view.h*dpr)
  }
  function tick(now){
    const elapsed=now-last
    last=now
    if(budget.sample(elapsed))resizeBuffer()
    let dt=Math.max(.001,Math.min(.068,elapsed/1000)),active
    for(const [id,pad] of pads){
      const p=model.hands.get(id)
      if(p||pad.sheet){
        if(p){pad.x=p.x;pad.y=p.y}
        const load=p?(recipe.indent?.(p.depth)??p.depth):.47
        pad.amount+=(load-pad.amount)*(1-Math.exp(-dt*27))
      }else{
        pad.amount*=Math.exp(-dt*22)
        if(pad.amount<.003)pads.delete(id)
      }
    }
    do{
      const interval=Math.min(dt,1/90)
      const cutting=seal.step(interval,model.film)
      active=model.step(interval)||cutting;dt-=interval
    }while(dt>1e-6)
    if(!active)for(const p of pads.values())if(p.sheet?p.amount<.465:!model.hands.has(p.id)){
      active=true;break
    }
    if(!active&&budget.rest())resizeBuffer()
    render.draw(view,Array.from(pads.values()),seal)
    frame=active?requestAnimationFrame(tick):0
  }
  function wake(){
    if(frame)return
    last=performance.now()
    frame=requestAnimationFrame(tick)
  }
  return {
    initialize(){},supportsPressure:true,
    setUnwrapped(value){
      seal.setBare(value,model.film)
      wake()
    },
    position(e){return {x:(e.clientX-view.x)/view.unit+.5,y:(e.clientY-view.y)/view.unit+.5}},
    resize(){
      const r=canvas.getBoundingClientRect()
      // On short, nearly square screens the controls sit above and below
      // the packet. Wider landscape screens have room on either side.
      const space=r.height>520?r.height*.615:
        r.width>=r.height*1.67?r.height*.72:Math.max(r.height*.47,r.height-146)
      // Keep one world scale for the fruit, the loose sheet and hit tests.
      // Opening the pouch frees the space around it for displaced cream.
      Object.assign(view,{w:r.width,h:r.height,x:r.left+r.width/2,y:r.top+r.height/2,
        unit:Math.min(r.width*.85,space)})
      resizeBuffer();wake()
    },
    down(id,x,y,force){
      if(model.film===1&&seal.start(id,x,y)){
        pads.set(id,{id,x,y,sheet:true,strip:true,amount:0,fold:0})
        sound.event('film',{x,y},.33);wake();return true
      }
      const sheet=!model.down(id,x,y,force,render.pick(x,y))
      if(sheet&&!onSheet(x,y))return false
      const fold=crypto.getRandomValues(new Uint8Array(1))[0]*.02454
      const pad={id,x,y,fold,sheet,amount:0,travel:0,dimple:recipe.dimple}
      pads.set(id,pad)
      if(sheet)sound.event('film',pad,force||.42)
      wake();return true
    },
    move(id,x,y,force){
      const pad=pads.get(id)
      if(pad?.strip){
        seal.move(id,x)
        pad.x=x;pad.y=y
      }else if(pad?.sheet){
        pad.travel+=Math.hypot(x-pad.x,y-pad.y)
        pad.x=x;pad.y=y
        if(model.down(id,x,y,force,render.pick(x,y)))pad.sheet=false
        else if(pad.travel>.12&&onSheet(x,y)){
          sound.event('film',pad,force||.35);pad.travel=0
        }
      }else model.move(id,x,y,force)
      wake()
    },
    up(id,cancel){
      seal.release(id)
      const pad=pads.get(id)
      if(pad)pad.sheet=false
      model.up(id,cancel);wake()
    },
    cancel(){seal.release();model.cancel();pads.clear();sound.stop();wake()},
    reset(){burst=false;pads.clear();seal.reset();sound.stop();model.reset();wake()},
    prepareAudio:sound.prepare,resumeAudio:sound.resume,warmAudio:false,setMuted:sound.mute,
    dispose(){cancelAnimationFrame(frame);sound.dispose();render.dispose()}
  }
}

;
// Material coordinates of the approved 1254 px B mould. A replacement has
// the same die, but a fresh fracture network and a different folded core.
function yuanbaoContour(){
  const outline=[],scale=.90/1254
  let x=22,y=425
  function arc(a,b,c,d,u,v){
    for(let i=0;i<20;i++){
      const t=i/20,s=1-t
      const coord=(start,p,q,end)=>s*s*s*start+3*s*t*(s*p+t*q)+t*t*t*end
      outline.push({x:.5+(coord(x,a,c,u)-623)*scale,y:.5+(coord(y,b,d,v)-619)*scale})
    }
    x=u;y=v
  }
  arc(24,365,53,312,118,314)
  arc(165,314,254,354,314,373)
  arc(377,286,489,231,613,231)
  arc(741,231,847,286,914,378)
  arc(991,354,1064,311,1129,311)
  arc(1208,312,1236,380,1221,460)
  arc(1193,638,1053,808,972,910)
  arc(935,953,963,982,908,989)
  arc(803,1011,452,1011,336,992)
  arc(284,985,293,950,262,912)
  arc(137,761,30,568,22,425)
  return {outline,uv:p=>[623/1254+(p.x-.5)/.9,619/1254+(p.y-.5)/.9]}
}

const yuanbaoClay={
  contour:yuanbaoContour,axis:[1,0],resistance:.29,carry:1.16,
  chipDwell:.14,lip:1.32,
  // Two opposing pads drive material up between them. Shape only the
  // yielded bed, fading the ridge out when the pads overlap or separate.
  pinch(p,hands){
    const [first,second]=hands.values()
    const other=first===p?second:first
    const dx=other.x-p.x,dy=other.y-p.y,d=Math.hypot(dx,dy)
    if(d<.045||d>.32)return
    const power=Math.min(1,(d-.045)/.05,(.32-d)/.115)*Math.min(p.depth,other.depth)
    const ux=dx/d,uy=dy/d
    return (x,y,target)=>{
      const along=(x*ux+y*uy-d*.5)/Math.min(.06,d*.38)
      const cross=(y*ux-x*uy)/.105
      const load=Math.max(0,1-along*along-cross*cross)
      return target-power*load*(target+.73)
    }
  },
  fill:goldFilling
}

// Sample the mould in material space. Convex flakes divert the film
// towards their seams, and the raised seal splits flow on its shoulders.
function goldSurface(grains){
  const n=64,slopes=new Float32Array(n*n),drag=new Float32Array(n*n)
  const weight=new Uint8Array(n*n),bottom=new Float32Array(n)
  for(const q of grains){
    const x=q.ox,y=q.oy,i=Math.floor(x*n),k=i+n*Math.floor(y*n)
    bottom[i]=Math.max(bottom[i],y)
    const dx=x-.5,dy=y-.635,r=Math.hypot(dx,dy)
    const seal=Math.exp(-((r-.124)**2)/.0016)
    const dome=Math.max(0,1-21*dx*dx-38*(y-.35)**2)
    const t=q.t
    slopes[k]+=3.8*dx*dome+seal*dx*6.2+17*(x-t.ox)+.33*Math.cos(t.axis)
    drag[k]+=.72+.47*t.size-.42*seal+.18*q.bias
    weight[k]++
  }
  for(let i=0;i<weight.length;i++)if(weight[i]){
    slopes[i]/=weight[i];drag[i]/=weight[i]
  }
  function sample(map,k,a,b){
    return (map[k]*(1-a)+map[k+1]*a)*(1-b)+(map[k+n]*(1-a)+map[k+n+1]*a)*b
  }
  return (s,flow,dt)=>{
    const x=s.x*n-.5,y=s.y*n-.5,i=Math.floor(x),j=Math.floor(y)
    const k=i+j*n,a=x-i,b=y-j
    const outside=i<1||i>=n-2||j<0||j>=n-1
    const foot=outside?0:bottom[i]*(1-a)+bottom[i+1]*a
    const edge=outside?1:Math.min(1,Math.max(0,(s.y-foot+.042)/.042))
    const flank=outside?0:Math.max(-1,Math.min(1,(bottom[i+1]-bottom[i-1])*n*.5))
    // Turn an outward impulse down the steep wings before the sheet
    // runs out of shell. A flat section of rim leaves the impulse alone.
    if(s.vx*flank<0){
      const turn=s.vx*edge*Math.abs(flank)*Math.min(1,dt*19)
      s.vx-=turn;s.vy+=.65*Math.abs(turn)
    }
    // A leading bead draws in nearby parcels at its own break. The
    // remaining film clings to the surface and stays broad behind it.
    const lip=s.lip
    if(lip.mass>0){
      const pull=Math.min(1,dt*(1.3+edge*13)*Math.min(1,s.age*4))
      s.x+=(lip.x/lip.mass-s.x)*pull
      s.y+=(lip.y/lip.mass-s.y)*pull
    }
    // Surface tension holds light patches at the rim. Only a deep
    // patch can feed a drop far below the local silhouette.
    const supply=Math.min(1,lip.mass/16)
    const share=lip.flux/Math.max(.001,s.vent.peak)
    const head=supply*supply*(.12+.88*share*share)
    flow*=.54+.66*supply
    if(edge===1){
      s.x+=flow*.56*flank
      s.y+=flow*(.035+1.14*head)*Math.max(0,1-(s.y-foot)/(.028+.30*head))
      return
    }
    const skirt=Math.max(0,1-(foot-s.y)*9)
    s.x+=flow*(sample(slopes,k,a,b)*(1-edge)+skirt*flank*(1-.44*edge))
    s.y+=flow*Math.max(.26,sample(drag,k,a,b))*(1-edge*(.91-.82*head))
  }
}

// Each parcel owns its finite reserve. The mobile fraction has its own
// velocity and position, so it can crest a lifted plate before folding in.
function goldFilling(grains,constrain){
  const phase=grains[0].t.axis,streams=[]
  const runTime=3.18,drain=goldSurface(grains)
  let rest=0,frame=0
  for(const q of grains){
    const x=q.ox-.5,y=q.oy-.5
    const pocket=Math.max(0,1-3.6*x*x-7*y*y)
    q.reserve=q.curd=q.mass*(.37+.32*pocket+.075*Math.sin(21*x+phase)*Math.cos(17*y-phase))
    q.oil=q.dye=q.work=0
  }
  function fold(q,grip,work,dist,p,film){
    const dose=grip*(work+dist*8)
    q.work=Math.min(6,q.work+dose)
    if(q.t.open<.14||dose<=0)return
    if(dist&&q.oil){
      // Moving the bed folds in the root of a ribbon even when its tip
      // is hanging clear of the pad. Resting never dries out the filling.
      const folded=q.oil*(1-Math.exp(-dist*grip*3.6))
      q.oil-=folded;q.dye+=folded
    }
    const amount=q.curd*(1-Math.exp(-dose*3.6))
    if(amount<1e-6)return
    q.curd-=amount
    // Press the centre through the opening first. The outer parcels
    // follow in a slower, wider skirt and darken the freshly torn lip.
    const mobile=amount*(.94-.45*Math.min(1,p.travel*4))
    q.dye+=amount-mobile
    if(q.curd>.58*q.reserve)p.output=(p.output||0)+mobile
    let s=q.stream
    if(!s){
      // Neighbouring parcels leave through the gap made by their own
      // plate. The lip turns the jet sideways before gravity takes over.
      const t=q.t,ax=Math.cos(t.axis),ay=Math.sin(t.axis)
      // The first yielding lip diverts its neighbours until the pad
      // reaches a fresh section. No resampling when the hand releases.
      if(!p.vent||(p.vent.x-p.x)**2+(p.vent.y-p.y)**2>.016)
        p.vent={x:p.x,y:p.y,lean:ax*(1-t.brace),width:t.size,lips:new Map()}
      const vent=p.vent
      let lip=vent.lips.get(t)
      if(!lip){lip={};vent.lips.set(t,lip)}
      const gap=(.32+.68*t.size)*(1-.58*t.brace)
      const across=(q.x-t.x)*ay-(q.y-t.y)*ax
      const thrust=(.76+.51*p.depth)*(1-.33*film)
      const kick=thrust*(.24+.63*gap)*Math.exp(-305*across*across)
      const centre=Math.exp(-162*((q.x-p.x)**2+(q.y-p.y)**2))
      // The pressure wave fans out along the opening. The pierced
      // plates set different head starts for the advancing wet edge.
      const side=q.x-p.x
      const vx=kick*ax*(.57+.34*vent.width)+thrust*.64*vent.lean+side*5.8+.10*q.side+1.45*(p.sweepX||0)
      const vy=kick*ay*.34+thrust*(.15+.32*gap+.45*centre)+.08*q.bias+(p.sweepY||0)
      const fall=thrust*(.071+.126*gap+.09*centre)*(1+.30*ax*vent.lean+.20*ay+.14*q.bias)
      const reach=.142+.09*gap+.055*centre+.035*ax*vent.lean
      s=q.stream={q,x:p.x+.78*side,y:p.y+.56*(q.y-p.y),side:q.side,bias:q.bias,
        vx:vx*1.08,vy:vy*1.26,reach,bend:0,fall,vent,lip,loadX:0,loadY:0,age:0}
      streams.push(s)
    }
    q.oil+=mobile
    rest=runTime
  }
  // Count only newly released filling. Empty craters and rewrapping
  // cannot trigger a second burst by pushing the first one around.
  function burst(p){
    if(p.poured||!(p.output>9))return false
    p.poured=true
    return true
  }
  // Retain the broad footprint of the burst when the front rounds a
  // shoulder. Dragging and rendering follow the same wet path.
  function trailX(s,t){
    const u=1-t,drop=Math.min(1,Math.max(0,(s.y-s.q.y)*4))
    const fan=drop*Math.max(-.115,Math.min(.115,(s.lipX??s.x)-s.q.x))
    const wet=s.q.x*u+s.x*t+4*t*u*fan*(.86-t)
    return wet+(s.x-wet)*t*t*t+4*t*u*s.bend*drop
  }
  function along(s,y){
    const dy=s.y-s.q.y
    return dy>.1&&y>s.q.y&&y<s.y?(y-s.q.y)/dy:0
  }
  function touch(x,y){
    return streams.some(s=>{
      if(s.q.oil<=.008)return false
      if((s.x-x)**2+(s.y-y)**2<.022**2)return true
      const t=along(s,y)
      return t>0&&Math.abs(trailX(s,t)-x)<.016
    })
  }
  function push(p,dx,dy,work){
    const travel=Math.hypot(dx,dy)
    if(travel){
      const keep=Math.exp(-travel*35)
      p.sweepX=(p.sweepX||0)*keep+.38*(1-keep)*dx/travel
      p.sweepY=(p.sweepY||0)*keep+.38*(1-keep)*dy/travel
    }
    let count=0
    for(const s of streams){
      const x=s.x-p.x,y=s.y-p.y
      const end=x*x+y*y
      let r2=end
      if(travel){
        const t=along(s,p.y)
        if(t){
          const d=trailX(s,t)-p.x
          const grip=Math.max(0,1-d*d/.009)**2*4*t*(1-t)
          s.bend=Math.max(-.15,Math.min(.15,s.bend+dx*grip*.68))
          r2=Math.min(r2,d*d+.012*(1-grip))
        }
      }
      if(r2>.042)continue
      const q=s.q,w=Math.max(0,1-r2/.021)**2
      if(w&&q.oil>.008)count++
      const slip=Math.max(0,1-end/.021)**2*(work*.15+travel*.5)
      const drag=w*.78
      s.x+=slip*x+drag*dx;s.y+=slip*y+drag*dy
      if(s.lipX!=null)s.lipX+=drag*dx
      // Resting, even under a held fingertip, does not consume the pool.
      // A moving pad draws it into a ribbon and smears the oil into clay.
      const blend=q.oil*(1-Math.exp(-travel*(w*5.8+3.4*(1-r2/.042)**2)))
      q.oil-=blend;q.dye+=blend
      if(travel&&w>.05)rest=Math.max(rest,.48)
    }
    return count
  }
  // Neighbouring grains can part at a flake, but the wet neck between
  // them resists stretching. A small bead follows the heavier lobe.
  function drawTogether(a,b,rate){
    if(!b||b.age>.72||b.q.oil<.001)return
    const x=b.x-a.x,y=b.y-a.y,d2=x*x+y*y
    if(d2<.0009)return
    const share=b.q.oil/(a.q.oil+b.q.oil)
    const pull=rate*(1-.03/Math.sqrt(d2))
    a.x+=x*pull*share;a.y+=y*pull*share
    b.x-=x*pull*(1-share);b.y-=y*pull*(1-share)
  }
  function step(dt,gather,release){
    if(!streams.length||rest<=0&&!gather&&!release)return false
    // Only the amount still feeding the opening limits the free overhang.
    frame++
    for(const s of streams){
      const v=s.vent,w=s.q.oil*s.fall*s.fall
      if(v.frame!==frame){v.frame=frame;v.volume=v.absorbed=v.peak=0}
      v.volume+=w
      v.absorbed+=s.q.dye*s.fall*s.fall
      const lip=s.lip
      if(lip.frame!==frame){lip.frame=frame;lip.x=lip.y=lip.mass=lip.flux=0}
      lip.flux+=w;v.peak=Math.max(v.peak,lip.flux)
      lip.mass+=s.q.oil;lip.x+=s.q.oil*s.x;lip.y+=s.q.oil*s.y
    }
    const drag=Math.exp(-dt*10.2),tension=1-Math.exp(-dt*6.2)
    for(const s of streams){
      const q=s.q,v=s.vent
      if(rest>0){
        const wet=Math.min(1,q.oil*5)
        if(s.age<runTime){
          s.x+=s.vx*(1-drag)/10.2;s.y+=s.vy*(1-drag)/10.2
          s.vx*=drag;s.vy*=drag
          // Gravity outlasts the burst. A shallow film stops sooner,
          // while a full stream feeds a tapering run after release.
          const flow=wet*s.fall*(1-s.age/runTime)*dt*(gather&&s.y>.9 ? .16 : 1)
          if(s.age>.16&&s.lipX==null)s.lipX=s.x+.02*s.vx
          drain(s,flow,dt)
          s.reach+=flow
          s.age+=dt
        }
        if(s.age<.72&&q.oil>.001){
          drawTogether(s,q.left?.stream,tension)
          drawTogether(s,q.above?.stream,tension)
        }
        const dx=q.x-s.x,dy=q.y-s.y,d=Math.hypot(dx,dy)
        // A spent opening can no longer feed a long neck. Pull its
        // remaining bead back with the bed as the strand is kneaded in.
        const feed=v.volume>=v.absorbed?1:2*v.volume/(v.volume+v.absorbed)
        const reach=s.reach*feed*Math.min(1,.32+q.oil*5)
        const cling=Math.min(1,dt*16*Math.max(0,d-reach)/Math.max(d,.001))
        s.x+=dx*cling;s.y+=dy*cling
      }
    }
    if(gather||release)for(const s of streams)constrain(s,gather,release)
    rest-=dt
    return rest>0
  }
  return {fold,burst,touch,push,step,streams,trailX}
}

;
// Reproject the actual moving clay rather than painting stripes in screen
// space. RG hold yolk and accumulated work, BA carry the fibre displacement.
function yuanbaoField({grains,N,K,O}){
  const acc=new Float32Array(N*N*4),weight=new Float32Array(N*N)
  const data=new Uint8ClampedArray(acc.length)
  function add(i,w,q,dx,dy,tint){
    const k=i*4
    weight[i]+=w
    acc[k]+=w*tint
    acc[k+1]+=w*q.work
    acc[k+2]+=w*dx
    acc[k+3]+=w*dy
  }
  function project(q,px,py,m,tint){
    const x=px*K+O,y=py*K+O,u=Math.floor(x),v=Math.floor(y)
    if(u<0||v<0||u>=N-1||v>=N-1)return
    const i=v*N+u,a=x-u,b=y-v,dx=q.ox-px,dy=q.oy-py
    add(i,m*(1-a)*(1-b),q,dx,dy,tint);add(i+1,m*a*(1-b),q,dx,dy,tint)
    add(i+N,m*(1-a)*b,q,dx,dy,tint);add(i+N+1,m*a*b,q,dx,dy,tint)
  }
  return ()=>{
    acc.fill(0);weight.fill(0)
    for(const q of grains){
      if(!q.t.crack)continue
      // A little absorbed yolk wets the pores first. Further kneading
      // colours the bulk, without duplicating the free strand in the bed.
      const m=q.mass*q.t.open,dye=q.dye/q.mass
      const tint=.045*q.curd/q.mass+.27*dye/(.014+dye)+.40*dye
      project(q,q.x,q.y,m,tint)
      project(q,q.bx,q.by,m*.77,tint)
    }
    for(let i=0;i<weight.length;i++){
      const k=i*4,w=1/Math.max(.08,weight[i])
      data[k]=acc[k]*w*500
      data[k+1]=acc[k+1]*w*59
      data[k+2]=128+acc[k+2]*w*310
      data[k+3]=128+acc[k+3]*w*310
    }
    return data
  }
}

// The same stained pores and light direction carry through the opening.
// As the filling is worked back into the clay the surface turns satin.
const goldContact=`
  vec4 state=.36*texture(pigment,p)+.16*(
    texture(pigment,p-1.5*ex)+texture(pigment,p+1.5*ex)+
    texture(pigment,p-1.5*ey)+texture(pigment,p+1.5*ey));
  float contact=smoothstep(.072,.38,state.r);
`

// Wet clay and runoff reflect the same softbox. The grain of the
// exposed bed spreads the reflection over a wider angle.
const goldSheen=`
  vec3 shine=reflect(vec3(0.,0.,-1.),n);
  float key=dot(n,normalize(vec3(-.49,-.66,.85)));
  float rim=pow(1.-n.z,2.);
  float band=shine.y+.21*shine.x-.11*sin(4.*shine.x+.28*h);
  float goldLight=.28+.46*key+.21*h+soak*(.08*key-.036)-.115*lip-.15*exp(-31.*(band-.29)*(band-.29));
  vec3 gold=mix(vec3(.49,.195,.004),vec3(1.,.635,.018),smoothstep(-.13,.57,goldLight));
  gold=mix(gold,vec3(1.,.865,.294),smoothstep(.49,1.08,goldLight));
  gold+=vec3(.18,.31,.055)*(rim+.16*exp(-51.*(band-.62)*(band-.62)));
  // Reflections slide across the rounded lip as its height changes.
  float diffuse=max(root,soak);
  float strip=exp(-pow(abs((band+.41)/(.082+.052*diffuse)),2.)-pow(abs((shine.x+.26)/.49),4.));
  float spot=pow(max(0.,dot(n,normalize(vec3(-.33,-.28,1.)))),118.-60.*diffuse);
  gold+=vec3(1.,.976,.79)*(.43*strip*(1.-.77*root)+.72*spot)*(1.-.76*lip)*(1.-.49*diffuse);
  float glint=pow(max(0.,dot(n,normalize(vec3(.24,.35,1.)))),95.-63.*soak);
  gold+=vec3(1.,.91,.56)*(.43-.22*soak)*glint;
`

// Adapt the salted egg's pressed clay, fibres, satin folds and wet glints
// to the two-layer parcel surface. Free filling is projected separately.
const yuanbaoFinish=`
  ${goldContact}
  vec2 materialUV=pos+(state.ba-128./255.)*.47;
  vec2 fibreUV=(materialUV+coarse.rg*.012)*vec2(1.42,1.68);
  vec3 fiber=texture(fibers,fibreUV).rgb;
  float pores=texture(fibers,fibreUV*1.83).g-.82;
  float polish=smoothstep(.16,.91,state.g);
  float satin=max(pressed,polish);
  float pulp=clamp((fiber.g-.80)*1.5+pores,-.35,.30);
  float ribbon=sin(materialUV.y*74.+materialUV.x*23.+coarse.r*2.6+fold.g*5.+z*10.);
  float pigmentBand=state.r*(1.+(.18*ribbon+.22*pulp)*(1.-polish));
  float wet=smoothstep(.16,.8,pigmentBand)*(1.-.36*polish);
  float tint=smoothstep(.02,.74,pigmentBand);
  vec3 clay=mix(vec3(1.,.833,.335),vec3(1.,.672,.088),.08+.72*tint+.20*polish);
  clay+=(pulp*.21+grainy*.8)*(1.-.72*satin)+.014*ribbon;
  clay+=vec3(.01,.07,.025)*pulp*wet;
  float lightness=clamp(.884+.196*lit+.18*(z-.4)+ridge*.38-valley*.32-occlusion*.34,.56,1.10);
  gel=clay*mix(vec3(1.,.80,.53),vec3(1.),smoothstep(.54,.98,lightness))*lightness;
  float raised=smoothstep(.38,.60,z)*(1.-satin);
  gel+=raised*vec3(.078,.062,.045)*(.86+grainy*4.+.28*pulp);
  // Keep the torn fibre detail on raised lips and a cohesive outer edge.
  float border=mix(m.b,m.r,.56)+.006*medium.r+.004*frost.r;
  float bodyEdge=smoothstep(.115-.064*spread,.154-.066*spread,border);
  edge=mix(bodyEdge,smoothstep(.026,.056,lip+.004*medium.g),drawn);
  vec3 refl=reflect(vec3(0.,0.,-1.),normal);
  float bar=exp(-pow(abs((refl.y+.36)/.115),2.)-pow(abs((refl.x+.23)/.42),4.));
  float sparkle=pow(max(0.,dot(normal,normalize(vec3(-.205,-.26,1.)))),92.);
  gel+=vec3(1.,.96,.83)*(.48*bar+.52*sparkle)*(.10+.14*satin+.49*wet)*(1.-.65*pressed);
  if(contact>0.){
    float lip=0.,h=0.,soak=1.,root=0.;
    vec2 grainSlope=.13*fold.xy+.058*medium.xy+.085*vec2(pulp,ribbon);
    vec3 n=normalize(vec3(9.8*slope+grainSlope,1.));
    ${goldSheen}
    gold*=1.-.21*occlusion-.18*max(0.,.37-z);
    gold+=.087*pulp+.025*ribbon+.028*fold.b;
    gold+=vec3(.085,.075,.034)*smoothstep(.68,1.,ribbon)*smoothstep(.1,.62,key);
    gel=mix(gel,gold,.84*contact*(1.-.93*smoothstep(.30,.81,state.g)));
  }
`

// A jet first escapes sideways, then drops. As the tip moves away,
// more of its volume has to stay in the neck to keep the strand joined.
function goldPool(model,smooth){
  const {N,K,O}=model
  const density=new Float32Array(N*N),height=new Uint8Array(N*N)
  const profiles=[]
  // Sample stretched strands more densely. Each profile shares the same
  // amount of filling, with a little extra at the lower end of the run.
  function profile(steps){
    if(!profiles[steps]){
      profiles[steps]=Float32Array.from({length:steps},(_,j)=>{
        const t=(j+.5)/steps
        return (.91-.13*Math.cos(2*Math.PI*t)+.15*(t-.5))/steps
      })
    }
    return profiles[steps]
  }
  function deposit(x,y,m){
    const u=x*K+O,v=y*K+O,i=Math.floor(u),j=Math.floor(v)
    if(i<0||j<0||i>=N-1||j>=N-1)return
    const a=u-i,b=v-j,k=i+j*N
    density[k]+=m*(1-a)*(1-b);density[k+1]+=m*a*(1-b)
    density[k+N]+=m*(1-a)*b;density[k+N+1]+=m*a*b
  }
  function update(){
    const {streams,trailX}=model.filling
    if(!streams.length)return null
    density.fill(0)
    for(const s of streams){
      const {x,y,q}=s
      const m=q.oil
      if(m<.0002)continue
      const dx=x-q.x,dy=y-q.y
      const steps=Math.max(6,Math.ceil(Math.hypot(1.8*dx,dy)*K/2.25))
      const weights=profile(steps)
      deposit(x,y,m*.065)
      deposit(q.x,q.y,m*.025)
      for(let j=0;j<steps;j++){
        const t=(j+.5)/steps
        deposit(trailX(s,t),q.y+t*dy,m*weights[j])
      }
    }
    const h=smooth(smooth(smooth(density,1),1),1)
    density.set(h)
    // A pressed depression holds a shallow film below the torn rim.
    const imprint=smooth(smooth(model.packed,1),1)
    for(let i=0;i<density.length;i++){
      const m=density[i],z=m/(.265+m)
      height[i]=Math.round(255*Math.max(0,z-.19*Math.max(0,imprint[i])))
    }
    return height
  }
  function covers(x,y){
    return model.filling.streams.length>0&&height[Math.round(y*K+O)*N+Math.round(x*K+O)]>65
  }
  const shader=`
    in vec2 pos;
    uniform sampler2D pool,grain,pigment,field;
    out vec4 color;
    float level(vec2 uv){return texture(pool,uv).r;}
    float bed(vec2 uv){
      vec3 c=texture(field,uv).rgb;
      return mix(c.r,c.b,.24)-.81*(c.g-.247);
    }
    void main(){
      vec2 p=(pos*${K}.+${O}.5)/${N}.;
      if(any(greaterThan(abs(p-.5),vec2(.49))))discard;
      float h=level(p);
      float shade=.13*smoothstep(.10,.29,level(p-vec2(.005,.009)));
      if(h==0.&&shade==0.)discard;
      vec2 ex=vec2(1./${N}.,0.),ey=ex.yx;
      ${goldContact}
      vec2 clay=texture(field,p).rg;
      // Merge into the wet depression, keeping the outline clear where
      // the stream crosses intact shell or hangs over the edge.
      contact*=smoothstep(.14,.30,clay.r)*smoothstep(.218,.34,clay.g+.06*state.g);
      shade*=1.-contact;
      float surface=smoothstep(.045,.29,clay.r);
      float low=mix(.104,.032,surface)*(1.-.74*contact);
      if(h<low){
        color=vec4(.34,.121,.024,1.)*shade;
        return;
      }
      vec2 fine=vec2(level(p-ex)-level(p+ex),level(p-ey)-level(p+ey));
      vec2 broad=vec2(level(p-3.*ex)-level(p+3.*ex),level(p-3.*ey)-level(p+3.*ey));
      vec3 wave=texture(grain,pos*.096+vec2(.012*h,.006*h)).rgb-.5;
      vec3 fleck=texture(grain,pos*1.94).rgb-.5;
      float lip=(1.-smoothstep(.105,.32,h))*(1.-contact);
      vec2 grad=(fine*3.6+broad*1.04)*(1.+lip*.23-.24*surface);
      float soak=contact*(1.-smoothstep(.045,.34,h));
      if(soak>0.){
        vec2 slope=vec2(bed(p-ex)-bed(p+ex),bed(p-ey)-bed(p+ey));
        grad=mix(grad,9.8*slope,soak);
      }
      vec3 n=normalize(vec3(grad+(.086+.054*surface)*wave.xy+.009*fleck.yz,1.));
      // A wet bank just upstream diffuses the transverse strip of light.
      float bank=max(texture(pigment,p-4.*ey).r,texture(pigment,p-8.*ey).r);
      float root=max(smoothstep(.07,.28,bank),.55*(1.-smoothstep(.09,.34,h)))*surface;
      ${goldSheen}
      float bounce=exp(-pow(abs((band-.77)/.059),2.)-pow(abs((shine.x-.24)/.61),4.));
      float streak=exp(-pow(abs((shine.x+.64+.23*shine.y)/.14),2.)-pow(abs((shine.y+.14)/.32),4.));
      gold+=vec3(1.,.976,.79)*.15*bounce*(1.-.76*lip);
      gold+=vec3(.22,.27,.29)*streak*(1.-.64*lip)*(1.-.53*root)*smoothstep(.014,.28,abs(shine.y));
      gold+=.027*fleck.x+.018*wave.z;
      float cover=smoothstep(low,mix(.155-.055*surface,.275,contact),h);
      cover*=1.-surface*.50*(1.-smoothstep(.08,.49,h));
      // Keep the translucent rim of a full strand, but fade a thin
      // residue once the moving mound has pulled away from it.
      if(h<.214){
        float nearX=max(level(p-3.*ex),level(p+3.*ex));
        float nearY=max(level(p-3.*ey),level(p+3.*ey));
        cover*=mix(smoothstep(.155,.214,max(h,max(nearX,nearY))),1.,surface);
      }
      color=mix(vec4(.34,.121,.024,1.)*shade,vec4(gold,1.),cover);
    }`
  return {update,covers,shader}
}

;
// The local audition injects only the B print, egg fibres and selected takes.
LabPlayer.register('yuanbao',options=>createMango(options,{
  bare:true,physics:yuanbaoClay,audio:yuanbaoMedia.audio,
  indent:depth=>depth+.93*depth*(1-depth),
  // The light comes from upper left. Shade the near wall of the dimple
  // and catch a thin reflected crescent just past the pad.
  dimple(x,y,r2){
    const lip=Math.exp(-((r2-.006)**2)*36000)
    return -.47*Math.exp(-r2*270)+lip*(.14+2.35*(x+y))
  },
  material:{
    glaze:yuanbaoMedia.glaze,fibers:yuanbaoMedia.fibers,field:yuanbaoField,pool:goldPool,
    roughness:'(.72-.36*texture(pigment,p).g)',finish:yuanbaoFinish,
    shellShade:'c*=mix(vec3(1.),vec3(1.17,.86,.39),smoothstep(.04,.56,-v.y));',
    lipDepth:.065,windowShine:.32
  }
}))
