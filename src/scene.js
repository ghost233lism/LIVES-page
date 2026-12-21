import * as T from 'three'
import {groupParts} from './props.js'
import {makePasses} from './passes.js'
import {makeLift} from './lift.js'

const {clamp, lerp}=T.MathUtils
const v=(...args)=>new T.Vector3(...args)
const entry={yaw:.465,pitch:.249,zoom:1}
const center=v(.035,.98,.006)
const up=v(0,0,1)
async function load(path) {
  const res=await fetch('./media/scene/'+path)
  if(!res.ok)throw new Error(path+' '+res.status)
  return path.endsWith('json')?res.json():res.arrayBuffer()
}

// All object positions are in the original Blender frame (+Z up). Only the
// two oversized pavement meshes are trimmed, just as in the paper teaser.
function finish(m) {
  const n=m.name
  if(m.kind==='actor')return n.includes('person_1')?[0xffb046,.38]:[0x8bd8e9,.34]
  if(m.kind==='bag')return [0xfff7ce,.2]
  if(m.kind==='cart')return n.endsWith('.001')?[0xeb7625,.42]:[0xffba5c,.38,.26]
  if(/inferred_street/.test(n))return [0x383c41,.54,.15]
  if(/sidewalk|floor|paving/.test(n))return [0x888786,.54,.08]
  if(/_light/.test(n))return [0xffdb84,.3,.3,0xffb055]
  if(/glass_door|display_window|recess|vending_machine/.test(n))return [0x485764,.36,.19]
  if(/awning/.test(n))return [0xe4924c,.46,.12]
  if(/canopy/.test(n))return [0x608583,.44,.08]
  if(/hanging_coat|entry_mat/.test(n))return [0x725346,.62]
  if(/chalkboard_sign|banner|door_price_notice_0/.test(n))return [0x505960,.45]
  if(/_arrangement|potted_plant/.test(n))return [0xb7af86,.66]
  if(/interior|course|display_rack|pavement|menu|paper|shelf_unit|notice|stock/.test(n))return [0xd7c9b1,.6,.1]
  return [0xbbb7af,.48,.08]
}

function buildMeshes(data,bin,ao) {
  const meshes=[],animated=[]
  let cursor=0
  for (const m of data.meshes){
    const geo=new T.BufferGeometry()
    const xyz=new Float32Array(bin,m.pos,m.count*3)
    const colors=new Uint8Array(xyz.length)
    const trim=/inferred_street|sidewalk_floor/.test(m.name)
    for(let i=0;i<xyz.length;i+=3){
      if(trim){
        xyz[i]=clamp(xyz[i],-.515,.571)
        xyz[i+1]=clamp(xyz[i+1],.558,1.2)
      }
      const light=ao[cursor++]/255
      colors.fill(Math.round(255*(.16+.84*light*light)),i,i+3)
    }
    geo.setAttribute('position',new T.BufferAttribute(xyz,3))
    geo.setAttribute('color',new T.BufferAttribute(colors,3,true))
    geo.setIndex(new T.BufferAttribute(new Uint16Array(bin,m.idx,m.indices),1))
    geo.computeVertexNormals()
    const [color,roughness,metalness=0,emissive=0]=finish(m)
    const material=new T.MeshStandardMaterial({color,roughness,metalness,emissive,vertexColors:true,side:T.DoubleSide})
    const mesh=new T.Mesh(geo,material)
    mesh.name=m.name
    mesh.castShadow=!m.name.includes('arrangement')
    mesh.receiveShadow=true
    if(m.motion){
      mesh.frustumCulled=false
      geo.attributes.position.setUsage(T.DynamicDrawUsage)
      geo.attributes.normal.setUsage(T.DynamicDrawUsage)
      animated.push({mesh,xyz,info:m.motion})
    }
    meshes.push(mesh)
  }
  return {meshes,animated}
}

function lightSet(scene,renderer,coarse) {
  const sky=new T.HemisphereLight(0xf0f3ff,0x929aaa,.97)
  sky.position.set(0,0,1)
  scene.add(sky)
  function key(color,intensity,position) {
    const light=new T.DirectionalLight(color,intensity)
    light.position.copy(position).add(center)
    light.target.position.copy(center)
    scene.add(light,light.target)
    return light
  }
  const sun=key(0xffdeb2,3.37,v(-1.18,-1.25,1.65))
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(coarse?1024:2048)
  Object.assign(sun.shadow.camera,{left:-.8,right:.8,bottom:-.8,top:.8,near:.2,far:4.5})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.00075
  sun.shadow.bias=-.00014
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  key(0x9ec6ff,1.45,v(1.8,-.2,.32))
  key(0xffb15b,4.52,v(.45,1,.65))
  const spot=new T.PointLight(0xffd99e,.073,.5)
  spot.position.set(.02,.799,.117)
  scene.add(spot)
}

