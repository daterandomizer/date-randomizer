/* Camera and meshes are exported from the approved Phase 02C .blend. */
(() => {
const assets = 'assets/';
const opticalProfile = 2;
const vertex = `
varying vec3 vNormal;
varying vec3 vLocal;
void main() {
vNormal = normalize(normalMatrix * normal);
vLocal = position;
gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const qualities={
high:{cap:2.35,refraction:1,mesh:'original'},
balanced:{cap:1.8,refraction:.93,mesh:'jar'},
low:{cap:1.3,refraction:.86,mesh:'jar'},
};
const glassShader = `
uniform sampler2D uOpaque;
uniform sampler2D uPlate;
uniform vec2 uSize, uRatio;
uniform vec4 uCrop;
varying vec3 vNormal;
varying vec3 vLocal;
vec3 linearPlate(vec2 uv){
vec3 c=texture2D(uPlate,(uCrop.xy+uv*uCrop.zw-.5)*uRatio+.5).rgb;
return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));
}
vec3 transmitted(vec2 uv){
vec4 p=texture2D(uOpaque,uv);
// Filtering opaque paper against a transparent black clear color
// already weights its RGB by coverage at the silhouette.
return p.rgb + linearPlate(uv)*(1.-p.a);
}
float band(float at,float width,float x){
float t=(x-at)/width;
return exp(-t*t);
}
void main(){
vec3 n=normalize(vNormal);
vec3 view=vec3(0.,0.,1.);
float angle=clamp(abs(n.z),.001,1.);
float fresnel=.039+.961*pow(1.-angle,5.);
float thickness=1.-smoothstep(.10,.32,vLocal.y);
float neck=smoothstep(2.06,2.33,vLocal.y);
float phi=atan(vLocal.z,vLocal.x);
float flute=cos(phi*28.);
vec2 uv=gl_FragCoord.xy/uSize;
vec2 aspect=vec2(1.,uSize.x/uSize.y);
vec3 ray=refract(-view,n,1./1.46);
float face=smoothstep(.43,.92,angle);
float paper=1.-smoothstep(1.15,1.77,vLocal.y);
float foot=band(.158+.010*flute,.028,vLocal.y);
float inner=band(.255+.010*flute,.013,vLocal.y);
float pale=band(.075+.008*flute,.027,vLocal.y);
vec2 bias=(ray.xy*.057-n.xy*(.004+.028*thickness+.020*neck))*aspect;
// One transmitted image, with less distortion over paper on the face
// and the stronger bend reserved for the edges and thick base.
bias*=mix(vec2(1.),vec2(.072,.041),paper*face);
bias.y+=.014*inner-.010*pale;
vec3 refraction=transmitted(uv+bias);

vec3 reflection=reflect(-view,n);
float panel=1.-.86*smoothstep(1.69,2.18,vLocal.y);
float key=panel*band(-.79,.083,reflection.x)*band(.17,.95,reflection.y);
float rim=panel*band(.80,.067,reflection.x)*band(.12,1.,reflection.y);
float bounce=panel*band(-.92,.17,reflection.x)*band(.20,.80,reflection.y);
float mouth=band(2.327,.016,vLocal.y);
float mouthShade=band(2.25,.025,vLocal.y);
float bevel=band(.201+.006*flute,.016,vLocal.y);
float spine=smoothstep(.71,.99,abs(n.x))*(.84+.16*flute);
vec3 lightColor=vec3(1.,.96,.97);
#ifdef CHRISTMAS
lightColor=vec3(1.,.94,.83);
#endif
// Fresnel puts reflections on grazing surfaces, leaving the face clear.
vec3 reflected=vec3(.11,.105,.115)+lightColor*(.53*key+.77*rim+.16*bounce);
vec3 color=mix(refraction,reflected,fresnel); lightColor*=1.-.52*paper*face;
color*=1.-.56*foot-.15*inner-.27*mouthShade-.12*spine;
color = mix(color, vec3(.38,.12,.08),.09*spine);
color+=lightColor*(.37*key+.43*rim+.04*bounce+.23*mouth+.15*pale+.10*bevel);
color+=lightColor*(.45*band(-.62,.023,n.x)+.29*band(.56,.019,n.x))*band(1.48,.57,vLocal.y);
gl_FragColor=vec4(color,1.);
#include <encodings_fragment>
}`;

async function geometry(THREE, stem) {
const version='?v=paper02';
const [meta, data] = await Promise.all([
fetch(assets+stem+'.json'+version).then(response => {
if (!response.ok) throw Error('Jar manifest '+response.status);
return response.json();
}),
fetch(assets+stem+'.bin'+version).then(response => {
if (!response.ok) throw Error('Jar mesh '+response.status);
return response.arrayBuffer();
}),
]);
const parts = {};
try {
for (const [name, part] of Object.entries(meta.parts)) {
const {vertices, indices, offset, colors} = part;
const g = new THREE.BufferGeometry();
parts[name] = g;
const packed = new Int16Array(data,offset,vertices*6);
const pos = new Float32Array(vertices*3);
const normal = new Float32Array(vertices*3);
for (let v=0;v<vertices;v++) {
for (let axis=0;axis<3;axis++) {
pos[3*v+axis] = packed[6*v+axis] / 10000;
normal[3*v+axis] = packed[6*v+3+axis] / 32767;
}
}
g.setAttribute('position',new THREE.BufferAttribute(pos,3));
g.setAttribute('normal',new THREE.BufferAttribute(normal,3));
g.setIndex(new THREE.BufferAttribute(new Uint16Array(data,offset+vertices*12,indices),1));
if (colors) {
const source = new Uint8Array(data,offset+vertices*12+indices*2,vertices*3);
const linear = new Float32Array(source.length);
for (let i=0; i<source.length;i++) {
const c=source[i]/255;
linear[i]=c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
}
g.setAttribute('color',new THREE.BufferAttribute(linear,3));
}
}
} catch (error) {
Object.values(parts).forEach(part => part.dispose());
throw error;
}
return {meta, parts};
}

function studioEnvironment(THREE) {
// A small lat-long light rig baked to a texture. It represents the broad
// key, rim and overhead silk without a costly HDR download.
const canvas = document.createElement('canvas');
canvas.width=256;
canvas.height=128;
const ctx=canvas.getContext('2d');
const image=ctx.createImageData(256,128);
const windows=[
{u:.17,v:.33,spreadU:.102,spreadV:.22,tone:[.54,.50,.44]},
{u:.77,v:.41,spreadU:.070,spreadV:.28,tone:[.62,.52,.54]},
{u:.49,v:.16,spreadU:.27,spreadV:.15,tone:[.58,.57,.55]},
];
for (let y=0;y<128;y++) for (let x=0;x<256;x++) {
const i=(y*256+x)*4;
const shade=.095+.11*(1-y/128);
const color=[shade,shade*.87,shade*.97];
for (const light of windows) {
const dx=Math.abs(x/256-light.u);
const dy=y/128-light.v;
const gain=Math.exp(-((Math.min(dx,1-dx)/light.spreadU)**2+(dy/light.spreadV)**2)*1.9);
light.tone.forEach((t,c) => { color[c]+=gain*t; });
}
for(let c=0;c<3;c++) image.data[i+c]=Math.min(255,Math.round(color[c]*255));
image.data[i+3]=255;
}
ctx.putImageData(image,0,0);
const texture=new THREE.CanvasTexture(canvas);
texture.mapping=THREE.EquirectangularReflectionMapping;
return texture;
}

async function create(canvas, options={}) {
const T=window.THREE;
if (!T) throw Error('Three.js r128 unavailable');
const modern=Number(T.REVISION)>128;
const winter=Boolean(options.winter);
const plateAsset=winter?'winter.webp':'sunset.webp';
const convertShader=source=>modern?source.replaceAll('encodings_fragment','colorspace_fragment'):source;
const makeShader=spec=>new T.ShaderMaterial({...spec,fragmentShader:convertShader(spec.fragmentShader)});
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
const gl=renderer.getContext();
const extension=gl.getExtension('WEBGL_debug_renderer_info');
const gpu=extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : '';
const lowMemory=navigator.deviceMemory&&navigator.deviceMemory<=2;
const software=/swiftshader|llvmpipe|software rasterizer/i.test(gpu);
const desktopGPU=/apple|amd|radeon|nvidia/i.test(gpu)&&matchMedia('(pointer:fine)').matches&&devicePixelRatio>=2;
const quality=lowMemory||software?'low':desktopGPU?'high':'balanced';
const profile=qualities[quality];
const resources=[];
document.documentElement.dataset.visualQuality=quality;
try {
const modelPromise=geometry(T,options.gift?'gift':profile.mesh).then(result => {
resources.push(...Object.values(result.parts));
return result;
});
const loader=new T.TextureLoader();
const platePromise=loader.loadAsync(assets+plateAsset).then(texture => {
resources.push(texture);
return texture;
}).catch(() => { throw Error('Optical background failed to load'); });
// Settle both requests so a late load never retains resources after an error.
const results=await Promise.allSettled([modelPromise,platePromise]);
const failure=results.find(result=>result.status==='rejected');
if(failure) throw failure.reason;
const [{meta,parts},plate]=results.map(result=>result.value);
if(modern) renderer.outputColorSpace=T.SRGBColorSpace;
else renderer.outputEncoding=T.sRGBEncoding;
renderer.toneMapping=T.NoToneMapping;
renderer.toneMappingExposure=1;
renderer.setClearColor(0xf8f3f4,1);
renderer.autoClear=false;
renderer.info.autoReset=false;
const scene=new T.Scene();
const camera=new T.OrthographicCamera(-1,1,1,-1,.01,45);
camera.position.fromArray(meta.camera.position);
const q=meta.camera.quaternion;
camera.quaternion.set(q[1],q[2],q[3],q[0]);
camera.updateMatrixWorld();
const ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);

const envSource=studioEnvironment(T);
const pmrem=new T.PMREMGenerator(renderer);
const env=pmrem.fromEquirectangular(envSource);
pmrem.dispose(); envSource.dispose();
scene.environment=env.texture;
resources.push(env);

const plateMaterial=makeShader({
defines:options.gift?{GIFT_STAGE:1}:{},
depthTest:false,depthWrite:false,
uniforms:{uPlate:{value:plate},uRatio:{value:new T.Vector2(1,1)},uCrop:{value:new T.Vector4(0,0,1,1)}},
vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
fragmentShader:`uniform sampler2D uPlate;uniform vec2 uRatio;uniform vec4 uCrop;varying vec2 vUv;
void main() {
vec2 uv=uCrop.xy+vUv*uCrop.zw;

gl_FragColor=vec4(texture2D(uPlate,(uv-.5)*uRatio+.5).rgb,1.);
}`,
});
const plateScene=new T.Scene();
const plane=new T.PlaneGeometry(2,2);
const backdrop=new T.Mesh(plane,plateMaterial);
backdrop.frustumCulled=false;
backdrop.renderOrder=-100;
plateScene.add(backdrop);
resources.push(plateMaterial,plane);
const jar=new T.Group();
jar.position.fromArray(meta.jar);
scene.add(jar);
const lid=new T.Group();
lid.position.fromArray(meta.lid);
jar.add(lid);

function material(spec) {
const m=new T.MeshStandardMaterial(spec);
if(spec.color&&!modern) m.color.convertSRGBToLinear();
resources.push(m);
return m;
}
const paper=material({vertexColors:true,roughness:options.gift?.94:1,metalness:0,
envMapIntensity:options.gift?.34:.14,side:T.DoubleSide});
if(!options.gift)paper.onBeforeCompile=shader=>{
shader.vertexShader='varying vec3 vPaperPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
'#include <begin_vertex>\nvPaperPosition = position;');
shader.fragmentShader='varying vec3 vPaperPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',
`#include <color_fragment>
vec3 grainPosition = vPaperPosition * 95.;
float grain = sin(dot(grainPosition, vec3(12.9898, 7.233, 4.76))) *
sin(dot(grainPosition, vec3(4.41, -6.71, 12.1)));
diffuseColor.rgb *= 1. + .05 * grain;`);
};
const cap=makeShader({
defines:{GOLD_DETAIL:winter&&opticalProfile===2?1:0},
vertexShader:vertex,
fragmentShader:`varying vec3 vNormal; varying vec3 vLocal;
void main() {
vec3 n=normalize(vNormal);
float pool=exp(-dot(vLocal.xz+vec2(.29,-.12),vLocal.xz+vec2(.29,-.12))*2.0);
float ridge=smoothstep(.0,.16,n.y);
vec3 tone=mix(${winter?'vec3(.38,.17,.04),vec3(.99,.62,.22)':'vec3(.39,.14,.15),vec3(.99,.68,.57)'},ridge);
float highlight=pow(max(0.,dot(n,normalize(vec3(-.24,.81,.48)))),11.);
tone*=.88+.20*smoothstep(-.6,.47,-vLocal.x+.4*vLocal.z);
tone+=.15*exp(-pow(abs(vLocal.x+.33)*6.,2.))*vec3(1.,.9,.75);
tone+=vec3(.04,.05,.048)*pool + vec3(.07,.061,.06)*highlight + .022*max(0.,-n.x);
#if GOLD_DETAIL == 1
float reflection=exp(-pow(abs(vLocal.x+.44)*4.2,2.));
float bevel=pow(1.-abs(n.z),3.)*(1.-ridge);
tone+=vec3(.075,.048,.015)*reflection*ridge+vec3(.13,.085,.028)*bevel;
#endif
gl_FragColor=vec4(tone,1.);
#include <encodings_fragment>
}`,
});
resources.push(cap);
// The ribbons reflect a pale softbox and a narrow warm edge light.
const gilt=options.gift?makeShader({side:T.DoubleSide,vertexShader:vertex,
fragmentShader:`varying vec3 vNormal,vLocal;
float b(float x,float w){return exp(-x*x/(w*w));}
void main(){
vec3 p=vLocal,n=normalize(vNormal);if(n.z<0.)n=-n;
float face=max(0.,dot(n,normalize(vec3(-.4,.61,.8))));
float vertical=step(.78,max(abs(p.x),abs(p.z)))*(1.-step(.4,n.y));
float coord=abs(p.x)>abs(p.z)?p.z:p.x;
float x=coord*8.15;
float sweep=dot(n,vec3(-.24,.88,.37))+.11*sin(p.y*6.+p.x*2.)+.07*p.z;
float edge=pow(1.-abs(n.z),2.);
float value=.28+.38*face+.22*edge+.23*b(sweep-.84,.18)+.35*b(sweep-.24,.075)
+.12*sin(sweep*14.+p.x*2.)+.08*cos(5.*p.x+3.*p.z);
value+=vertical*(.13*cos(x*3.)+.11*b(abs(x)-.85,.09)-.12*b(abs(x)-.72,.05));
value*=1.-.24*b(p.y-1.42,.09);
vec3 gold=mix(vec3(.48,.185,.021),vec3(1.,.693,.20),smoothstep(.16,.76,value));
gold=mix(gold,vec3(1.,.995,.78),smoothstep(.72,1.21,value));
gl_FragColor=vec4(gold,1.);
}`}):null;
const rim=options.gift?gilt:material({color:winter?0xb48330:0xbd763e,roughness:.29,metalness:.52,envMapIntensity:.72});
if(gilt)resources.push(gilt);
const liner=material({color:options.gift?0xf0d5a6:0xdebfb4,roughness:.57});
const wrapping=options.gift?makeShader({vertexShader:vertex,
fragmentShader:`varying vec3 vNormal,vLocal;
float grain(vec3 p){return fract(sin(dot(floor(p*480.),vec3(127.1,311.7,269.5)))*43758.5453);}
float b(float x,float w){return exp(-x*x/(w*w));}
void main(){
vec3 p=vLocal,n=normalize(vNormal);
float top=smoothstep(.86,.99,n.y);
float front=clamp(dot(n,normalize(vec3(-.51,.64,.65))),0.,1.);
float u=abs(p.x)>abs(p.z)?p.z:p.x;
float edge=b(max(abs(p.x)-.95,abs(p.z)-.876),.012);
float light=.25+front*.60+.10*sin(p.y*2.7-u*1.6)+.14*b(u+.64,.35)+.14*top;
vec3 rgb=mix(vec3(.38,.001,.052),vec3(.98,.063,.149),smoothstep(.06,1.1,light));
rgb+=.028*(grain(p)-.5);
rgb+=vec3(.08,.16,.09)*pow(max(0.,dot(n,normalize(vec3(-.53,.39,.82)))),26.);
float turn=abs(p.x)>.973||abs(p.z)>.91?1.:0.;
float lid=turn;
vec2 uv=vec2(u,p.y);
float pitch=.233;
vec2 cell=uv/pitch;
cell.x+=.5*mod(floor(cell.y),2.);
vec2 q=abs(fract(cell)-.5);
float glint=1.-smoothstep(.356,.428,sqrt(q.x)+sqrt(q.y));
float jewel=b(length(q-vec2(.31,.28)),.043);
float fleck=(glint+.66*jewel)*(1.-top)*(1.-lid);
vec3 foil=mix(vec3(.92,.44,.10),vec3(1.,.91,.54),.5+.45*sin(u*7.+.9+p.y*5.));
rgb=mix(rgb,foil,fleck*.93);
rgb*=1.-.42*b(p.y-1.443,.055)*(1.-lid)-.24*b(abs(u)-.121,.031);
rgb*=1.-.15*b(p.y,.083);
rgb=mix(rgb,foil,.92*lid*(b(p.y-.006,.008)+.6*b(p.y-.034,.004)));
rgb=mix(rgb,foil,.77*b(p.y-.076,.006)*(1.-lid));
rgb*=1.-.36*top*b(length(p.xz),.55);
gl_FragColor=vec4(rgb,1.);
}`,
}):null;
if(wrapping)resources.push(wrapping);
function add(name,m,parent) {
const mesh=new T.Mesh(parts[name],m);
parent.add(mesh);
return mesh;
}
const notes=add('paper',paper,jar);
add('cap',wrapping||cap,lid);
if(parts.bodyRibbon)add('bodyRibbon',rim,jar);
add('rim',rim,lid);
add('liner',liner,lid);
if(options.gift){
// Keep crossed bands and central knot, replace each original loop with a broad, curved silk strip.
const old=parts.rim.index.array;
parts.rim.setIndex(new T.BufferAttribute(old.slice(0,old.findIndex(x=>x>=1800)),1));
for(const [w,h,d,x,z] of [[.248,.274,.021,0,.938],[.248,.274,.021,0,-.938],[.021,.274,.235,1.014,0],[.021,.274,.235,-1.014,0]]){
const geo=new T.BoxGeometry(w,h,d);geo.translate(x,.103,z);resources.push(geo);
lid.add(new T.Mesh(geo,rim));
}
const addLoop=(points,dir,width,tail=false)=>{
const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x*dir,y,z)));
const steps=tail?30:52,ribs=10,pos=[],idx=[];
for(let j=0;j<=steps;j++){
const t=j/steps,m=path.getPointAt(t),tangent=path.getTangentAt(t);
const cross=new T.Vector3(tail?-.62*dir:.15*dir,tail?.14:.24*Math.sin(t*5+dir),tail?.58:1);
cross.addScaledVector(tangent,-cross.dot(tangent)).normalize();
const face=new T.Vector3().crossVectors(cross,tangent);
for(let k=0;k<=ribs;k++){
const u=k/ribs*2-1;
const p=m.clone().addScaledVector(cross,u*width*(.69+.38*Math.sin(t*3)));
p.addScaledVector(face,.031*(1-u*u)+.011*Math.sin(u*5+4*t));
if(tail)p.addScaledVector(tangent,-.103*Math.pow(t,6)*(1-Math.abs(u)));
p.y=Math.max(.269,p.y);
pos.push(...p.toArray());
const i=j*(ribs+1)+k;
if(k<ribs&&j<steps)idx.push(i,i+1,i+ribs+1,i+1,i+ribs+2,i+ribs+1)
}
}
const mesh=new T.BufferGeometry();
mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3));
mesh.setIndex(idx);mesh.computeVertexNormals();resources.push(mesh);lid.add(new T.Mesh(mesh,rim));
};
for(const d of [-1,1]){
const z=d<0?.29:-.23;
addLoop([[0,.382,0],[.28,.73,-.015],[.59,.898,z*.54],[.80,.84,z],[.86,.66,z+.04],[.74,.493,z+.02],[.41,.386,z*.6],[.05,.34,0]],d,.175);
addLoop([[0,.398,.036],[.21,.55,.07],[.48,.643,z+.16],[.58,.51,z+.15],[.38,.365,.105],[.05,.34,.044]],d,.104);
addLoop([[0,.35,.052],[.15,.42,.25],[.38,.385,.48],[.5,.30,.68],[.63,.297,.785]],d,.155,true);
}
}

const slip=add('scroll',paper,scene);
const forward=camera.getWorldDirection(new T.Vector3()).negate();
jar.position.x = options.gift ? .03 : .021;
const viewRotation=camera.quaternion.clone();
const lipRotation=new T.Quaternion();
const turn=new T.Quaternion();
const scrollEuler=new T.Euler();
const mouth=new T.Vector3();
const scrollCenter=new T.Vector3();
const scrollBounds=new T.Box3();
const scrollCorner=new T.Vector3();
parts.scroll.computeBoundingBox();
const paperBounds=parts.scroll.boundingBox;
const lineOfSight=new T.Vector3();
slip.visible=false;
scene.add(new T.HemisphereLight(winter?0xffefd2:0xfff3f4,winter?0x567b66:0x745967,.62));
const key=new T.DirectionalLight(options.gift?0xffd69a:winter?0xffdb9e:0xffeee3,options.gift?1.02:winter?.85:.72);
key.position.set(-3,6,4);
const rimLight=new T.DirectionalLight(winter?0xbfe4c7:0xffd9e9,.41);
rimLight.position.set(4,4,-3);
const bounce=new T.DirectionalLight(options.gift?0xffe6c6:0xfff5fa,options.gift?.27:.19);
bounce.position.set(3,1,5);
scene.add(key,rimLight,bounce);

const shadowGeometry=new T.PlaneGeometry(5.0,3.4);
const shadowMaterial=makeShader({
transparent:true,depthWrite:false,depthTest:true,
uniforms:{strength:{value:1}},
vertexShader:`varying vec2 p;void main(){p=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
fragmentShader:`uniform float strength;varying vec2 p;void main(){
float d=${options.gift?'pow(pow(abs(p.x*2.5),4.)+pow(abs(p.y*1.71),4.),.25)':'length(p*vec2(2.5,1.71))'};
float edge=exp(-pow((d-.74)/.34,2.));
float core=exp(-d*d*1.88);
float contact=exp(-pow((d-.83)/.14,2.));
float a=(${options.gift?'.16*edge+.42*core+.29*contact':'.19*edge+.26*core+.21*contact'})*strength;
gl_FragColor=vec4(.135,.083,.112,a);
#include <encodings_fragment>
}`,
});
const shadow = new T.Mesh(shadowGeometry,shadowMaterial);
shadow.rotation.x=-Math.PI/2;
shadow.position.set(jar.position.x+.04,.004,jar.position.z-.04);
scene.add(shadow);
resources.push(shadowGeometry,shadowMaterial);

