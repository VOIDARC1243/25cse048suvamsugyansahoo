/* ============ shared ============ */
const hex=s=>{s=s.replace('#','');return[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255)};
const clamp=(x,a,b)=>x<a?a:x>b?b:x, fract=x=>x-Math.floor(x), DEG=Math.PI/180;
const mouse={x:0,y:0,inside:false};
addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY;mouse.inside=true});
document.documentElement.addEventListener('pointerleave',()=>{mouse.inside=false});

/* ============ 1. BACKGROUND: wire terrain ============ */
(function(){
const DEPTH=60,HALF_X=64,BACK=10,FOG_NEAR=14,FOG_FAR=46,FLIGHT=4,EYE=1.7,RIDGE=4.2,VALLEY=3,
  FOV=58*DEG,SUN_ELEV=.02,SUN_R=.22,BASE_PITCH=6.5*DEG,STEER_YAW=11*DEG,STEER_LIFT=.8;
const P={bg:'#000000',line:'#B12B00',accent:'#FF3C00',density:120,speed:100,relief:100,sun:100,cam:94,hover:200};
const canvas=document.getElementById('bg');
const gl=canvas.getContext('webgl',{antialias:true,alpha:false,depth:true});
if(!gl)return;
const f1=n=>n.toFixed(1);
const TV=`precision highp float;
attribute vec3 aP;uniform float uCamZ;uniform vec3 uCam;uniform vec3 uR0;uniform vec3 uR1;uniform vec3 uR2;
uniform vec4 uProj;uniform float uAmp;uniform vec2 uNudge;varying float vFog;varying float vDist;
float hash(vec2 c){return fract(sin(dot(c,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p,float period){vec2 i=floor(p);vec2 f=p-i;vec2 u=f*f*(3.0-2.0*f);
float z0=mod(i.y,period);float z1=mod(i.y+1.0,period);
float a=hash(vec2(i.x,z0));float b=hash(vec2(i.x+1.0,z0));float c=hash(vec2(i.x,z1));float d=hash(vec2(i.x+1.0,z1));
return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);}
float height(float x,float z){
float n=vnoise(vec2(x,z)/6.0,${f1(DEPTH/6)})*0.6+vnoise(vec2(x,z)/3.0,${f1(DEPTH/3)})*0.27+vnoise(vec2(x,z)/1.5,${f1(DEPTH/1.5)})*0.13;
float ax=abs(x);float side=smoothstep(${f1(VALLEY)},${f1(VALLEY+13)},ax);
return uAmp*(side*(pow(n,1.6)*2.1+0.55*ax/${f1(HALF_X)})+0.1*(n-0.5));}
void main(){
float relA=mod(aP.y-uCamZ+${f1(BACK)},${f1(DEPTH)})-${f1(BACK)};float zr=relA+aP.z;
float h=height(aP.x,uCamZ+zr);vec3 q=vec3(aP.x-uCam.x,h-uCam.y,zr);
vec3 v=vec3(dot(uR0,q),dot(uR1,q),dot(uR2,q));
float dist=length(vec2(q.x*0.55,zr));vDist=dist;
vFog=1.0-smoothstep(${f1(FOG_NEAR)},${f1(FOG_FAR)},dist);
gl_Position=vec4(v.x*uProj.x,v.y*uProj.y,uProj.z*v.z+uProj.w,v.z);gl_Position.xy+=uNudge*v.z;}`;
const TF=`precision highp float;uniform vec4 uColor;uniform float uSolid;varying float vFog;varying float vDist;
void main(){float fillFog=1.0-smoothstep(${f1(FOG_FAR-5)},${f1(FOG_FAR)},vDist);
float a=uColor.a*mix(vFog,fillFog,uSolid);gl_FragColor=vec4(uColor.rgb,a);}`;
const SV=`attribute vec3 aP;void main(){gl_Position=vec4(aP.xy,0.0,1.0);}`;
const SF=`precision highp float;uniform vec2 uRes;uniform vec3 uUp;uniform vec2 uFocal;uniform vec3 uSun;
uniform float uBandT;uniform vec3 uBg;uniform vec4 uAccent;
void main(){vec2 p=gl_FragCoord.xy;vec2 ndc=p/uRes*2.0-1.0;vec3 ray=vec3(ndc.x/uFocal.x,ndc.y/uFocal.y,1.0);
float worldY=dot(uUp,ray)/length(ray);float pxPerRad=uRes.y*0.5*uFocal.y;
float above=clamp(worldY*pxPerRad+0.5,0.0,1.0);vec3 col=uBg;
float R=max(uSun.z,1.0);vec2 dv=p-uSun.xy;float d=length(dv);
float halo=exp(-max(d-R,0.0)/(R*0.9))*0.16;col=mix(col,uAccent.rgb,halo*uAccent.a*(0.35+0.65*above));
float disc=clamp(R-d+0.5,0.0,1.0);float yy=(uSun.y-p.y)/R;float period=max(R*0.11,3.0);
float s=fract((uSun.y-p.y)/period+uBandT)*period;float cut=clamp((yy+0.3)*0.5,0.0,0.8)*period;
float band=yy>-0.3?clamp(s-cut+0.5,0.0,1.0):1.0;
vec3 sunTop=mix(uAccent.rgb,vec3(1.0,0.93,0.78),0.32);
vec3 sunCol=mix(sunTop,uAccent.rgb*0.9,clamp(yy*0.5+0.5,0.0,1.0));
col=mix(col,sunCol,disc*band*uAccent.a);gl_FragColor=vec4(col,1.0);}`;
function mk(vs,fs){const c=(t,s)=>{const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);
 if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(h));return h};
 const p=gl.createProgram();gl.attachShader(p,c(gl.VERTEX_SHADER,vs));gl.attachShader(p,c(gl.FRAGMENT_SHADER,fs));
 gl.bindAttribLocation(p,0,'aP');gl.linkProgram(p);return p}
