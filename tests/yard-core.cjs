// 同一桌、同一输入反复测试。node tests/yard-core.cjs [开包的周数]
'use strict';
const assert=require('node:assert/strict');
for(const name of ['cards-v4','school','paper'])require('../v4-proto/'+name+'.js');
const S=School,P=Paper;
const copy=x=>JSON.parse(JSON.stringify(x));
const play=(b,a,id='sand',prev=null)=>P.simulate(b,a,S.build(id,prev));
const scene=(spot,round=0,seed=1)=>{
  const s=S.fresh(seed);
  s.spot=spot;s.day=S.days.findIndex(d=>d.spots.includes(spot));s.round=round;
  s.board=P.layout(s);return s;
};
const one=id=>({cards:[P.paper(id,1,0,0,0,2,3)],pads:[],puddles:[],style:'dry'});
const first=scene('home').board;
const horse=first.cards[0],edge=P.edge(horse,2);
const run=(i,b=first,style='cup')=>play(b,P.aimAt(b.cards[0],b,style,.85,i));
const gs=S.grades;
assert.deepEqual(gs,['N','R','NR','SR','HR','PR','UR','SP','MR','SSR']);
assert.equal(Object.keys(S.deck).length,36);
assert.equal(new Set(Object.values(S.deck).map(c=>c.sheet+':'+c.tile)).size,36);
assert.equal(S.days.flatMap(d=>d.boards).reduce((a,b)=>a+b),53);
assert.equal(S.days.reduce((a,d)=>a*d.spots.length,1),8);
for(const zone of ['yard','block','city','league','nation','unknown']){
  for(const source of ['packet','craft','shop','polish','bonus','album','fate-match',undefined]){
    assert.equal(S.allowed('SSR',zone,source),zone==='nation'&&source==='fate-match');
  }
}
for(const [zone,last] of [['yard',3],['block',5],['city',6],['league',8],['nation',8]]){
  for(let i=0;i<gs.length;i++)assert.equal(S.allowed(gs[i],zone,'packet'),i<=last);
}
const original=copy(first);
const four=[0,1,2,3].map(i=>run(i));
assert.deepEqual(four.map(r=>r.flips.length),[0,0,1,0]);
assert.deepEqual(first,original);
assert.deepEqual(run(2),four[2]);
const winning=four[2];
assert.ok(winning.frames.some(frame=>frame[0].z>10&&frame[0].theta>.5));
assert.ok(winning.frames.at(-1)[0].won);
assert.equal(winning.frames.length,Math.round(winning.duration*60)+1);
assert.ok(four[0].board.cards[0].curls[0]>horse.curls[0]);
const center=P.gesture(first,horse,horse,'cup');
assert.ok(Math.abs(Math.hypot(center.dx,center.dy)-1)<1e-8);
const press=play(first,center);
assert.ok(press.pressed);assert.deepEqual(press.flips,[]);
assert.ok(press.board.cards[0].curls[2]<horse.curls[2]);
const away={...winning.aim,dx:edge.nx,dy:edge.ny};
assert.equal(play(first,away).touched.length,0);
let guided=0;
for(let offset=11;offset<=28;offset++){
  const a={x:edge.wx+edge.nx*offset,y:edge.wy+edge.ny*offset};
  for(const len of [0,28,48,80,110]){
    const toward={x:a.x-edge.nx*len,y:a.y-edge.ny*len};
    assert.deepEqual(play(first,P.gesture(first,a,toward,'cup')).flips,[1]);guided++;
  }
}
const film=copy(first);film.cards[0].id='mirror';
assert.equal(run(2,film).flips.length,0);assert.equal(run(2,film,'slice').flips.length,1);
const iron=copy(first);iron.cards[0].id='ox';
assert.equal(run(2,iron).flips.length,0);
console.log('翘边对照',JSON.stringify({degrees:four.map(r=>+(r.peak*180/Math.PI).toFixed(1)),guided,filmCup:+(run(2,film).peak*180/Math.PI).toFixed(1),filmSlice:+(run(2,film,'slice').peak*180/Math.PI).toFixed(1)}));
// 给厚卡造缝，再把同一份残局交给另一个人。
const flat=one('bear');
assert.equal(run(2,flat).flips.length,0);
const pry=play(flat,P.aimAt(flat.cards[0],flat,'knuckle',.95,0),'bear');
assert.deepEqual(pry.flips,[]);assert.ok(pry.board.cards[0].curls[2]>=25);
const ready=pry.board;
const convert=play(ready,P.aimAt(ready.cards[0],ready,'cup',.91),'sand','bear');
assert.deepEqual(convert.flips,[1]);assert.equal(convert.combo.name,'撬风口');
const steal=scene('tree');steal.board=flat;
S.settle(steal,pry);assert.equal(steal.turn,1);assert.equal(steal.board,ready);
assert.deepEqual(steal.prev,['bear',null]);
S.settle(steal,play(steal.board,P.aimAt(ready.cards[0],ready,'cup',.91)));
assert.deepEqual(steal.score,[0,1]);assert.equal(steal.round,1);
const double=scene('home',1);
const straight=P.gesture(double.board,{x:-102,y:2},{x:48,y:2},'throw');
const two=play(double.board,straight);
assert.equal(two.flips.length,2);S.settle(double,two);
assert.deepEqual(double.records,['home']);
const another=scene('tree');another.board=copy(first);
another.board.cards.push(P.paper('hare',2,-102,-48,0,3,28),P.paper('sand',3,106,-45,0,1,27));
for(let n=0;n<2;n++){
  const b=another.board;
  const r=play(b,P.aimAt(b.cards[0],b,'cup',.87));
  assert.equal(r.flips.length,1);S.settle(another,r);
  assert.equal(another.turn,n);
}
assert.deepEqual(another.score,[2,0]);
const layer=one('hare');layer.cards[0].curls[2]=25;
layer.cards.push(P.paper('pig',2,0,34,0,0,13,1));
assert.equal(P.gap(layer.cards[0],2,layer),0);
assert.ok(P.gap(layer.cards[1],0,layer)>13);
layer.cards[1].x=96;assert.ok(P.gap(layer.cards[0],2,layer)>=25);
console.log('落地、造缝、两拍换手、同桌捡漏、遮挡和双翻通过');

