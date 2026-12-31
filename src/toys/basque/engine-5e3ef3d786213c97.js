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
    nodes.push({x,y,z,u,t,h,soft,cream,col})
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
// Orthographic view coordinates are also used by the triangle picker.
function basqueRenderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if(!gl) throw Error('此浏览器需要支持 WebGL 2')
  const program=gl.createProgram()
  function shader(type,code){
    const s=gl.createShader(type)
    gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+code)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program,s)
    gl.deleteShader(s)
  }
  shader(gl.VERTEX_SHADER,`
    layout(location=0) in vec3 view;
    layout(location=1) in vec3 rest;
    layout(location=2) in vec3 material;
    layout(location=3) in float crushed;
    out float damage, height, cavity, brokenCrumb;
    layout(location=4) in vec3 level;
    layout(location=5) in vec3 smoothNormal;
    out vec3 surfaceNormal;
    uniform vec2 scale;
    out vec3 p,q,m;
    void main(){
      surfaceNormal=smoothNormal;
      height=level.x; cavity=level.y; brokenCrumb=level.z;
      damage=crushed; p=view;q=rest;m=material;
      gl_Position=vec4(view.xy*scale,-view.z*.25,1.);
    }`)
  shader(gl.FRAGMENT_SHADER,`
    in float damage, height, cavity, brokenCrumb;
    in vec3 p,q,m,surfaceNormal;
    out vec4 color;
    uniform float seed;
    uniform bool paste;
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
    void main(){
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));
      vec3 light=normalize(vec3(-.45,.76,.62));
      if(!paste && m.x< -1.5){
        float r=length(q.xz);
        float shade=smoothstep(-.08,.17,max(abs(q.x)-.32+.32*q.z,abs(q.z)-.73));
        float rim=smoothstep(.91,1.1,r);
        float lum=.072+.052*dot(n,light)+.077*rim+.024*hash(floor(q.xz*320.));
        color=vec4(vec3(.91,.94,1.)*lum*(.43+.57*shade),1.);
        return;
      }
      if(paste){
        float edge=smoothstep(.011,.011+max(.008,fwidth(q.y)*1.08),q.y);
        if(edge<=0.) discard;
        n=normalize(vec3(m.x,damage,m.z));
        // The coarse relief and fine pores both ride with the curds. A
        // compressed print is smoother than the surrounding torn shoulders.
        vec3 uv=mat3(2.,-2.,1.,1.,2.,2.,-2.,-1.,2.)*(q+seed)/3.;
        float grain=flecks(uv*128.);
        float crumb=flecks(uv*54.);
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
        float shadow=smoothstep(.035,.82,cavity);
        float clusters=.55+.73*smoothstep(.18,.73,clump+.34*(fold-.5));
        float grit=.085+.81*clusters*loose*mix(.55,1.,body*sandy);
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
        rgb*=mix(vec3(1.),vec3(.64,.49,.37),shadow);
        rgb*=mix(.5,1.,smoothstep(.002,.073,q.y));
        color=vec4(min(rgb,vec3(1.,.99,.96))*edge,edge);
        return;
      }
      if(height<0.)discard;
      float back=smoothstep(.989,.9999,m.y);
      n=normalize(surfaceNormal);
      if(n.z<0.) n=-n;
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
  const paste=gl.getUniformLocation(program,'paste')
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

  // Accumulate area-weighted faces in view coordinates. Adjacent patches
  // share vertices, so light crosses the edge without triangular stripes.
  function skinNormals(mesh){
    const {indices,data,nodes}=mesh
    const out=mesh.normals ||= new Float32Array(nodes.length*3)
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
    gl.enableVertexAttribArray(5)
    gl.bindBuffer(gl.ARRAY_BUFFER,normals)
    gl.bufferData(gl.ARRAY_BUFFER,out,gl.DYNAMIC_DRAW)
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
  function draw(mesh,camera,offset){
    const {nodes,indices}=mesh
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
      const v=nodes[i], x=v.X??v.x, y=v.Y??v.y, z=v.Z??v.z
      mesh.level[3*i]=mesh.paste?v.grain:y
      mesh.level[3*i+1]=v.shade||0
      mesh.level[3*i+2]=v.broken||0
      wear[i]=v.col?v.col.dent*(1-v.col.seam):0
      const d=c*z-s*x
      data[k++]=c*x+s*z+offset.x
      data[k++]=a*(y-.18)-b*d+offset.y+camera.center
      data[k++]=b*y+a*d
      const blend=v.col?.dent||0
      data[k++]=mesh.paste?v.x+.55*v.driftX:v.x+blend*(x-v.x)
      data[k++]=mesh.paste?y:v.y
      data[k++]=mesh.paste?v.z+.55*v.driftZ:v.z+blend*(z-v.z)
      if(mesh.paste){
        const normalDepth=c*v.nz-s*v.nx
        data[k++]=c*v.nx+s*v.nz
        data[k++]=v.t
        data[k++]=b+a*normalDepth
        wear[i]=a-b*normalDepth
      }else{
        data[k++]=v.u; data[k++]=v.t; data[k++]=v.h
      }
    }
    if(mesh.columns)skinNormals(mesh)
    else gl.disableVertexAttribArray(5)
    gl.bindBuffer(gl.ARRAY_BUFFER,levels)
    gl.bufferData(gl.ARRAY_BUFFER,mesh.level,gl.DYNAMIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER,damage)
    gl.bufferData(gl.ARRAY_BUFFER,wear,gl.DYNAMIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices)
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    gl.uniform1i(paste,mesh.paste?1:0)
    if(mesh.paste){
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    }
    gl.drawElements(gl.TRIANGLES,indices.length,mesh.paste?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,0)
    if(mesh.paste)gl.disable(gl.BLEND)
  }
  return {
    paint(mesh,camera){
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform2f(scale,2*camera.size/canvas.width,2*camera.size/canvas.height)
      gl.uniform1f(seed,camera.seed)
      if(camera.plate>0){
        draw(dish,camera,{x:(camera.plate-1)*(canvas.width/camera.size*.5+1.2),y:0})
        gl.clear(gl.DEPTH_BUFFER_BIT)
      }
      draw(mesh,camera,camera)
      if(mesh.loose.indices.length)draw(mesh.loose,camera,camera)
    },
    dispose(){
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
function basquePick({data,indices,nodes,loose,paste},x,y) {
  let depth=-Infinity, hit
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*9,b=indices[i+1]*9,c=indices[i+2]*9
    const dx=x-data[a],dy=y-data[a+1]
    const bx=data[b]-data[a],by=data[b+1]-data[a+1]
    const cx=data[c]-data[a],cy=data[c+1]-data[a+1]
    const det=bx*cy-by*cx
    if(Math.abs(det)<1e-10) continue
    const v=(dx*cy-dy*cx)/det,w=(dy*bx-dx*by)/det,u=1-v-w
    if(Math.min(u,v,w)<-1e-6) continue
    const z=data[a+2]*u+data[b+2]*v+data[c+2]*w
    if(z<=depth) continue
    const height=k=>nodes[k/9].Y??nodes[k/9].y
    if(height(a)*u+height(b)*v+height(c)*w<(paste?.011:0)) continue
    depth=z
    hit={damage:0,paste:!!paste}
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

function basqueGel(mesh,onTear=()=>{}){
  const pads=new Set()
  let lastFold=-1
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
      const q=1-(dx*dx+(dz-forward)**2)/.165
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
    const sink=ease(.093),creep=ease(.26)
    for(const c of mesh.columns){
      if(c.ooze===1)continue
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
      const unsupported=Math.max(0,Math.max(across,along)-c.damage)
      const target=Math.max(lip,c.dent,Math.min(1,c.damage+unsupported*Math.min(1,c.damage*5.5)))
      if(target===c.ooze)continue
      c.dent+=(target-c.dent)*sink
      c.ooze+=(c.dent-c.ooze)*creep
      if(target-c.ooze<.0005)c.dent=c.ooze=target
      else moving=true
    }
    for(const v of mesh.nodes){
      let pressure=0,crease=0,side=0,front=0,x=0,z=0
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
        }
        x+=pull*(p.dx-.14*p.u*(1-p.h))
        z+=pull*p.dz
        const out=p.soft*(1-.42*p.u*v.u)
        side+=out*(.53*p.flow+.47*p.spread)*Math.min(1,near*4.3)
        front+=out*p.spread*near*(1-v.t)
      }
      const c=v.col,d=c.dent
      const lobes=1+.57*c.seam
      const filling=lobes*v.soft*(1-v.h**2)*(.54+.56*Math.sin(Math.PI*v.h))
      const released=Math.max(0,c.ooze-.08*v.t)
      const tuck=1-Math.min(1,d*d*1.55)
      const ooze=Math.min(1,4*released)*(1-v.t)**3
      const bulge=filling*Math.tanh(1.18*side+.37*front+4.4*released*(1-v.t)**2)*tuck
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
        v.X-=v.u*(.078*d*d+.21*lean)
        // Soften only worked ridges which stand above both neighbours.
        const ridge=Math.max(0,Math.min(c.prev.dent,c.next.dent)-d)
        const thin=Math.max(0,Math.abs(v.u)*5-4)*Math.min(1,d*8)
        v.Y*=1-.46*lean-.32*thin*ridge
        v.Z+=.105*ooze*(1-v.h)*tuck
        v.Z+=.14*spread*(.6-v.t)+.115*d*v.h*(c.prev.dent-c.next.dent)+.4*c.dragZ*fold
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
if(typeof module!=='undefined') module.exports={basqueGel,basquePick}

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
  const pads=new Set(), particles=[], grid=new Map()
  const stride=1000000
  const key=(i,j)=>j*stride+i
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
      c,x:c.x,z:c.z,capacity,mass:0,packed:0,print:0,offsetX:0,offsetZ:0,vx:0,vz:0,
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
      g.depth=grid.get(key(Math.round(x/cell),Math.round(z/cell)))?.y||0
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
  function cellAt(i,j){
    const k=key(i,j)
    let v=grid.get(k)
    if(!v){
      v={x:i*cell,z:j*cell,y:0,driftX:0,driftZ:0,roll:0,flake:0,crumb:0,packed:0,print:0,tip:0,index:-1,nx:0,nz:0,soft:1,u:0,h:1,t:0,
        broken:0,grain:0}
      grid.set(k,v)
    }
    return v
  }
  function spread(){
    grid.clear()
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
      const cx=Math.round(p.x/cell),cz=Math.round(p.z/cell)
      for(let j=cz-reachZ;j<=cz+reachZ;j++){
        const dz=j*cell-p.z
        for(let i=cx-reachX;i<=cx+reachX;i++){
          const dx=i*cell-p.x
          const x=dx*ax+dz*az,z=dz*ax-dx*az
          const q=1-x*x*along-z*z*across
          if(q<=-.68 || (lastPlate===1 && (i*i+j*j)*cell*cell>1.04**2))continue
          const v=cellAt(i,j)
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
          const lip=z/width+.52*x*x-.049*p.crumb
          const high=Math.max(0,1-146*(lip-.042)**2)
          const trough=Math.max(0,1-216*(lip+.052)**2)
          v.roll+=h*p.fold*(high*high-.78*trough*trough)
          v.flake+=h*p.flake*Math.max(0,.24+.89*q)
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
  const shoulders=[6,-6,6*stride,-6*stride,4*stride+4,4*stride-4,-4*stride+4,-4*stride-4]
  // Small torn facets in material coordinates. Interpolate across cells so
  // the relief can travel through a pull without popping on the fixed grid.
  function facets(x,z){
    const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j)
    const a=grain(i,j)*(1-u)+grain(i+1,j)*u
    const b=grain(i,j+1)*(1-u)+grain(i+1,j+1)*u
    return a+(b-a)*v
  }
  function relaxSurface(){
    // Spread tall concentrations over their shoulders, preserving total volume.
    let integrated=0
    for(const v of grid.values()){
      v.t=v.flake/v.y
      v.driftX/=v.y
      v.driftZ/=v.y
      v.roll/=v.y
      // Ridges belong to the captured crumbs so they move with a fold.
      v.packed/=v.y
      v.print/=v.y
      v.broken/=v.y
      const ridge=v.crumb/v.y
      v.y=v.y/(.435+v.y)*(1+.154*ridge+.52*v.roll+.184*v.tip*(1-.68*v.packed))
      let load=0
      for(const pad of pads){
        const dx=(v.x-pad.x-pad.pullX)/.181
        const dz=(v.z-pad.z-pad.pullZ)/.215+.21*dx
        load=Math.max(load,pad.load*Math.max(0,1-dx*dx-dz*dz)**2)
      }
      // Push the height lost in a groove onto the surrounding shoulders.
      const pressed=v.y*(1-(1-.41*v.packed)*(1-.61*load)*(1-v.print))
      v.y-=pressed
      v.shoulder=pressed*.125
      v.grain=v.broken*(1-.79*clamp(v.print+.34*v.packed+.8*load))
    }
    for(const [k,v] of grid){
      const support=Math.min(1,v.y/.18)
      let raised=0
      for(const offset of shoulders)raised+=grid.get(k+offset)?.shoulder||0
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
    for(const v of grid.values()){
      v.y*=volume/integrated
      const x=v.x+.74*v.driftX,z=v.z+.74*v.driftZ
      const lump=facets(8*x-3*z,8*z+3*x)-.5
      const chip=facets(16*x+6*z,16*z-6*x)-.5
      const relief=.084*lump+.042*chip+.072*(v.tip-.19)
      v.Y=v.y+v.grain*relief*Math.min(1,v.y/.097)
      exposed+=v.Y*cell*cell
    }
    for(const v of grid.values())v.Y*=volume/exposed
    const height=k=>grid.get(k)?.Y||0
    for(const [k,v] of grid){
      v.nx=(height(k-1)-height(k+1))/(2*cell)
      v.nz=(height(k-stride)-height(k+stride))/(2*cell)
      // Occlusion along the troughs between neighbouring folds.
      let shade=0
      for(const d of shoulders)shade+=Math.max(0,Math.min(.135,height(k+d)-v.Y))
      v.shade=shade
    }
  }
  function surface(){
    const nodes=[],indices=[]
    for(const v of grid.values()){
      if(v.y<.00004) continue
      v.index=nodes.length
      nodes.push(v)
    }
    for(const [k,v] of grid){
      const a=v.index,b=grid.get(k+1)?.index,c=grid.get(k+stride)?.index,d=grid.get(k+stride+1)?.index
      if(a>=0 && b>=0 && c>=0) indices.push(a,b,c)
      if(b>=0 && c>=0 && d>=0) indices.push(b,d,c)
    }
    mesh.nodes=nodes
    mesh.indices=new Uint32Array(indices)
    mesh.paste=true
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
      const resistance=1-.31*plate
      const dx=(pad.dx||0)*resistance,dz=(pad.dz||0)*resistance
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
      pad.tear=Math.max(pad.tear,smooth((length-limit-.52*plate)/.69))
      const travel=Math.hypot(dx,dz)
      const work=.70*Math.max(0,pad.load-before)+.95*pressure*travel
      const press=Math.max(0,pad.load-before)*Math.max(0,1-length*3)
      for(const g of pad.grips){
        // Grip can carry a whole lump, but compression stops at the pad.
        const footprint=Math.max(0,1-(g.x/.225)**2-((g.z+.18*g.x)/.264)**2)**2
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
    const height=i=>grid.get(i)?.y||0
    for(const p of particles){
      if(!p.mass)continue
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
    return settle>0
  }
  return {step,press,particles,get volume(){return volume}}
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
  const gap=Math.min(4,Math.floor(count/2))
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
  let ctx,output,quiet=false,ceramic=true,nextRub=0,nextTear=0
  const streamed=typeof FOLEY_TAKES==='function'?FOLEY_TAKES({}):null
  const picks={}, buffers=new Map(), voices=new Set()
  // Muting and changing the number of voices must not change the next slice.
  let seed=Math.floor(Math.random()*4294967296)
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  let slimeSeed=seed^0xa47d3125
  const slimeRandom=()=>((slimeSeed=(Math.imul(slimeSeed,1664525)+1013904223)>>>0)/4294967296)
  function unlock(){
    const Audio=window.AudioContext||window.webkitAudioContext
    if(quiet || !Audio) return
    if(!ctx){
      try{ctx=new Audio({latencyHint:'interactive'})}catch{return}
      output=ctx.createGain()
      output.gain.value=1.68
      output.connect(ctx.destination)
    }
    LabPlayer.resumeAudio(ctx)
    return {context:ctx,input:output}
  }
  function decode(key,i){
    const pcm=new Int16Array(Uint8Array.from(atob(FOLEY_TAKES[key][i]),c=>c.charCodeAt(0)).buffer)
    const channels=key.startsWith('slime')?2:1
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
  // A separate gain follows the finger without cancelling the short sample
  // envelope. Pressure changes only affect this contact's voices.
  const weight=pad=>pad?.force??.5
  const levelFor=pad=>.23+1.32*weight(pad)
  const toneFor=(pad,hz)=>hz*(.76+.48*weight(pad))
  function play(key,level,x,rate,cutoff,tail,pad){
    if(!ctx || quiet || level<.015) return
    // Preserve the soft attack and sticky release already in the stereo takes.
    const slime=key.startsWith('slime')
    const draw=slime?slimeRandom:random
    const i=picks[key]()
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    const filter=ctx.createBiquadFilter(),pan=ctx.createStereoPanner()
    source.buffer=streamed?streamed[key][i].buffer:buffers.get(key+i)
    const now=ctx.currentTime
    const glide=key==='slimeGlide'
    const speed=rate*(slime && !glide ? .98+.04*draw() : .93+.14*draw())
    const duration=tail==null?source.buffer.duration/speed:Math.min(source.buffer.duration/speed,tail*(.9+.2*random()))
    source.playbackRate.value=speed
    const strength=ctx.createGain()
    strength.gain.value=pad?levelFor(pad):1
    filter.frequency.value=toneFor(pad,cutoff)
    filter.Q.value=-1
    pan.pan.value=.25*Math.max(-1,Math.min(1,x))
    const attack=glide || key==='settle' ? .062 : slime || key==='grain' ? .004 : .012
    const decay=glide ? duration*.59 : slime ? duration-.035 : duration*.53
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
  function sticky(p,key,level,x,rate=1){
    const paired=[...voices].some(v=>v.pad && v.pad!==p && v.pad.held)
    const size=fullness(p)
    const cutoff=key==='slimeGlide'?1420+460*size:8500+1400*size
    play(key,level*(paired ? .72 : 1)*(.58+.42*size),x,rate,cutoff,null,p)
  }
  // Start once as the pad sinks. A steady hold settles to silence without a
  // loop. Pushing harder can renew it after the previous compression ends.
  function settle(p){
    if([...voices].some(v=>v.pad===p && v.key==='settle'))return
    const snow=packed(p)
    play('settle',.72+.12*snow,0,.94-.15*p.soft-.05*snow,6500-1600*p.soft-1900*snow,null,p)
  }
  function stop(onlyKey,contact,fade=.012){
    for(const {source,gain,key,pad} of voices){
      if(contact && pad!==contact)continue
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
    tear(p,fresh){
      if(!ctx || quiet || p.stroke>.073 || fresh<3 || ctx.currentTime<nextTear) return
      nextTear=ctx.currentTime+.18
      const force=Math.min(1,fresh/50)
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
        if(p.paste)return sticky(p,'slimeFold',.56,x)
        play(packed(p)>.42?'compact':'crease',.42,x,.87,4900,.25,p)
        settle(p)
      }
    },
    press(p,x){
      p.lightest=weight(p)
      p.lastPress=ctx?.currentTime||0
      p.stroke=0
      p.nextRub=0
      if(p.paste){
        const press=fullness(p)<.78 && weight(p)<.84?'slimeFold':'slimePress'
        return sticky(p,weight(p)>.5?press:'slimeTap',.70,x)
      }
      const snow=packed(p)
      const edge=1-p.soft
      play('crinkle',.72*(1-snow),x,.86+.14*p.soft,7400,.31,p)
      play('crease',(.38+.21*edge)*(1-snow),x,.94,7800,.21,p)
      play('snow',.18+.45*snow+.15*edge,0,.80+.14*edge,3900,.34,p)
      play('compact',.37*snow,x,.84,4600,.27,p)
    },
    flow(p){
      if(p.paste || p.stroke>.073)return
      const snow=packed(p)
      settle(p)
      play('compact',.17+.26*snow+.12*(1-p.soft),0,.72+.16*random(),3700,.32,p)
    },
    rub(p,x,speed){
      if(!ctx || quiet || (!p&&!ceramic)) return
      if(p){
        if(ctx.currentTime<p.nextRub)return
        // Crossfade out of the landing once. Long travel should not retrigger
        // the crackle of the skin or switch to a peeling sound.
        if(!p.nextRub)stop(null,p)
        p.nextRub=ctx.currentTime+.225+.065*slimeRandom()-.05*speed
        const softness=p.paste?1:.48+.52*packed(p)
        return sticky(p,'slimeGlide',(.24+.15*speed)*softness,x,.84+.11*speed)
      }
      if(ctx.currentTime<nextRub)return
      nextRub=ctx.currentTime+.126+.073*random()-.023*speed
      play('grain',.13,x,.67,1120,.24)
    },
    release(p,x){
      // Let single taps finish. Only damp this finger's moving layers.
      if(p.stroke>.073){
        stop(null,p)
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
    cancel(){stop()},
    dispose(){stop();ctx?.close();buffers.clear()}
  }
}

;
LabPlayer.register('basque',({canvas,tip,onBurst})=>{
  const budget=LabPlayer.renderBudget()
  const renderer=basqueRenderer(canvas),sound=basqueAudio(),contacts=new Map()
  const view={plate:1,size:1,x:0,y:0}
  let anchor,mesh,gel,paste,frame,previous,travel,goal
  function hint(){
    if(paste?.volume>.025) tip(goal?'沿盘边推揉芝士泥 · 撤盘让软心摊开':'慢拉出厚带 · 折回来揉，拉远可分团')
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
    if(before<=.025&&paste.volume>.025)hint()
    for(const f of contacts.values()){
      if(f.pad && !f.sounded && f.pad.flow>.39){
        sound.flow(f.pad,f.x)
        f.sounded=true
      }
    }
    if(!moving&&view.plate===goal&&budget.rest())resizeBuffer()
    renderer.paint(mesh,view)
    frame=moving||view.plate!==goal?requestAnimationFrame(tick):0
  }
  function cancel(){
    for(const f of contacts.values()) if(f.pad) Object.assign(f.pad,{held:false,cancelled:true})
    anchor=null
    contacts.clear()
    sound.cancel()
    wake()
  }
  function reset(){
    cancel()
    Object.assign(view,{x:0,y:0,yaw:-.79,tilt:.62,plate:goal,seed:Math.random()*8})
    mesh=basqueModel(view.seed)
    paste=basquePaste(mesh)
    let intact=true
    gel=basqueGel(mesh,(pad,fresh)=>{
      sound.tear(pad,fresh)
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
  function setForce(f,force){
    if(Math.abs(f.pad.force-force)<.004)return
    f.pad.force=force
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
    if(pad){pad.pan=x;sound.press(pad,x)}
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
        setForce(f,pressure)
        wake()
      }else if(!f.measured){
        const now=performance.now()
        f.speed=Math.min(1,dist*235/Math.max(5,now-f.lastMove))
        f.lastMove=now
        setForce(f,Math.max(f.pad.force,.42+.43*f.speed))
      }
    }
    if(!dist) return
    f.x=x; f.y=y
    if(f.pad)f.pad.stroke+=dist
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
      view.x+=dx*travel/count
      view.y+=dy*travel/count
      const c=Math.cos(view.yaw),s=Math.sin(view.yaw)
      const local=1-travel/count*.8
      const pad=f.pad
      pad.pan=x
      pad.dx+=local*(dx*c+dy*s/Math.sin(view.tilt))
      pad.dz+=local*(dx*s-dy*c/Math.sin(view.tilt))
      gel.drag(pad,Math.min(.46,dist))
      const hit=basquePick(mesh,x,y)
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
      f.pad.held=false
      sound.release(f.pad,f.x)
    }
    contacts.delete(id)
    wake()
  }
  return {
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