const terrain=mk(TV,TF),sky=mk(SV,SF);
const U=(p,n)=>gl.getUniformLocation(p,n);
const tu={camZ:U(terrain,'uCamZ'),cam:U(terrain,'uCam'),r0:U(terrain,'uR0'),r1:U(terrain,'uR1'),r2:U(terrain,'uR2'),
 proj:U(terrain,'uProj'),amp:U(terrain,'uAmp'),nudge:U(terrain,'uNudge'),color:U(terrain,'uColor'),solid:U(terrain,'uSolid')};
const su={res:U(sky,'uRes'),up:U(sky,'uUp'),focal:U(sky,'uFocal'),sun:U(sky,'uSun'),bandT:U(sky,'uBandT'),bg:U(sky,'uBg'),accent:U(sky,'uAccent')};
function lattice(rows){const s=DEPTH/rows,nx=Math.max(2,2*Math.round(HALF_X/s));
 const tris=new Float32Array(nx*rows*18),lines=new Float32Array(nx*rows*12);let t=0,l=0;
 for(let j=0;j<rows;j++){const z0=j*s;for(let i=0;i<nx;i++){const x0=-HALF_X+(i+.5)*s,x1=x0+s;
  tris.set([x0,z0,0,x1,z0,0,x1,z0,s,x0,z0,0,x1,z0,s,x0,z0,s],t);t+=18;
  lines.set([x0,z0,0,x1,z0,0,x0,z0,0,x0,z0,s],l);l+=12}}
 return{tris,lines}}
const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);
gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),gl.STATIC_DRAW);
const triBuf=gl.createBuffer(),lineBuf=gl.createBuffer();
const lat=lattice(P.density);
gl.bindBuffer(gl.ARRAY_BUFFER,triBuf);gl.bufferData(gl.ARRAY_BUFFER,lat.tris,gl.STATIC_DRAW);
gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf);gl.bufferData(gl.ARRAY_BUFFER,lat.lines,gl.STATIC_DRAW);
const triCount=lat.tris.length/3,lineCount=lat.lines.length/3;
gl.enableVertexAttribArray(0);gl.depthFunc(gl.LEQUAL);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
const bg=hex(P.bg),line=hex(P.line),acc=hex(P.accent);
const rate=P.speed/50,relief=P.relief/100,sunSize=P.sun/100,eye=P.cam/100*EYE,hover=P.hover/100;
let W=1,H=1,dpr=1,bw=1,bh=1;
function resize(){dpr=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;
 bw=Math.round(W*dpr);bh=Math.round(H*dpr);if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh}}
