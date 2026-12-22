(() => {
'use strict';
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const min=Math.min, max=Math.max, clamp=n=>max(0,min(1,n)), mix=(a,b,t)=>a+(b-a)*t;
const ease=n=>{n=clamp(n);return n*n*(3-2*n)};
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const pilot=$('#pilot'),canvas=$('#bee'),sections=all('main section');
const tour=$('#tour'),next=$('.next'),links=all('.navlinks a'),phones=$('.phones'),cards=all('.fcard');
let mobile,W,H,stops,spots,blanks,base,frame=0,last=0,phase=0,clock=0,pmx=0,pmy=0,mx=0,my=0,velocity=0,oldY=scrollY;
let model=null,clip=null,current=-1,run=null,en=true,done=false;
const words=(ru,eng)=>en?eng:ru;
function position(el){
 let x=0,y=0;
 for(let a=el;a;a=a.offsetParent){x+=a.offsetLeft;y+=a.offsetTop}
 return {x,y,w:el.offsetWidth,h:el.offsetHeight}
}
const lastIndex=sections.length-1, two=n=>String(n).padStart(2,'0');
const slideList=all('#briefing img'),briefing=$('#briefing'),cover=$('.cover'),large=$('#large');
const slideFrame=$('.big-slide'),zoomButton=$('#zoomSlide'),slideAlts=slideList.map(img=>img.alt);
let hashTimer=0,activeUntil=0;
function refreshAnchor(){
 clearTimeout(hashTimer);
 if(current<0||run||document.hidden)return;
 const anchor='#'+sections[current].id;
 if(location.hash!==anchor&&(current!==0||location.hash))history.replaceState(null,'',anchor)
}
function resumeFlight(){
 activeUntil=performance.now()+1650;
 rest=0;
 if(clip&&clip.paused&&!motion.matches&&!document.hidden)clip.play().catch(()=>{});
 wake()
}
const selected={step:0,rank:2,rate:1,deck:0,person:0,phone:1,cta:0};
const ledges=all('.steps button b'),rankLabels=['Junior','Mid','Senior','Elite'];
let hop=null, landNode=null,flightPaused=0;
function measure(){
 W=document.documentElement.clientWidth;H=innerHeight;mobile=matchMedia('(max-width:900px)').matches;
 const gap=position($('.fly-space'));
 stops=sections.map(el=>el.offsetTop);
 // If the last section is taller than the viewport, start at its heading.
 stops[lastIndex]=min(stops[lastIndex],document.documentElement.scrollHeight-H);
 // Actual clear space between each pair of content blocks, in document coordinates.
 const blocks=sections.map(el=>position(el.querySelector('.body')));
 blanks=blocks.slice(1).map((b,i)=>(blocks[i].y+blocks[i].h+b.y)*.5);
 base=mobile?min(W*1.07,gap.h*1.68,510):min(W*.575,H*.84,880);
 const c=mobile?min(230,W*.57,H*.28):min(W*.28,H*.42,410),p=mobile?min(186,W*.48,H*.23):min(W*.241,H*.345,340);
 const dock=(n,node,x,s,yaw,extra=0,hover=false)=>{
   const el=typeof node==='string'?$(node):node,r=position(el);
   return {x:r.x+r.w*x,y:r.y-stops[n]-s*.211+extra,size:s,yaw,el,hover}
 };
 const size=(mw,ms,dw,ds)=>mobile?min(W*mw,H*ms,260):min(W*dw,H*ds,415);
 const rank=selected.rank,rate=selected.rate,j=selected.step,k=selected.deck;
 const signal=position($('.signal'));
 const dx=mobile?min(W*.31,163):min(W*.16,300);

 spots=[
  {x:mobile?W*.533:min(W*.755,W*.5+447),y:mobile?gap.y+gap.h*.5+base*.067:H*.522,size:base,yaw:.55,hover:true},
  dock(1,cards[mobile?0:2],mobile?.619:.515,c,.41),
  dock(2,phones,.5+(selected.phone-1)*(mobile?.046:.032),p,selected.phone===0?2.45:.54),
  dock(3,ledges[j],.5,size(.435,.22,.207,.312),j===2?.52:2.55,0),
  dock(4,'.dial',.5+(rank-1.5)*.069,size(.445,.199,.196,.296),rank<2?2.36:.73,4),
  dock(5,'.ticket',[.27,.51,.73][rate],size(.54,.278,.246,.37),rate===0?2.63:.36),
  {x:signal.x-dx*.67,y:signal.y+signal.h*.62-stops[6],size:size(.51,.249,.245,.37),yaw:2.57,hover:true,el:$('.signal')},
  dock(7,'.people',.235+selected.person*.168,size(.475,.23,.232,.338),selected.person<2?2.48:.58),
  dock(8,'.cover',k%2?.28:.735,size(.492,.25,.238,.355),k%2?2.67:.48),
  dock(9,'#cta .honey-launch',selected.cta?.7:.51,size(.591,.28,.243,.36),selected.cta?.4:.79,2)
 ];
 // Keep the folded wings and antennae within a narrow column.
 for(const a of spots){
  a.x=max(a.size*.434,min(a.x,W-a.size*.44));
  if(a.el)a.el.style.setProperty('--x',((a.x-position(a.el).x)/a.el.offsetWidth*100)+'%')
 }
 pilot.style.width=pilot.style.height=base+'px';
 scrollUI();resumeFlight()
}
function adjust(n){
 const from=spots[n];measure();
 if(current!==n||motion.matches||Math.abs(scrollY-stops[n])>H*.11)return;
 hop={from,n,start:performance.now(),duration:mobile?605:750};
 rest=0;wake()
}
function lit(el){
 if(landNode===el)return;
 landNode?.classList.remove('lit');landNode=el;
 el?.classList.add('lit')
}
function segment(y){
 let i=0;
 while(i<lastIndex-1&&stops[i+1]<=y)i++;
 return i
}
function fly(target,dt,now){
 const lag=target-oldY;
 if(run&&dt>.15&&Math.abs(lag)>H*.075)oldY=target-Math.sign(lag)*H*.075;
 else if(Math.abs(lag)>1.3*H)oldY=target-Math.sign(lag)*.58*H;
 const limit=dt*H*2.85,shift=(target-oldY)*(1-Math.exp(-dt*9.5));
 const y=Math.abs(target-oldY)<.4?target:oldY+min(limit,max(-limit,shift));
 const i=segment(y),a=spots[i],b=spots[i+1],len=stops[i+1]-stops[i],u=clamp((y-stops[i])/len);
 const step=ease((u-.035)/.92),swing=Math.sin(step*Math.PI);
 const atA=1-ease((u-.021)/.182),atB=ease((u-.777)/.197);
 let landing=max(a.hover?0:atA,b.hover?0:atB);
 mx=mix(mx,pmx,1-Math.exp(-dt*4.5));my=mix(my,pmy,1-Math.exp(-dt*4.5));
 velocity=mix(velocity,Math.max(-1,min(1,(y-oldY)/(dt*H*1.5))),1-Math.exp(-dt*9));oldY=y;
 let x=mix(a.x,b.x,step),yy=mix(a.y,b.y,step),size=mix(a.size,b.size,step);
 let yaw=mix(a.yaw,b.yaw,step);
 const bank=ease((step-.2)/.26)*(1-ease((step-.65)/.33));
 if(mobile){
   // First lift off the ledge, then fly along the outer gutter. Only cross
   // through the centre in the clear band between adjacent content blocks.
   const middle=ease((u-.325)/.15)*(1-ease((u-.535)/.153));
   const side=ease(u/.154)*(1-ease((u-.807)/.17));
   const sideX=[.947,.94,.06,.94,.94,.94,.945,.94,.945][i];
   x=mix(x,W*sideX,side)+middle*W*(.5-sideX);
   size=mix(size,W*.166,side)+middle*W*(i<2?.36:.312);
   const clear=blanks[i]-min(y+H*.075,max(y-H*.075,target));
   const at=min(y+H*.076,max(y-H*.076,target));
   const stick=mix(a.y+stops[i]-at,b.y+stops[i+1]-at,ease((u-.22)/.54));
   const channel=mix(H*.33,H*.68,ease((u-.15)/.70));
   const corridor=mix(channel,clear,ease((u-.21)/.2)*(1-ease((u-.58)/.196)));
   yy=mix(stick,corridor,ease((u-.066)/.13)*(1-ease((u-.74)/.158)));
   const first=sideX>.5?2.52:.49,opposite=Math.PI-first;
   yaw=mix(yaw,mix(first,opposite,middle),ease(u/.19)*(1-ease((u-.75)/.22)));
 }else{
   const arc=[-.194,-.189,-.062,.083,-.18,-.147,.165,-.128,-.19][i];
   x+=W*arc*swing;
   yy=mix(a.y-u*len,b.y+(1-u)*len,ease((u-.08)/.84));
   yy+=H*[.057,.035,-.028,.105,.157,.075,.123,.123,.082][i]*swing;
   size*=1+(i<2?-.19:.155)*swing;
   const look=(b.x-a.x>W*.25||arc<0)?2.54:.57;
   yaw=mix(yaw,look,bank);
   if([1,2,4,5,6,7,8].includes(i)){
    const takeoff=ease((u-.008)/.18)*(1-ease((u-.284)/.237));
    const gapX=[0,.787,.435,0,.443,.437,.461,.436,.364][i];
    x=mix(x,W*gapX,takeoff);
    size=mix(size,min(W*.123,H*.193),takeoff);
    yy=mix(yy,H*(i===1?.325:.216),takeoff);
    yy=mix(yy,blanks[i]-target,ease((u-.26)/.204)*(1-ease((u-.513)/.16)));
    yaw=mix(yaw,.58,takeoff)
   }
 }
 if(hop){
   const t=clamp((now-hop.start)/hop.duration),target=spots[hop.n];
   if(t===1||Math.abs(scrollY-stops[hop.n])>H*.11)hop=null;
   else{
    const p=ease(t),lift=Math.sin(p*Math.PI),dir=target.x>=hop.from.x?1:-1;
    x=mix(hop.from.x,target.x,p);
    yy=mix(hop.from.y,target.y,p)+stops[hop.n]-scrollY-lift*min(mobile?21:48,H*.052);
    yaw=mix(mix(hop.from.yaw,target.yaw,p),dir>0?2.64:.49,lift);
    size=target.size*(1-lift*.159);
    landing=1-ease(lift*2)
   }
 }
 const air=1-landing,soft=(1-swing)*air;
 x+=soft*(Math.sin(clock*1.3)*size*.012+mx*W*.018);
 yy+=soft*(Math.sin(clock*2.15)*size*.014+my*H*.016);
 yaw+=.082*Math.sin(clock*1.26)*air+.28*mx*air+.04*Math.sin(clock)*landing;
 if(y>stops[lastIndex])yy-=y-stops[lastIndex];
 if(!mobile)yy+=landing*min(.095*H,max(-.095*H,y-target));
 yy=max(size*(.446-.19*landing)+min(70,H*.08),min(H-68-size*.275,yy));
 x=max(size*.417,min(x,W-size*.42));
 // Come forward only in the open corridor by the outgoing card.
 const forward=mobile?(u>.012&&u<.445&&i>0):(i>0&&i!==3&&u>.012&&u<.56);
 pilot.style.zIndex=forward?'3':'1';
 const nose=(.035+.034*Math.sin(clock*2.15)+.26*Math.sin(step*2*Math.PI)*velocity+my*.075)*air;
 const tilt=(.086*Math.cos(clock*1.96)+.25*swing*velocity)*air;
 phase+=min(dt*2*Math.PI*(12+5*swing),2.37)*air;
 const close=atA>.86?a:atB>.86?b:null;
 lit(close&&(!hop||landing>.9)?close.el:null);
 pilot.style.setProperty('--touch',landing.toFixed(2));
 if(model){
  const px=base*min(2,Math.max(1.12,devicePixelRatio));
  if(size<base*.53&&fine){fine=false;model.resize(Math.ceil(min(584,px*.68)))}
  if(size>base*.66&&!fine){fine=true;model.resize(Math.ceil(min(960,px)))}
  model.render(clock,phase,yaw,tilt,nose,landing,mx)
 }
 if(clip){clip.style.transform='scale('+(Math.cos(yaw)<0?'-':'')+'1.48,1.48)'; yy+=landing*size*.03}
 pilot.style.transform='translate3d('+(x-base/2)+'px,'+(yy-base/2)+'px,0) scale('+size/base+')';
 pilot.style.opacity='1';
 return landing
}
function scrollUI(){
 const y=scrollY,i=segment(y),ix=y<(stops[i]+stops[i+1])*.5?i:i+1;
 sections.forEach((s,n)=>{if(y+H*.87>=stops[n])s.classList.add('seen')});
 if(ix!==current){
  current=ix;$('.counter span').textContent=two(ix+1);
  links.forEach(a=>a.hash==='#'+sections[ix].id?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
  next.href='#'+sections[(ix+1)%sections.length].id;next.classList.toggle('up',ix===lastIndex);
  next.ariaLabel=ix===lastIndex?words('В начало','Back to top'):words('Следующий экран','Next section')
 }
 $('.meter div').style.transform='scaleX('+(1+lastIndex*clamp(y/stops[lastIndex]))/sections.length+')'
}
function label(){
 const play=!!run;
 tour.setAttribute('aria-pressed',String(play));
 $('#tour span').textContent=play?words('Пауза','Pause'):done?words('Ещё раз','Replay'):words('Смотреть полёт','Play flight');
 $('#tour path').setAttribute('d',play?'M5 4h3.5v12H5zM12 4h3.5v12H12z':'M6 4l10 6-10 6z')
}
// One clock for the comparison view and for the standalone tour.
// Each entry holds long enough to show landing and content response.
const holds=[1850,2100,2350,4460,3190,4180,2600,2790,3500,2050];
const travel=[2880,2890,2850,2730,2580,2790,2710,2690,2940];
const cues=[[],[],[[1020,'phone',2]],[[1420,'step',1],[2870,'step',2]],[[1620,'rank',3]],[[1320,'rate',1],[2720,'rate',2]],[],[[1370,'person',3]],[[1630,'deck',1]],[]];
const starts=[0];
travel.forEach((ms,n)=>starts.push(starts[n]+ms+holds[n]));
const duration=starts[lastIndex]+holds[lastIndex];
// Share one animation timeline across comparison panes. When the renderer
// stalls, resume near the last presented pose instead of skipping a landing.
function createClock(start,timeline=document.timeline){
 let last=timeline.currentTime,time=start;
 return ()=>{
  const now=timeline.currentTime;
  if(now!=null&&last!=null)time+=min(450,max(0,now-last));
  last=now;
  return time
 }
}
function stop(retain=true){
 if(run){flightPaused=retain?run.prev:0;run=null;label();if(retain)refreshAnchor()}
 if(!retain){flightPaused=0;done=false;label()}
}
function begin(start,resume=false,clock=createClock(start)){
 if(motion.matches)return;
 const offset=resume?flightPaused:0;
 if(!offset){
   for(const [key,n] of Object.entries({step:0,rank:2,rate:0,person:0,deck:0,phone:1,cta:0}))select(key,n,false);
   oldY=0;hop=null;scrollTo(0,0);scrollUI()
 }
 window.HiveEnv?.requestFilm();
 done=false;flightPaused=0;
 run={start:start-offset,prev:offset,clock};label();rest=0;wake()
}
function play(){
 if(run){stop();return}
 if(!flightPaused&&!done&&current>0&&current!==lastIndex)flightPaused=starts[current];
 begin(Date.now(),true)
}
function stepTour(){
 const elapsed=Math.max(0,run.clock()-run.start);
 let i=0;while(i<lastIndex&&elapsed>=starts[i+1])i++;
 for(const [sec,key,n] of cues[i])if(run.prev<sec+starts[i]&&elapsed>=sec+starts[i])select(key,n);
 run.prev=elapsed;
 const p=i===lastIndex?0:ease((elapsed-starts[i]-holds[i])/travel[i]);
 const y=i===lastIndex?stops[i]:mix(stops[i],stops[i+1],p);
 if(Math.abs(scrollY-y)>.45)scrollTo(0,y);
 if(elapsed>=duration){done=true;flightPaused=0;run=null;label();refreshAnchor()}
}
let rest=0,fine=true;
function tick(now){
 frame=0;if(document.hidden||motion.matches)return;
 if(run)stepTour();
 const elapsed=now-last;
 if((model||clip)&&(elapsed>14||!last||hop)){
  const dt=last?min(.2,max(.005,elapsed/1000)):.016;last=now;clock+=dt;
  if(!run||hop||rest<.999||Math.abs(oldY-scrollY)>.3)rest=fly(scrollY,dt,now)
 }
 // Keep moving and landing at full resolution. Once input settles, hold
 // the last rendered pose instead of redrawing the same scene indefinitely.
 const moving=(model||clip)&&Math.abs(oldY-scrollY)>.3;
 if(run||hop||moving||((model||clip)&&rest<.999&&now<activeUntil))wake();
 else if(clip&&!clip.paused)clip.pause()
}
function wake(){if(!frame&&!motion.matches&&!document.hidden)frame=requestAnimationFrame(tick)}
function fallback(){
 if(clip||motion.matches)return;
 model=null;canvas.hidden=true;clip=document.createElement('video');clip.muted=true;clip.loop=true;clip.playsInline=true;clip.src='media/bee.webm';
 pilot.append(clip);clip.play().catch(()=>{});pilot.dataset.mode='clip';measure()
}
async function start(){
 if(motion.matches)return;
 if(model||clip){resumeFlight();return}
 try{
  // Skip the 3D bundle entirely if only the original WebM can play.
  if(!canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'}))return fallback();
  const {makeBee}=await import('./robot.js');
  if(motion.matches||model||clip)return;
  model=makeBee(canvas);model.resize(Math.ceil(min(960,base*1.35)));pilot.dataset.mode='3d';measure();
  canvas.addEventListener('webglcontextlost',fallback,{once:true})
 }catch(err){console.warn('3D:',err.message);fallback()}
}
const texts=all('[data-ru]').map(el=>[el,el.textContent]);
const language=$('#language'), menu=$('#navToggle');
const compact=matchMedia('(max-width: 1170px)');
function setMenu(open){
 menu.setAttribute('aria-expanded',String(open));
 $('#navPanel').classList.toggle('expanded',open);
 if(open)stop(false)
}
menu.onclick=()=>setMenu(menu.getAttribute('aria-expanded')!=='true');
compact.addEventListener('change',()=>setMenu(false));
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){
   setMenu(false);menu.focus()
 }
});
for(const event of ['focusin','click'])document.addEventListener(event,e=>{
 if(menu.getAttribute('aria-expanded')==='true'&&!e.target.closest('#navPanel,#navToggle'))setMenu(false)
});
function setLanguage(english){
 en=english;
 document.documentElement.lang=en?'en':'ru';
 language.textContent=words('EN','RU');
 language.ariaLabel=words('Switch to English','Переключить на русский');
 slideList.forEach((img,i)=>img.alt=words(img.dataset.altRu,slideAlts[i]));
 for(const [el,eng] of texts)el.textContent=words(el.dataset.ru,eng);
 for(const [selector,ru,eng] of [
   ['#navToggle','Меню','Menu'],['.expand','Увеличить слайд','Enlarge slide'],['#large','Презентация OTCHive','OTCHive presentation'],
   ['#zoomSlide','Масштаб слайда','Zoom slide'],['.close','Закрыть','Close'],['[data-dir="-1"]','Предыдущий слайд','Previous slide'],
   ['[data-dir="1"]','Следующий слайд','Next slide'],['.price-tabs','Тарифы','Plans']
 ])for(const el of all(selector))el.ariaLabel=words(ru,eng);
 current=-1;label();measure()
}
language.onclick=()=>{
 const index=current;
 stop(false);
 setLanguage(!en);
 const url=new URL(location.href);
 url.searchParams.set('lang',document.documentElement.lang);
 url.hash=sections[index].id;
 history.replaceState(null,'',url);
 if(index>=0)go(index,true)
};
let phoneIndex=1,touchX=null;
const opts=all('[data-phone]'),devices=all('.phone-frame');
function choose(n){
 phoneIndex=(n+3)%3;
 opts.forEach((opt,i)=>{opt.setAttribute('aria-pressed',String(i===phoneIndex));devices[i].dataset.shift=(i-phoneIndex+4)%3-1})
}
opts.forEach((b,i)=>{b.onclick=devices[i].onclick=()=>{stop(false);select('phone',i)}});choose(1);
phones.addEventListener('touchstart',e=>touchX=e.touches[0].clientX,{passive:true});
phones.addEventListener('touchend',e=>{const d=e.changedTouches[0].clientX-touchX;if(Math.abs(d)>45)select('phone',(phoneIndex-Math.sign(d)+3)%3)},{passive:true});
function go(n,instant=false){
 if(n<0||n>lastIndex)return;
 stop(false);hop=null;
 const direct=instant||motion.matches||Math.abs(n-current)>1;
 if(direct)oldY=stops[n];
 scrollTo({top:stops[n],behavior:direct?'instant':'smooth'});scrollUI();rest=0;wake()
}
function select(key,n,animate=true){
 if(n===selected[key]&&animate)return;
 selected[key]=n;
 all('[data-action="'+key+'"]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===n)));
 if(key==='step'){
  $('.steps').style.setProperty('--at',n/2);
  all('.explain article').forEach((el,i)=>el.hidden=i!==n)
 }else if(key==='rank'){
  const score=[4,6,8,9.5][n];
  $('.gauge').style.strokeDasharray=(score*7.5)+' 100';
  $('.value strong').textContent=score.toFixed(1);$('.value span').textContent=rankLabels[n]
 }else if(key==='rate'){
  $('.quote strong').firstChild.nodeValue=String([10,8,7][n]);
  all('.quote p').forEach((el,i)=>el.hidden=i!==n)
 }else if(key==='phone'){
  choose(n)
 }else if(key==='person'){
  all('.people a').forEach((el,i)=>el.classList.toggle('picked',i===n))
 }else if(key==='deck'){
  slideList.forEach((slide,i)=>slide.hidden=i!==n);
  if(large.open)zoomSlide(false);
  all('.page-no').forEach(el=>el.textContent=two(n+1)+' / '+slideList.length);
  all('.pips i').forEach((el,i)=>el.classList.toggle('on',i===n))
 }
 if(key==='deck'&&large.open)return;
 if(animate)adjust({phone:2,cta:9,step:3,rank:4,rate:5,person:7,deck:8}[key]);else measure()
}
for(const key of ['step','rate','rank']){
 all('[data-action="'+key+'"]').forEach((el,n)=>el.onclick=()=>{stop(false);select(key,n)})
}
all('.people a').forEach((el,n)=>{
 const move=()=>{if(!run&&current===7)select('person',n)};
 el.addEventListener('pointerenter',move);el.addEventListener('focus',move)
});
const launch=$('#cta .honey-launch');
for(const event of ['pointerenter','focus','pointerleave','blur']){
 launch.addEventListener(event,()=>{if(current===9&&!run&&!mobile)select('cta',Number(event==='pointerenter'||event==='focus'))})
}
function turn(dir){stop(false);select('deck',(selected.deck+dir+slideList.length)%slideList.length)}
all('[data-dir]').forEach(el=>el.onclick=()=>turn(Number(el.dataset.dir)));
function zoomSlide(on){
 slideFrame.classList.toggle('zoomed',on);
 zoomButton.setAttribute('aria-pressed',String(on));
 if(on)slideFrame.tabIndex=0;else slideFrame.removeAttribute('tabindex');
 slideFrame.scrollTo(0,0)
}
zoomButton.onclick=()=>zoomSlide(!slideFrame.classList.contains('zoomed'));
for(const frame of [cover,slideFrame]){
 let start=null,started=0;
 frame.addEventListener('touchstart',e=>{
  started=e.timeStamp;
  start=e.touches.length===1&&!frame.classList.contains('zoomed')?e.touches[0]:null
 },{passive:true});
 frame.addEventListener('touchcancel',()=>start=null,{passive:true});
 frame.addEventListener('touchend',e=>{
  if(!start)return;
  const end=e.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
  start=null;
  if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.4){
   if(e.cancelable)e.preventDefault();
   turn(-Math.sign(dx))
  }else if(frame===cover&&Math.hypot(dx,dy)<10&&e.timeStamp-started<500){
   // A quick tap after a swipe may not generate a click on touch devices.
   if(e.cancelable)e.preventDefault();
   cover.click()
  }
 })
}
cover.onclick=()=>{
 if(large.open)return;
 $('.expand').focus({preventScroll:true});
 $('.expand').click()
};
$('.expand').onclick=()=>{
 stop(false);
 cover.style.setProperty('--brief-height',cover.offsetHeight+'px');
 slideFrame.append(briefing);
 large.showModal()
};
large.addEventListener('close',()=>{
 zoomSlide(false);
 cover.prepend(briefing);
 measure()
});
$('.honey-investor').addEventListener('keydown',e=>{
 if(e.key===' '){e.preventDefault();if(!e.repeat)e.currentTarget.click()}
});
$('#openNotice').onclick=()=>{
 stop(false);
 const notice=$('#notice');
 notice.showModal();
 notice.scrollTop=0
};
for(const el of all('dialog')){
 el.querySelector('.close').onclick=()=>el.close();
 el.addEventListener('click',e=>{
   if(e.target!==el)return;
   const r=el.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()
 })
}
for(const a of all('a[href^="#"]'))a.addEventListener('click',e=>{
 if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.hash==='#main')return;
 e.preventDefault();
 setMenu(false);
 if(a.hash==='#inquiry'){stop(false);$('#inquiry').showModal();return}
 const index=sections.findIndex(el=>el.id===a.hash.slice(1));
 if(index<0)return;
 const target=sections[index];
 history.replaceState(null,'',a.hash);
 go(index);
 if(!a.classList.contains('next')){
   const heading=target.querySelector('h1,h2')||target;
   heading.tabIndex=-1;
   heading.focus({preventScroll:true})
 }
});
tour.onclick=play;
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!mobile){pmx=e.clientX/W*2-1;pmy=e.clientY/H*2-1;if(spots?.[current]?.hover)resumeFlight()}},{passive:true});
document.addEventListener('pointerleave',()=>{pmx=pmy=0;if(spots?.[current]?.hover)resumeFlight()});
for(const event of ['wheel','touchstart','keydown'])addEventListener(event,e=>{
 if(e.type==='wheel'||!tour.contains(e.target))stop(false);
 if(e.type==='keydown'&&e.target!==slideFrame&&!e.target.closest('input,textarea,select')&&(current===8||large.open)&&['ArrowLeft','ArrowRight'].includes(e.key))turn(e.key==='ArrowRight'?1:-1)
},{passive:true});
addEventListener('scroll',()=>{
 scrollUI();resumeFlight();
 clearTimeout(hashTimer);
 if(!run)hashTimer=setTimeout(refreshAnchor,180)
},{passive:true});
// Fragment navigation can change scrollY before the browser delivers a scroll event.
addEventListener('hashchange',()=>{stop(false);hop=null;oldY=scrollY;rest=0;measure()});
addEventListener('resize',measure);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){stop();clip?.pause()}else resumeFlight()
});
function applyMotion(disabled){
 if(disabled){
  stop(false);clip?.pause();cancelAnimationFrame(frame);frame=0
 }else start()
}
if(window.HiveEnv)window.HiveEnv.onMotionChange(applyMotion);
else motion.addEventListener('change',e=>applyMotion(e.matches));
$('.people a').classList.add('picked');
$('.pips i').classList.add('on');
window.hiveFlight={go,begin,stop,createClock,get endY(){return stops?.[lastIndex]},get playing(){return !!run},get index(){return current},get paused(){return flightPaused>0},get duration(){return duration}};
setLanguage(new URLSearchParams(location.search).get('lang')!=='ru');
document.body.classList.add('ready');document.fonts.ready.then(measure);start();
})();
