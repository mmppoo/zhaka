// 策略比较。无界面固定步长，不用脚本运行时间充当真实试玩时长。
const assert=require('node:assert/strict');
for(const f of ['cards-v4','school','paper'])require('../v4-proto/'+f+'.js');
const S=School,P=Paper;
function player(s,kind,standardAim=false){
  const b=s.board,r=S.rngFor(s,105773+1061*s.shots);
  const ranked=b.cards.map(c=>({c,rank:P.best(c,b).lift/Math.sqrt(P.mat(c).mass)+c.level*8})).sort((a,b)=>b.rank-a.rank);
  const c=kind==='learn'&&r()<.4?S.choose(b.cards,r):ranked[0].c;
  const tip=P.best(c,b),mat=P.mat(c);
  let id='sand',style='cup';
  if(kind!=='cup'){
    if(mat.id==='film'){style='slice';id=s.owned.includes('horse')?'horse':'sand';}
    if(mat.mass>1.25&&tip.lift<14){style='knuckle';id='bear';}
    if(kind==='mix'&&mat.mass>1.25&&tip.lift>14&&s.prev[0]==='sand'){style='throw';id='bear';}
  }
  if(kind==='learn'&&s.day&&r()<.28){style=S.choose(Object.keys(S.methods),r);id=S.choose(s.hand,r);}
  if(kind==='mix'&&s.secret==='found')id=S.find(s).mask;
  if(kind==='mix'&&s.secret==='known'&&r()<.24)id=S.find(s).real;
  if(!s.hand.includes(id))S.equip(s,id,2);
  const noise=kind==='learn'?.66:kind==='cup'||standardAim?.32:.15;
  const a=P.aimAt(c,b,style,1-r()*.55*noise);
  const angle=Math.atan2(a.dy,a.dx)+(r()-.5)*noise*1.35;
  a.dx=Math.cos(angle);a.dy=Math.sin(angle);
  a.x+=(r()-.5)*noise*32;a.y+=(r()-.5)*noise*32;
  return {aim:a,striker:S.held(s,id)};
}
function test(n,strategy){
  const kind=strategy==='adapt'?'mix':strategy;
  let max=0,blocks=0,won=0,our=0,turns=0,secs=0,exposed=0,flips=0,linked=0,total=0;
  const days=[0,0,0,0,0],worst=[];
  for(let i=0;i<n;i++){
    const s=S.fresh(i*5257+34);let run=0;
    while(s.mode!=='end'){
      if(s.mode==='route'){
        if(kind==='mix')S.craft(s,['sand','bear','horse','rock'][s.day],['fold','clip','powder','clip'][s.day]);
        S.startDay(s,S.days[s.day+1].spots[(i>>s.day&1)%S.days[s.day+1].spots.length]);
        continue;
      }
      if(s.mode==='pack'){
        if(s.score[0]>s.score[1])days[s.day]++;
        s.bag.tear=s.bag.pull=1;assert.ok(S.reveal(s));
        while(s.bag){
          S.putAway(s);
          if(s.bag){s.bag.pull=1;assert.ok(S.reveal(s));}
        }
        continue;
      }
      if(!s.board)s.board=P.layout(s);
      if(s.shots>=42){blocks++;if(worst.length<3)worst.push([s.seed,s.spot,s.round,s.board.cards.map(c=>[c.id,Math.round(c.x),Math.round(c.y),c.curls.map(Math.round)])]);break;}
      if(s.secret==='ready')S.awaken(s);
      max=Math.max(s.shots+1,max);
      const {aim,striker}=s.turn?P.friend(s):player(s,kind,strategy==='adapt');
      const result=P.simulate(s.board,aim,striker,false);
      turns++;secs+=result.duration;run++;
      if(!s.turn){
        our++;flips+=result.flips.length;
        if(result.combo)linked++;
      }
      assert.equal(s.board.cards.length,result.board.cards.length+result.flips.length);
      S.settle(s,result);
    }
    total+=run;
    if(s.secret==='known')exposed++;
    if(s.wins>=3)won++;
  }
  const pc=x=>+(x*100).toFixed(1);
  console.log(JSON.stringify({kind:strategy,n,blocks,win:pc(won/n),vs:days.map(d=>pc(d/n)),shots:+(total/n).toFixed(1),
    human:+(our/n).toFixed(1),max,linked:pc(linked/our),turnOver:pc(flips/our),simulationSeconds:+(secs/n).toFixed(1),
    known:pc(exposed/n),worst}));
  assert.equal(blocks,0,'超过 42 拍未结束的牌局需要复查');
}
if(require.main===module)for(const kind of ['learn','cup','adapt','mix'])test(Number(process.argv[2]||100),kind);
module.exports={player};
