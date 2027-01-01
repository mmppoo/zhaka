/* 放学篇的纸卡、手艺、同伴、收摊和一周的进度。实际落地朝向由 paper.js 给出。 */
(function(host){
  'use strict';
  const Cards=host.V4Cards;
  const schoolNames={wind:'掀风',impact:'撞击',heavy:'重压',ember:'爆燃',volt:'霜电',echo:'接力'};
  const grades=Cards.GRADES.map(g=>g.id);
  const printRun=[
    // 图集按行读取。perk 为实拍参数，数字是相对普通手法的增量。
    ['horse','白龙马','R','thin','impact','踏浪','斜切时冲得更远',{slice:.34}],
    ['sand','沙僧','N','thin','wind','流沙河','拱掌的风口更宽',{width:.25}],
    ['pig','猪八戒','R','thick','heavy','倒打一耙','扣角能同时撬高两边',{pry:9}],
    ['bear','黑熊精','N','thick','heavy','借山力','打厚纸时更容易起边',{thick:.24}],
    ['hare','玉兔','N','thin','echo','捣药','垫卡弹出去时更有劲',{pad:.22}],
    ['fan','铁扇公主','SR','thin','wind','芭蕉扇','大风能带起更远的邻卡',{wake:52}],
    ['thunder','雷公','R','thick','volt','擂鼓','沿湿卡传出更强的一震',{shock:.35}],
    ['mirror','电母','R','film','volt','照影','亮膜的吸力大幅减弱',{dry:.65}],
    ['lotus','哪吒','NR','thin','ember','风火轮','触到邻卡时再震一下',{crash:.4}],
    ['bull','牛魔王','SR','iron','heavy','顶山','飞卡能拆开压在一起的两张',{split:.6}],
    ['bird','精卫','N','thick','echo','填海','留在井盖上的卡垫得更高',{bridge:12}],
    ['eye','二郎神','NR','film','impact','开天眼','斜切路线更窄，但能打得更远',{reach:55,width:-.11}],
    ['moon','嫦娥','R','thin','wind','奔月','轻轻送风也能吹动卷边',{soft:.33}],
    ['bow','后羿','N','thick','impact','穿云','飞卡的去势更远',{reach:44}],
    ['flame','祝融','NR','thick','ember','火神','散开的热浪能撬高纸边',{flare:12}],
    ['king','东海龙王','SR','film','volt','翻江','命中时会洒下一小汪水',{rain:58}],
    ['red','红孩儿','N','thin','ember','三昧火','火浪能烧到更远的卡边',{wake:29}],
    ['ox','青牛精','N','iron','impact','青牛角','撞到井沿时弹得更高',{rim:.32}],
    ['rock','无名石','N','thick','heavy','缺了一角','背面透出半截红金相间的细棍',{pry:4}],
    ['monkey','孙悟空','N','thick','echo','筋斗云','借落地再跳一步，震起身边的卡',{somersault:true,pad:.14}],
    ['nuwa','女娲','SR','thick','echo','补天','拍到垫卡会把附近的纸边一起垫高',{bridge:17,pad:.16}],
    ['turtle','玄武','NR','iron','heavy','龟甲','砸进叠卡时，底下那张也会松动',{split:.4}],
    ['tiger','白虎','R','thick','impact','下山','撞到别张卡时传力更足',{crash:.34}],
    ['sunbird','朱雀','NR','thin','ember','振翅','火浪和轻风一起扩散',{wake:18,width:.16}],
    ['carp','鲤鱼','N','film','volt','跃龙门','湿纸上能多借一股劲',{wet:.28}],
    ['princess','小龙女','R','film','volt','吐珠','落点留一小片水渍，能传电',{rain:39}],
    ['hound','哮天犬','N','thin','impact','追风','斜切时多冲一小段',{slice:.18}]
  ];
  const deck=Object.fromEntries(printRun.map(([id,name,grade,mat,school,move,tip,perk],i)=>{
    const def={id,name,grade,mat,school,move,tip,perk,sheet:'legends'+(Math.floor(i/9)+1),tile:i%9,
      caption:schoolNames[school]+'  ·  '+move};
    return [id,def];
  }));
  // 所有章都先验证印级来源，再把对应印张交给开袋器。识名不经过发卡流程。
  const zoneCaps={yard:'SR',block:'PR',city:'UR',league:'MR',nation:'SSR'};
  function allowed(grade,zone,source){
    if(grade==='SSR')return zone==='nation'&&source==='fate-match';
    return grades.includes(grade)&&grades.indexOf(grade)<=grades.indexOf(zoneCaps[zone]);
  }
  const methods={
    cup:['拱掌','从翘边外，朝卡里划','对准翘边送风'],
    knuckle:['扣角','敲一头，撬起另一头','贴着卡角敲'],
    slice:['斜切','顺着你想撞的方向划','推着亮膜卡撞'],
    throw:['飞卡','顺着卡堆甩，留下垫卡','留张卡垫脚']
  };
  const crafts={
    fold:['折角','风更容易钻进窄缝',{gap:5}],
    clip:['配重','飞卡和推撞更有力',{weight:.24}],
    powder:['涂粉','削弱水膜和亮膜的吸力',{dry:.52,wet:.12}]
  };
  const combos={};
  const pair=(a,b)=>[a,b].sort().join('+');
  function link(a,b,name,tip,perk){combos[pair(a,b)]={name,tip,perk};}
  link('wind','impact','顺风车','迎风推得远，擦到井沿会反弹',{slice:.32,rim:.21});
  link('wind','heavy','撬风口','把窄缝撑大，厚卡也吃风',{gap:7,thick:.17});
  link('wind','ember','火借风势','翻起的热浪传得更远',{wake:48,flare:10,hot:true});
  link('wind','volt','吹散水膜','风能掀起湿卡和亮膜',{dry:.72,wet:.25});
  link('wind','echo','回风','接力点间隔更远也够得到',{bridge:9,pad:.29,reach:34});
  link('impact','heavy','撞山','推着重卡冲，拆开底下的叠卡',{split:.42,weight:.25});
  link('impact','ember','打火石','卡撞卡，火星震开纸边',{crash:.42,flare:12,hot:true});
  link('impact','volt','水漂','留下一块湿地，卡沿水滑行',{rain:44,slice:.31});
  link('impact','echo','回力镖','垫卡射得更远，碰沿能再弹',{pad:.31,rim:.33});
  link('heavy','ember','爆米花','重拍的气浪让邻卡翘角',{pry:8,flare:19,hot:true});
  link('heavy','volt','闷雷','落点周围一圈一起松动',{shock:.28,quake:19});
  link('heavy','echo','垫山石','留垫更高，叠堆挡不住',{bridge:15,split:.36});
  link('ember','volt','水汽冲','遇水冒汽，湿卡同时弹起',{steam:true,dry:.54,shock:.4});
  link('ember','echo','引火线','气浪也从垫卡处冒出来',{pad:.3,hot:true,flare:17});
  link('volt','echo','隔水传声','接力点洒水，连到另一张湿卡',{shock:.42,bridge:8,rain:40});
  function reaction(prev,now){
    return prev&&now ? combos[pair(deck[prev].school,deck[now].school)]||null : null;
  }
  function build(id,prev=null,craft=null){
    const def=deck[id], combo=reaction(prev,id), mod={};
    for(const props of [def.perk,combo?.perk,crafts[craft]?.[2]]){
      if(!props)continue;
      for(const [k,v] of Object.entries(props))mod[k]=typeof v==='number'?(mod[k]||0)+v:v;
    }
    return {id,def,combo,mod};
  }
  // 每天两条实际步行路线会改变当日牌堆、场地和卡包倾向。坐标依据手绘实景。
  const places={
    home:['三号楼下',.39,.538,'阿满把书包一扔，给你腾了个蹲的地方。','dry','wind'],
    tree:['梧桐树下',.47,.5,'树荫底下，最适合用风掀开厚卡。','thick','heavy'],
    shed:['自行车棚',.70,.482,'贴着铁圈撞，别让车轱辘挡了手。','rim','impact'],
    tap:['水龙头边',.158,.547,'水还没干，雨桐的亮膜卡滑得飞快。','wet','volt'],
    court:['学校球场',.884,.385,'红跑道上风大，阿满拿书包压住了卡。','air','wind'],
    post:['旧报栏边',.26,.746,'卡堆得老高，飞一张过去垫脚。','stack','echo'],
    shop:['沈婆婆的小卖部',.614,.754,'太阳晒得铁盖发烫，几张连着翘边。','heat','ember'],
    gate:['小区南门',.475,.787,'对面院子的孩子已经到齐了。','mix',null]
  };
  const days=[
    {name:'周一',kid:'阿满',art:'monday',spots:['home'],boards:[1,2,2],
      speech:['没带卡？这张借你。先把我的马翻过来！','两张挨着呢。你说，能不能一下全翻？','瞧我把它俩摞起来。手别往中间拍啊。'],
      out:'“明天还来啊！我把石头也叫上。”'},
    {name:'周二',kid:'石头',art:'tuesday',spots:['tree','shed'],boards:[3,3,3],
      speech:['阿满说你厉害。这张我粘了两层，试试？','刚才那下我看清了。来，咱俩换一边。','这三张谁翻了归谁。楼上喊我吃饭啦！'],
      out:'石头趴在车棚边，冲楼上喊。“雨桐！明天把你那套亮皮的拿来！”'},
    {name:'周三',kid:'雨桐',art:'wednesday',spots:['tap','court'],boards:[3,3,5],
      speech:['把卡套上这层膜，雨就淋不坏了。','我让它从这头滑到那头，你躲着点儿。','最后一把。沈婆婆给咱留了包旧的。'],
      out:'沈婆婆翻出一包褪了色的卡。“这批印串了，挑来挑去，最后都剩下块石头。”'},
    {name:'周四',kid:'阿满',art:'thursday',spots:['post','shop'],boards:[3,5,5],
      speech:['带了那张石头吗？我翻来覆去看了一晚上。','你看，上头那俩窗户，都是来看你的。','刚才有人来问，明天下午能不能等一等。'],
      out:'阿满把最后一口汽水留给你。“明天南门口，他们点名要跟你打一场。”'},
    {name:'周五',kid:'小川',art:'friday',spots:['gate'],boards:[5,5,5],
      speech:['我弟说他没看清。今天换我来看看。','我把最不好翻的放底下。你找得着缝吗？','就剩这一摊。那边看的人，往后退半步啊！'],
      out:'晚饭的香味从楼道里飘出来。有人把一张卡背朝上塞进了你书包。'}
  ];
  const nicknames=['楼下的新朋友','会看风的那个','井盖边的小高手','梧桐院的快手','南门口的名人'];
  function rand(seed){
    let n=seed>>>0;
    return function(){n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296;};
  }
  const choose=(list,r)=>list[Math.floor(r()*list.length)];
  function rngFor(s,offset){
    return rand(s.seed + 160033*s.day+1013*s.round+197*Object.keys(places).indexOf(s.spot)+offset);
  }
  function fresh(seed,old){
    return {version:1,seed:seed>>>0,week:(old?.week||0)+1,album:old?.album.slice()||[],best:old?.best||0,
      day:0,round:0,spot:'home',history:[],score:[0,0],turn:0,streak:0,shots:0,allShots:0,rivalShots:0,
      prev:[null,null],hand:['sand','bear','hare'],owned:[],selected:0,style:'cup',mods:{},board:null,
      mode:'play',bag:null,secret:'hidden',wins:0,fame:0,records:[],sounds:old?.sounds??true,
      notes:[],noFlip:0,combos:[],bestChain:0,choices:[],craftLeft:0,hitCount:0};
  }
  const starter=['sand','bear','hare'];
  const allOwned=s=>starter.concat(s.owned);
  function equip(s,id,slot){
    if(!allOwned(s).includes(id)||slot<0||slot>=3||!Number.isInteger(slot))return false;
    const old=s.hand.indexOf(id);
    if(old>=0)s.hand[old]=s.hand[slot];
    s.hand[slot]=id;s.selected=slot;
    return true;
  }
  function craft(s,id,key){
    if(!s.craftLeft||!crafts[key]||!allOwned(s).includes(id)||s.mods[id])return false;
    s.mods[id]=key;s.craftLeft--;return true;
  }
  function awaken(s){
    if(s.secret!=='ready'||!s.owned.includes('rock'))return false;
    if(deck.rock.grade!==deck.monkey.grade)throw Error('识名不能改变印级');
    s.secret='known';
    s.owned[s.owned.indexOf('rock')]='monkey';
    if(!s.album.includes('monkey'))s.album.push('monkey');
    s.hand=s.hand.map(x=>x==='rock'?'monkey':x);
    if(s.mods.rock){s.mods.monkey=s.mods.rock;delete s.mods.rock;}
    s.notes.push('你认出了孙悟空。阿满还是把它叫作“那块石头”。');
    return true;
  }
  function packFor(s){
    const r=rngFor(s,76199), fav=places[s.spot][5], ids=[];
    const pool=Object.values(deck).filter(c=>allowed(c.grade,'yard','packet')
      && !['rock','monkey'].includes(c.id) && !allOwned(s).includes(c.id));
    function take(c){
      if(!c)throw Error('空卡袋');
      ids.push(c.id);pool.splice(pool.indexOf(c),1);
    }
    // 各袋至少有一件能改变阵容的新东西。第一包里的白龙马呼应第一拍。
    if(s.day===0)take(deck.horse);
    else if(fav)take(choose(pool.filter(c=>c.school===fav&&c.grade!=='SR'),r)||choose(pool.filter(c=>c.grade!=='SR'),r));
    while(ids.length<(s.day===2?2:3)){
      const u=r();
      const g=s.day===0?'N':u<.03?'SR':u<.18?'NR':u<.58?'R':'N';
      const preferred=pool.filter(c=>c.grade===g);
      const next=preferred.length?preferred:pool.filter(c=>c.grade!=='SR');
      take(choose(next,r));
    }
    if(s.day===2)ids.push('rock');
    return {ids,index:0,tear:0,pull:0,shown:false};
  }
  function reveal(s){
    const b=s.bag;
    if(s.mode!=='pack'||!b||b.shown||b.tear<1||b.pull<1)return false;
    const id=b.ids[b.index],def=deck[id];
    if(!def||!allowed(def.grade,'yard','packet')||id==='monkey'||s.owned.includes(id))throw Error('不合法的印张');
    if(id==='rock')s.secret='found';
    if(!s.album.includes(id))s.album.push(id);
    s.owned.push(id);b.shown=true;return true;
  }
  function putAway(s){
    const b=s.bag;
    if(!b?.shown||s.mode!=='pack')return false;
    if(++b.index<b.ids.length){b.pull=0;b.shown=false;return true;}
    s.bag=null;
    if(s.day===4){s.mode='end';s.best=Math.max(s.best,s.wins);}
    else {s.mode='route';s.craftLeft++;}
    return true;
  }
  function startDay(s,spot){
    if(s.mode!=='route'||!days[s.day+1]?.spots.includes(spot))return false;
    s.day++;s.round=0;s.spot=spot;s.score=[0,0];s.style='cup';s.mode='play';
    s.board=null;s.noFlip=0;resetTurn(s);return true;
  }
  function resetTurn(s){
    s.prev=[null,null];s.turn=0;s.streak=0;s.shots=0;s.noFlip=0;
  }
  function finishDay(s){
    const won=s.score[0]>s.score[1];
    if(s.day>0&&won)s.wins++;
    if(s.day===0||won)s.fame=Math.min(4,s.fame+1);
    s.history.push({day:s.day,spot:s.spot,score:s.score.slice(),won:won&&s.day>0});
    s.bag=packFor(s);s.mode='pack';s.board=null;
  }
  // 交接的是原来的牌面。每人打中可以连一次，空拍立即换人。
  function settle(s,result){
    if(s.mode!=='play')throw Error('当前不是对局');
    const p=s.turn,n=result.flips.length;
    s.score[p]+=n;s.shots++;s.noFlip=n?0:s.noFlip+1;
    if(p===0){
      s.allShots++;
      if(result.touched.length)s.hitCount++;
      if(result.combo&&!s.combos.includes(result.combo.name))s.combos.push(result.combo.name);
      if(n>s.bestChain)s.bestChain=n;
      if(result.cardId==='rock'&&n&&s.secret==='found'){
        s.secret='ready';s.notes.push('石头卡落在地上，裂痕里露出了一点金漆。');
      }
    }else s.rivalShots++;
    if(result.touched.length)s.prev[p]=result.cardId;
    s.board=result.board;
    if(!s.board.cards.length){
      if(s.round===2){finishDay(s);return 'pack';}
      s.round++;s.board=null;resetTurn(s);return 'table';
    }
    if(s.day>0){
      if(n&&s.streak===0)s.streak=1;
      else {s.turn=1-p;s.streak=0;}
    }
    return 'play';
  }
  host.School={deck,schoolNames,grades,allowed,methods,crafts,combos,build,reaction,places,days,nicknames,
    choose,rand,rngFor,starter,fresh,allOwned,equip,craft,awaken,packFor,reveal,putAway,startDay,settle};
})(globalThis);