resize();addEventListener('resize',resize);
const ptr={nx:0,ny:0,presence:0},cam={yaw:0,roll:0,lift:0,init:false};
let camZ=0,tIdle=0,last=-1;
function frame(now){
 const dt=last<0?0:Math.min(.05,Math.max(0,(now-last)/1000));last=now;
 camZ=(camZ+dt*rate*FLIGHT)%DEPTH;tIdle+=dt*rate;
 ptr.nx=clamp(mouse.x/W*2-1,-1,1);ptr.ny=clamp(mouse.y/H*2-1,-1,1);
 ptr.presence+=((mouse.inside?1:0)-ptr.presence)*(1-Math.exp(-dt*3));
 const k=ptr.presence*Math.min(1,hover);
 const idleYaw=(Math.sin(tIdle*.21)*3+Math.sin(tIdle*.13+2)*1.5)*DEG,idleRoll=Math.sin(tIdle*.17+1)*1.8*DEG,idleLift=Math.sin(tIdle*.11)*.12;
 const yawT=idleYaw*(1-k)+ptr.nx*STEER_YAW*hover*k,liftT=idleLift*(1-k)+-ptr.ny*STEER_LIFT*hover*k,rollT=idleRoll*(1-k)-yawT*.55*k;
 if(!cam.init){cam.yaw=yawT;cam.roll=rollT;cam.lift=liftT;cam.init=true}
 const ce=1-Math.exp(-dt*2.5);cam.yaw+=(yawT-cam.yaw)*ce;cam.roll+=(rollT-cam.roll)*ce;cam.lift+=(liftT-cam.lift)*ce;
 const camY=Math.max(.35,eye*(1+cam.lift)),pitch=BASE_PITCH+(camY/EYE-1)*2.2*DEG;
 const cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(cam.roll),sr=Math.sin(cam.roll);
 const a0=[cy,0,-sy],a1=[sp*sy,cp,sp*cy],a2=[cp*sy,-sp,cp*cy];
 const r0=a0.map((_,i)=>cr*a0[i]-sr*a1[i]),r1=a0.map((_,i)=>sr*a0[i]+cr*a1[i]),r2=a2;
 const aspect=W/H,fy=1/Math.tan(FOV/2),fx=fy/aspect,near=.05,far=200;
 const A=(far+near)/(far-near),B=-2*far*near/(far-near);
 const sd=[0,SUN_ELEV,1],dot=r=>r[0]*sd[0]+r[1]*sd[1]+r[2]*sd[2];
 const sv=[dot(r0),dot(r1),dot(r2)],svz=Math.max(1e-3,sv[2]);
 const sunX=(sv[0]/svz*fx*.5+.5)*bw,sunY=(sv[1]/svz*fy*.5+.5)*bh;
 gl.viewport(0,0,bw,bh);gl.clearColor(bg[0],bg[1],bg[2],1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(sky);
 gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
 gl.uniform2f(su.res,bw,bh);gl.uniform3f(su.up,r0[1],r1[1],r2[1]);gl.uniform2f(su.focal,fx,fy);
 gl.uniform3f(su.sun,sunX,sunY,SUN_R*sunSize*bh);gl.uniform1f(su.bandT,tIdle*.12);
 gl.uniform3f(su.bg,bg[0],bg[1],bg[2]);gl.uniform4f(su.accent,acc[0],acc[1],acc[2],1);
 gl.drawArrays(gl.TRIANGLES,0,3);
 gl.useProgram(terrain);gl.uniform1f(tu.camZ,camZ);gl.uniform3f(tu.cam,0,camY,0);
 gl.uniform3f(tu.r0,...r0);gl.uniform3f(tu.r1,...r1);gl.uniform3f(tu.r2,...r2);
 gl.uniform4f(tu.proj,fx,fy,A,B);gl.uniform1f(tu.amp,RIDGE*relief);
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.depthMask(true);
 gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);gl.uniform2f(tu.nudge,0,0);gl.uniform1f(tu.solid,1);
 gl.uniform4f(tu.color,bg[0],bg[1],bg[2],1);gl.bindBuffer(gl.ARRAY_BUFFER,triBuf);
 gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,triCount);gl.disable(gl.POLYGON_OFFSET_FILL);
 gl.depthMask(false);gl.uniform1f(tu.solid,0);gl.uniform4f(tu.color,line[0],line[1],line[2],1);
 gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.drawArrays(gl.LINES,0,lineCount);
 if(dpr>1.25){gl.uniform2f(tu.nudge,2/bw,2/bh);gl.drawArrays(gl.LINES,0,lineCount)}
 gl.depthMask(true);requestAnimationFrame(frame)}
requestAnimationFrame(frame);
})();