// A transparent studio floor and engraved orbit scale sit outside the reconstruction.
function makeStage(scene){
  const group=new T.Group()
  scene.add(group)
  const base=(w,d,h,x,y,z,c,metal)=>{
    const b=new T.Mesh(new T.BoxGeometry(w,d,h),new T.MeshStandardMaterial({color:c,roughness:.46,metalness:metal}))
    b.receiveShadow=true
    b.position.set(x,y,z)
    group.add(b)
  }
  base(1.079,.608,.047,.028,.865,-.1935,0x3a3836,.27)
  base(1.091,.62,.01,.028,.865,-.223,0x242323,.24)
  base(1.089,.619,.004,.028,.865,-.23,0xe4a45d,.14)
  base(1.086,.617,.009,.028,.865,-.236,0x29231f,.1)
  const floor=new T.Mesh(new T.PlaneGeometry(6,6),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;
    void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
    float grid(vec2 a) {
      vec2 b=abs(fract(a-.5)-.5)/max(fwidth(a),vec2(.00001));
      return 1.-min(1.,min(b.x,b.y));
    }
    void main(){
      float r=length(p);
      float fade=1.-smoothstep(.6,1.35,r);
      vec2 st=abs(p)-vec2(.535,.30);
      float shade=exp(-14.*length(max(st,0.)));
      float g=grid(p*10.);
      float a=(.028+.14*g)*fade*(1.-shade);
      vec3 col=mix(vec3(.68,.64,.59),vec3(.008,.009,.012),shade);
      gl_FragColor=vec4(col,a+.93*shade);
    }`
  }))
  floor.position.set(.028,.865,-.244)
  floor.renderOrder=-1
  group.add(floor)
  function stroke(points,opacity,segments=false){
    const line=new (segments?T.LineSegments:T.Line)(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0xfec17e,transparent:true,opacity,depthWrite:false}))
    group.add(line)
  }
  const pt=(t,r)=>v(.028+Math.cos(t)*r,.87+Math.sin(t)*r,-.241)
  const ticks=[]
  for(let i=0;i<240;i++)ticks.push(pt(i*Math.PI/120,.706),pt(i*Math.PI/120,i%10===0?.734:.716))
  stroke(ticks,.49,true)
  stroke(Array.from({length:241},(_,i)=>pt(i*Math.PI/120,.691)),.38)
  stroke(Array.from({length:96},(_,i)=>pt(-2.21+i*.008,.691)),.92)
  return group
}

export async function createScene(canvas,tag,invalidate,onFailure,pins){
  const context=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'})
  if(!context)throw new Error('WebGL2 unavailable')
  canvas.addEventListener('webglcontextlost',onFailure,{once:true})
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.0
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(30,1,.005,100)
  camera.up.copy(up)
  const [data,bin,ao]=await Promise.all([load('scene.json'),load('scene.bin'),load('ao.bin')])
  const {meshes,animated}=buildMeshes(data,bin,new Uint8Array(ao))
  const coarse=matchMedia('(pointer:coarse)').matches
  const lift=makeLift(scene,meshes,coarse)
  const props=groupParts(scene,meshes,pins,tag,renderer,invalidate)
  lightSet(scene,renderer,coarse)
  const stage=makeStage(scene)
  const passes=makePasses(renderer,scene,camera,stage,meshes,props.guides,invalidate)
  const state={...entry,spread:0}
  let frame=data.hero,hasMotion=false,sx=0,sy=0,w=0,h=0,zoomQuality=1
  const ray=new T.Raycaster()
  const toRay=(x,y)=>{
    const bounds=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((x-bounds.left)/w*2-1,1-(y-bounds.top)/h*2),camera)
    return ray.ray
  }
  const motionRequest=load('motion.bin').then(buffer=>{
    for(const a of animated){
      a.q=new Uint16Array(buffer,a.info.offset,a.xyz.length*data.frames)
    }
    hasMotion=true
    frame=-1
    invalidate()
  }).catch(onFailure)
  const rotation=new T.Quaternion(),projection=new T.Matrix4(),original=new T.Matrix4()
  const world=v(),scale=v(),newPos=v()
  function resize(){
    w=canvas.clientWidth
    h=canvas.clientHeight
    // Keep the wire sweep and the model sharp after the UHD video fades.
    // Bound the MSAA framebuffer on phones and very large desktop displays.
    const budget=coarse?3700000:3840*2160
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,coarse?2.5:2,Math.sqrt(budget/(w*h)))*zoomQuality)
    renderer.setSize(w,h,false)
  }
  resize()
  function setFrame(f){
    if(f===frame)return
    frame=f
    if(!hasMotion)return
    for(const {mesh,xyz,q,info} of animated){
      mesh.userData.inFrame=!!info.visible[f]
      if(!mesh.userData.inFrame)continue
      const {min,scale}=info,offset=f*xyz.length
      for(let i=0;i<xyz.length;i+=3){
        xyz[i]=min[0]+q[offset+i]*scale[0]
        xyz[i+1]=min[1]+q[offset+i+1]*scale[1]
        xyz[i+2]=min[2]+q[offset+i+2]*scale[2]
      }
      mesh.geometry.attributes.position.needsUpdate=true
      mesh.geometry.computeVertexNormals()
      mesh.geometry.computeBoundingSphere()
    }
    renderer.shadowMap.needsUpdate=true
  }

  function draw(f,amount=1,expanded=false,t=-1){
    f=hasMotion?clamp(Math.round(f),0,data.frames-1):data.hero
    setFrame(f)
    const {spread}=state
    props.update(data.cartOffsets[f],spread)
    stage.position.z=-.073*spread
    const narrow=w<=780 && h/w>1.04
    const aspect=w/h,dist=2.65/state.zoom
    const arc=Math.sin(Math.PI*amount)
    const pitch=state.pitch+.14*spread+.125*arc, yaw=state.yaw+.45*arc
    newPos.set(Math.sin(yaw)*Math.cos(pitch),-Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)).multiplyScalar(dist).add(center)
    camera.position.copy(newPos)
    camera.lookAt(center)
    const orig=data.cameras[f]
    original.fromArray(orig.world).decompose(world,rotation,scale)
    // Orbit around a moving focus point. Interpolating camera positions
    // directly would steer the performers out of frame during the pullback.
    camera.quaternion.slerp(rotation,1-amount)
    newPos.set(0,0,-.88).applyQuaternion(rotation).add(world).lerp(center,amount)
    camera.position.set(0,0,lerp(.88,dist,amount)).applyQuaternion(camera.quaternion).add(newPos)
    const stageW=expanded?Math.max(1.55,aspect*1.08):narrow?Math.max(1.52,aspect*2.34):Math.max(2.26,aspect*1.29)
    // Reserve the two rows of controls on short screens.
    const breathingRoom=expanded?1:narrow?1+clamp((790-h)/120,0,1)*.115:1+clamp((790-h)/370,0,1)*.235
    const focal=5.3/(stageW*breathingRoom*(1+.30*spread))
    sx=expanded?.5:narrow?.53:.688
    sy=expanded?.47:narrow?.486:.45
    projection.fromArray(orig.projection)
    const p=projection.elements,fit=Math.min(1,aspect*9/16)
    // Match the exact object-fit:cover crop used for the opening photograph.
    p[0]=lerp(p[0]/fit,focal,amount)
    p[5]=lerp(p[5]*Math.max(1,aspect*9/16),focal*aspect,amount)
    p[8]=lerp(p[8]/fit,1-2*sx,amount)
    p[9]=lerp(p[9]*Math.max(1,aspect*9/16),2*sy-1,amount)
    camera.projectionMatrix.copy(projection)
    camera.projectionMatrixInverse.copy(projection).invert()
    stage.visible=amount>.08
    for(const base of stage.children)if(base.geometry.type==='BoxGeometry')base.visible=props.layers.floor.visible
    lift(t,renderer.getPixelRatio())
    passes.render(w,h,dist,yaw,pitch,spread)
    props.project(camera,w,h,narrow)
  }
  // Render the handoff mesh once, aligned with the source camera. A moving
  // mask reveals this layer during the wipe; it is never used for orbiting.
  function wirePass(layer){
    if(!w||!h||!layer.getContext('2d'))return
    const depth=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})
    const wire=new T.MeshBasicMaterial({color:0xffce83,wireframe:true,transparent:true,opacity:.78,toneMapped:false})
    scene.overrideMaterial=depth
    renderer.render(scene,camera)
    scene.overrideMaterial=wire
    renderer.autoClear=false
    renderer.render(scene,camera)
    layer.width=canvas.width
    layer.height=canvas.height
    layer.getContext('2d').drawImage(canvas,0,0)
    scene.overrideMaterial=null
    renderer.autoClear=true
    renderer.render(scene,camera)
    wire.dispose()
    depth.dispose()
  }
  function hit(x,y){toRay(x,y);return props.hit(ray)}
  function dragFrom(id){
    const part=props.parts[id],rect=canvas.getBoundingClientRect()
    return props.dragFrom(id,rect.left+part.x,rect.top+part.y,toRay,h)
  }
  return {
    state,props,passes,save:()=>passes.save(frame),dragFrom,hit,resize,draw,wirePass,motionRequest,
    get ready(){return hasMotion},
    reset(){Object.assign(state,entry,{spread:0});props.reset()},
    rotate(dx,dy){state.yaw=clamp(state.yaw+dx,-1.19,1.19);state.pitch=clamp(state.pitch+dy,.05,.82);invalidate()},
    separate(value){state.spread=value;invalidate()},
    zoom(n){state.zoom=clamp(n,.72,2.05);invalidate()},
    throttle(){if(zoomQuality> .7){zoomQuality=.68;resize();invalidate()}}
  }
}
