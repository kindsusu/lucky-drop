'use strict';
const $ = id => /** @type {any} */ (document.getElementById(id));
const race=new engine.Roulette();
let classic=true, loaded=false;
const canvas = $('board'), ctx = canvas.getContext('2d');
const W = 1000, H = 800, goal = 731, dt = 1 / 160;
const colors = ['#ff525d','#ffbf16','#ad71ff','#27da98','#ff71b1','#45c7ff','#ff8836','#c4e53a'];
const list = $('names'), hint = $('hint').textContent;
const modes = [...$('modes').children];
let balls = [], finished = [], historyList = [], obstacles = [], particles = [];
let course = 0, speed = 1, mode = 0, state = 'ready', time = 0, radius = 18;
let nextFrame = 0, prev = 0, carry = 0, ticket = [1,1], recording, endTimer, toastTimer;
let sx = 1, sy = 1, background;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const rand = (a,b) => a + (b-a)*Math.random();
const tau = Math.PI*2;

// Name, multiplicity and skill weight syntax adapted from LazyGyu's MIT-licensed utility.
function parseName(input){
  const match = /^([^*/]+?)((?:[*\/]\d+)*)$/.exec(input.trim());
  if (!match || !match[1].trim()) throw Error('이름과 수량을 확인하세요. 예시 사과*3');
  const suffix = match[2];
  const count = Number(suffix.match(/\*(\d+)/)?.[1] ?? 1);
  const weight = Number(suffix.match(/\/(\d+)/)?.[1] ?? 1);
  if (!count || !weight || !Number.isFinite(weight) || (suffix.match(/\*/g)||[]).length>1 || (suffix.match(/\//g)||[]).length>1)
    throw Error('수량과 가중치는 1 이상의 정수로 입력하세요.');
  return {name:match[1].trim(), count, weight};
}
function entries(text){
  const result = [], defaults = new Map();
  for(const raw of text.split(/[,\r\n\t]/).filter(v=>v.trim())){
    const {name,count,weight} = parseName(raw);
    if (result.length+count>500) throw Error('구슬은 최대 500개까지 넣을 수 있습니다.');
    if(!defaults.has(name))defaults.set(name,colors[defaults.size%colors.length]);
    const base=defaults.get(name);
    for(let i=0;i<count;i++) result.push({name,weight,base,color:custom.get(name)??base});
  }
  return result;
}
function shuffle(array){
  const pool = new Uint32Array(array.length);
  crypto.getRandomValues(pool);
  for(let i=array.length-1;i>0;i--){
    const j = Math.floor(pool[i]/4294967296*(i+1));
    [array[i],array[j]] = [array[j],array[i]];
  }
  return array;
}
function setRank(edited=''){
  const n=Math.max(1,balls.length);
  const a=$('first'), b=$('last');
  a.max=b.max=n;
  let low=clamp(Math.trunc(+a.value)||1,1,n), high=clamp(Math.trunc(+b.value)||1,1,n);
  if(low>high && mode===3) { if(edited==='last') low=high; else high=low; }
  if(mode>1 && balls.length){a.value=low;if(mode===3)b.value=high}
  ticket=[[1,1],[n,n],[low,low],[low,high]][mode];
  if(classic&&loaded)race.setWinnerRange(ticket[0]-1,ticket[1]-1);
  $('range').hidden=mode<2;
  $('until').hidden=mode!==3;
  modes.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===mode)));
}
function setup(mix=false){
  let items=[], error='';
  try { items=entries(list.value); } catch(e){ error=e.message; }
  if(mix && !classic) shuffle(items);
  const n=items.length;
  const cols=Math.min(n,Math.max(10,Math.ceil(Math.sqrt(n*6))));
  const rows=Math.ceil(n/(cols||1));
  radius=Math.min(21,365/(cols||1),42/(rows||1));
  balls=items.map((item,i)=>{
    const row=Math.floor(i/cols), size=Math.min(cols,n-row*cols);
    const x=500+(i%cols-(size-1)/2)*Math.min(98,815/cols);
    const y=rows===1 ? 140 : 170-row*Math.min(45,84/rows);
    return {...item,x,y,vx:0,vy:0,skill:0,best:y,stale:0,done:false};
  });
  finished=[]; particles=[]; time=0; carry=0;
  $('count').textContent='구슬 '+n+'개';
  $('hint').textContent=error||hint;
  $('hint').classList.toggle('error',!!error);
  $('start').disabled=$('mix').disabled=$('focusStart').disabled=!n;
  $('clear').disabled=!list.value;
  if(classic){
    if(!loaded)return;
    race.setMarbles(items.map(b=>b.name+'/'+b.weight));
    setRank(); updateAppearance();
  }else{
    setRank();makeTrack();render();
  }
}
function makeTrack(){
  course=$('track').selectedIndex-race.getMaps().length;
  obstacles=[];
  const pin=(x,y,r=10,kind='pin')=>obstacles.push({x,y,r,kind,flash:0});
  const rail=(x,y,x2,y2,r=12,kind='rail')=>obstacles.push({x,y,x2,y2,r,kind,flash:0});
  const row=(y,n,margin)=>{ for(let i=0;i<n;i++)pin(margin+(W-2*margin)*i/(n-1),y); };
  if(course===0){
    row(263,8,108); row(336,5,186);
    for(const x of [121,374,626,879])pin(x,406,35,'star');
    row(480,5,186); row(551,8,108);
    for(const x of [312,688])pin(x,627,27,'star');
    for(const x of [438,562])pin(x,625);
  } else if(course===1){
    row(257,7,120);
    for(const s of [1,-1]){
      const at=x=>500+s*x;
      rail(at(475),300,at(290),379);rail(at(36),321,at(165),382);
      rail(at(270),487,at(103),551);pin(at(377),530,29,'star');
      pin(at(93),465);pin(at(197),633);pin(at(77),641);
    }
    pin(500,404,34,'star');row(580,3,270);
  } else {
    row(254,8,112);row(506,7,130);
    for(const x of [170,500,830])rail(x,380,x+84,380,13,'rotor');
    for(const x of [338,662])rail(x,598,x+74,598,12,'rotor');
    pin(500,623,26,'star');
  }
  for(const s of [1,-1])rail(500+480*s,578,500+146*s,719,15,'wall');
  updateRotors();
  cacheBoard();
}
function updateRotors(){
  if(course!==2)return;
  for(const p of obstacles)if(p.kind==='rotor'){
    p.cx??=p.x; p.cy??=p.y;
    p.omega=p.cx===500||p.cx===338 ? -1.65:1.65;
    const angle=time*p.omega+Math.sign(p.omega)*.48;
    const dx=Math.cos(angle)*78,dy=Math.sin(angle)*78;
    p.x=p.cx-dx;p.y=p.cy-dy;p.x2=p.cx+dx;p.y2=p.cy+dy;
  }
}
function bounce(b,p){
  let x=p.x,y=p.y;
  if(p.x2!==undefined){
    const dx=p.x2-x,dy=p.y2-y;
    const f=clamp(((b.x-x)*dx+(b.y-y)*dy)/(dx*dx+dy*dy),0,1);
    x+=f*dx;y+=f*dy;
  }
  const dx=b.x-x,dy=b.y-y,r=p.r+radius;
  if(dx*dx+dy*dy>=r*r)return;
  const d=Math.hypot(dx,dy)||.001,nx=dx/d,ny=dy/d;
  b.x+=nx*(r-d);b.y+=ny*(r-d);
  const v=(b.vx+(p.omega?(y-p.cy)*p.omega:0))*nx+(b.vy-(p.omega?(x-p.cx)*p.omega:0))*ny;
  if(v>=0)return;
  const j=-(p.kind==='star'?1.83:p.kind==='wall'?1.23:1.52)*v;
  b.vx+=nx*j;b.vy+=ny*j;
  if(p.kind==='pin'||p.kind==='star')b.vx+=rand(-19,19);
  if(p.kind==='star' && v< -55)p.flash=.14;
}
function collide(a,b){
  const dx=a.x-b.x,dy=a.y-b.y;
  const dist=dx*dx+dy*dy;
  if(dist>=4*radius*radius)return;
  const d=Math.sqrt(dist)||.001,x=dx/d,y=dy/d,push=(radius*2-d)/2;
  a.x+=x*push;a.y+=y*push;b.x-=x*push;b.y-=y*push;
  const j=((a.vx-b.vx)*x+(a.vy-b.vy)*y)*.8;
  if(j<0){a.vx-=j*x;a.vy-=j*y;b.vx+=j*x;b.vy+=j*y}
}
function step(){
  time+=dt;
  updateRotors();
  const grid=new Map(), arrivals=[];
  if(time>=23 && obstacles.some(p=>p.kind!=='wall')){
    obstacles=obstacles.filter(p=>p.kind==='wall');
    cacheBoard();
  }
  for(const p of obstacles)if(p.flash>0)p.flash-=dt;
  for(const b of balls){
    if(b.done)continue;
    const oldY=b.y;
    b.vy=clamp(b.vy+445*dt,-305,Math.min(495,radius*60));
    b.vx=clamp(b.vx*.998,-420,420);
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.y<66+radius){b.y=66+radius;b.vy=Math.abs(b.vy)*.6}
    for(const p of obstacles)bounce(b,p);
    if(b.x<34+radius){b.x=34+radius;b.vx=Math.abs(b.vx)*.68}
    if(b.x>966-radius){b.x=966-radius;b.vx=-Math.abs(b.vx)*.68}
    if(time<19){
      const key=Math.floor(b.x/(2*radius))+Math.floor(b.y/(2*radius))*1024;
      for(let m=-1;m<=1;m++)for(let k=-1;k<=1;k++){
        const bucket=grid.get(key+m*1024+k);
        if(bucket)for(const other of bucket)collide(b,other);
      }
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(b);
    }
    if(b.y>b.best+8){ b.best=b.y;b.stale=0; }else b.stale+=dt;
    if(b.stale>2.3 && time<23){b.vx=rand(-230,230);b.vy=-180;b.stale=0;}
    if($('skills').checked && time>b.skill && time<17){
      b.skill=time+rand(2,4);
      if(Math.random()<Math.min(.8,.27*b.weight)){
        particles.push({x:b.x,y:b.y,age:0,color:b.color});
        for(const a of balls){
          const d=Math.hypot(a.x-b.x,a.y-b.y);
          if(d>0 && d<124){a.vx+=(a.x-b.x)*115/d;a.vy+=(a.y-b.y)*115/d}
        }
      }
    }
    if(b.y>=goal){b.done=true; b.crossing=clamp((goal-oldY)/(b.y-oldY||1),0,1);arrivals.push(b)}
  }
  particles=particles.filter(p=>(p.age+=dt)<.4);
  arrivals.sort((a,b)=>a.crossing-b.crossing);
  finished.push(...arrivals);
  if(finished.length>=ticket[1])finish();
}