/* ============ 2. OVERLAY: INNOTECH vector wordmark ============ */
(function(){
const TEXT='INNOTECH',FONT={family:'Inter, system-ui, sans-serif',weight:'700',size:175,ls:'-0.02em'};
const C={text:'#FC8686',shade:'#EF0808',accent:'#FF0000',reach:290,speed:50,damping:60,hSize:109,spread:27};
const REF_W=1200,MAX_TEX=4096,HANDLES=3,CELL_ASPECT=.6,DRIFT_X=.08,DRIFT_Y=.04,DRIFT_RATE=1.3,DRIFT_RATE_Y=1.69,
 SWEEP_RATE=.5,SWEEP_BAND=.28,RESNAP=.2,DAMP_REF=20,SPEED_REF=50,DOT_D=4/440,DOT_P=12/440;
const host=document.getElementById('wm'),canvas=document.getElementById('fg'),labels=[...host.querySelectorAll('.lbl')];
const attrs={alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,powerPreference:'high-performance'};
const gl=canvas.getContext('webgl2',attrs)||canvas.getContext('webgl',attrs);
if(!gl)return;
const isGL2=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext;
const VERT=`attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.0,1.0);}`;
const FRAG=`precision highp float;
uniform sampler2D uMap;uniform vec2 uRes;uniform vec2 uAtlas;uniform vec2 uPtr;uniform float uReach;
uniform vec3 uText;uniform vec3 uShade;uniform vec4 uAccent;uniform vec2 uV0;uniform vec2 uV1;uniform vec2 uV2;uniform float uHalf;
varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec2 blurRG(vec2 uv,float e){vec4 sum=vec4(0.0);
for(int i=0;i<6;i++){float fi=float(i);float th=radians(fi/6.0*360.0);vec2 dir=vec2(cos(th),sin(th));
vec2 off=dir*(hash(vec2(fi,uv.x+uv.y))+e);sum+=texture2D(uMap,uv+off*e);}
return (sum/6.0).rg;}
vec2 segment(vec2 p,vec2 a,vec2 b){vec2 ab=b-a;vec2 ap=p-a;float t=clamp(dot(ap,ab)/max(dot(ab,ab),1e-8),0.0,1.0);return vec2(length(ap-ab*t),t);}
float stroke(float d,float lw,float px){return 1.0-smoothstep(lw,lw+px,d);}
float dashedLine(vec2 p,vec2 a,vec2 b,float lw,float px){vec2 s=segment(p,a,b);
float dash=step(0.5,fract(s.y*length(b-a)*100.0));return stroke(s.x,lw,px)*dash;}
float boxEdge(vec2 p,vec2 c,float h,float lw,float px){vec2 q=abs(p-c)-vec2(h);
float d=length(max(q,0.0))+min(max(q.x,q.y),0.0);return stroke(abs(d),lw,px);}
void main(){
float aspect=uRes.x/uRes.y;
vec2 E=(vUv*uRes-(uRes-uAtlas)*0.5)/uAtlas;
float inside=step(0.0,E.x)*step(E.x,1.0)*step(0.0,E.y)*step(E.y,1.0);
vec2 safeUv=clamp(E,0.0,1.0);
float b=clamp(1.0-E.y*3.5,0.0,1.0)*0.008;
vec2 soft=blurRG(safeUv,b);vec2 sharp=blurRG(safeUv,b*0.1);
float d=length((vUv-uPtr)/vec2(1.0,aspect));
float k=1.0-pow(smoothstep(0.0,max(uReach,1e-4),d),3.0);
float mask=mix(soft.r,sharp.g,k)*inside;
vec3 fill=mix(uShade,uText,smoothstep(0.0,1.0,E.y));
vec2 P=vec2(vUv.x*aspect,vUv.y);float px=1.0/uRes.y;float lw=px*0.2;
float lines=max(max(dashedLine(P,uV0,uV1,lw,px),dashedLine(P,uV1,uV2,lw,px)),dashedLine(P,uV2,uV0,lw,px));
float boxes=max(max(boxEdge(P,uV0,uHalf,lw,px),boxEdge(P,uV1,uHalf,lw,px)),boxEdge(P,uV2,uHalf,lw,px));
float A=max(lines,boxes)*uAccent.a*(1.0-vUv.y);
vec4 card=vec4(fill*mask,mask);
vec4 comp=vec4(uAccent.rgb*A,A)+card*(1.0-A);
gl_FragColor=comp*pow(clamp(E.y,0.0,1.0),0.7);}`;
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);
 if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
const prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VERT));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FRAG));
gl.bindAttribLocation(prog,0,'aPos');gl.linkProgram(prog);
const U={};['uMap','uRes','uAtlas','uPtr','uReach','uText','uShade','uAccent','uV0','uV1','uV2','uHalf'].forEach(n=>U[n]=gl.getUniformLocation(prog,n));
const qb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,qb);
gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.disable(gl.BLEND);
const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]
 .forEach(([a,b])=>gl.texParameteri(gl.TEXTURE_2D,a,b));
const tc=hex(C.text),sc=hex(C.shade),ac=hex(C.accent);
let boxW=1,boxH=1,dpr=1,bufW=0,bufH=0,ratioW=1,ratioH=1,atlasKey='';
const drawPx=()=>FONT.size*(boxW/REF_W);
const fontStr=px=>`normal ${FONT.weight} ${px}px ${FONT.family}`;
function resize(){boxW=Math.max(1,innerWidth);boxH=Math.max(1,innerHeight);dpr=Math.min(2,devicePixelRatio||1);
 const w=Math.round(boxW*dpr),h=Math.round(boxH*dpr);if(w===bufW&&h===bufH)return;bufW=w;bufH=h;canvas.width=w;canvas.height=h}
function setFont(ctx,px){ctx.font=fontStr(px);try{if('letterSpacing' in ctx)ctx.letterSpacing=FONT.ls}catch(e){}}
function buildAtlas(px){
 const probe=document.createElement('canvas').getContext('2d');
 const measure=p=>{setFont(probe,p);const m=probe.measureText(TEXT);
  return{w:Math.max(1,m.width),asc:m.actualBoundingBoxAscent||p*.8,desc:m.actualBoundingBoxDescent||p*.22}};
 let fpx=Math.max(8,px*dpr),m=measure(fpx),pad=fpx*.12;
 const over=Math.max((m.w+pad*2)/MAX_TEX,(m.asc+m.desc+pad*2)/MAX_TEX);
 if(over>1){fpx=Math.max(8,fpx/over);m=measure(fpx);pad=fpx*.12}
 const w=Math.ceil(m.w+pad*2),h=Math.ceil(m.asc+m.desc+pad*2);
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d');
 ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);setFont(ctx,fpx);ctx.textBaseline='alphabetic';ctx.textAlign='left';
 ctx.globalCompositeOperation='lighter';ctx.fillStyle='#ff0000';ctx.fillText(TEXT,pad,pad+m.asc);
 const block=m.asc+m.desc;ctx.strokeStyle='#00ff00';ctx.lineCap='round';ctx.lineJoin='round';
 ctx.lineWidth=Math.max(1,block*DOT_D);ctx.setLineDash([0,Math.max(2,block*DOT_P)]);ctx.strokeText(TEXT,pad,pad+m.asc);
 const k=px/fpx;return{cv,cssW:w*k,cssH:h*k}}
