const chapters=['Обзор','Возможности','Mini App','Процесс','Trust Score','Комиссии','Telegram','Команда','Презентация','Начать'];
const nav=document.querySelector('nav');
const choices=document.createElement('select');choices.id='choices';choices.ariaLabel='Эпизод';
for(const [i,title] of chapters.entries()){
 const b=document.createElement('button'),n=String(i+1).padStart(2,'0');
 b.textContent=n;b.dataset.step=i;b.title=title;b.ariaLabel=n+' '+title;
 b.addEventListener('click',()=>jump(i));nav.append(b);
 choices.add(new Option(n+' '+title,i))
}
choices.onchange=()=>jump(Number(choices.value));nav.append(choices);
const control=document.createElement('button');control.id='play';control.textContent='▶ Смотреть полёт';control.disabled=true;nav.append(control);
const panels=Array.from(document.querySelectorAll('iframe'));
const steps=Array.from(document.querySelectorAll('[data-step]'));
const play=document.querySelector('#play');
function layout(){
 const h=document.querySelector('header').offsetHeight;
 const narrow=innerWidth<=610;
 const width=document.documentElement.clientWidth;
 const ratio=Math.min(1,(width*(panels.length===2?.932:.997))/panels.reduce((s,f)=>s+Number(f.width),0),(innerHeight-h-55)/900);
 const main=document.querySelector('main');
 for(const p of panels){
  const k=narrow?Math.min(1,(width-6)/p.width):Math.max(.06,ratio);
  p.style.transform='scale('+k+')';p.parentNode.style.width=p.width*k+'px';p.parentNode.style.height=p.height*k+'px'
 }
 main.style.marginTop=Math.max(12,(innerHeight-h-main.offsetHeight)*.5)+'px';
}
addEventListener('resize',layout);layout();requestAnimationFrame(layout);

const api=()=>panels.map(f=>f.contentWindow.hiveFlight);
let wasRunning=false,guard=false,leader=panels[0];
// Each pane keeps native wheel, touch and keyboard scrolling. Only user input
// can change the leader, so a mirrored scroll never causes a feedback loop.
function syncFrom(source){
 if(guard||source!==leader||panels.length<2||api().some(t=>t?.playing))return;
 const view=source.contentWindow;
 const range=w=>Math.max(1,w.document.documentElement.scrollHeight-w.innerHeight);
 const progress=Math.min(1,Math.max(0,view.scrollY/range(view)));
 for(const f of panels){
  if(f===source)continue;
  const w=f.contentWindow,y=progress*range(w);
  if(Math.abs(w.scrollY-y)>.4)w.scrollTo({top:y,behavior:'instant'})
 }
}
function connectPane(f){
 const view=f.contentWindow;
 for(const type of ['wheel','touchstart','keydown','pointerdown']){
  view.addEventListener(type,()=>{leader=f},{capture:true,passive:true})
 }
 view.addEventListener('scroll',()=>syncFrom(f),{passive:true});
 if(panels.length>1){
  view.document.querySelector('#tour').addEventListener('click',ev=>{
   if(play.disabled)return;
   ev.stopImmediatePropagation();
   play.click();
  },true)
 }
}
// In a side-by-side comparison, wheel events over a gutter or the header
// otherwise go to the non-scrolling outer page. Keep stacked layouts native.
addEventListener('wheel',ev=>{
 if(ev.ctrlKey||!ev.deltaY||ev.defaultPrevented||ev.target.closest('select,dialog')||
    play.disabled)return;
 const room=document.documentElement.scrollHeight-innerHeight;
 if(room>1&&(ev.deltaY>0?scrollY<room-1:scrollY>1))return;
 if(panels.some(f=>f.contentDocument.querySelector('dialog[open]')))return;
 ev.preventDefault();
 guard=true;
 for(const t of api())if(t.playing||t.paused)t.stop(false);
 wasRunning=false;guard=false;
 const unit=ev.deltaMode===1?16:ev.deltaMode===2?leader.contentWindow.innerHeight:1;
 leader.contentWindow.scrollBy(0,ev.deltaY*unit);
 refresh()
},{passive:false});
function refresh(){
 if(guard)return;
 const pair=api();if(pair.some(f=>!f))return;
 const ix=pair[0].index;
 const running=pair.every(f=>f.playing);
 if(wasRunning&&!running&&pair.some(f=>f.playing)&&!(ix===9&&pair.some(f=>!f.playing&&!f.paused))){
   pair.forEach(f=>f.stop());
 }
 wasRunning=running;
 const paused=pair.every(f=>f.paused);
 steps.forEach((s,i)=>s.setAttribute('aria-pressed',String(i===ix)));
 choices.value=ix;
 document.querySelector('header small').textContent=chapters[ix];
 play.disabled=false;
 play.textContent=running?'Ⅱ Пауза':paused?'▶ Продолжить':ix===9?'↻ Ещё раз':'▶ Смотреть полёт'
}
function jump(i){
 guard=true;leader=panels[0];
 api().forEach(f=>f?.go(i));wasRunning=false;guard=false;refresh()
}
play.onclick=()=>{
 const pair=api(),playing=pair.some(f=>f.playing),pause=pair.every(f=>f.paused);
 const start=Date.now(),clock=pair[0].createClock(start);guard=true;
 for(const f of pair)playing?f.stop():f.begin(start,pause,clock);
 guard=false;refresh()
};
const observed=new WeakSet();
function watch(f){
 const doc=f.contentDocument;
 if(!doc||observed.has(doc)||!f.contentWindow.hiveFlight)return;
 const obs=new MutationObserver(refresh);
 obs.observe(doc.querySelector('#tour'),{attributes:true,attributeFilter:['aria-pressed']});
 obs.observe(doc.querySelector('.counter span'),{childList:true});
 observed.add(doc);connectPane(f);refresh()
}
for(const f of panels){f.addEventListener('load',()=>watch(f));watch(f)}
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function updateMotion(){play.hidden=motion.matches;layout()}
motion.addEventListener('change',updateMotion);updateMotion();