function disk(x,y,r,fill){
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=fill;ctx.fill();
}
function line(x,y,u,v,size,color){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=color;ctx.lineWidth=size;ctx.lineCap='round';ctx.stroke();
}
function box(x,y,w,h,r,fill){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
}
function text(str,x,y,size,fill,width=900,bold=800){
  ctx.fillStyle=fill;ctx.font=bold+' '+size+'px Arial, "Malgun Gothic", sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.save();ctx.translate(x,y);ctx.scale(Math.min(1.12,sy/sx),1);
  ctx.fillText(str,0,0,width/Math.min(1.12,sy/sx));ctx.restore();
}
function star(x,y,r,fill,n=5){
  ctx.beginPath();
  for(let i=0;i<n*2;i++){
    const a=i*Math.PI/n-Math.PI/2,d=i%2?r*(n===4?.28:.53):r;
    ctx.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);
  }
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
}
function roundAt(x,y,fn){
  const factor=Math.sqrt(sy/sx);
  ctx.save();ctx.translate(x,y);ctx.scale(factor,1/factor);ctx.translate(-x,-y);
  fn();ctx.restore();
}
function glossy(x,y,r,color){
  disk(x,y+4,r,'#11248175');
  const g=ctx.createRadialGradient(x-r*.32,y-r*.45,r*.01,x,y,r*1.05);
  g.addColorStop(0,'#fff');g.addColorStop(.26,color);g.addColorStop(.68,color);g.addColorStop(1,'#182559');
  disk(x,y,r,g);
  disk(x-r*.32,y-r*.4,r*.17,'#fffffff2');
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.strokeStyle='#ffffff99';ctx.lineWidth=1.25;ctx.stroke();
}
function drawPart(p){
  if(p.kind==='star'||p.kind==='pin')roundAt(p.x,p.y,()=>paintPart(p));
  else paintPart(p);
}
function paintPart(p){
  const {x,y,r,x2,y2,kind}=p;
  if(kind==='pin'){
    disk(x,y+5,r+1,'#13268998');disk(x,y+2,r,'#89afff');disk(x,y-1,r,'#f7fcff');
    disk(x-3,y-4,r*.31,'white');
  }else if(kind==='star'){
    if(p.flash>0)disk(x,y,r+9,'#fff69a80');
    disk(x,y+6,r+2,'#112576a8');disk(x,y+2,r+1,'#ed8326');disk(x,y-2,r,'#ffdd45');
    disk(x,y-2,r-5,'#ffab1d');disk(x,y,r-6,'#ffca23');
    star(x,y,r*.59,'#f28d16');star(x,y-3,r*.59,p.flash>0?'#fff':'#fff9cb');
    line(x-r*.56,y-r*.63,x-r*.28,y-r*.77,3,'#fff9c6');
  }else{
    const wall=kind==='wall';
    line(x,y+7,x2,y2+7,2*r+3,'#10247e9e');
    line(x,y+3,x2,y2+3,2*r,wall?'#029ccf':'#c2397b');
    line(x,y-1,x2,y2-1,2*r,wall?'#46ecff':'#ff7eb1');
    line(x,y-7,x2,y2-7,4,wall?'#c2ffff':'#ffcfe1');
    if(kind==='rotor'){disk(p.cx,p.cy,17,'#fff');disk(p.cx,p.cy,9,'#364ce8')}
  }
}
function paintBoard(){
  const bg=ctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,boardColor);
  if(boardColor===presets[0]){bg.addColorStop(.55,'#294ae8');bg.addColorStop(1,'#182fb6')}
  else bg.addColorStop(1,boardColor);
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  for(let x=14;x<W;x+=22)for(let y=15;y<H;y+=22)disk(x,y,1.25,ink==='white'?'#ffffff1c':'#16265215');
  for(const [x,y,r] of [[64,206,12],[255,610,8],[90,713,17],[916,737,9],[782,387,9],[220,415,12],[955,212,14],[545,466,6],[480,302,8],[873,667,11],[140,753,7],[727,71,7],[276,72,6]])
    star(x,y,r,ink==='white'?'#b6eaffaa':'#6477ce66',4);
  for(const s of [-1,1]){
    const x=500+480*s;
    line(x,237,x,572,13,'#183ab8');line(x,236,x,571,7,'#6a93ff');
    for(let i=0;i<3;i++){
      const u=500+449*s,y=373+i*27;
      line(u-9,y,u,y+8,5,'#85acff88');line(u,y+8,u+9,y,5,'#85acff88');
    }
    for(let i=0;i<5;i++){
      const u=500+s*(232+i*33);
      line(u,744,u+13*s,761,8,'#6686ff55');
    }
  }
  for(const p of obstacles)if(p.kind!=='rotor')drawPart(p);
  for(let i=0;i<20;i++)for(let j=0;j<2;j++){
    ctx.fillStyle=(i+j)%2?'#101d6d':'#f5f8ff';ctx.fillRect(380+i*12,goal+j*12,12.4,12.4);
  }
  text('F I N I S H',500,777,18,ink);
}
function cacheBoard(){
  const temp=document.createElement('canvas');temp.width=canvas.width;temp.height=canvas.height;
  ctx.setTransform(sx,0,0,sy,0,0);paintBoard();
  temp.getContext('2d').drawImage(canvas,0,0);background=temp;
}
function resize(){
  if(classic)return;
  const rect=canvas.getBoundingClientRect();
  const mult=Math.min(Math.max(devicePixelRatio,1.5),Number($('resolution').value)/Math.max(rect.width,rect.height));
  canvas.width=Math.round(rect.width*mult);canvas.height=Math.round(rect.height*mult);
  sx=canvas.width/W;sy=canvas.height/H;
  cacheBoard();render();
}
function render(){
  if(!background)return;
  ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(background,0,0);
  ctx.setTransform(sx,0,0,sy,0,0);
  for(const p of obstacles)if(p.kind==='rotor'||p.flash>0)drawPart(p);
  if(state==='ready'){
    line(78,200,922,200,5,'#1838b3');
    line(78,196,922,196,4,'#a2caff');
    for(const x of [77,923]){disk(x,196,8,'#fff');disk(x,196,4,'#6992ff')}
    box(448,180,104,32,16,'#e4f2ff');text('S T A R T',500,197,15,'#2244d5');
  }
  for(const p of particles){
    ctx.globalAlpha=1-p.age/.4;ctx.beginPath();ctx.arc(p.x,p.y,18+220*p.age,0,tau);
    ctx.strokeStyle=p.color;ctx.lineWidth=5;ctx.stroke();ctx.globalAlpha=1;
  }
  for(const b of balls){
    if(b.done)continue;
    roundAt(b.x,b.y,()=>{if(radius<8)disk(b.x,b.y,radius,b.color);else glossy(b.x,b.y,radius,b.color)});
    if(balls.length<=10||state!=='ready' && balls.length<=45){
      const label=Array.from(b.name).length>7?Array.from(b.name).slice(0,6).join('')+'…':b.name;
      const y=b.y-radius*Math.sqrt(sx/sy)-19;
      const ww=clamp(Array.from(label).length*17+14,45,86);
      if(state!=='ready')box(b.x-ww/2,y-13,ww,26,9,'#0e2468c9');
      text(label,b.x,y,17,state==='ready'?ink:'white',ww-5,700);
    }
  }
  if(state==='paused'||state==='result'){
    ctx.fillStyle='#07155488';ctx.fillRect(0,0,W,H);
    if(state==='paused')text('일시 정지',500,390,36,'white');
    else{
      const winners=finished.slice(ticket[0]-1,ticket[1]);
      text('LUCKY DROP',500,315,26,'#ffdb45');
      text(winners.slice(0,5).map(b=>b.name).join(' · ')+(winners.length>5?' 외 '+(winners.length-5)+'개':''),500,400,58,'white',840);
    }
  }
}