function rebuild(){
 const px=Math.max(8,drawPx()),a=buildAtlas(px);ratioW=a.cssW/px;ratioH=a.cssH/px;
 gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,a.cv);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 const cw=a.cv.width,ch=a.cv.height,pot=(cw&(cw-1))===0&&(ch&(ch-1))===0;
 if(isGL2||pot){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
 else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)}
const target={x:-.5,y:.5},eased={x:-.5,y:.5},cells=[],verts=[];
for(let i=0;i<HANDLES;i++){cells.push({x:-.5,y:.5});verts.push({x:-.5,y:.5})}
let hasPtr=false,sweepClock=0,driftT=0,last=0;
addEventListener('pointermove',()=>{hasPtr=true});
function snap(x,y,cw,ch){const cx=Math.floor(x/cw),cy=Math.floor(y/ch),found=[];
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const px=(cx+i+.5)*cw,py=(cy+j+.5)*ch;found.push({x:px,y:py,d:Math.hypot(px-x,py-y)})}
 found.sort((a,b)=>a.d-b.d);for(let i=0;i<HANDLES;i++){cells[i].x=found[i+1].x;cells[i].y=found[i+1].y}}
function step(dt){
 const rate=C.speed/SPEED_REF,cw=Math.max(.01,C.spread/100),ch=cw*CELL_ASPECT,aspect=boxW/boxH;
 if(!hasPtr){
  const band=ratioH*Math.max(8,drawPx())/boxH;
  target.x+=dt*SWEEP_RATE*rate;target.y=(1-band)/2+SWEEP_BAND*band;
  if(target.x>1.5){target.x=-.5;eased.x=-.5}
  sweepClock+=dt;if(sweepClock>=RESNAP){sweepClock=0;snap(target.x*aspect,target.y,cw,ch)}
 }else{
  target.x=mouse.x/boxW;target.y=1-mouse.y/boxH;snap(target.x*aspect,target.y,cw,ch)}
 const damp=clamp(C.damping/100*DAMP_REF*dt,0,1);
 eased.x+=(target.x-eased.x)*damp;eased.y+=(target.y-eased.y)*damp;
 driftT+=dt*rate;
 for(let i=0;i<HANDLES;i++){const c=cells[i],sx=Math.round(c.x/cw-.5),sy=Math.round(c.y/ch-.5);
  const h1=fract(Math.sin(sx*127.1+sy*311.7)*43758.5453),h2=fract(Math.sin(sx*269.5+sy*183.3)*43758.5453);
  verts[i].x=c.x+DRIFT_X*cw*Math.sin(driftT*DRIFT_RATE+h1*Math.PI*2);
  verts[i].y=c.y+DRIFT_Y*ch*Math.sin(driftT*DRIFT_RATE_Y+h2*Math.PI*2)}}
function writeLabels(){const aspect=boxW/boxH,half=C.hSize/2;
 for(let i=0;i<HANDLES;i++){const bx=verts[i].x/aspect,by=verts[i].y;
  labels[i].style.transform=`translate(${bx*boxW-half}px,${(1-by)*boxH-half}px)`;
  labels[i].textContent=`${Math.round(clamp(bx*100,0,100))}, ${Math.round(clamp(by*100,0,100))}`}}
function draw(){
 gl.viewport(0,0,bufW,bufH);gl.useProgram(prog);gl.uniform1i(U.uMap,0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.uniform2f(U.uRes,boxW,boxH);const px=Math.max(8,drawPx());gl.uniform2f(U.uAtlas,ratioW*px,ratioH*px);
 gl.uniform2f(U.uPtr,eased.x,eased.y);gl.uniform1f(U.uReach,Math.max(1,C.reach)/boxW);
 gl.uniform3f(U.uText,...tc);gl.uniform3f(U.uShade,...sc);gl.uniform4f(U.uAccent,ac[0],ac[1],ac[2],1);
 gl.uniform2f(U.uV0,verts[0].x,verts[0].y);gl.uniform2f(U.uV1,verts[1].x,verts[1].y);gl.uniform2f(U.uV2,verts[2].x,verts[2].y);
 gl.uniform1f(U.uHalf,C.hSize/2/boxH);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
function frame(now){
 const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
 if(!window.__wmOn){requestAnimationFrame(frame);return}
 resize();
 const key=[dpr,Math.ceil(Math.max(8,drawPx())/64)].join('|');
 if(key!==atlasKey){atlasKey=key;rebuild()}
 step(dt);writeLabels();draw();requestAnimationFrame(frame)}
resize();
const reset=()=>{atlasKey=''};
if(document.fonts){document.fonts.load(fontStr(64),TEXT).then(reset,reset);document.fonts.ready.then(reset,()=>{})}
requestAnimationFrame(frame);
})();

