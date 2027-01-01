// 界面边界检查。只在隔离的测试用户里装入指定版面，与完整触摸测试分开。
import {browser,sleep} from '../scripts/test-browser.mjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const load=createRequire(import.meta.url);
for(const name of ['cards-v4','school','paper'])load('../v4-proto/'+name+'.js');
const S=School,P=Paper,b=await browser('preview/after-school.html',390,844,1.5);
const {js,click,touch,send,viewport,snap,until}=b;
const key="zhaka.wutong.1";
async function set(s){
 const item=await send('Page.addScriptToEvaluateOnNewDocument',{source:"localStorage.setItem('"+key+"',"+JSON.stringify(JSON.stringify(s))+")"});
 await send('Page.reload');await sleep(260);await b.ready();
 await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:item.identifier});
}
function use(wk=1,mode='end',day=4,route=0){
 const s=S.fresh(31415926);s.week=wk;
 for(let d=0;d<=day;d++){
  s.day=d;s.round=2;
  const idx=(route>>Math.max(0,d-1)&1)%S.days[d].spots.length;
  s.spot=S.days[d].spots[idx];s.score=d?[2,S.days[d].boards.reduce((a,b)=>a+b)-2]:[5,0];
  if(mode==='play'&&d===day){s.mode='play';s.board=P.layout(s);s.turn=0;break;}
  s.history.push({day:d,spot:s.spot,score:s.score.slice(),won:false});s.fame=1;
  if(d<4)s.records.push(s.spot);
  s.mode='pack';s.bag=S.packFor(s);
  if(mode==='pack'&&d===day)break;
  while(s.bag){s.bag.tear=1;s.bag.pull=1;S.reveal(s);S.putAway(s);}
 }
 return s;
}
const shapes=[[320,568],[360,800],[390,844],[430,932],[540,960],[768,1024],[1440,810]];
let tests=0;
async function bounds(view){
 await sleep(120);
 const result=await js(`(()=>{
  const frame=document.querySelector('#game').getBoundingClientRect(),o=document.querySelector('#overlay');
  const items=[...(o.hidden?document.querySelectorAll('#game > section button,.speech,#ability,#coach'):o.querySelectorAll('button,.packet-top,#packCopy,#packCount,#routeText,.sheethead,#reprint'))];
  const faults=[];
  for(const el of items){
   if(el.closest('.scroll')||el.matches('.past')||!el.getClientRects().length)continue;
   const r=el.getBoundingClientRect(),off=Math.max(0,frame.left-r.left,r.right-frame.right,frame.top-r.top,r.bottom-frame.bottom);
   if(off>1.5)faults.push([el.id||el.innerText.slice(0,15),Math.round(off)]);
  }
  const guide=document.querySelector('.walked polyline')?.getAttribute('points');
  if(guide&&guide.includes('undefined'))faults.push(['错误地图路径',guide]);
  const pp=document.querySelector('.packet-top p'),stage=document.querySelector('#packstage');
  if(pp&&pp.getBoundingClientRect().bottom>stage.getBoundingClientRect().top+1)faults.push(['袋口文字越界',pp.innerText.slice(0,10)]);
  return faults;
 })()`);
 tests++;if(result.length){console.log('布局问题',view,result);await snap('bad-'+view,100);}
 return result.length;
}
let issues=0;
async function matrix(view){
 for(const [w,h] of shapes){await viewport(w,h,1.5);issues+=await bounds(view+w);if(w===320||w===1440)await snap('size-'+view+w,10);}
 await viewport(390,844,1.5);
}
try{
 await matrix('home');
 for(let route=0;route<8;route++){
  const s=use(1,'route',3,route);
  await set(s);issues+=await bounds('map'+route);
  if(route===4)await snap('walk4');
  if(route===7)await matrix('route');
 }
 await set(use(1,'pack',2,2));await matrix('pack');
 await click('tear');await click('pull');await click('pull');await sleep(400);await matrix('reveal');
 for(let w=1;w<=4;w++){
  const s=use(w,'play',3,3);s.secret='ready';S.equip(s,S.find(s).mask,1);await set(s);
  await click('bag');await click('polish');await sleep(250);
  if(w===4)await matrix('scratch');
  for(let j=0;j<13&&await js('!!document.querySelector("[data-act=wipe]")');j++)await click('wipe');
  assert.equal(await js("JSON.parse(localStorage.getItem('zhaka.wutong.1')).secret"),'known');
  await snap('recognition'+w);await click('known');
  assert.match(await js('document.body.innerText'),new RegExp(S.deck[S.find(s).real].name));
 }
 await set(use(3));await matrix('loss');assert.match(await js('document.body.innerText'),/明天，井盖边见/);
 await click('bag');await sleep(310);
 const getScroll=()=>js("document.querySelector('#bookScroll').scrollTop");
 await touch('touchStart',190,601);for(let i=1;i<=8;i++){await touch('touchMove',190,601-i*40);await sleep(24);}
 await touch('touchEnd');await sleep(370);
 assert.ok((await getScroll())>150,'手指没法滚动书包');await snap('book-scrolled');
 await click('close');await click('saturday');await matrix('saturday');
 await click('place-start');await matrix('practice');
 await click('map');await click('again');assert.equal(await js("JSON.parse(localStorage.getItem('zhaka.wutong.1')).week"),4);
 const errors=b.events.filter(e=>e.method==='Runtime.exceptionThrown'||e.method==='Log.entryAdded'&&e.params.entry.level==='error');
 console.log({tests,issues,errors:errors.length});if(errors.length)console.log(JSON.stringify(errors[0]).slice(-600));
 assert.equal(errors.length,0);assert.equal(issues,0);
}finally{await b.close();}