// Appearance is kept in this tab. Color assignments follow names, never starting positions.
const custom = new Map();
const presets = ['#315cfa','#17233c','#7750dd','#087467','#bf3969','#ffe7aa','#f5f7fc'];
let boardColor = presets[0], ink='white';
function setBackground(value){
  boardColor=value;
  const [r,g,b]=value.match(/[a-f0-9]{2}/gi).map(s=>parseInt(s,16));
  ink=r*.299+g*.587+b*.114>148?'#122044':'white';
  $('background').value=value;
  for(const btn of $('presets').children)btn.setAttribute('aria-pressed',String(btn.dataset.hex===value));
  updateAppearance();
}
function paintColors(){
  for(const b of balls)b.color=custom.get(b.name)??b.base;
  updateAppearance();
}
function listColors(){
  const panel=$('swatches');
  panel.replaceChildren();
  const unique=new Map(balls.map(b=>[b.name,b.color]));
  for(const {name} of entriesSafe()){
    if(!unique.has(name))continue;
    const item=document.createElement('label'),picker=document.createElement('input'),caption=document.createElement('span');
    picker.type='color';picker.value=unique.get(name);caption.textContent=name;
    picker.oninput=()=>{custom.set(name,picker.value);paintColors()};
    item.append(picker,caption);item.title=name;panel.append(item);
    unique.delete(name);
  }
  if(!balls.length)panel.textContent='참가자를 입력하면 색을 지정할 수 있습니다.';
}
function entriesSafe(){return balls.length?entries(list.value):[]}
presets.forEach((color,i)=>{
  const button=document.createElement('button');
  button.style.backgroundColor=color;button.dataset.hex=color;
  button.title=['블루','네이비','퍼플','그린','로즈','크림','화이트'][i];
  button.setAttribute('aria-label',button.title);
  button.onclick=()=>setBackground(color);$('presets').append(button);
});
$('background').oninput=e=>setBackground(e.target.value);
$('colors').onclick=()=>{listColors();setBackground(boardColor);openModal('palette','색상 설정')};
$('restore').onclick=()=>{custom.clear();setBackground(presets[0]);paintColors();listColors()};
$('apply').onclick=()=>$('modal').close();


