/* A static, cached garland plus one lightweight layer for wind, glints and snowfall. */
(()=>{
 const root=document.documentElement, winter=window.NY_THEME, reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const scene=document.querySelector('.atmosphere'),canvas=scene.querySelector('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)return;
 const {PI,sin,cos,min,max,abs}=Math,tau=PI*2;
 let seed=51377;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const lights=[];
 const garland=document.createElement('canvas'),G=garland.getContext('2d');
 function ellipse(c,x,y,rx,ry,col,angle=0){
   c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,tau);c.fill();
 }
 function glow(c,x,y,size,hot,middle){
   const g=c.createRadialGradient(x,y,0,x,y,size);
   g.addColorStop(0,hot);g.addColorStop(.24,middle);g.addColorStop(1,'#ffb34300');ellipse(c,x,y,size,size,g);
 }
 function stroke(c,a,b,color,width){
   c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;c.stroke();
 }
 function twig(ax,ay,bx,by){
   const dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy),phi=Math.atan2(dy,dx);
   stroke(G,[ax,ay],[bx,by],'#765734',1.25);
   for(let j=0;j<l*2;j++){
     const t=j/(l*2),x=ax+dx*t,y=ay+dy*t;
     const a=phi+(j%2?1:-1)*(.18+.92*rng())*(1-.65*t);
     const length=(8+9*rng())*(1-.5*t);
     const fill=['#123d31','#23513d','#527a56','#0d382e','#3d6550','#184030','#62846d'][Math.floor(rng()*7)];
     ellipse(G,x+cos(a)*length*.5,y+sin(a)*length*.5,length*.55,.5+rng()*.52,fill,a);
     if(rng()<.24)stroke(G,[x+cos(a)*length*.4,y+sin(a)*length*.4],[x+cos(a)*length,y+sin(a)*length],rng()>.57?'#ffebacaa':'#d7f0e2af',.59);
     if(rng()<.09)ellipse(G,x+cos(a)*length*.67,y+sin(a)*length*.67,2+3*rng(),1,'#e1f3ebc7',a);
   }
 }
 function ball(x,y,r,red){
   const g=G.createRadialGradient(x-.32*r,y-.37*r,0,x,y,r);
   (red?['#fff6dc','#ff8a59','#ec2030','#900321','#450c18','#fe8352']:['#fffbe6','#ffe8a6','#f5b34b','#be650b','#96440c','#ffdc78']).forEach((col,i)=>g.addColorStop([0,.12,.34,.65,.89,1][i],col));
   ellipse(G,x,y,r,r,g);ellipse(G,x-r*.28,y-r*.4,r*.2,r*.095,'#fffbddca',-.59);
 }
 function branch(side){
   G.save();G.translate(side?393:0,0);G.scale(side?-1:1,1);
   const shift=side?8:0;
   for(let j=0;j<8;j++){
    const y=47+j*11+shift;
    twig(-12,y, [14,37,48,26,32,14,12,3][j],y+[12,22,10,26,23,42,21,28][j]);
   }
   for(let j=0;j<6;j++){
     const x=[5,23,36,13,22,4][j],y=[65,85,91,105,117,148][j]+shift;
     lights.push([side?393-x:x,y,rng()*tau]);
     glow(G,x,y,17,'#ffdb7caa','#ffad3b55');
     ellipse(G,x,y,1.7,1.9,'#ffedab');
   }
   for(const [x,y,r] of [[11,86,5],[17,94,4],[8,99,4],[3,126,3]])ball(x,y+shift,r,true);
   const x=side?26:29,y=side?195:164,r=side?10.5:12.5;
   stroke(G,[x,105+shift],[x,y-r],'#fdcf78',.67);
   G.fillStyle='#ffda78';G.fillRect(x-3.1,y-r-3,6.2,5);
   ball(x,y,r,!side);
   for(let i=0;i<8;i++){
     const t=i*.61+.1;ellipse(G,x+Math.cos(t)*r*.9,y+Math.sin(t)*r*.9,.52,.52,'#fff5b6');
   }
   G.restore();
 }
 if(winter){
  garland.width=1179;garland.height=675;G.scale(3,3);G.lineCap='round';
  branch(0);branch(1);
 }
 const stamp=(draw)=>{
  const t=document.createElement('canvas');t.width=t.height=80;draw(t.getContext('2d'));return t;
 };
 const snow=stamp(c=>{glow(c,40,40,40,'#ffffff','#ffffffaa');ellipse(c,40,40,10,10,'#fff')});
 const flake=stamp(c=>{
  c.translate(40,40);c.lineCap='round';
  for(let i=0;i<6;i++){
   stroke(c,[0,0],[0,-35],'#fff4d9',4);
   stroke(c,[0,-18],[9,-26],'#fff4d9',3);stroke(c,[0,-18],[-9,-26],'#fff4d9',3);c.rotate(PI/3);
  }
 });
 const hearts=[['#ffac9d','#ef5566','#c92448','#f87879'],['#ffdfb6','#ff9e86','#e55e6e','#ffa7a0']].map(colors=>stamp(c=>{
  for(let i=0;i<2;i++){
   c.save();c.translate(40,42);c.scale(i?-1:1,1);
   const fill=c.createLinearGradient(-34,-21,0,31);fill.addColorStop(0,colors[i*2]);fill.addColorStop(1,colors[i*2+1]);
   c.beginPath();c.moveTo(.4,-19);c.bezierCurveTo(-13,-44,-43,-29,-34,-6);c.bezierCurveTo(-30,7,-13,20,.4,33);c.fillStyle=fill;c.fill();
   c.strokeStyle='#ffdfc3a2';c.lineWidth=1.5;c.stroke();c.restore();
  }
 }));
 const petal=stamp(c=>{
   const g=c.createLinearGradient(10,12,50,73);g.addColorStop(0,'#ffedbb');g.addColorStop(.35,'#f77c77');g.addColorStop(1,'#ca3653');
   c.fillStyle=g;c.beginPath();c.moveTo(6,64);c.bezierCurveTo(29,60,15,3,68,17);
   c.bezierCurveTo(58,26,67,61,6,64);c.fill();c.strokeStyle='#ffe2c0c9';c.lineWidth=2;c.stroke();
 });
 let w=0,h=0,last=0,frame=0,age=0;
 const flakes=Array.from({length:92},(_,i)=>({x:rng(),life:(i+rng())/92,depth:rng(),speed:8+13*rng(),phase:rng()*tau}));
 const petals=Array.from({length:19},(_,i)=>({x:.03+.137*rng(),life:(i*.618+.16)%1,speed:9+8*rng(),size:9+rng()*13,phase:rng()*tau}));
 const breeze=[[.061,.12,18,19],[.119,.46,24,16],[.056,.74,12,20],[.935,.05,12,17],[.907,.34,17,20],[.87,.63,26,17],[.95,.89,14,21],[.148,.91,12,18]];
 const lite=()=>root.dataset.visualQuality==='low';
 function sprite(stamp,x,y,r,angle,opacity,stretch=1){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(stretch,1);
  ctx.globalAlpha=opacity;ctx.drawImage(stamp,-r/2,-r/2,r,r);ctx.restore();
 }
 function draw(){
  if(!w||!h)return;
  ctx.clearRect(0,0,w,h);
  const a=age;
  const journal=!root.matches('.main-view,.winter-view');
  if(winter){
   const scale=w/393,sy=Math.min(h/800,scale*1.12);
   ctx.save();
   if(journal){ctx.beginPath();ctx.rect(w*.5,0,w*.5,h);ctx.clip();ctx.translate(0,-78*sy)}
   ctx.drawImage(garland,0,0,w,225*sy);
   for(const [x,y,phase] of lights){
    const t=.5+.5*sin(a*1.8+phase);glow(ctx,x*scale,y*sy,(9+9*t)*scale,'#fffdde','#ffbe4d88');
    ellipse(ctx,x*scale,y*sy,1.36+t*.45,1.6+t*.43,'#fffdeb');
   }
   ctx.restore();
   for(let i=0;i<flakes.length;i++){
    if(lite()&&i%3===2)continue;
    const p=flakes[i],f=(p.life+a/p.speed)%1;
    const x=p.x*w+sin(a*.71+p.phase)*10+cos(f*tau)*5,y=f*h*.85;
    const cut=journal ? y<215 && x<w*.9 : x>.18*w&&x<.82*w&&y<h*.38;
    const size=p.depth<.80?2.8+8*p.depth:i%2?15:19;
    sprite(i%11===0&&p.x<.2||i%13===0&&p.x>.8?flake:snow,x,y,size,a*.5+p.phase,
     min(1,f*12,(1-f)*9)*(cut?.21:p.depth>.9?.51:.83));
   }
  }else{
   petals.forEach((p,i)=>{
    const f=(p.life+a/p.speed)%1,x=(i%2?p.x:1-p.x)*w;
    sprite(petal,x+cos(a*.87+p.phase)*16,journal?205+f*(h-240):h*(.05+f*.69),p.size,p.phase+sin(a*.8+p.phase)*1.6+a*.48,
      .79*min(1,f*6,(1-f)*7),.67+.33*sin(a*1.37+p.phase));
   });
   breeze.forEach(([x,phase,r,seconds],i)=>{
    const f=(phase+a/seconds)%1;
    const y=journal?h-42-f*(h-252):(.666-f*.571)*h,flow=sin(f*tau+i*2+a*.45);
    sprite(hearts[i%2],x*w+flow*10,y+2*cos(a+i),r*w/393,flow*.38+cos(i)*.27,
      min(1,f*7,(1-f)*7)*.89,.78+.22*sin(a*.88+i));
   });
  }
 }
 function resize(){
  w=scene.clientWidth;h=scene.clientHeight;
  const dpr=min(lite()?1.2:1.75,devicePixelRatio||1);
  canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);draw();
 }
 const live=()=>!reduce.matches&&!document.hidden&&!root.classList.contains('reading')&&!root.classList.contains('dialog-lock')&&
    !/^(drawing|revealing)$/.test(root.dataset.drawState);
 function tick(t){
  if(!live()){frame=0;return}
  if(!last||t-last>=(lite()?54:32)){if(last)age+=min(90,t-last)/1000;last=t;draw()}
  frame=requestAnimationFrame(tick);
 }
 function sync(){
  cancelAnimationFrame(frame);frame=0;last=0;
  if(live())frame=requestAnimationFrame(tick);
 }
 new ResizeObserver(resize).observe(scene);
 new MutationObserver(list=>{if(list.some(m=>m.attributeName==='data-visual-quality'))resize();sync()})
  .observe(root,{attributes:true,attributeFilter:['class','data-visual-quality','data-draw-state']});
 document.addEventListener('visibilitychange',sync);reduce.addEventListener?.('change',sync);resize();sync();
})();
