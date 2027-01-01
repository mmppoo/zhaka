/* 放学篇 · 一块井盖。从第一次触摸到收摊，都使用同一份可存档周进度。 */
(function(){
  'use strict';
  const S=School,P=Paper,A=YardArt,F=V4SFX;
  const $=id=>document.getElementById(id),sheet=$('overlay'),field=$('field');
  const key='zhaka.wutong.1';
  const icon=id=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>';
  const btn=(act,txt,cls='')=>'<button type="button" class="'+cls+'" data-act="'+act+'">'+txt+'</button>';
  const pic=(name,cls='pic')=>'<img class="'+cls+'" alt="" src="'+A.images[name].src+'">';
  const mini=id=>'<canvas data-card="'+id+'" aria-label="'+S.deck[id].name+'"></canvas>';
  const paintCards=root=>root.querySelectorAll('[data-card]').forEach(c=>A.stamp(c,c.dataset.card));
  const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  let s,table,hold=null,aim=null,running=null,ai=null,arrange=null,clock=0;
  let suspended=false,modal='',toastId=0,active=false,mutedError=false;
  let packSlide=null,mapState=null,polish=null,bagFocus=null,returnTo='',detailScroll=0;
  const day=()=>s.practice?{name:'周六',kid:'阿满',art:'monday'}:S.days[s.day],equipped=()=>s.hand[s.selected],mystery=()=>S.find(s);
  const selected=()=>S.held(s);
  const first=()=>!s.day&&!s.round;
  function toast(t,ms=2100){
    clearTimeout(toastId);$('note').textContent=t;$('note').hidden=false;
    toastId=setTimeout(()=>{$('note').hidden=true;},ms);
  }
  // 安卓由应用私有存储确认写入。离线单页只使用浏览器存档，两个端各有唯一的进度来源。
  let pendingSave=0;
  function save(){
    clearTimeout(pendingSave);pendingSave=0;
    try{
      const data=JSON.stringify(s);
      if(window.GameDevice){
        if(!window.GameDevice.writeWeek(data))throw Error('应用没有保存成功');
      }else localStorage.setItem(key,data);
    }catch(err){
      if(!mutedError){mutedError=true;toast('这次进度没能保存，请先别关游戏。',6300);}
      console.error('存档失败',err.message);
    }
  }
  // 手指尚未抬起时合并连续移动。松手、翻面、换摊、切到后台都立刻写入。
  function saveDrag(){
    if(!pendingSave)pendingSave=setTimeout(save,120);
  }
  function read(){
    let data;
    try{data=window.GameDevice?window.GameDevice.readWeek():localStorage.getItem(key);}catch(err){
      if(window.GameDevice)throw err;
      console.warn('无法访问浏览器存档',err.message);
      return S.fresh(newSeed());
    }
    if(!data)return S.fresh(newSeed());
    const saved=JSON.parse(data);
    if(saved.version!==1||!S.days[saved.day]||!S.places[saved.spot]||saved.hand.some(k=>!S.deck[k]))
      throw Error('存档无法读取，已保留原存档');
    return saved;
  }
  function doSound(){
    if(active)return;active=true;
    if(window.YardData||location.protocol!=='file:')F.load(A.asset);
  }
  function haptic(ms){
    if(window.GameDevice?.pulse||!navigator.userActivation||navigator.userActivation.hasBeenActive)F.vibrate(ms);
  }
  function setSound(){
    $('sound').innerHTML=icon(s.sounds?'sound':'mute');$('sound').setAttribute('aria-pressed',String(s.sounds));
    F.setEnabled(s.sounds);
  }
  function voice(line,speaker=day().kid){$('who').textContent=speaker;$('voice').textContent=line;}
  function speakEntry(){
    if(s.practice){
      voice(s.practice.editing?'来，你摆！我用书包把这边的风挡住。':'我不抢。你试试看，几拍能翻完？');return;
    }
    if(!s.shots&&s.day===3&&!s.round&&s.secret==='found'){
      voice(s.hand.includes(mystery().mask)?mystery().clue:'翻翻书包，昨天那张'+S.deck[mystery().mask].name+'带来没有？');return;
    }
    if(!s.shots&&s.day===4&&!s.round&&s.wins>=2){
      voice('你就是他们说的“'+(s.bestChain>1?'一拍两张':'井盖小王')+'”？来一把。');return;
    }
    if(s.turn){voice('先别收。你刚才撬的那条缝，我看见啦。');return;}
    if(s.shots){voice(s.noFlip?'上一拍留的印子还在。咱们接着来。':'你还记得吧？轮到你了。');return;}
    const challenge=S.keepsakes[s.spot];
    if(s.round===1&&challenge&&!s.records.includes(s.spot)){voice(challenge.ask);return;}
    if(!s.round&&s.spot==='court'){voice('球场上风好大。你挡住那头，别让卡飞了。');return;}
    if(!s.round&&s.spot==='shed'){voice('在这儿打，碰到铁圈整排车铃都响。');return;}
    voice(day().speech[s.round]);
  }
  function boardTitle(){
    $('panorama').style.backgroundImage='var(--'+day().art+')';
    $('round').disabled=!s.practice||s.practice.editing;
    $('location').setAttribute('aria-label',s.practice?'回南门的字条':'打开小区地图');
    if(s.practice){
      $('location').innerHTML='‹　周六 · 回南门';
      $('round').textContent=s.practice.editing?'自由摆卡':'重新摆';
      $('score').textContent=s.practice.editing?s.board.cards.length+' 张':s.shots+' 拍';
      return;
    }
    $('location').innerHTML=icon('map')+'<i>'+day().name+'</i>'+S.places[s.spot][0].replace('沈婆婆的','');
    $('round').textContent=['第一摊','第二摊','最后一摊'][s.round];
    const score=s.score;
    $('score').innerHTML=s.day?'我 <b>'+score[0]+'</b><i>比</i><b>'+score[1]+'</b> '+day().kid:'已翻 <b>'+score[0]+'</b> 张';
  }
  function belt(){
    const arranging=!!s.practice?.editing;
    document.querySelector('.satchel').hidden=arranging;
    $('arranger').hidden=!arranging;
    setSound();
    if(arranging){editor();return;}
    $('styles').innerHTML=Object.entries(S.methods).map(([id,m])=>
      '<button class="method" data-act="method-'+id+'" aria-pressed="'+(id===s.style)+'" aria-label="'+m[0]+'">'+icon(id)+m[0]+'</button>').join('');
    $('hand').innerHTML=s.hand.map((id,i)=>{
      const d=S.deck[id],combo=S.reaction(s.prev[0],id),mark=id===mystery().mask?(s.secret==='ready'?'擦漆':'试试'):combo?'联动':'';
      return '<button class="pick" data-act="pick-'+i+'" aria-pressed="'+(s.selected===i)+'" aria-label="'+d.name+'，'+S.schoolNames[d.school]+'">'+
        mini(id)+'<span>'+S.schoolNames[d.school]+'</span>'+(mark?'<i>'+mark+'</i>':'')+'</button>';
    }).join('');
    paintCards($('hand'));
    const {def,combo}=selected();
    $('ability').innerHTML=combo?'<b>'+combo.name+'</b>'+combo.tip:'<b>'+def.name+' · '+def.move+'</b>'+def.tip;
    $('parcel').textContent=s.secret==='ready'?'擦漆':s.secret==='found'&&!s.hand.includes(mystery().mask)?'旧卡':s.craftLeft?'手工':'';
  }
  function showCall(text){
    const el=$('floatText');el.classList.remove('pop');el.innerHTML=text;
    if(text){void el.offsetHeight;el.classList.add('pop');}
  }
  function bestTarget(){
    if(!s.board)return null;
    const rank=c=>P.best(c,s.board).lift/Math.sqrt(P.mat(c).mass)+c.level*9;
    return s.board.cards.slice().sort((a,b)=>rank(b)-rank(a))[0];
  }
  function coach(){
    if(!s.board||s.mode!=='play'||s.practice?.editing||!s.board.cards.length)return;
    const target=bestTarget(),material=P.mat(target);
    let t=S.methods[s.style][1];
    if(s.practice)t=s.secret==='ready'?'去<b>书包</b>擦开金线':S.methods[s.style][1];
    else if(s.turn)t='轮到<b>'+day().kid+'</b>了';
    else if(first()&&s.style==='cup')t='从<b>光点</b>往卡里划，松手拍下';
    else if(s.noFlip>=2&&material.id==='film'&&s.style!=='slice')t='亮膜贴地，换<b>斜切</b>试试';
    else if(s.noFlip>=2&&material.mass>1.3&&P.best(target,s.board).lift<22&&s.style==='cup')t='太贴了，用<b>扣角</b>撬开一边';
    else if(s.streak)t='翻到了，<b>再拍一次</b>';
    else if(!s.day&&s.round===1&&!s.shots)t='试试<b>飞卡</b>，从左往右划过两张';
    else if(!s.day&&s.round===2&&!s.shots)t='叠在一起，试试<b>飞卡</b>拆开';
    else if(s.day===1&&!s.shots&&!s.round)t='<b>翻到继续</b>，一人最多连拍两次';
    else if(s.day===2&&!s.shots&&!s.round)t='试试<b>白龙马</b>，斜切撞开亮膜';
    else if(s.secret==='ready')t='金漆掉了一点，去<b>书包</b>擦开看看';
    else if(s.board.pads.length&&s.style==='slice')t='顺着<b>垫卡</b>划，借它撞下一张';
    else if(s.day&&s.noFlip===0&&s.shots)t='轮到你 · '+S.methods[s.style][2];
    $('coach').innerHTML=t;
  }
  function preview(){
    const hits=P.info(s.board,aim,selected());
    const h=hits[0];
    const p=Math.round(aim.power*100);
    let t=!h?'离卡远了':h.type==='press'?'压在正中，会拍平':h.type==='knuckle'?'撬另一头':h.type==='slice'?'沿线推撞':h.type==='throw'?'砸开卡堆':h.entry>=13?'风能进缝':h.c.id&&P.mat(h.c).id==='film'?'膜贴得紧':'这边缝小';
    $('coach').innerHTML='<b>'+p+'%</b> '+t;
  }
  function loadTable(){
    if(!s.board)s.board=P.layout(s);
    aim=null;hold=null;arrange=running=ai=null;
    boardTitle();belt();coach();showCall('');speakEntry();save();
    if(s.turn)queueAI();
  }
  function canAct(){return !modal&&s.mode==='play'&&!running&&!s.turn&&!arrange&&!ai&&!suspended;}
  field.addEventListener('pointerdown',e=>{
    if(!canAct()||hold||e.button!==0)return;
    const a=table.point(e);
    if(Math.hypot(a.x,a.y)>181){toast('在圆井盖里面落手。');return;}
    if(s.practice?.editing)return onPick(e,a);
    doSound();field.setPointerCapture(e.pointerId);hold={id:e.pointerId,a};
    aim=P.gesture(s.board,a,a,s.style);showCall('');preview();
  });
  field.addEventListener('pointermove',e=>{
    if(!hold||hold.id!==e.pointerId)return;
    if(hold.move){const q=table.point(e);movePicked(hold.card,q.x+hold.dx,q.y+hold.dy);return;}
    aim=P.gesture(s.board,hold.a,table.point(e),s.style);preview();
  });
  function cancelAim(){hold=null;aim=null;if(s.mode==='play')coach();}
  field.addEventListener('pointercancel',cancelAim);
  field.addEventListener('lostpointercapture',()=>{if(hold)cancelAim();});
  field.addEventListener('pointerup',e=>{
    if(!hold||e.pointerId!==hold.id||!canAct())return;
    if(hold.move){hold=null;editor();save();return;}
    const a=P.gesture(s.board,hold.a,table.point(e),s.style);
    hold=aim=null;
    shoot(a,selected());
  });
  function shoot(a,striker){
    const result=P.simulate(s.board,a,striker);
    running={start:clock+.155,res:result,next:0,actor:s.turn,was:s.secret};
    $('coach').innerHTML=(s.turn?day().kid:'我')+' · <b>'+S.methods[a.style][0]+'</b> '+striker.def.name;
    if(result.combo)showCall('<b>'+result.combo.name+'</b>');
    else if(s.turn)showCall('');
  }
  function soundEvent(e,r){
    if(e.kind==='slap'){
      F.slap(e.style,.5+.57*r.aim.power);haptic(e.style==='knuckle'?30:15);
      $('lid').classList.remove('kick');void $('lid').offsetHeight;$('lid').classList.add('kick');
    }
    if(e.kind==='turn'){F.flip(e.count);haptic(11);}
    if(e.kind==='rim'||e.kind==='drop'||e.kind==='hit')F.clack(e.kind==='rim'||e.metal,e.kind==='drop'?.25:.47);
    if(e.kind==='monkey')F.pulseFake();
    if(e.kind==='pad')F.clack(false,.5);
  }
  function remark(r,actor,was){
    if(s.practice&&r.flips.length&&s.secret!=='ready')return '这下不错！还剩的几张，你想从哪边打？';
    if(was!=='ready'&&s.secret==='ready')return '有条金线！快翻书包，擦擦那张旧卡。';
    if(r.popped)return '等一下！你手都拿开了，它怎么又跳了一下？';
    const n=r.flips.length;
    if(actor){
      if(n>1)return '两张！你可得看紧旁边那张了。';
      if(n&&s.turn)return '先别伸手，刚才翻了，我还能来一下。';
      if(n)return '这张我先收着。剩下那张，轮你啦。';
      if(r.collisions)return '哎，撞到铁圈上去啦。你从那头往回打。';
      return s.noFlip>3?'咱俩谁也别犟了。换个手法试试？':'我把边撬起来了……早知道就不拍这儿了。';
    }
    if(r.pressed&&!n)return '别按在正中间呀，缝都给你压没啦。';
    if(!r.touched.length&&!n)return '差一点！手指放近些，冲着卡边划。';
    if(n>1)return s.day?'哎！一下子都归你啦！':'我就说能一把翻俩吧！';
    if(r.padsUsed)return '还能拿刚才那张垫着打？这招我也得学。';
    if(r.links>1)return '你看地上，刚才那点水跳到另一张上了！';
    if(r.collisions>1)return '叮的一声！我还以为撞我鞋上了。';
    if(n)return s.streak?'你翻到了。趁它没贴平，再来一拍。':'快捡！别让风给它吹跑了。';
    if(r.peak>Math.PI*1.49)return '转过头了，下一回稍微收点劲。';
    if(r.peak>1.1)return '差点立住了，顺那条缝再送一把风。';
    if(r.aim.style==='knuckle')return '看另一边！现在指甲都能伸进去啦。';
    if(s.noFlip>2)return '换个角试试。厚纸先扣角，亮膜从旁边切。';
    return s.day?'你把这条缝让给我了？那我可不客气啦。':'哎，没事。再给你试一次，朝亮边那头划。';
  }
  function settle(){
    const {res:r,actor,was}=running;running=null;
    const round=s.round,wasDay=s.day,old=s.board,had=s.records.length;
    const status=S.settle(s,r);
    const friendLine=s.records.length>had?S.keepsakes[s.spot].done:'';
    boardTitle();belt();showCall('');
    if(status==='practice-done'){
      const shots=s.shots;S.resetPractice(s,true);loadTable();
      voice('这一摊用了 '+shots+' 拍。再挪一挪，看能不能更少。');return;
    }
    if(status==='play'){
      voice(friendLine||remark(r,actor,was));coach();save();
      if(s.turn)queueAI();
    }else{
      const count=r.flips.length;
      $('round').textContent=['第一摊','第二摊','第三摊'][round];
      $('coach').textContent=status==='pack'?'天快黑了，收摊！':'等我再摆一摊';
      if(status==='pack')voice(S.dayOut(s),wasDay===2?'沈婆婆':day().kid);
      else voice(friendLine||(count>1?(actor?'哈哈，这几张我先收了！':'这一把算你厉害。哎，别走，还有呢！'):wasDay?'这摊收了。来，再摆一摊！':'翻过去啦！还有两张，摆给你看。'));
      arrange={status,until:clock+(status==='pack'?1.8:1.15),old};
      save();
    }
  }
  function queueAI(){
    ai={...P.friend(s),start:clock};
  }
  function tick(){
    if(modal||!s.board&& !arrange)return;
    if(arrange){
      if(clock>=arrange.until){
        const kind=arrange.status;arrange=null;
        if(kind==='pack'){openPack();return;}
        loadTable();
      }else{
        table.draw({...arrange.old,cards:[]},clock*1000);return;
      }
    }
    if(ai){
      const dt=clock-ai.start;
      if(dt>1.23){
        const plan=ai;ai=null;shoot(plan.aim,plan.striker);
      }else{
        if(dt>.57)$('coach').innerHTML=day().kid+'准备用<b>'+S.methods[ai.aim.style][0]+'</b>';
        table.draw(s.board,clock*1000,{aim:dt>.57?ai.aim:null,striker:ai.striker,rival:true});return;
      }
    }
    if(running){
      const run=running.res,t=clock-running.start;
      while(running.next<run.events.length&&run.events[running.next].time<=t)soundEvent(run.events[running.next++],run);
      table.draw(s.board,clock*1000,{run,t});
      if(t>=run.duration+.31)settle();
      return;
    }
    if(s.practice?.editing){
      const c=s.board.cards.find(v=>v.uid===s.practice.cursor);
      table.draw(s.board,clock*1000,{tip:c});return;
    }
    const showTip=first()||!s.day||s.noFlip>=2||(!s.shots&&s.day===1);
    table.draw(s.board,clock*1000,{aim,striker:aim?selected():null,tip:!aim&&showTip?bestTarget():null,teach:first(),style:s.style});
  }
  let last=0;
  function loop(now){
    const dt=Math.min(.065,(now-last)/1000);last=now;
    if(!suspended&&!document.hidden&&!modal){
      clock+=dt;tick();
    }
    requestAnimationFrame(loop);
  }
  function overlay(id,html){
    cancelAim();modal=id;sheet.innerHTML=html;sheet.hidden=false;paintCards(sheet);
    document.querySelectorAll('#game > section').forEach(el=>el.inert=true);
  }
  function dismiss(){
    modal='';sheet.hidden=true;sheet.replaceChildren();mapState=null;packSlide=null;polish=null;
    document.querySelectorAll('#game > section').forEach(el=>el.inert=false);
    if(s.mode==='play'){belt();coach();}
  }
  function heading(badge,title,close='close'){
    return '<div class="sheethead"><div><span class="badge">'+badge+'</span><h1>'+title+'</h1></div>'+
      (close?'<button aria-label="返回" data-act="'+close+'" class="round-btn">'+icon('close')+'</button>':'')+'</div>';
  }
  function showScreen(){
    if(s.mode==='play'){dismiss();loadTable();}
    else if(s.mode==='pack')openPack();
    else if(s.mode==='route')openMap(true);
    else if(s.mode==='end')endWeek();
  }
  function openPack(){
    const b=s.bag;
    const outcome=s.day===0?'陪阿满翻了 5 张':s.score[0]+' 比 '+s.score[1]+'  ·  '+(s.score[0]>s.score[1]?'你赢了':day().kid+'赢了');
    const packTitle=['汽水箱底的纸包','石头留的那一包','印串了的旧卡','阿满攒的零花钱','南门口的约定'][s.day];
    const head='<div class="packet-top"><div>'+day().name+' 收摊 　/　 '+outcome+'</div><h1>'+packTitle+'</h1><p>'+S.dayOut(s)+'</p></div>';
    overlay('pack','<section class="sheet pack cloth">'+head+
      '<div id="packstage" aria-label="沿封口向右撕，再向上搓出每一张卡">'+
      '<div class="sunburst"></div><div id="packet"><div id="peek"><canvas id="inside"></canvas><i id="foilShine"></i></div>'+
      '<div id="sleeve"><div class="wrapper"></div><div id="ribbon"></div><div id="ripLine"><i></i><b>往右撕  ››</b></div></div>'+
      '<div id="pullCue">'+icon('arrow')+' 往上搓</div></div></div>'+
      '<div id="packFooter"><div id="packCount"></div><div id="packCopy" aria-live="polite"></div><div id="packActions" class="actions"></div></div></section>');
    A.stamp($('inside'),b.ids[b.index]);
    const stage=$('packstage');
    stage.style.setProperty('--paper-wrap','var(--'+['wrap','sunset','blue','wrap','sunset'][s.day]+')');
    stage.addEventListener('pointerdown',e=>{
      if(packSlide||b.shown||e.button!==0)return;
      stage.setPointerCapture(e.pointerId);
      packSlide={id:e.pointerId,x:e.clientX,y:e.clientY,start:b.tear<1?b.tear:b.pull,tear:b.tear<1,last:0};
    });
    stage.addEventListener('pointermove',e=>{
      const f=packSlide;if(!f||f.id!==e.pointerId||b.shown)return;
      const box=$('packet').getBoundingClientRect();
      const dist=f.tear?(e.clientX-f.x)/(.78*box.width):(f.y-e.clientY)/(.58*box.height);
      const p=P.clamp(f.start+dist,0,1),prev=f.tear?b.tear:b.pull;
      if(p>prev){
        if(f.tear)F.tearFoil(p-prev);else F.rubCard(.7+(p-prev)*3);
        advancePacket(f.tear,p);f.last=p;
        if(p===1)packSlide=null;
      }
    });
    function lift(e){
      if(packSlide?.id!==e.pointerId)return;
      const f=packSlide;packSlide=null;
      if(f.last>.91)advancePacket(f.tear,1);
      save();
    }
    stage.addEventListener('pointerup',lift);stage.addEventListener('pointercancel',lift);
    stage.addEventListener('lostpointercapture',lift);
    updatePack();
  }
  function advancePacket(tear,p){
    const b=s.bag;
    if(!b||b.shown)return;
    if(tear){
      b.tear=p;if(p===1){F.tearFoil(.64);haptic(26);}
    }else{
      const before=b.pull;
      b.pull=p;
      if(before<.19&&p>=.19){haptic(9);if(b.ids[b.index]===mystery().mask)F.pulseFake();else F.clack(false,.4);}
      if(p===1&&S.reveal(s)){
        const d=S.deck[b.ids[b.index]];
        F.reveal(S.grades.indexOf(d.grade));haptic(d.grade==='SR'?35:17);
      }
    }
    updatePack();
    if(packSlide&&p<1)saveDrag();else save();
  }
  function updatePack(){
    const b=s.bag,id=b.ids[b.index],d=S.deck[id],p=b.pull,t=b.tear,box=$('packet');
    const torn=t>=1,finish=b.shown;
    box.classList.toggle('torn',torn);box.classList.toggle('open',finish);
    $('packstage').classList.toggle('revealed',finish);
    box.style.setProperty('--tear',(t*100)+'%');
    $('ribbon').style.transform=torn?'translate(98%,-220%) rotate(21deg)':'rotate('+(-3*t)+'deg) translateY('+(-25*t)+'%)';
    $('ribbon').style.clipPath=torn?'none':'polygon(0 0,100% 0,100% 100%,'+(t*100)+'% 100%,'+(t*100)+'% 67%,0 70%)';
    $('ripLine').style.setProperty('--rip',t*100+'%');
    const sleeve=$('sleeve'),upper=$('peek');
    sleeve.style.transform='translateY('+(torn?9+p*79:0)+'%) rotate('+(p*4)+'deg)';
    sleeve.style.opacity=finish?0:1-P.clamp((p-.68)/.34,0,.9);
    upper.style.visibility=torn?'visible':'hidden';
    upper.style.transform='translateY('+((1-p)*6-p*4)+'%) rotate('+(-1.7*p)+'deg) scale('+(1+.17*p)+')';
    $('pullCue').hidden=!torn||finish||p>.48;
    $('foilShine').hidden=!finish||!['NR','SR'].includes(d.grade);
    $('packCount').innerHTML=b.ids.map((v,i)=>'<i class="'+(i<=b.index?'inked':'')+'"></i>').join('')+'<span>第 '+(b.index+1)+' 张 / '+b.ids.length+'</span>';
    let text,buttons;
    if(!torn){
      text='<strong>沿袋口向右撕开</strong><p>三张都在里面，慢慢来。</p>';
      buttons=btn('tear','点按撕开','quiet');
    }else if(!finish){
      text='<strong>'+(p<.09?'把卡从袋里慢慢搓上来':p<.4?'瞧这道纸边……':'再往上搓一点')+'</strong><p>松开能停住，接着往上划。</p>';
      buttons=btn('pull','点按往上搓','quiet');
    }else{
      text='<strong><i class="rarity" style="background:'+A.gradeInk[d.grade]+'">'+d.grade+'</i>'+d.name+'　'+d.move+'</strong><p>'+(id===mystery().mask?mystery().clue:d.tip+'。')+'</p>';
      buttons=btn('take',s.hand.includes(id)?'已带上':'带上试试','quiet')+
        btn('next-card',b.index<b.ids.length-1?'收好，摸下一张':s.day===4?'看看那张字条':'明天去哪儿'+icon('arrow'),'primary gold');
    }
    $('packCopy').innerHTML=text;$('packActions').innerHTML=buttons;
    if(finish&&s.hand.includes(id))$('packActions').querySelector('[data-act="take"]')?.setAttribute('disabled','');
  }
  function changeCard(){
    if(!S.putAway(s))return;
    save();
    if(!s.bag){showScreen();return;}
    F.clack(false,.41);A.stamp($('inside'),s.bag.ids[s.bag.index]);updatePack();
  }
  function addFromPack(){
    const id=s.bag.ids[s.bag.index];
    bagFocus=id;
    const bar=$('packActions');
    bar.innerHTML='<div class="swapline"><small>替掉哪张？</small>'+s.hand.map((h,i)=>btn('take-slot-'+i,S.deck[h].name,'quiet')).join('')+btn('take-no','取消','cancel')+'</div>';
  }
  // 经过小卖部、球场或水池之后，沿院墙外的路走到南门。坐标对应同一张手绘街景。
  const walks={
    'home-tree':'426,547 458,539','home-shed':'484,558 604,555 658,548 680,529',
    'tree-tap':'417,534 322,514 241,536','tree-court':'536,538 626,551 647,425 742,430 802,456 861,443',
    'shed-tap':'674,550 515,555 358,542 247,533','shed-court':'735,549 766,530 815,504 877,454',
    'tap-post':'113,603 76,646 95,764 164,805 248,801',
    'tap-shop':'105,589 78,649 96,764 163,806 391,808 574,808',
    'court-post':'867,482 835,528 876,687 819,780 703,816 435,816 275,811',
    'court-shop':'871,486 838,537 874,687 817,780 709,816 635,808',
    'post-gate':'272,802 380,806','shop-gate':'565,811 486,814'
  };
  function trail(steps){
    const at=id=>S.places[id].slice(1,3).map(n=>Math.round(n*1000)).join(',');
    const points=steps.map((id,i)=>i?walks[steps[i-1]+'-'+id]+' '+at(id):at(id)).join(' ');
    return '<svg class="walked" aria-hidden="true" viewBox="0 0 1000 1000">'+
      '<polyline points="'+points+'" stroke="#fff2c9" stroke-width="7"/>'+
      '<polyline points="'+points+'" stroke="#b44829" stroke-width="3.6" stroke-dasharray="2 7"/></svg>';
  }
  function openMap(route){
    const next=route?s.day+1:s.day;
    const today=S.days[next],opts=route?today.spots:[s.spot];
    const now=route?(opts.includes(s.nextSpot)?s.nextSpot:opts[0]):s.spot;
    const title=route?(opts.length>1?'明天，跟'+today.kid+'约在哪儿？':'明天，南门口见'):'梧桐小区';
    const walked=s.history.map(v=>v.spot);
    if(!route)walked.push(s.spot);
    const pins=Object.entries(S.places).filter(([id])=>opts.includes(id)||walked.includes(id)).map(([id,v])=>{
      const available=opts.includes(id),num=walked.indexOf(id);
      const title=available?v[0].replace('沈婆婆的',''):S.days[num].name+' · '+v[0];
      return '<button data-pin="'+id+'" aria-label="'+title+'" class="mappin '+(available?'option':'past')+'" style="left:'+v[1]*100+'%;top:'+v[2]*100+'%">'+
        (available?title:num+1)+'</button>';
    }).join('');
    overlay(route?'route':'map','<section class="sheet map">'+heading(route?today.name+' 放学后':'第 '+s.week+' 周　/　'+S.nicknames[s.fame],title,route?'':'close')+
      '<div id="mapbox"><div id="atlas">'+pic('town','atlasimg')+trail(walked)+pins+'</div>'+
      '<div class="zoom">'+btn('zoom-in','＋')+btn('zoom-out','−')+'</div><span id="dragHelp">拖动看路 · 双指缩放</span></div>'+
      '<div class="walk">'+(route?'<div id="routeChoices">'+opts.map((id,i)=>btn('route-'+id,S.places[id][0].replace('沈婆婆的',''))).join('')+'</div>':'')+
      '<div id="routeText"></div></div><div class="actions">'+(route?btn('bag','整理书包','quiet')+btn('go','去找'+today.kid+icon('arrow'),'primary')
      :btn('close','回井盖边','primary'))+'</div></section>');
    const view=$('mapbox');
    mapState={next,opts,chosen:now,route,zoom:route?[1.6,1.42,1,1.18,1][next]:[2.18,1.78,1.31,1.16,1][s.day],
      x:opts.reduce((a,v)=>a+S.places[v][1],0)/opts.length,y:opts.reduce((a,v)=>a+S.places[v][2],0)/opts.length,
      pts:new Map(),side:0};
    drawMap();chooseSpot(now,false);
    const m=mapState;
    const length=()=>{const p=[...m.pts.values()];return p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;};
    view.addEventListener('pointerdown',e=>{
      if(e.target.closest('.zoom'))return;
      view.setPointerCapture(e.pointerId);
      m.pts.set(e.pointerId,{x:e.clientX,y:e.clientY,pin:e.target.closest('[data-pin]')?.dataset.pin,total:0});
      if(m.pts.size>1)for(const p of m.pts.values())p.pin=null;
    });
    view.addEventListener('pointermove',e=>{
      const p=m.pts.get(e.pointerId);if(!p)return;
      const prev=length(),dx=e.clientX-p.x,dy=e.clientY-p.y;
      p.x=e.clientX;p.y=e.clientY;p.total+=Math.hypot(dx,dy);
      if(prev>0)m.zoom=P.clamp(m.zoom*length()/prev,1,3.2);
      m.x-=dx/(m.side*m.pts.size);m.y-=dy/(m.side*m.pts.size);drawMap();
    });
    view.addEventListener('pointerup',e=>{
      const p=m.pts.get(e.pointerId);
      if(p&&p.pin&&p.total<9)chooseSpot(p.pin,true);
      m.pts.delete(e.pointerId);
    });
    view.addEventListener('pointercancel',e=>m.pts.delete(e.pointerId));
    view.addEventListener('wheel',e=>{e.preventDefault();zoomMap(e.deltaY<0?1.13:.885);},{passive:false});
  }
  function drawMap(){
    const m=mapState;if(!m||!$('atlas'))return;
    const w=$('mapbox').clientWidth,h=$('mapbox').clientHeight;
    m.side=Math.min(w,h)*m.zoom;
    const mx=Math.min(.5,w*.5/m.side),my=Math.min(.5,h*.5/m.side);
    m.x=P.clamp(m.x,mx,1-mx);m.y=P.clamp(m.y,my,1-my);
    const style=$('atlas').style;
    style.width=style.height=m.side+'px';
    style.transform='translate3d('+(w/2-m.side*m.x)+'px,'+(h/2-m.side*m.y)+'px,0)';
  }
  function zoomMap(n){
    if(!mapState)return;
    mapState.zoom=P.clamp(mapState.zoom*n,1,3.2);drawMap();
  }
  function chooseSpot(id,move){
    const m=mapState,p=S.places[id];
    if(m.opts.includes(id)){
      m.chosen=id;
      if(m.route&&s.nextSpot!==id){s.nextSpot=id;save();}
    }
    if(move){m.x=p[1];m.y=p[2];drawMap();}
    sheet.querySelectorAll('[data-pin]').forEach(el=>el.classList.toggle('chosen',el.dataset.pin===m.chosen));
    sheet.querySelectorAll('#routeChoices button').forEach(el=>el.classList.toggle('on',el.dataset.act==='route-'+m.chosen));
    const line=m.route?(p[5]?'袋里偏多'+S.schoolNames[p[5]]+'卡':'最后一场，明天见分晓'):'放学约战 · '+s.wins+' 胜';
    const gift=m.route?(s.records.includes(s.spot)?S.keepsakes[s.spot]:null):S.borrowed(s);
    const memory=s.history.find(v=>v.spot===id);
    const past=memory&& !m.opts.includes(id);
    const caption=past?S.days[memory.day].name+' · '+p[0]+'　'+(memory.day?'我和'+S.days[memory.day].kid+'打了 '+memory.score.join(' 比 '):'和阿满翻了五张卡'):p[3];
    $('routeText').innerHTML='<p>'+caption+'</p><span class="fine">'+(past?(m.route?'明天去':'今天在')+S.places[m.chosen][0]:line)+
      (m.route&&s.craftLeft?'　/　可做 '+s.craftLeft+' 次手工':'')+'</span>'+
      (gift?'<span class="loan">'+(m.route?day().kid+'借你':'今天带了')+gift.name+'，'+gift.hint+'。</span>':'');
  }
  function endWeek(){
    const won=s.wins>=3;
    const label=s.bestChain>=2?'一拍翻'+s.bestChain+'张的':s.secret==='known'?'带着'+S.deck[mystery().real].name+'的':S.nicknames[s.fame];
    const note=won?'“'+label+'，下周六三点，过桥往左。隔壁两所学校都来了。带上你的旧卡。”':
      '“明天我还蹲在老地方。你赢我的那手，我没看够。咱们下回一块儿过桥。”';
    overlay('end','<section class="sheet ending">'+pic('friday')+
      '<div class="scroll"><span class="stamp">周五　/　南门口的字条</span><h1>'+(won?'桥那边有人等你':'明天，井盖边见')+'</h1>'+
      '<blockquote>'+note+'</blockquote><p>'+(s.secret==='known'?mystery().after:
      '我回头的时候，阿满正拿袖子擦那块井盖。他说这样下礼拜来，就不用重新画线了。')+'</p>'+
      '<div class="record"><strong>梧桐小区 · 第 '+s.week+' 周</strong>'+s.history.map(v=>'<div><span>'+S.days[v.day].name+'　'+S.places[v.spot][0]+'</span><b>'+(v.day?v.score[0]+' 比 '+v.score[1]:'陪练')+'</b></div>').join('')+'</div>'+
      '<p class="fine">赢了 '+s.wins+' 天，亲手拍了 '+s.allShots+' 次，打出 '+s.combos.length+' 种联动。'+(won?'你拿到了街区邀请。':'四天约战赢下三天，就能拿到街区邀请。')+'</p>'+
      '<p class="fine">放学篇到这里结束。新一周会重摆井盖，保留见过的卡和最佳成绩，重新选手牌、做手工。</p></div>'+
      '<div class="actions end-buttons">'+btn('bag','旧卡册','quiet')+btn('saturday','周六自由摆卡','quiet')+btn('again','再约一周','primary')+'</div></section>');
  }
  function openBag(){
    returnTo=s.mode;bagFocus=null;detailScroll=0;book('hand');
  }
  function book(tab,focus=null){
    const list=S.allOwned(s),count=s.album.length;
    const gift=S.borrowed(s);
    const intro=tab==='album'?'小区里见过的卡 · '+count+' 种印图':tab==='notes'?'一周的事，记在作业本后头':'第 '+s.week+' 周　/　'+list.length+' 张可用';
    const names={hand:'换卡做手工',album:'旧卡册',notes:'放学记'};
    const nav='<div class="book-tabs">'+Object.keys(names).map(id=>btn('book-'+id,names[id],id===tab?'on':'')).join('')+'</div>';
    let text='';
    if(tab==='hand'){
      const hint=s.secret==='ready'?'那张'+S.deck[mystery().mask].name+'的旧墨松了，能擦开了。':
        s.secret==='found'?S.deck[mystery().mask].name+' · '+mystery().clue:(s.owned.length?'点想用的卡，换进手里或做手工。':'这三张是阿满借的，点开能看它们的拿手招。');
      text='<div class="slab">'+hint+(gift&&s.mode==='play'?'<span class="loan">今天带了'+gift.name+'，'+gift.hint+'。</span>':'')+'</div><div class="bookhand">'+s.hand.map((id,i)=>btn('inspect-'+id,mini(id)+'<span>'+S.deck[id].name+'</span>',i===s.selected?'holding':'')).join('')+'</div>'+
        '<div class="bookline"><h2>书包里</h2><span>手工材料还剩 '+s.craftLeft+' 份</span></div>';
      if(s.secret==='ready')text+=btn('polish','擦擦'+S.deck[mystery().mask].name+'上的旧墨'+icon('arrow'),'primary rub-now');
      const sorted=list.filter(id=>!s.hand.includes(id)).sort((a,b)=>(b===mystery().mask)-(a===mystery().mask)||(b===mystery().real)-(a===mystery().real)||list.indexOf(b)-list.indexOf(a));
      text+='<div class="collection">'+sorted.map(id=>{
        const d=S.deck[id];
        return btn('inspect-'+id,mini(id)+'<strong>'+d.name+'</strong><span>'+S.schoolNames[d.school]+(s.mods[id]?' · '+S.crafts[s.mods[id]][0]:'')+'</span>'+
          (s.hand.includes(id)?'<i>在手</i>':S.starter.includes(id)?'<i>借</i>':''),id===focus?'highlight':'');
      }).join('')+'</div>'+
        '<p class="fine">打完三摊再拆包。拆到的卡这周都能用，图案会一直留在旧卡册里。</p>';
    }else if(tab==='album'){
      text='<div class="slab">小区的纸袋里只有 N、R、NR 和少数 SR。真名看懂了，角上的字也不会变。</div>';
      if(!count)text+='<p class="underlined">卡册还是空的。今天一起打完三摊，阿满说他有东西要分给你。</p>';
      text+='<div class="collection album">'+s.album.map(id=>btn('album-'+id,mini(id)+'<strong>'+S.deck[id].name+'</strong><span>'+S.deck[id].caption+'</span>')).join('')+'</div>';
    }else{
      text='<div class="slab"><b>'+S.nicknames[s.fame]+'</b>　'+s.wins+' 胜　/　最好 '+Math.max(s.best,s.wins)+' 胜</div>'+
        '<div class="underlined"><h2>周一 · 我没带卡</h2><p>本来要上楼写作业。阿满把书包往左边挪了一点，我就蹲下去了。</p></div>'+
        s.history.map(v=>{
          const thing=s.records.includes(v.spot)?S.keepsakes[v.spot]:null;
          return '<div class="underlined"><h2>'+S.days[v.day].name+' · '+S.places[v.spot][0]+'</h2><p>'+S.dayOut(s,v.day)+'</p>'+
            (thing?'<span class="loan">'+S.days[v.day].kid+'把'+thing.name+'借了我一天，'+thing.hint+'。</span>':'')+'</div>';
        }).join('')+
        (s.bestChain>1?'<div class="underlined"><h2>一拍翻了 '+s.bestChain+' 张</h2><p>阿满刚伸出去的手，赶紧又缩了回去。“这可得给我再来一遍。”</p></div>':'')+
        s.notes.map(n=>'<p class="underlined">'+n+'</p>').join('')+
        '<div class="underlined"><h2>试过的联动　'+s.combos.length+' / 15</h2><p>'+(s.combos.join('、')||'先用一张卡，再换张别的流派试试。')+'</p></div>';
    }
    overlay('book','<section class="sheet book">'+heading(intro,'我的书包')+nav+'<div class="scroll" id="bookScroll">'+text+'</div>'+
      '<div class="actions">'+btn('close',returnTo==='route'?'回到路口':returnTo==='end'?'回到字条':'回井盖边','primary')+'</div></section>');
    if(focus)$('bookScroll').scrollTop=detailScroll;
  }
  function detail(id,album=false){
    if($('bookScroll'))detailScroll=$('bookScroll').scrollTop;
    bagFocus=id;const d=S.deck[id],isHeld=s.hand.includes(id);
    const sl=S.schoolNames[d.school],grade=V4Cards.GRADE_MAP[d.grade];
    const pairs=s.hand.filter(h=>S.reaction(id,h)).map(h=>{const x=S.reaction(id,h);return '<div class="underlined"><h2>'+S.deck[h].name+' × '+d.name+' · '+x.name+'</h2><p>'+x.tip+'。</p></div>';}).join('');
    const place=isHeld?btn('use-'+id,'选这张出手','primary'):'<div class="swapsection"><strong>替掉哪张手牌？</strong><div class="swap">'+s.hand.map((h,i)=>btn('swap-'+i,S.deck[h].name,'quiet')).join('')+'</div></div>';
    const craftLine=s.mods[id]?'<div class="slab">已经做了'+S.crafts[s.mods[id]][0]+'。'+S.crafts[s.mods[id]][1]+'。</div>':
      s.craftLeft?'<h2>手工改卡 · 余 '+s.craftLeft+' 份</h2><p class="fine">每张只能改一次，这一周有效。</p><div class="crafts">'+
        Object.entries(S.crafts).map(([k,v])=>btn('craft-'+k,'<strong>'+v[0]+'</strong><span>'+v[1]+'</span>')).join('')+'</div>':
      '<p class="fine">每天收摊后能拿到一份手工材料，折角、配重和涂粉只能挑一样。</p>';
    overlay(album?'albumdetail':'detail','<section class="sheet book">'+heading(d.grade+' · '+grade.title+'　/　'+V4Cards.MATERIALS[d.mat].name,d.name,album?'back-album':'back-book')+
      '<div class="scroll"><div class="detailcard">'+mini(id)+'<div><span class="stamp">'+sl+'</span><h2>'+d.move+'</h2><p>'+d.tip+'。</p><p class="fine">'+S.printBonus[d.grade][0]+'。</p></div></div>'+
      (id===mystery().mask&&s.secret==='ready'&&!album?btn('polish','擦开那道金线'+icon('arrow'),'primary rub-now'):'')+
      (!album?'<div class="craftrow">'+craftLine+'</div>':'')+pairs+'</div>'+
      '<div class="actions">'+(album?btn('back-album','回卡册','primary'):place)+'</div></section>');
  }
  function scratch(){
    if(s.secret!=='ready')return;
    const {mask,real,line}=mystery();
    overlay('polish','<section class="sheet rub cloth">'+heading('只有你看见了那道金线','这张卡印错了')+
      '<p id="rubText">来回擦掉旧墨。'+line+'</p>'+
      '<div id="reprint"><canvas id="revealUnder"></canvas><canvas id="oldInk" aria-label="来回擦掉旧油墨"></canvas></div>'+
      '<div class="rubTrack"><i id="rubMeter"></i></div><div class="actions" id="rubButtons">'+btn('wipe','点按擦一片','quiet')+'</div></section>');
    A.stamp($('revealUnder'),real);
    const cv=$('oldInk');A.stamp(cv,mask);
    const g=cv.getContext('2d');
    const nx=25,ny=35,total=nx*ny;
    const marked=new Set(s.rubbed||[]);
    g.globalCompositeOperation='destination-out';
    function cut(j){
      if(j<0||j>=total)return;
      const x=j%nx,y=Math.floor(j/nx);
      g.beginPath();g.arc((x+.5)*14,(y+.5)*14,12,0,Math.PI*2);g.fill();marked.add(j);
    }
    for(const k of marked)cut(k);
    function report(){
      const ratio=marked.size/total;
      $('rubMeter').style.width=Math.min(100,ratio/.56*100)+'%';
      s.rubbed=[...marked];
      if(ratio>=.56&&S.awaken(s)){
        s.rubbed=[];F.awaken();haptic(32);
        cv.classList.add('known');polish=null;
        sheet.querySelector('h1').textContent='我认得你，'+S.deck[real].name+'！';
        $('rubText').textContent='角上还印着 N。'+S.deck[real].tip+'。';
        $('rubButtons').innerHTML=btn('known','收好这张'+S.deck[real].name,'primary gold');
        if(!s.hand.includes(real))S.equip(s,real,s.selected);
        s.selected=s.hand.indexOf(real);
        bagFocus=real;
      }
      if(pointer!==null&&s.secret==='ready')saveDrag();else save();
    }
    function dab(x,y,r=3.3){
      for(let yy=Math.max(0,Math.floor(y-r));yy<=Math.min(ny-1,Math.ceil(y+r));yy++){
        for(let xx=Math.max(0,Math.floor(x-r));xx<=Math.min(nx-1,Math.ceil(x+r));xx++){
          if((xx-x)**2+(yy-y)**2<r*r)cut(yy*nx+xx);
        }
      }
    }
    let pointer=null,prev=null;
    function rub(e){
      if(e.pointerId!==pointer||s.secret!=='ready')return;
      const r=cv.getBoundingClientRect();
      const x=(e.clientX-r.left)/r.width*nx,y=(e.clientY-r.top)/r.height*ny;
      const d=prev?Math.max(1,Math.ceil(Math.hypot(x-prev.x,y-prev.y)/1.8)):1;
      if(prev)for(let i=1;i<d;i++)dab(prev.x+(x-prev.x)*i/d,prev.y+(y-prev.y)*i/d);
      dab(x,y);prev={x,y};F.scratchPaint();report();
    }
    cv.addEventListener('pointerdown',e=>{if(pointer!==null)return;pointer=e.pointerId;cv.setPointerCapture(pointer);rub(e);});
    cv.addEventListener('pointermove',rub);
    cv.addEventListener('lostpointercapture',()=>{pointer=prev=null;save();});
    polish=()=>{const j=Array.from({length:total},(_,i)=>i).find(i=>!marked.has(i));if(j===undefined)return;
      dab(Math.min(nx-4,j%nx+3),Math.min(ny-4,Math.floor(j/nx)+4),7.5);F.scratchPaint();report();};
    report();
  }
  function help(tab='style'){
    const tabs=Object.entries({style:'怎么打',pair:'卡牌联动',grade:'印级与认卡'}).map(([id,t])=>btn('help-'+id,t,tab===id?'on':'')).join('');
    const tips={cup:'先找卷边。落手要在边外半指，从缝里往卡心划。按在正中会把卷边压平。',knuckle:'用指节敲卡角附近，让对边翘起来。下一拍从那儿送风。小心别人也能利用这条缝。',slice:'亮膜沾水就容易贴住。顺着边划过去，把它推到井沿，或撞向另一张。',throw:'从叠卡前面甩过去，用厚卡拆开上下一摞。下次的手势扫过垫卡，能把它弹向附近的卡。'};
    let text=tab==='style'?'<p class="slab">按在井盖上，朝想打的方向划，松手出招。划得越远，力越大。轻点卡边也能拍。</p>'+
      Object.entries(S.methods).map(([id,v])=>'<div class="underlined"><h2>'+icon(id)+v[0]+'</h2><p>'+tips[id]+'</p></div>').join('')+
      '<div class="underlined"><h2>一人一下，翻到再来</h2><p>周一随便练。从周二起，翻面就能再接一拍，每人最多连拍两次。三摊一起数，翻得多的赢。四天赢三天就能拿到隔壁院的邀请。</p></div>'+
      '<p class="fine">手机直接划。电脑也可拖鼠标，按 1 到 4 换招，空格辅助出手。会自动记住上次落地的位置。</p>':
      tab==='pair'?'<p class="slab">这一摊里，先打中一张，再点手里的另一张。流派不同就能配合。朋友插进来拍一把，照样能接着用。</p>'+
      Object.entries(S.combos).map(([key,x])=>'<div class="underlined"><h2>'+key.split('+').map(k=>S.schoolNames[k]).join(' × ')+'　'+x.name+'</h2><p>'+x.tip+'。</p></div>').join(''):
      '<p class="slab">卡角印的是纸卡的工艺。认出画里是谁，才会知道他会什么。认对也不改印级。</p>'+
      [['小区 · N / R / NR / SR','白纸、铜边、镭射、银烫。小卖部的纸包只会出现这四种。每张都有拿手招，稀有印张能打出少见的连锁。'],
       ['街区 · HR / PR','浮雕和异画在街区赛登场。'],['城市 · UR','碎钻烫金只在江城的比赛中出现。'],
       ['全国选拔 · SP / MR','赛事特典和黑金秘藏。'],['国运战 · SSR','只有在国运战场上才可能出现。日常拆包、擦漆、重开都得不到。'],
       ['留意旧墨下面','碰见印错的卡，留心拆包时那条线索。试出它的脾气，再回书包看看。']].map(([a,b])=>'<div class="underlined"><h2>'+a+'</h2><p>'+b+'</p></div>').join('')+
       '<p class="fine">这次试玩到梧桐小区南门为止。</p>';
    overlay('help','<section class="sheet book">'+heading('这卡我炸定了　/　放学篇','井盖边的规矩')+'<div class="help-tabs">'+tabs+'</div><div class="scroll">'+text+'</div><div class="actions">'+btn('close','回去接着打','primary')+'</div></section>');
  }
  function screenAction(act){
    if(act.startsWith('help-'))return help(act.slice(5));
    if(act.startsWith('book-'))return book(act.slice(5));
    if(act.startsWith('inspect-'))return detail(act.slice(8));
    if(act.startsWith('album-'))return detail(act.slice(6),true);
    if(act.startsWith('craft-')){
      if(S.craft(s,bagFocus,act.slice(6))){F.clack(true,.42);save();detail(bagFocus);toast('改好了，这周都能用。');}
      return;
    }
    if(act.startsWith('swap-')||act.startsWith('use-')){
      const slot=act.startsWith('swap-')?Number(act.slice(5)):s.hand.indexOf(bagFocus);
      if(S.equip(s,bagFocus,slot)){F.clack(false,.5);save();book('hand',bagFocus);toast('已经带上'+S.deck[bagFocus].name+'。',1060);}
      return;
    }
    if(act.startsWith('take-slot-')){
      if(S.equip(s,bagFocus,Number(act.slice(10)))){save();updatePack();F.clack(false,.4);}
      return;
    }
    if(act.startsWith('route-'))return chooseSpot(act.slice(6),true);
    switch(act){
      case 'back-book':book('hand',bagFocus);break;
      case 'back-album':book('album');break;
      case 'polish':scratch();break;
      case 'wipe':if(polish)polish();break;
      case 'known':
        save();
        if(s.mode==='play'){dismiss();voice('你说它是'+S.deck[mystery().real].name+'？来，让我瞧一眼！');}
        else showScreen();
        break;
      case 'tear':advancePacket(true,1);break;
      case 'pull':advancePacket(false,Math.min(1,s.bag.pull+.51));break;
      case 'take':addFromPack();break;
      case 'take-no':updatePack();break;
      case 'next-card':changeCard();break;
      case 'zoom-in':zoomMap(1.28);break;
      case 'zoom-out':zoomMap(1/1.28);break;
      case 'go':
        if(S.startDay(s,mapState.chosen)){F.clack(false,.5);showScreen();}
        break;
      case 'again':s=S.fresh(newSeed(),s);save();showScreen();break;
    }
  }
  function editor(){
    const b=s.board,p=s.practice,c=b.cards.find(c=>c.uid===p.cursor);
    const e=P.best(c,b),name=S.deck[c.id].name;
    const row=(action,title)=>btn('place-'+action,title,'adjust');
    $('arranger').innerHTML='<div class="editrow"><b>'+name+' · '+P.mat(c).name+'</b><span>拖动摆放，可叠在别张上</span></div>'+
      '<div class="tools">'+row('swap','换张卡')+row('turn','转 30°')+row('side','换翘边')+row('curl','调高低')+
      row('add','加一张')+row('less','收一张')+row('rain',b.puddles.length?'擦干水':'洒点水')+row('focus','选下张')+'</div>'+
      '<div class="editbottom">'+btn('bag','整理书包','quiet')+btn('place-start','就这么打'+icon('arrow'),'primary gold')+'</div>';
    $('coach').innerHTML='选中 <b>'+name+'</b>　'+(e.lift>24?'高卷边':e.lift>12?'轻卷边':'贴地');
  }
  function movePicked(c,x,y){
    const r=Math.hypot(x,y),scale=Math.min(1,123/(r||1));
    c.x=x*scale;c.y=y*scale;
    table.cache=null;
  }
  function onPick(e,a){
    const b=s.board,p=s.practice;
    const c=b.cards.slice().sort((x,y)=>y.level-x.level).find(v=>P.contact(v,P.paper('sand',-1,a.x,a.y,0,2,0,0,11)));
    if(!c)return;
    // 按下时只改变层次，不换牌。拖到一起的是一摞，分开放的卡使用正常碰撞。
    p.cursor=c.uid;
    const others=b.cards.filter(v=>v!==c).sort((x,y)=>x.level-y.level);
    others.forEach((v,i)=>{v.level=i;});c.level=others.length;
    hold={id:e.pointerId,move:true,card:c,dx:c.x-a.x,dy:c.y-a.y};
    field.setPointerCapture(e.pointerId);table.cache=null;editor();save();
  }
  function editLayout(which){
    if(!s.practice?.editing)return;
    const b=s.board,p=s.practice,idx=b.cards.findIndex(c=>c.uid===p.cursor);
    const c=b.cards[idx],owned=S.allOwned(s);
    const side=c.curls.indexOf(Math.max(...c.curls));
    if(which==='start'){
      S.resetPractice(s,false);loadTable();return;
    }
    if(which==='focus'){p.cursor=b.cards[(idx+1)%b.cards.length].uid;}
    if(which==='turn')c.angle=(c.angle+Math.PI/6)%(2*Math.PI);
    if(which==='swap')c.id=owned[(owned.indexOf(c.id)+1)%owned.length];
    if(which==='side'){const h=c.curls[side];c.curls=[1,1,1,1];c.curls[(side+1)%4]=Math.max(8,h);}
    if(which==='curl')c.curls[side]=c.curls[side]>=33?2:Math.min(38,c.curls[side]+9);
    if(which==='rain')b.puddles=b.puddles.length?[]:[{x:0,y:5,rx:103,ry:69}];
    if(which==='add'){
      if(b.cards.length>=6)return toast('井盖上最多摆六张。');
      const uid=Math.max(...b.cards.map(v=>v.uid))+1;
      const next=P.paper(equipped(),uid,-36,-62,.08,3,18,Math.max(...b.cards.map(v=>v.level))+1);
      b.cards.push(next);p.cursor=uid;
    }
    if(which==='less'){
      if(b.cards.length<=1)return toast('留一张才好试手。');
      b.cards.splice(idx,1);p.cursor=b.cards[0].uid;
    }
    table.cache=null;editor();boardTitle();F.clack(false,.38);save();
  }
  function action(act){
    if(act==='close'){goBack();return;}
    if(act==='sound'){s.sounds=!s.sounds;setSound();if(s.sounds)F.clack(false,.5);save();return;}
    if(act==='help'){help();return;}
    if(act==='map'){
      if(s.practice){S.endPractice(s);save();endWeek();}
      else openMap(false);
      return;
    }
    if(act==='saturday'&&S.beginPractice(s)){showScreen();return;}
    if(act==='remake'&&s.practice){S.resetPractice(s,true);loadTable();return;}
    if(act.startsWith('place-')){editLayout(act.slice(6));return;}
    if(act==='bag'){openBag();return;}
    if(act.startsWith('method-')||act.startsWith('pick-')){
      if(!canAct()){if(s.turn)toast('等'+day().kid+'拍完，就轮到你。',950);return;}
      const [kind,v]=act.split('-');
      if(kind==='method')s.style=v;
      else s.selected=Number(v);
      F.clack(false,.4);save();belt();coach();showCall('');return;
    }
    return screenAction(act);
  }
  function goBack(){
    if(hold){cancelAim();return true;}
    if(!modal&&s.practice&&!running){action('map');return true;}
    if(!modal)return false;
    if(modal==='pack'||modal==='route'||modal==='end')return false;
    if(modal==='albumdetail'){book('album');return true;}
    if(modal==='polish'||modal==='detail'){book('hand',bagFocus);return true;}
    if(modal==='book'&&returnTo==='route'){openMap(true);return true;}
    if(modal==='book'&&returnTo==='end'){endWeek();return true;}
    dismiss();return true;
  }
  async function boot(){
    s=read();await A.load();
    for(const name of ['monday','tuesday','wednesday','thursday','friday','iron','town','wrap','blue','sunset','stone']){
      document.documentElement.style.setProperty('--'+name,'url("'+A.images[name].src+'")');
    }
    table=new A.Table(field);
    $('game').addEventListener('pointerdown',doSound,{once:true});
    $('game').addEventListener('click',e=>{
      const el=e.target.closest('[data-act]');if(!el||el.disabled)return;
      const id=el.dataset.act;
      if(hold)return;
      if((running||arrange)&&id!=='sound'&&!modal)return;
      action(id);
    });
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'){goBack();return;}
      if(e.repeat||modal||!canAct()||e.target.closest('button')||s.practice?.editing)return;
      if('1234'.includes(e.key))action('method-'+Object.keys(S.methods)[+e.key-1]);
      if(e.key===' '||e.key==='Enter'){e.preventDefault();doSound();shoot(P.aimAt(bestTarget(),s.board,s.style,.82),selected());}
    });
    window.addEventListener('resize',()=>{cancelAim();table.resize();if(mapState)drawMap();});
    window.gameBack=goBack;
    window.gameSuspend=flag=>{suspended=flag;cancelAim();save();};
    document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAim();save();}});
    window.addEventListener('pagehide',save);
    F.setEnabled(s.sounds);showScreen();$('loader').hidden=true;
    requestAnimationFrame(loop);
  }
  boot().catch(err=>{console.error(err);$('loader').textContent='未能进入小区 · '+err.message;});
})();