function updateAppearance(){
  $('arena').style.backgroundColor=boardColor;
  $('arena').style.setProperty('--ink',ink);
  if(classic){
    race.setAppearance(boardColor,ink!=='white',new Map(balls.map(b=>[b.name,b.color])));
  }else{cacheBoard();render()}
}
function setCourse(){
  const idx=$('track').selectedIndex;
  classic=loaded && idx>=0 && idx<race.getMaps().length;
  $('arena').classList.toggle('classic',classic);
  $('caption').textContent=classic?'클래식 레이스':'빠른 추첨';
  $('race').hidden=!classic;canvas.hidden=classic;
  race.paused=!classic;
  if(classic){
    race.setMap(idx);
    race.setSpeed(speed);
  }else resize();
  setup(true);sync();
}
function quality(){
  if(classic)race.setResolution(['default','high','ultra'][$('resolution').selectedIndex]);
  else resize();
}
function toast(message){
  clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,2400);
}
function record(){
  if(!$('record').checked)return;
  try {
    const stream=(classic?$('race'):canvas).captureStream(30), data=[];
    const writer=new MediaRecorder(stream,{videoBitsPerSecond:6500000});
    writer.ondataavailable=e=>{if(e.data.size)data.push(e.data)};
    writer.onstop=()=>{
      stream.getTracks().forEach(t=>t.stop());
      const blob=new Blob(data,{type:writer.mimeType}),link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download='lucky-drop-'+Date.now()+(blob.type.includes('mp4')?'.mp4':'.webm');
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
    };
    writer.start();recording=writer;
  }catch{ toast('녹화를 시작할 수 없어 추첨만 진행합니다.'); }
}
function stopRecording(){
  clearTimeout(endTimer);
  if(recording&&recording.state!=='inactive')recording.stop();
  recording=null;
}
function sync(){
  const ready=state==='ready', running=state==='running', paused=state==='paused';
  $('arena').classList.toggle('ready',ready);
  $('arena').classList.toggle('paused',paused);
  $('config').disabled=$('track').disabled=$('more').disabled=$('colors').disabled=!ready;
  if (ready) $('toast').hidden=true;
  $('mix').disabled=(!ready&&!paused)||!balls.length;
  $('mix').lastChild.textContent=paused?'중단':'섞기';
  $('start').lastElementChild.textContent=running?'일시 정지':paused?'계속하기':ready?'추첨 시작':'명단 수정';
  $('start').classList.toggle('secondary',state==='result');
  $('start').querySelector('use').setAttribute('href',running?'#pause':paused||ready?'#play':'#tune');
  $('mix').querySelector('use').setAttribute('href',paused?'#cross':'#shuffle');
  $('mix').title=paused?'추첨 중단':'출발 순서 섞기';
  $('focusStart').textContent=paused?'계속하기':'추첨 시작';
  $('live').hidden=!running&&!paused;
  if(paused)$('live').textContent='계속하기';
  $('result').hidden=state!=='result';
}
function animate(now){
  if(classic){
    if(state!=='running')return;
    const status=race.arrived+' / '+balls.length+' 도착';
    if($('live').textContent!==status)$('live').textContent=status;
    nextFrame=requestAnimationFrame(animate);
    return;
  }
  carry+=Math.min((now-prev)/1000,.08)*speed;prev=now;
  while(carry>=dt && state==='running'){carry-=dt;step()}
  render();
  if(state==='running'){
    $('live').textContent=finished.length+' / '+balls.length+' 도착';
    nextFrame=requestAnimationFrame(animate);
  }
}
function start(){
  if(!balls.length || (!loaded && classic))return;
  if(state==='result'){reset();return}
  if(state==='running'){
    state='paused';cancelAnimationFrame(nextFrame);sync();if(classic)race.paused=true;else render();
    if(recording?.state==='recording')recording.pause();
    return;
  }
  if(state==='ready'){
    setRank();
    if(!classic)for(const b of balls){ b.vx=rand(-90,90); b.vy=rand(0,60); b.skill=rand(.7,2.5); }
    record();
    if(classic){
      engine.options.useSkills=$('skills').checked;
      race.setSpeed(speed);
      race.start();
    }
  }else{
    if(classic)race.paused=false;
    if(recording?.state==='paused')recording.resume();
  }
  state='running';sync();prev=performance.now();
  nextFrame=requestAnimationFrame(animate);
}
function showEntries(parent,entries){
  parent.replaceChildren();
  for(const [rank,name] of entries){
    const row=document.createElement('div'), tag=document.createElement('strong'), label=document.createElement('span');
    row.className='entry';tag.textContent=rank+'등';label.textContent=name;
    row.append(tag,label);parent.append(row);
  }
}
function finish(winners=null){
  state='result';cancelAnimationFrame(nextFrame);
  const result=winners?winners.map((name,i)=>[ticket[0]+i,name]):finished.slice(ticket[0]-1,ticket[1]).map((b,i)=>[ticket[0]+i,b.name]);
  historyList.unshift({at:new Date().toLocaleTimeString('ko-KR'),result});
  historyList.length=Math.min(30,historyList.length);
  showEntries($('winners'),result);$('winners').scrollTop=0;
  sync();
  if(recording)endTimer=setTimeout(stopRecording,1600);
  $('return').focus({preventScroll:true});
}
function reset(){
  stopRecording();state='ready';setup(true);sync();
}
function openModal(id,title){
  for(const section of ['helpBody','options','records','palette'])$(section).hidden=section!==id;
  $('title').textContent=title;
  $('modal').classList.toggle('preview',id==='palette');$('modal').showModal();
}
$('close').onclick=()=>$('modal').close();
$('help').onclick=()=>openModal('helpBody','사용 방법');
$('more').onclick=()=>openModal('options','화면 설정');
$('log').onclick=()=>{
  const root=$('records');root.replaceChildren();
  if(!historyList.length)root.textContent='아직 추첨 기록이 없습니다.';
  for(const item of historyList){
    const title=document.createElement('h3'),group=document.createElement('div');
    title.textContent=item.at;showEntries(group,item.result);root.append(title,group);
  }
  openModal('records','추첨 기록');
};
$('copyResult').onclick=async()=>{
  const str=historyList[0].result.map(([rank,name])=>rank+'등 '+name).join('\n');
  try{await navigator.clipboard.writeText(str);toast('추첨 결과를 복사했습니다.')}
  catch{const range=document.createRange();range.selectNodeContents($('winners'));getSelection().removeAllRanges();getSelection().addRange(range);toast('Ctrl+C로 복사하세요.')}
};
$('live').onclick=start;
$('return').onclick=()=>{reset();start()};
$('start').onclick=$('focusStart').onclick=start;
$('mix').onclick=()=>{
  if(state==='paused'){reset();return}
  setup(true);toast('출발 순서를 섞었습니다.');
};
$('clear').onclick=()=>{list.value='';list.focus();setup()};
list.oninput=()=>setup(true);
$('track').onchange=()=>{setCourse();quality()};
$('resolution').onchange=quality;
$('speed').onclick=()=>{speed=speed===4?1:speed*2;if(classic)race.setSpeed(speed);$('speed').textContent=speed+'×'};
modes.forEach((button,i)=>button.onclick=()=>{ mode=i;setRank() });
for(const id of ['first','last'])$(id).onchange=()=>setRank(id);
async function fullscreen(){
  const arena=$('arena');document.activeElement instanceof HTMLElement && document.activeElement.blur();
  if(document.fullscreenElement){await document.exitFullscreen();return}
  if(arena.classList.contains('focus')){arena.classList.remove('focus');return}
  arena.classList.add('focus');
  try{await arena.requestFullscreen()}catch{toast('확대 모드입니다. Esc 키로 돌아갑니다.')}
}
document.onfullscreenchange=()=>{$('arena').classList.toggle('focus',!!document.fullscreenElement)};
$('full').onclick=fullscreen;
document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||$('modal').open)return;
  if(e.key==='Escape'){
    if(state==='result')reset();
    else if(!document.fullscreenElement)$('arena').classList.remove('focus');
    return;
  }
  if(['TEXTAREA','INPUT','SELECT'].includes(document.activeElement.tagName)&&!$('arena').classList.contains('focus'))return;
  if(e.key.toLowerCase()==='f')fullscreen();
  if(e.code==='Space' && (document.activeElement.tagName!=='BUTTON'||$('arena').classList.contains('focus')&&state!=='result')){e.preventDefault();start()}
});
if(!window.MediaRecorder||!canvas.captureStream){$('record').disabled=true;$('record').title='브라우저에서 녹화를 지원하지 않습니다.'}
race.addEventListener('goal',e=>{
  if(classic && state==='running')finish(e.detail.winners);
});
race.addEventListener('message',()=>toast('순위를 복사했습니다.'));
$('config').disabled=$('track').disabled=$('colors').disabled=$('mix').disabled=true;
for(const map of race.getMaps())$('classic').append(new Option(map.title,String(map.index)));
$('track').selectedIndex=0;
race.ready.then(()=>{
  loaded=true;
  setCourse();
  quality();
}).catch(e=>{
  console.error(e);
  $('classic').disabled=true;
  $('track').selectedIndex=race.getMaps().length;
  setCourse();
  toast('클래식 레이스를 불러오지 못했습니다. 최신 Chrome에서 다시 열어 주세요.');
});
new ResizeObserver(resize).observe(canvas);