let glass,target=null;
const uSize=new T.Vector2(1,1);
if(options.gift) {
glass=wrapping;
} else {
target=new T.WebGLRenderTarget(1,1,{
minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,
stencilBuffer:false,generateMipmaps:false,
});
resources.push(target);
glass=makeShader({
uniforms:{uOpaque:{value:target.texture},uSize:{value:uSize},uPlate:{value:plate},uRatio:plateMaterial.uniforms.uRatio,uCrop:plateMaterial.uniforms.uCrop},
defines:winter?{CHRISTMAS:1}:{},vertexShader:vertex,fragmentShader:glassShader,
});
}
if(glass!==wrapping)resources.push(glass);
const shell=add('glass',glass,jar);
// The ribbon, knots and pendant are attached to the rotating mesh.
if (!options.gift) notes.rotation.y=Math.PI*3.03/8;
if (!options.gift) {
// Contact shadow on the inner glass floor, seen through the refractive wall.
const floor = new T.CircleGeometry(.907,48);
const shade = new T.ShaderMaterial({
transparent:true,depthWrite:false,
vertexShader:"varying vec2 point; void main(){point=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
fragmentShader:"varying vec2 point;void main(){float a=1.-smoothstep(.64,.91,length(point));gl_FragColor=vec4(.062,.019,.015,.72*a);}"
});
const contact=new T.Mesh(floor,shade);
contact.rotation.x=-Math.PI*.5;contact.position.y=.23;
resources.push(floor,shade);notes.add(contact);
}
const bow=options.gift?null:new T.Group();
if(bow){
jar.add(bow);
bow.rotation.y=.35;
const silk=material({color:0xb41937,metalness:.18,roughness:.36,side:T.DoubleSide});
const gold=material({color:0xf4b75a,metalness:.56,roughness:.22,envMapIntensity:1.55});
const garnet=material({color:0xc41c38,metalness:.26,roughness:.17,envMapIntensity:1.15});
function mount(geo,m,parent=bow){
resources.push(geo);
const mesh=new T.Mesh(geo,m);
parent.add(mesh);
return mesh;
}
// Narrow velvet band with gold piping.
mount(new T.CylinderGeometry(.832,.827,.078,72,1,true),silk).position.y=2.175;
for(const y of [2.136,2.214]){
const trim=mount(new T.TorusGeometry(.831,.006,5,72),gold);
trim.rotation.x=Math.PI/2;
trim.position.y=y;
}
function line(points,r,m) {
const c=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
return mount(new T.TubeGeometry(c,24,r,7,false),m);
}
for(const d of [1,-1]){
line([[d*.59,2.17,.60],[d*.465,2.095,.726],[d*.29,2.015,.888],[d*.155,1.965,.977],[0,1.946,1.015]],.009,gold);
}
const ring=mount(new T.TorusGeometry(.045,.012,8,24),gold);
ring.position.set(0,1.918,1.023);
// Embossed, rounded gold rim with ruby enamel insert.
function locket(w,z,m){
const heart=new T.Shape();
heart.moveTo(0,.085);
heart.bezierCurveTo(-.08,.214,-.248,.133,-.194,-.017);
heart.bezierCurveTo(-.169,-.096,-.054,-.171,0,-.213);
heart.bezierCurveTo(.054,-.171,.169,-.096,.194,-.017);
heart.bezierCurveTo(.248,.133,.08,.214,0,.085);
const piece=mount(new T.ExtrudeGeometry(heart,{depth:.012,bevelSegments:5,bevelSize:.02,bevelThickness:.018,curveSegments:10}),m);
piece.position.set(0,1.758,z);
piece.scale.setScalar(w);
piece.rotation.x=-.14;
}
locket(1,1.051,gold);
locket(.82,1.082,garnet);
const glint=mount(new T.SphereGeometry(.016,12,8),gold);
glint.position.set(-.088,1.831,1.104);
}

