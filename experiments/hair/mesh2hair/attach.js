// Browser adapter for the non-indexed mesh built by reconstruction/gnm.
// Caller supplies Three.js and the upstream conversion function, not a prebuilt bundle.
export function attach({ THREE, convertMeshToHair, mesh, head, skin, renderer, method="macroLocks" }) {
const P=mesh.positions, parts=mesh.part, geo=head.geometry, mats=head.material
const uv=geo.getAttribute("uv").array, names=Object.keys(mesh.morphs)
// The R4 hull is already expanded for the silhouette. Only use it to create a groom.
// Weld triangle corners for shading; do not touch the rig, base positions or UVs.
const index=[],mask=[], canvas=document.createElement('canvas'),sw=skin.image.width,sh=skin.image.height
canvas.width=sw;canvas.height=sh
const ctx=canvas.getContext('2d')
ctx.drawImage(skin.image,0,0)
const pixels=ctx.getImageData(0,0,sw,sh).data
function isHair(j){
 const x=Math.abs(P[3*j]),y=P[3*j+1],z=P[3*j+2]
 const offset=4*(Math.min(sh-1,Math.max(0,Math.floor((1-uv[2*j+1])*sh)))*sw+Math.min(sw-1,Math.floor(uv[2*j]*sw)))
 const r=pixels[offset],g=pixels[offset+1],b=pixels[offset+2]
 if(y<.027||y<.064&&z>-.024&&x<.062)return false
 if(y>.123||y>.059&&z<-.06)return true
 if(z<-.035&&y>.038)return true
 return r<95&&g<82&&b<88&&(y>.078||x>.060&&y>.035)
}
for(let j=0;j<mesh.tile.length;j+=3){
 if(mesh.tile[j]!==1001||parts[j]!==0)continue
 index.push(j,j+1,j+2)
 mask.push(+isHair(j)+ +isHair(j+1)+ +isHair(j+2)>=2?1:0)
}
const proxy=new THREE.BufferGeometry()
proxy.setAttribute('position',new THREE.Float32BufferAttribute(index.flatMap(i=>P.slice(i*3,i*3+3)),3))
proxy.setAttribute('uv',new THREE.Float32BufferAttribute(index.flatMap(i=>[uv[i*2],uv[i*2+1]]),2))
proxy.computeVertexNormals()
const temp=new THREE.Mesh(proxy,new THREE.MeshBasicMaterial({map:skin}))
if (!mask.includes(1)) throw Error("No scalp triangles selected; recalibrate the mask")
const {surface,strands,hairGeometry,timings}=convertMeshToHair(temp,{
 segmentation:{useChromaKey:false,manualTriangleOverrides:Int8Array.from(mask),characterArchetype:'female',hairstyleType:'shortMedium',facialHairMode:'none',enableScalpHair:'on',enableBeard:'off',enableMustache:'off',enableStubble:'off',enableEyebrows:'off'},
 trace:{generationMethod:method,strandCount:17500,strandLength:.21,segments:20,seed:7301,lockRootLift:.14,lockInternalDisarray:.15,tipFlyaways:.035,curlAmount:.08,rootShingling:.75,clumping:.7,silhouetteLock:.93},
 geometry:{geometryType:'ribbons',strandWidth:.00165}
},'short-groom')
const scale=surface.normalizationScale,shift=surface.normalizationOffset
const hair=new THREE.Mesh(hairGeometry,new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide}))
hair.scale.setScalar(1/scale);hair.position.fromArray(shift).multiplyScalar(-1)
head.add(hair)
const cloud=strands.positions
const min=[1,1,1],max=[-1,-1,-1]
for(let i=0;i<cloud.length;i++){
 const j=i%3,x=cloud[i]/scale-shift[j]
 if(!Number.isFinite(x))throw Error('invalid strand point')
 min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x)
}
const measure={curves:strands.strandCount,steps:strands.pointsPerStrand,mask:mask.filter(Boolean).length,scale,shift,min,max,timings,triangles:hairGeometry.index?.count/3}
const invariant=()=>{
 const check=(att,src)=>{
 if(att.array.length!==src.length||att.array.some((x,i)=>!Number.isFinite(x)||x!==Math.fround(src[i])))throw Error('GNM attribute changed')
 }
 check(geo.getAttribute('position'),P)
 names.forEach((key,i)=>check(geo.morphAttributes.position[i],mesh.morphs[key]))
}
invariant()
const baseMats=mats.slice()
const newMats=baseMats.slice()

