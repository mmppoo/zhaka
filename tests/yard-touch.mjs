/* 在隔离的 Chrome 配置里从空存档真实触摸。不写存档，不跳过回合，不调用发卡接口。 */
import assert from 'node:assert/strict';
import {browser,sleep} from '../scripts/test-browser.mjs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
for(const n of ['cards-v4','school','paper'])require('../v4-proto/'+n+'.js');
const {player}=require('./yard-balance.cjs');
const S=School;
const url=process.argv[2]||'v4-proto/after-school.html',prefix=process.argv[3]||'week';
const path=process.argv[6]==='tree'?['tree','court','post','gate']:['shed','tap','shop','gate'];
const b=await browser(url,Number(process.argv[4]||390),Number(process.argv[5]||844),2);
const {js,click,send,touch,until,snap}=b;
const KEY="JSON.parse(localStorage.getItem('zhaka.wutong.1'))",state=()=>js(KEY);
const read=sel=>js('JSON.parse(JSON.stringify(document.querySelector('+JSON.stringify(sel)+').getBoundingClientRect()))');
const photo=async(name,delay=200)=>snap(prefix+'-'+name,delay);
const reload=async()=>{await send('Page.reload');await sleep(220);await b.ready();};
const act=async a=>{
  const target='[data-act="'+a+'"]';
  const scroll=await js(`(()=>{const el=document.querySelector('#overlay ${target}');const view=el?.closest('.scroll');if(!view)return false;
    const box=el.getBoundingClientRect(),clip=view.getBoundingClientRect();
    if(box.bottom>clip.bottom||box.top<clip.top){el.scrollIntoView({block:'center'});return true;}return false;})()`);
  if(scroll)await sleep(110);
  await click(a);await sleep(132);
};
async function drag(x,y,u,v,steps=6){
  await touch('touchStart',x,y);
  for(let i=1;i<=steps;i++){
    await touch('touchMove',x+(u-x)*i/steps,y+(v-y)*i/steps);await sleep(15);
  }
  await touch('touchEnd');await sleep(70);
}
const overlays=()=>js("!!document.querySelector('#overlay:not([hidden])')");
const results={days:[],bags:0,cards:0,shots:0,reloads:0};
const start=Date.now();
async function continueOnce(){
  const previous=await state();await reload();const after=await state();
  assert.deepEqual(after,previous,'重进后存档变了');results.reloads++;
}
async function open(){
  await until('!!document.querySelector("#packet")',6500);
  let s=await state(),p=await read('#packet');
  await photo('pack'+s.day);
  if(!s.day){
    await drag(p.left+12,p.top+21,p.left+p.width*.35,p.top+18);
    const partial=(await state()).bag.tear;assert.ok(partial>0&&partial<1);
    await continueOnce();
  }
  await drag(p.left+8,p.top+20,p.right-5,p.top+20);
  assert.equal((await state()).bag.tear,1);
  await sleep(260);
  for(let n=0;n<3;n++){
    s=await state();const id=s.bag.ids[n];
    assert.ok(!s.owned.includes(id));assert.ok(!s.bag.shown);
    if(!s.day&&n===0){
      await drag(p.left+p.width/2,p.bottom-42,p.left+p.width/2,p.bottom-121);
      const partial=(await state()).bag.pull;assert.ok(partial>0&&partial<1);
      await continueOnce();await photo('peek');
    }
    await drag(p.left+p.width/2,p.bottom-37,p.left+p.width/2,p.top+30);
    const open=await state();
    assert.equal(open.bag.shown,true);assert.ok(open.owned.includes(id));assert.notEqual(S.deck[id].grade,'SSR');
    results.cards++;
    if(!n||id==='rock')await photo('reveal'+s.day+n,355);
    if(id==='horse'||id==='rock'||(s.day===4&&n===2)){
      const slot=s.day===4?1:2;
      await act('take');await act('take-slot-'+slot);assert.equal((await state()).hand[slot],id);
    }
    if(s.day===2&&n===2)await continueOnce();
    await act('next-card');
  }
  results.bags++;s=await state();
  results.days.push({day:s.day,shots:s.allShots,other:s.rivalShots,score:s.score,secret:s.secret,combos:s.combos.length});
  console.log('收摊',JSON.stringify(results.days.at(-1)));
}
async function route(){
  const before=await state();
  const goal=path[before.day];
  await act('route-'+goal);await photo('map'+before.day);
  await act('bag');
  if(before.day===0)await photo('hand');
  const id=['sand','bear','rock','horse'][before.day];
  await act('inspect-'+id);
  if(before.day===0)await photo('detail');
  const mod=['fold','clip','clip','powder'][before.day];
  await act('craft-'+mod);assert.equal((await state()).mods[id],mod);
  await act('back-book');await act('close');assert.equal((await state()).nextSpot,goal);
  if(before.day===0){
    assert.ok(before.records.includes('home'),'从左向右飞卡没有完成阿满的约定');
    assert.match(await js('document.querySelector("#routeText").textContent'),/瓶盖/);
    await continueOnce();
  }
  await act('go');
  assert.equal((await state()).spot,goal);
}
async function rub(){
  await act('bag');await act('polish');const box=await read('#oldInk');
  for(let j=0;j<8;j++){
    const y=box.top+box.height*(.08+j*.12);
    await drag(box.left+9,y,box.right-12,y+10,17);
    if(j===0){await photo('rubbing');await continueOnce();await act('bag');await act('polish');}
    if((await state()).secret==='known')break;
  }
  const r=await state();assert.equal(r.secret,'known');assert.ok(r.owned.includes('monkey')&&!r.owned.includes('rock'));
  assert.equal(r.mods.monkey,'clip');assert.equal(r.hand[r.selected],'monkey');
  await photo('realname',500);await act('known');await continueOnce();
}
async function shoot(s){
  const original=s.hand.slice();
  let {aim:a,striker}=player(s,'mix');
  if(!s.day&&s.round===1&&!s.shots){
    a={x:-102,y:2,dx:1,dy:0,power:1,style:'throw'};striker=S.build('sand');
  }
  if(s.secret==='known'&&!results.monkey){striker=S.build('monkey');results.monkey=true;}
  const slot=original.indexOf(striker.id);
  if(slot>=0&&s.selected!==slot)await act('pick-'+slot);
  if(s.style!==a.style)await act('method-'+a.style);
  const t=await state();
  assert.equal(t.style,a.style);
  let bx=a.x,by=a.y;
  if(Math.hypot(bx,by)>172){const scale=172/Math.hypot(bx,by);bx*=scale;by*=scale;}
  const b=await read('#field'),k=b.width/356,x=b.left+b.width/2+bx*k,y=b.top+b.height/2+by*k;
  const length=(a.power-.19)*112*k;
  await drag(x,y,x+a.dx*length,y+a.dy*length);
  if(!results.shots)await photo('hit',143);
  if(t.practice)await until(KEY+'.shots>0||'+KEY+'.practice.editing',6500);
  else {await until(KEY+'.allShots>'+t.allShots,6500);results.shots++;}
}
try{
  let initial=await state();
  assert.equal(initial.week,1);assert.equal(initial.allShots,0);
  await photo('first');await act('map');await act('zoom-out');await act('close');
  await act('help');await act('help-pair');await photo('pair');await act('close');
  let rounds=new Set(),sawAI=false;
  for(let turns=0;turns<320;turns++){
    const s=await state();
    if(s.mode==='end')break;
    if(s.mode==='pack'){await open();continue;}
    if(s.mode==='route'){await route();continue;}
    if(!s.board){await sleep(180);continue;}
    if(s.turn){
      if(!sawAI){await continueOnce();await photo('rival',350);sawAI=true;}
      await until(KEY+'.turn===0||'+KEY+'.mode!=="play"',11500);
      continue;
    }
    assert.equal(await overlays(),false);
    if(s.secret==='ready'){await rub();continue;}
    const id=s.day+'-'+s.round;
    if(!rounds.has(id)){
      rounds.add(id);await photo('table'+id);
      if(s.day===1&&s.round===1)await continueOnce();
    }
    await shoot(s);
  }
  const final=await state();
  assert.equal(final.mode,'end');assert.equal(rounds.size,15);assert.equal(results.cards,15);assert.equal(results.bags,5);
  assert.equal(final.history.length,5);assert.equal(final.owned.length,15);assert.equal(final.secret,'known');
  await photo('end');await continueOnce();
  await act('bag');await act('book-notes');await photo('notes');await act('close');
  await act('saturday');assert.equal((await state()).practice.editing,true);
  await photo('saturday');await act('place-add');await act('place-turn');await act('place-curl');await act('place-rain');
  const lid=await read('#field');
  await drag(lid.left+.4*lid.width,lid.top+.325*lid.width,lid.left+.435*lid.width,lid.top+.57*lid.width);
  const custom=(await state()).board;assert.equal(custom.cards.length,4);assert.equal(custom.puddles.length,1);
  assert.ok(custom.cards[3].y>-12,'第四张卡没有被拖走');
  assert.equal((await state()).hand[1],final.owned.at(-1),'周五最后一张卡没有带到周六');
  await act('place-start');await photo('saturdayplay');await continueOnce();
  const practice=await state();await shoot(practice);assert.equal((await state()).turn,0);
  if(!(await state()).practice.editing)await act('remake');
  assert.deepEqual((await state()).board,custom);await act('map');
  assert.equal((await state()).mode,'end');assert.deepEqual((await state()).history,final.history);
  await act('again');const next=await state();assert.equal(next.week,2);assert.notEqual(next.seed,final.seed);
  assert.deepEqual(next.album,final.album);assert.equal(next.owned.length,0);
  const errors=b.events.filter(e=>e.method==='Runtime.exceptionThrown'||e.method==='Log.entryAdded'&&e.params.entry.level==='error'||e.method==='Runtime.consoleAPICalled'&&e.params.type==='error');
  console.log('浏览器异常',errors.length,errors.map(e=>e.params.entry?.text||e.params.exceptionDetails?.text).slice(-3));
  assert.equal(errors.length,0);
  console.log('全周完成',JSON.stringify({...results,path,seed:final.seed,rival:final.rivalShots,won:final.wins,combos:final.combos.length,lent:final.records,seconds:+((Date.now()-start)/1000).toFixed(1)}));
}catch(e){
  await photo('error');console.error('失败现场',await js("document.body.innerText.slice(-660)"),(await state())?.day);throw e;
}finally{await b.close();}