const dimensions=new T.Vector2();
const position=new T.Vector3();
const initialRoot=jar.position.clone();
const initialLid=lid.position.clone();
let frames=0;
let disposed=false, sized=false;
let box=null, opticalPose='', resizeKey='', needsTransmission=true;

function resize() {
box=canvas.getBoundingClientRect();
const width=canvas.clientWidth;
const height=canvas.clientHeight;
if (!width || !height){sized=false;return;}
sized=true;
const host=canvas.parentElement;
const cropped=canvas.classList.contains('scene-viewport');
const totalWidth=cropped?host.clientWidth:width;
const totalHeight=cropped?host.clientHeight:height;
const x=cropped?canvas.offsetLeft:0;
const y=cropped?canvas.offsetTop:0;
const dpr=Math.min(profile.cap,window.devicePixelRatio||1);
const key=[width,height,totalWidth,totalHeight,x,y,dpr].join('/');
if(key===resizeKey)return;
resizeKey=key;
needsTransmission=true;
const ratio=totalWidth/totalHeight;
plateMaterial.uniforms.uCrop.value.set(x/totalWidth,1-(y+height)/totalHeight,width/totalWidth,height/totalHeight);
plateMaterial.uniforms.uRatio.value.set(1,1);
// Same cover crop as the fallback plate.
camera.top=meta.height/2 * Math.max(1,meta.aspect/ratio) * (options.gift ? 1.065 : 1);
camera.bottom=-camera.top;
camera.right=camera.top*ratio;
camera.left=-camera.right;
const realH = meta.height / (2*camera.top);
const topPad = totalHeight * (.216 * (1-realH) + (options.gift ? .018 : 0));
camera.setViewOffset(totalWidth,totalHeight,x,y-topPad,width,height);
renderer.setPixelRatio(dpr);
renderer.setSize(width,height,false);
renderer.getDrawingBufferSize(dimensions);
uSize.copy(dimensions);
if(target)target.setSize(Math.max(1,Math.round(dimensions.x*profile.refraction)),Math.max(1,Math.round(dimensions.y*profile.refraction)));
}