// Smooth normals by physical vertex, ignoring seams between texture islands.
geo.computeVertexNormals()
const N=geo.getAttribute('normal'),acc=new Map(),keys=[]
for(let i=0;i<parts.length;i++){
 const k=mesh.tile[i]+':'+P.slice(3*i,3*i+3).map(v=>Math.round(v*100000)).join('/')
 keys.push(k)
 if(!acc.has(k))acc.set(k,new THREE.Vector3())
 acc.get(k).add(new THREE.Vector3().fromBufferAttribute(N,i))
}
for(let i=0;i<parts.length;i++){const n=acc.get(keys[i]).normalize();N.setXYZ(i,n.x,n.y,n.z)}
// Bend tips back toward the scalp; smooth sampled tracking noise along each guide.
const attr=hairGeometry.getAttribute('position'),pts=strands.pointsPerStrand
if(attr.count!==2*pts*strands.strandCount)throw Error('unexpected ribbon layout')
for(let s=0;s<strands.strandCount;s++)for(let j=1;j<pts-1;j++){
 const i=3*(s*pts+j)
 for(let k=0;k<3;k++){
  const h=i+k
  const delta=(cloud[h-3]+cloud[h+3]-2*cloud[h])*.28
  for(const band of [0,1])attr.array[(s*pts+j)*6+band*3+k]+=delta
 }
}
const hairLight=new THREE.ShaderMaterial({
 side:THREE.DoubleSide,transparent:true,depthWrite:true,forceSinglePass:true,
 vertexShader:`
 attribute vec3 aTangent,aStrandMeta;
 varying vec3 hn,ht;
 varying vec3 data;
 void main(){
   float seed=fract(aStrandMeta.x*71.127);
   vec3 radial=normalize((position/scaleNUM-vec3(SHIFT)-vec3(0.,.052,-.044))*vec3(1.,.89,1.));
   float phase=uv.y;
   float arc=sin(phase*2.52);
   float top=smoothstep(.25,.95,radial.y);
   float lift=arc*(.0028+.0038*seed+top*.002)+.003*pow(seed,24.)*phase;
   vec3 p=position+scaleNUM*radial*lift;
   hn=normalMatrix*radial; ht=mat3(modelViewMatrix)*aTangent;
   data=vec3(uv.y,seed,radial.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`.replaceAll('scaleNUM',scale.toFixed(7)).replace('SHIFT',Array.from(shift,x=>x.toFixed(8)).join(',')),
 fragmentShader:`
 varying vec3 hn,ht;
 varying vec3 data;
 void main(){
  vec3 n=normalize(hn),t=normalize(ht);
  float s=data.y;
  vec3 key=normalize(vec3(-.72,.8,.58)), edge=normalize(vec3(.8,.45,-.58));
  float k=clamp(dot(n,key),0.,1.);
  float rim=max(dot(n,edge),0.);
  float h=dot(t,normalize(key+vec3(0.,0.,1.)))+.17*(s-.5);
  float fiber=exp(-h*h*15.);
  float base=(.48+1.25*s*s)*(.4+.6*smoothstep(0.,.65,data.x));
  vec3 color=vec3(.0078,.0048,.0044)*base*(.55+1.5*k);
  color+=vec3(.056,.055,.061)*fiber*k*k*(.28+1.5*s);
  color+=vec3(.088,.063,.050)*rim*rim*(.25+1.4*s);
  color+=vec3(.014,.014,.017)*fiber*max(n.z,0.)*(.25+.75*s);
  float nearEdge=max(smoothstep(.64,.83,data.z),.4);
  gl_FragColor=vec4(color,1.-nearEdge*(.86-.75*smoothstep(.01,.27,data.x)*smoothstep(0.,.17,1.-data.x)));
  #include <colorspace_fragment>
 }`
})
hair.material=hairLight
hair.frustumCulled=false
function illuminate(i){
 const mat=baseMats[i].clone(),eye=i===1||i===2
 mat.customProgramCacheKey=()=> 'relight'+i
 mat.onBeforeCompile=(s)=>{
  if(i===0)baseMats[i].onBeforeCompile(s,renderer)
  s.vertexShader='varying vec3 vn,eyePos,restPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
  #include <project_vertex>
  restPos=position;vn=normalMatrix*normal;
  eyePos=-mvPosition.xyz;`)
  s.fragmentShader='varying vec3 vn,eyePos,restPos;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 n=normalize(vn),V=normalize(eyePos);
   vec3 L=normalize(vec3(-.72,.8,.58)), R=normalize(vec3(.8,.45,-.58));
   float k=smoothstep(-.4,.95,dot(n,L));
   float rim=max(0.,dot(n,R));
   float gloss=max(dot(n,normalize(V+L)),0.);
   float crown=max(smoothstep(.121,.142,restPos.y),smoothstep(.056,.097,restPos.y)*(1.-smoothstep(-.02,.03,restPos.z)));
   outgoingLight=mix(outgoingLight,vec3(.004,.003,.003)+min(outgoingLight,vec3(.075))*.23,crown);
   float bright=dot(outgoingLight,vec3(.22,.68,.1));
   float mask=smoothstep(.03,.24,bright);
   outgoingLight*=vec3(.43,.448,.53)+vec3(.81,.76,.68)*k;
   outgoingLight+=vec3(1.,.92,.8)*mask*(.028*pow(gloss,30.)+.02*pow(gloss,118.));
   outgoingLight+=vec3(.36,.255,.19)*rim*rim*(.38+.62*mask)*smoothstep(.021,.071,abs(restPos.x));
   ${eye?'outgoingLight+=vec3(.74,.82,.92)*pow(gloss,550.);':''}
   #include <opaque_fragment>`)
 }
 return mat
}
for(const i of [0,1,2])newMats[i]=illuminate(i)

return { hair, measure, show(stage) {
  if (![0,1,2].includes(stage)) throw Error("Use 0 (baseline), 1 (hair) or 2 (hair + lighting)");
  invariant();
  head.material = stage === 2 ? newMats : baseMats;
  hair.visible = stage !== 0;
} };
}