// 只对比物理轨迹和桌面状态，忽略联动名、动画事件和文字。
const representatives={wind:'sand',impact:'horse',heavy:'bear',ember:'red',volt:'mirror',echo:'hare'};
const testInputs=[];
for(const spot of ['home','tree','shed','tap','post','shop','gate']){
  for(const round of [0,1,2]){
    const b=scene(spot,round,543+round*93).board;
    for(const style of Object.keys(S.methods)){
      const c=b.cards.find(x=>x.level>0)||b.cards[0];
      const a=P.aimAt(c,b,style,round===0?.69:.94);
      testInputs.push([b,a]);
      if(round===1){
        const padded=copy(b);
        padded.pads.push({x:a.x,y:a.y,angle:.3,id:'hare',height:12,kick:0});
        testInputs.push([padded,a]);
      }
    }
  }
}
function actsDiffer(id,prev){
  return testInputs.some(([b,a])=>{
    const r=play(b,a,id,prev);
    if(!r.touched.length||!r.combo)return false;
    const base=play(b,a,id);
    return JSON.stringify([r.board,r.frames])!==JSON.stringify([base.board,base.frames]);
  });
}
let directions=0;
for(const [key,data] of Object.entries(S.combos)){
  const [a,b]=key.split('+').map(name=>representatives[name]);
  assert.equal(S.reaction(a,b),data);
  assert.equal(S.reaction(b,a),data);
  for(const [id,prev] of [[a,b],[b,a]]){
    assert.ok(actsDiffer(id,prev),key+' 没有物理差异 '+id);directions++;
  }
}
assert.equal(directions,30);
for(const x of Object.values(representatives))assert.equal(S.reaction(x,x),null);
const tests={home:[1,'bear','throw'],tree:[0,'sand','knuckle'],shed:[1,'bear','slice'],
  tap:[0,'sand','slice'],court:[0,'sand','knuckle'],post:[0,'sand','cup'],shop:[0,'sand','cup']};