function pass(destination) {
renderer.setRenderTarget(destination);
renderer.clear(true,true,true);
renderer.render(plateScene,ortho);
renderer.render(scene,camera);
}

function render() {
if(disposed || !sized || renderer.getContext().isContextLost()) return;
if(!frames && software){
// The moving paper must run once against the actual framebuffer;
// the linear upload pass does not exercise the presentation path.
slip.position.copy(initialRoot).add(mouth.set(0,1.7,0));
slip.visible=true;
pass(null);
slip.visible=false;
}
renderer.info.reset();
if (target && needsTransmission) {
renderer.setRenderTarget(target);
renderer.setClearColor(0,0);
renderer.clear(true,true,true);
shell.visible=false; if (bow) bow.visible=false;
lid.visible=false;
shadow.visible=false;
const floatingPaper=slip.visible;
slip.visible=false;
renderer.render(scene,camera);
slip.visible=floatingPaper;
shell.visible=true; if (bow) bow.visible=true;
lid.visible=true;
shadow.visible=true;
renderer.setClearColor(0xf8f3f4,1);
needsTransmission=false;
}
if(target)notes.visible=false;
pass(null);
notes.visible=true;
frames++;
}

parts.glass.computeBoundingBox();
const bodyTop=parts.glass.boundingBox.max.y;
const lidCorners=[];
for(const mesh of lid.children){
mesh.geometry.computeBoundingBox();
const {min,max}=mesh.geometry.boundingBox;
for(const x of [min.x,max.x])
for(const y of [min.y,max.y])
for(const z of [min.z,max.z])lidCorners.push(new T.Vector3(x,y,z));
}
const cameraRight=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion);
const lidPoint=new T.Vector3();
const lidShift=new T.Vector3();
const jarRotationInverse=new T.Quaternion();
function keepLidClear() {
let bottom=Infinity;
for(const corner of lidCorners)
bottom=Math.min(bottom,lidPoint.copy(corner).applyQuaternion(lid.quaternion).y);
lid.position.y=Math.max(lid.position.y,bodyTop+.045-bottom);

// A screen correction must also stay in the jar's horizontal plane.
lid.updateWorldMatrix(true,false);
let left=Infinity,right=-Infinity;
for(const corner of lidCorners){
const x=lidPoint.copy(corner).applyMatrix4(lid.matrixWorld).project(camera).x;
left=Math.min(left,x);
right=Math.max(right,x);
}
const dx=Math.max(0,-.96-left)-Math.max(0,right-.96);
if(dx){
const viewWidth=(camera.right-camera.left)*camera.view.width/camera.view.fullWidth;
lidShift.copy(cameraRight).applyQuaternion(jarRotationInverse).setY(0);
const projection=lidPoint.copy(lidShift).applyQuaternion(jar.quaternion).dot(cameraRight);
if(projection>.1)lid.position.addScaledVector(lidShift,dx*viewWidth/(2*jar.scale.x*projection));
}
}