/* ============ scene scroll: wordmark fades out, background stays ============ */
(function(){
const sc=document.getElementById('scroll'),wm=document.getElementById('wm');window.__wmOn=true;
const upd=()=>{const o=clamp(1-sc.scrollTop/(innerHeight*.55),0,1);wm.style.opacity=o;window.__wmOn=o>.01};
sc.addEventListener('scroll',upd,{passive:true});addEventListener('resize',upd);upd();
})();

/* ============ 3. SCENE 2: ripple logo card ============ */
(function(){
const LOGO_SRC=window.LOGO_SRC||'assets/logo.jpg';/* logo.js supplies an embedded copy so it also works when opened from file:// */
const K={refract:1.8,ripples:4,speed:3,wave:.5,chroma:.5,specular:1.4,gloss:90,tint:.3,water:'#d4e5fa',
 brush:.18,strength:1,fade:1.2,noise:.7,lean:11.5,spring:170,damp:18,border:.02,glare:.28};
const COLORS=['#d4e7eb','#f2654d','#b8552b','#e7a47c','#f7c548'],MW=160,MH=217;
const $=id=>document.getElementById(id),stage=$('stage'),card=$('card'),inner=$('cinner'),cv=$('rc'),glare=$('glare'),spot=$('spot');
const pic=document.createElement('canvas');
const gl=cv.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'});
let img=null,cw=1,ch=1,bpx=0,iw=1,ih=1,dpr=1,picTex=null;
const VERT=`#version 300 es
out vec2 vUv;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vUv=p;gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;
const MASK=`#version 300 es
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uPrev;uniform vec2 uA,uB;uniform float uAspect,uRadius,uAmount,uMul,uSub,uTime,uNoise;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float segDist(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-8),0.0,1.0);return length(pa-ba*h);}
void main(){vec2 uv=vec2(vUv.x,1.0-vUv.y);vec2 q=vec2(uv.x,uv.y*uAspect);
float v=max(texture(uPrev,vUv).r*uMul-uSub,0.0);
if(uAmount>0.0){float d=segDist(q,vec2(uA.x,uA.y*uAspect),vec2(uB.x,uB.y*uAspect));
float n=vnoise(q*7.0+uTime*0.6)*0.6+vnoise(q*15.0-uTime*0.4)*0.4;
float r=uRadius*max(0.15,1.0+(n-0.5)*uNoise);float s=exp(-(d*d)/(r*r))*uAmount;v=1.0-(1.0-v)*(1.0-s);}
o=vec4(v,0.0,0.0,1.0);}`;
const LIQ=`#version 300 es
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uImg,uMask;uniform vec2 uRes,uTilt;uniform float uTime;
uniform float REFRACT,RIPPLES,SPEED,WAVE,CHROMA,SPECULAR,GLOSS,TINT;uniform vec3 WATER;
vec3 plain(vec2 uv){return texture(uImg,uv).rgb;}
float mask(vec2 uv){return texture(uMask,vec2(uv.x,1.0-uv.y)).r;}
float hgt(vec2 uv){float m=mask(uv);return m+WAVE*m*sin(m*RIPPLES*6.2831-uTime*SPEED)/6.2831;}
void main(){vec2 uv=vec2(vUv.x,1.0-vUv.y);vec2 e=1.5/vec2(textureSize(uMask,0));
vec2 grad=vec2(hgt(uv+vec2(e.x,0.0))-hgt(uv-vec2(e.x,0.0)),hgt(uv+vec2(0.0,e.y))-hgt(uv-vec2(0.0,e.y)))/(2.0*e);
vec2 asp=vec2(1.0,uRes.x/uRes.y);vec2 gw=grad*asp;vec2 d=gw*asp*REFRACT*0.004;
vec3 col;col.r=plain(uv-d*(1.0+CHROMA)).r;col.g=plain(uv-d).g;col.b=plain(uv-d*(1.0-CHROMA*0.8)).b;
vec3 n=normalize(vec3(-gw*0.06,1.0));vec3 Ld=normalize(vec3(-0.5+uTilt.x*0.6,-0.6+uTilt.y*0.6,0.65));
vec3 H=normalize(Ld+vec3(0.0,0.0,1.0));float spec=pow(max(dot(n,H),0.0),GLOSS);
float inside=smoothstep(0.0,0.08,mask(uv));col=mix(col,col*WATER*1.08+WATER*0.02,TINT*inside);col+=spec*SPECULAR*inside;
o=vec4(min(col,vec3(1.0)),1.0);}`;
const rgba=(k,a)=>`rgba(${k.map(x=>Math.round(x*255)).join(',')},${a})`;
function paintGradient(c,w,h){const u=Math.min(w,h*.75),g0=hex(COLORS[0]);
 const lg=c.createLinearGradient(0,0,0,h);
 lg.addColorStop(0,rgba(g0,1));lg.addColorStop(1,rgba(g0.map(x=>x+(1-x)*.35),1));c.fillStyle=lg;c.fillRect(0,0,w,h);
 const disc=(col,x,y,r)=>{c.fillStyle=rgba(hex(col),1);c.beginPath();c.arc(x*w,y*h,r*u,0,7);c.fill()};
 disc(COLORS[1],.05,.22,.27);disc(COLORS[4],.98,.76,.17);
 [[COLORS[2],.64,.36,.62],[COLORS[3],.36,.66,.5]].forEach(([col,x,y,r])=>{const k=hex(col),rg=c.createRadialGradient(x*w,y*h,0,x*w,y*h,r*u);
  rg.addColorStop(0,rgba(k,1));rg.addColorStop(.45,rgba(k,.7));rg.addColorStop(1,rgba(k,0));c.fillStyle=rg;c.fillRect(0,0,w,h)})}
function drawLogo(c,w,h){const u=Math.min(w,h*.75);
 if(img){const k=Math.min(w*.7/img.naturalWidth,h*.7/img.naturalHeight);c.drawImage(img,(w-img.naturalWidth*k)/2,(h-img.naturalHeight*k)/2,img.naturalWidth*k,img.naturalHeight*k);return}
 c.save();c.translate(w/2,h/2);c.fillStyle=c.strokeStyle='#0b0b0c';c.lineWidth=u*.035;
 c.beginPath();c.arc(0,-u*.1,u*.22,0,7);c.stroke();
 c.beginPath();c.moveTo(0,-u*.3);c.lineTo(u*.13,-u*.05);c.lineTo(-u*.13,-u*.05);c.closePath();c.fill();
 c.font=`700 ${u*.12}px Inter,system-ui,sans-serif`;c.textAlign='center';c.fillText('INNOTECH',0,u*.4);c.restore()}
function paint(){pic.width=cv.width;pic.height=cv.height;const c=pic.getContext('2d');
 if(img){c.fillStyle='#fff';c.fillRect(0,0,pic.width,pic.height);const k=Math.min(pic.width*.96/img.naturalWidth,pic.height*.96/img.naturalHeight);c.drawImage(img,(pic.width-img.naturalWidth*k)/2,(pic.height-img.naturalHeight*k)/2,img.naturalWidth*k,img.naturalHeight*k)}
 else{paintGradient(c,pic.width,pic.height);drawLogo(c,pic.width,pic.height)}
 if(gl){gl.bindTexture(gl.TEXTURE_2D,picTex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pic);gl.generateMipmap(gl.TEXTURE_2D)}}
function layout(){cw=stage.offsetWidth;ch=stage.offsetHeight;if(!cw||!ch)return;bpx=K.border*cw;iw=cw-2*bpx;ih=ch-2*bpx;
 const a=Math.min(.2*cw,cw/2);card.style.borderRadius=glare.style.borderRadius=a+'px';
 Object.assign(inner.style,{left:bpx+'px',top:bpx+'px',width:iw+'px',height:ih+'px',borderRadius:Math.max(0,a-.55*bpx)+'px'});
 dpr=Math.min(2,devicePixelRatio||1);cv.width=Math.round(iw*dpr);cv.height=Math.round(ih*dpr);paint()}
if(LOGO_SRC){const im=new Image();im.onload=()=>{img=im;layout()};im.src=LOGO_SRC}
if(!gl){cv.style.display='none';pic.style.cssText='display:block;width:100%;height:100%';inner.appendChild(pic);
 addEventListener('resize',layout);layout();if(document.fonts)document.fonts.ready.then(layout);return}
const prog=f=>{const p=gl.createProgram();[[gl.VERTEX_SHADER,VERT],[gl.FRAGMENT_SHADER,f]].forEach(([t,s])=>{const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);
  if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(h));gl.attachShader(p,h)});gl.linkProgram(p);
 const u=new Proxy({},{get:(o,n)=>o[n]||(o[n]=gl.getUniformLocation(p,n))});return{p,u}};
const maskP=prog(MASK),liqP=prog(LIQ);gl.bindVertexArray(gl.createVertexArray());
const tex=min=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,min);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t};
const target=h=>{const t=tex(gl.LINEAR);h?gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,MW,MH,0,gl.RGBA,gl.HALF_FLOAT,null):gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,MW,MH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,fbo}};
const half=!!gl.getExtension('EXT_color_buffer_float');let T=[target(half),target(half)];
if(half&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)T=[target(false),target(false)];
T.forEach(x=>{gl.bindFramebuffer(gl.FRAMEBUFFER,x.fbo);gl.viewport(0,0,MW,MH);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT)});
gl.bindFramebuffer(gl.FRAMEBUFFER,null);picTex=tex(gl.LINEAR_MIPMAP_LINEAR);
let cur=0,time=0,last=0,raf=0,visible=false,hasLast=false;const lastUv=[0,0],A=[0,0],B=[0,0];
const sp={rx:0,vx:0,ry:0,vy:0,hov:0,vh:0},ptr={x:0,y:0,has:false};
stage.addEventListener('pointermove',e=>{ptr.x=e.clientX;ptr.y=e.clientY;ptr.has=true});
stage.addEventListener('pointerdown',e=>{ptr.x=e.clientX;ptr.y=e.clientY;ptr.has=true});
const leave=()=>{ptr.has=false;hasLast=false};stage.addEventListener('pointerleave',leave);stage.addEventListener('pointercancel',leave);
stage.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')leave()});
function spr(k,v,to,dt){const n=Math.ceil(dt*240),h=dt/n;let x=sp[k],y=sp[v];for(let i=0;i<n;i++){y+=(K.spring*(to-x)-K.damp*y)*h;x+=y*h}sp[k]=x;sp[v]=y}
const water=hex(K.water);
function frame(now){raf=0;if(!visible)return;const dt=last?Math.min(.05,Math.max(.001,(now-last)/1000)):.016;last=now;time+=dt;
 const r=stage.getBoundingClientRect();let nx=0,ny=0,inside=false;
 if(ptr.has&&r.width){nx=(ptr.x-r.left)/r.width*2-1;ny=(ptr.y-r.top)/r.height*2-1;inside=Math.abs(nx)<=1&&Math.abs(ny)<=1}
 spr('rx','vx',inside?-ny*K.lean:0,dt);spr('ry','vy',inside?nx*K.lean:0,dt);spr('hov','vh',inside?1:0,dt);
 card.style.transform=`perspective(1100px) rotateX(${sp.rx}deg) rotateY(${sp.ry}deg)`;
 spot.style.transform=`translate(${25*nx}%,${25*ny}%)`;glare.style.opacity=clamp(sp.hov,0,1)*K.glare;
 let amt=0;
 if(inside){const S=[(((nx+1)/2*cw)-bpx)/iw,(((ny+1)/2*ch)-bpx)/ih];
  if(hasLast){const d=Math.hypot(S[0]-lastUv[0],(S[1]-lastUv[1])*(ih/iw));
   if(d>3e-4){A[0]=lastUv[0];A[1]=lastUv[1];B[0]=S[0];B[1]=S[1];amt=Math.min(.6,(10*d+.015)*K.strength)}}
  lastUv[0]=S[0];lastUv[1]=S[1];hasLast=true}else hasLast=false;
 const mul=Math.exp(-dt/K.fade),sub=.1*dt/K.fade,u=maskP.u,dst=T[1-cur];
 gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fbo);gl.viewport(0,0,MW,MH);gl.useProgram(maskP.p);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T[cur].t);gl.uniform1i(u.uPrev,0);
 gl.uniform2f(u.uA,A[0],A[1]);gl.uniform2f(u.uB,B[0],B[1]);gl.uniform1f(u.uAspect,ih/iw);gl.uniform1f(u.uRadius,K.brush);
 gl.uniform1f(u.uAmount,amt);gl.uniform1f(u.uMul,mul);gl.uniform1f(u.uSub,sub);gl.uniform1f(u.uTime,time);gl.uniform1f(u.uNoise,K.noise);
 gl.drawArrays(gl.TRIANGLES,0,3);cur=1-cur;
 const l=liqP.u;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.useProgram(liqP.p);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,picTex);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,T[cur].t);
 gl.uniform1i(l.uImg,0);gl.uniform1i(l.uMask,1);
 [['REFRACT','refract'],['RIPPLES','ripples'],['SPEED','speed'],['WAVE','wave'],['CHROMA','chroma'],['SPECULAR','specular'],['GLOSS','gloss'],['TINT','tint']].forEach(([a,b])=>gl.uniform1f(l[a],K[b]));
 gl.uniform3f(l.WATER,...water);gl.uniform2f(l.uRes,cv.width,cv.height);gl.uniform2f(l.uTilt,sp.ry/K.lean,-sp.rx/K.lean);gl.uniform1f(l.uTime,time);
 gl.drawArrays(gl.TRIANGLES,0,3);raf=requestAnimationFrame(frame)}
new IntersectionObserver(en=>{visible=en[en.length-1].isIntersecting;if(visible&&!raf){last=0;raf=requestAnimationFrame(frame)}}).observe(stage);
new ResizeObserver(layout).observe(stage);
if(document.fonts)document.fonts.ready.then(layout);
layout();
})();

/* ============ scene dots ============ */
(function(){
const sc=document.getElementById('scroll'),dots=[...document.querySelectorAll('#dots a')],secs=[...document.querySelectorAll('.scene')];
const io=new IntersectionObserver(en=>{en.forEach(e=>{if(e.isIntersecting){const i=secs.indexOf(e.target);dots.forEach((d,j)=>d.classList.toggle('on',i===j))}})},{root:sc,threshold:.55});
secs.forEach(s=>io.observe(s));
})();