for(const [spot,[i,id,style]] of Object.entries(tests)){
  const s=scene(spot,i%3,i+1),b=s.board;
  const a=P.aimAt(b.cards[i%b.cards.length],b,style,.96,i%4);
  if(spot==='post')b.pads=[{x:a.x,y:a.y,id:'hare',angle:.45,kick:0,height:12}];
  const r=play(b,a,id,spot==='shop'?'bear':null);
  S.settle(s,r);assert.deepEqual(s.records,[spot]);
  const next=scene(S.days[s.day+1].spots[0]);
  next.history[s.day]={spot};next.records=s.records.slice();
  assert.equal(S.borrowed(next),S.keepsakes[spot]);
  assert.notDeepEqual(S.held(next).mod,S.build('sand').mod);
  next.day++;assert.equal(S.borrowed(next),null);
}
for(const [k,f] of S.finds.entries()){
  const s=scene('shop');
  s.week=k+1;s.secret='found';s.owned=[f.mask];s.album=[f.mask];
  s.craftLeft=1;assert.ok(S.equip(s,f.mask,1));assert.ok(S.craft(s,f.mask,'clip'));
  assert.ok(!S.awaken(s));assert.ok(!S.craft(s,f.mask,'fold'));
  const style=['cup','knuckle','slice','cup'][k];
  const b=copy(k===2?scene('home',1).board:first);
  s.board=b;
  const a=style==='slice'?{...straight,style}:P.aimAt(b.cards[0],b,style,.92);
  const miss=play(b,{x:-160,y:-2,dx:-1,dy:0,style,power:.82},f.mask);
  S.settle(s,miss);assert.equal(s.secret,'found');assert.equal(s.prev[0],null);
  // 跳过一手的归属不触发任何识名。重新由玩家出手。
  assert.equal(s.turn,1);s.turn=0;
  S.settle(s,play(s.board,a,f.mask));assert.equal(s.secret,'ready');
  assert.ok(S.awaken(s));assert.ok(!S.awaken(s));
  assert.deepEqual(s.owned,[f.real]);assert.deepEqual(s.album,[f.mask,f.real]);
  assert.equal(s.hand[1],f.real);assert.equal(s.mods[f.real],'clip');
  assert.equal(s.mods[f.mask],undefined);assert.equal(S.deck[f.real].grade,'N');
  assert.ok(testInputs.some(([b,a])=>{
    const original=play(b,a,f.mask),real=play(b,a,f.real);
    if(!real.touched.length)return false;
    if(f.real==='monkey')return real.popped;
    if(f.real==='weaver')return real.links>=1&&real.events.some(e=>e.kind==='spark'&&e.x!==e.fromX);
    if(f.real==='jigong')return a.style==='cup'&&real.events.some(e=>e.kind==='gust'&&e.size===116);
    return a.style==='throw'&&b.cards.some(x=>x.level)&&JSON.stringify(original.frames)!==JSON.stringify(real.frames);
  }),f.real+' 识名后的独有手法没有生效');
}
console.log('六种流派，联动双向物理差异',directions,'个方向。七个朋友约定和四次识名通过。');
const weekCount=Number(process.argv[2]||10000),tally=Object.fromEntries(gs.map(g=>[g,0]));
let srWeeks=0;
for(let i=0;i<weekCount;i++){
  const s=S.fresh((i*5257+34)>>>0);s.week=1+i%4;
  for(let day=0;day<5;day++){
    s.day=day;s.round=2;
    const spots=S.days[day].spots;s.spot=spots[(i>>Math.max(day-1,0)&1)%spots.length];
    s.mode='pack';s.bag=S.packFor(s);
    const sealed=copy(s.bag);
    assert.deepEqual(S.packFor(s),sealed);
    assert.equal(sealed.ids.length,3);
    if(day===2)assert.equal(sealed.ids[2],S.find(s).mask);
    assert.ok(!S.reveal(s));s.bag.tear=1;
    while(s.bag){
      const b=s.bag,id=b.ids[b.index];tally[S.deck[id].grade]++;
      b.pull=.64;assert.ok(!S.reveal(s));assert.ok(!S.putAway(s));
      b.pull=1;assert.ok(S.reveal(s));assert.ok(!S.reveal(s));assert.ok(S.putAway(s));
    }
    assert.equal(s.mode,day===4?'end':'route');
  }
  assert.equal(new Set(s.owned).size,15);
  assert.equal(s.craftLeft,4);
  if(s.owned.some(id=>S.deck[id].grade==='SR'))srWeeks++;
}
assert.equal(tally.SSR,0);
assert.equal(gs.slice(4).reduce((sum,g)=>sum+tally[g],0),0);
assert.equal(Object.values(tally).reduce((a,b)=>a+b,0),weekCount*15);
const invalid=S.fresh(13);invalid.mode='pack';invalid.bag={ids:['monkey'],index:0,tear:1,pull:1};
assert.throws(()=>S.reveal(invalid),/不合法/);
console.log('纸袋分布',JSON.stringify({weekCount,packs:weekCount*5,cards:weekCount*15,srWeeks,tally}));
const free=S.fresh(42);free.mode='end';free.wins=2;free.score=[6,9];free.hand[0]='horse';free.owned=['horse'];free.album=['horse'];
assert.equal(S.beginPractice(free),true);
const oldBoard=copy(free.board);S.resetPractice(free,false);
const r=play(free.board,P.aimAt(free.board.cards[1],free.board));
S.settle(free,r);assert.deepEqual(free.score,[6,9]);assert.equal(free.turn,0);assert.equal(free.allShots,0);
S.resetPractice(free,true);assert.deepEqual(free.board,oldBoard);
S.endPractice(free);assert.equal(free.mode,'end');
const again=S.fresh(73,free);assert.equal(again.week,2);
assert.deepEqual(again.album,['horse']);assert.deepEqual(again.owned,[]);assert.equal(again.wins,0);
assert.deepEqual(again.hand,S.starter);assert.equal(again.records.length,0);
console.log('周六重摆、跨周收藏和当周清零通过');