function setPose(pose) {
const signature=[pose.yaw,pose.pitch,pose.raise,pose.scale,pose.roll]
.map(v=>Math.round((v||0)*230)).join('|');
if(signature!==opticalPose)needsTransmission=true;
opticalPose=signature;
jar.position.copy(initialRoot);
jar.position.y+=pose.raise||0;
jar.scale.setScalar(pose.scale??1);
jar.rotation.set(pose.pitch||0,pose.yaw||0,pose.roll||0);
lid.position.copy(initialLid);
lid.position.y+=pose.lidLift||0;
lid.rotation.set(pose.lidTilt||0,pose.lidTwist||0,pose.lidRoll||0);
if(pose.lidAway){
jarRotationInverse.copy(jar.quaternion).invert();
lidShift.copy(cameraRight).multiplyScalar(pose.lidSide)
.addScaledVector(forward,-pose.lidAway).applyQuaternion(jarRotationInverse).setY(0);
lid.position.add(lidShift);
keepLidClear();
}
slip.visible=Boolean(pose.scroll);
if (pose.flight) {
const {lip,rise,approach,flatten,roll,fade}=pose.flight;
jar.updateMatrixWorld(true);
mouth.set(0,lip,0).applyMatrix4(jar.matrixWorld);
const baselineDepth=lineOfSight.copy(camera.position).sub(mouth).dot(forward);
const toward=2.65*approach;
slip.position.copy(mouth).addScaledVector(forward,toward);
slip.position.y+=rise;
// Project the paper as a perspective dolly at the orthographic stage scale.
const magnification=baselineDepth/(baselineDepth-toward);
slip.scale.setScalar(magnification*(.94+.22*flatten)*(1-.04*fade));
scrollEuler.set(.18,pose.yaw||0,-.62);
lipRotation.setFromEuler(scrollEuler);
turn.setFromAxisAngle(forward,roll);
slip.quaternion.copy(lipRotation).slerp(viewRotation,flatten).premultiply(turn);
}
shadow.position.x=jar.position.x+.04;
shadow.position.y=jar.position.y+.004;
shadow.scale.setScalar(pose.scale??1);
if(options.gift)shadow.rotation.z=-(pose.yaw||0);
shadowMaterial.uniforms.strength.value=1-Math.abs(jar.rotation.z)*.28;
}

function projectScroll() {
slip.updateWorldMatrix(true,false);
scrollBounds.makeEmpty();
for(const x of [paperBounds.min.x,paperBounds.max.x]){
for(const y of [paperBounds.min.y,paperBounds.max.y]){
for(const z of [paperBounds.min.z,paperBounds.max.z]){
scrollBounds.expandByPoint(scrollCorner.set(x,y,z).applyMatrix4(slip.matrixWorld).project(camera));
}
}
}
scrollBounds.getCenter(scrollCenter);
return {x:box.left+(scrollCenter.x+1)*box.width/2,y:box.top+(1-scrollCenter.y)*box.height/2,
width:(scrollBounds.max.x-scrollBounds.min.x)*box.width/2,
height:(scrollBounds.max.y-scrollBounds.min.y)*box.height/2,
depth:position.copy(camera.position).sub(slip.position).dot(forward)};
}

function hit(x,y) {
box=canvas.getBoundingClientRect();
return x>box.left+.12*box.width && x<box.right-.12*box.width &&
y>box.top+.34*box.height && y<box.top+.76*box.height;
}

function dispose() {
if(disposed)return;
disposed=true;
resources.forEach(resource => resource.dispose());
renderer.dispose();
}
// Upload the hidden paper geometry with a tiny non-presentation pass.
const warmup=new T.WebGLRenderTarget(1,1);
try {
slip.visible=true;
slip.position.set(0,1,0);
shell.visible=false;
pass(warmup);
} finally {
renderer.setRenderTarget(null);
warmup.dispose();
slip.visible=false;
shell.visible=true;
}
return {resize,render,setPose,projectScroll,hit,dispose,
// Cached 2.1.1 scene controllers also read this readiness counter.
stats:()=>({frames}),
syncBounds:()=>{box=canvas.getBoundingClientRect();}};
} catch (error) {
resources.forEach(resource => resource.dispose());
renderer.dispose();
throw error;
}
}
window.JarScene={create};
})();
