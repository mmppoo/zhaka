/* 放学篇。井盖、卡面、接触阴影与实拍回放。 */
(function(host){
  'use strict';
  const P=host.Paper,S=host.School,C=host.V4Cards;
  const images={},textures=new Map(),ink='#173438',gold='#ffda65',milk='#fff5d5';
  const fonts='"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  const PI=Math.PI,T=PI*2,clamp=P.clamp,W=356;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gradeInk={N:'#385b5c',R:'#ad481f',NR:'#17606a',SR:'#693566'};
  const schoolInk={wind:'#b1f6eb',heavy:'#ffd29a',echo:'#cef799',ember:'#ff9a79',volt:'#ccb6ff',impact:'#ffdd71'};
  function asset(file){
    if(host.YardData)return host.YardData[file];
    return ['back.webp','hands.webp','cards.mp3','power.mp3'].includes(file)?'../web/assets/'+file:'yard/'+file;
  }
  const names=['monday','tuesday','wednesday','thursday','friday','iron','legends1','legends2','legends3','legends4','wrap','town','back','hands','blue','sunset','stone'];
  function load(){
    return Promise.all(names.map(name=>new Promise((resolve,reject)=>{
      const img=new Image();
      img.onload=()=>{images[name]=img;resolve();};
      img.onerror=()=>reject(Error('图片未能读取 '+name));
      img.src=asset(name+'.webp');
    })));
  }
  function surface(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  }
  function fill(g,color){g.fillStyle=color;g.fill();}
  function stroke(g,color,w){g.lineWidth=w;g.strokeStyle=color;g.stroke();}
  function box(g,x,y,w,h,r,color){
    g.beginPath();g.roundRect(x,y,w,h,r);if(color)fill(g,color);
  }
  function poly(g,list,color){
    g.beginPath();g.moveTo(...list[0]);for(let i=1;i<list.length;i++)g.lineTo(...list[i]);g.closePath();if(color)fill(g,color);
  }
  function label(g,t,x,y,px,color,weight=800){
    g.textAlign='center';g.textBaseline='middle';g.font=weight+' '+px+'px '+fonts;g.fillStyle=color;g.fillText(t,x,y);
  }
  function face(id){
    if(textures.has(id))return textures.get(id);
    const d=S.deck[id],cv=surface(350,490),g=cv.getContext('2d');
    g.scale(1.75,1.75);
    box(g,0,0,200,280,8,'#f4e8c2');g.clip();
    if(id==='back'){
      g.drawImage(images.back,3,3,194,274);textures.set(id,cv);return cv;
    }
    const metal=gradeInk[d.grade],nr=d.grade==='NR',sr=d.grade==='SR';
    const grd=g.createLinearGradient(0,10,180,246);
    const colors=sr?['#ba80b8','#fefcec','#dbf4fd','#d0abf6','#fffaf4','#fff0a4']:nr?
      ['#48cabc','#b3fff2','#ffffc6','#f8afd6','#74ebda']:d.grade==='N'?['#fffae5','#ede0c4','#f9ebc3']:['#f6cf93','#ffefc9','#bd6635','#ffe5a7'];
    colors.forEach((s,i)=>grd.addColorStop(i/(colors.length-1),s));
    g.fillStyle=grd;g.fillRect(0,0,200,280);
    box(g,4,4,192,272,6);stroke(g,metal,1.5);
    g.save();box(g,8,8,184,216,4);g.clip();
    const sheet=images[d.sheet],tw=sheet.width/3,th=sheet.height/3;
    const col=d.tile%3,cut=d.sheet==='legends4'?[0,360,754,sheet.width]:[0,tw,tw*2,sheet.width];
    g.drawImage(sheet,cut[col]+4,Math.floor(d.tile/3)*th+4,cut[col+1]-cut[col]-8,th-8,8,8,184,216);
    if(sr||nr){
      const holo=g.createLinearGradient(0,0,200,126);
      holo.addColorStop(0,'#daeeff00');holo.addColorStop(.43,'#cafcff10');holo.addColorStop(.49,'#fffeff60');
      holo.addColorStop(.53,'#ffddad38');holo.addColorStop(.61,'#e7b9ff12');holo.addColorStop(1,'#65faff10');
      g.fillStyle=holo;g.fillRect(0,0,200,268);
    }
    g.restore();box(g,8,8,184,216,4);stroke(g,metal,1.5);
    const tab=d.grade.length>1?59:44;
    poly(g,[[5,6],[tab+11,6],[tab+3,38],[5,41]],metal);stroke(g,'#f7ebcd',1.5);
    g.save();g.transform(1,0,-.1,1,3,0);label(g,d.grade,tab/2+4,23,23,'#fffbe5',1000);g.restore();
    box(g,161,8,30,33,3,'#173733e8');label(g,C.MATERIALS[d.mat].tag,176,25,17,'#fff4d1');
    label(g,d.name,100,243,d.name.length>3?22:24,'#202f2e',1000);
    label(g,d.caption,100,265,12,metal,800);
    for(const x of [18,182])poly(g,[[x,237],[x+4,243],[x,249],[x-4,243]],metal);
    if(d.grade==='N'){
      poly(g,[[0,253],[14,261],[47,280],[0,280]],'#a67c391b');
      g.beginPath();g.moveTo(1,253);g.lineTo(45,279);stroke(g,'#fffdf079',1.3);
    }
    textures.set(id,cv);return cv;
  }
  function stamp(cv,id){
    const im=face(id);
    cv.width=im.width;cv.height=im.height;cv.getContext('2d').drawImage(im,0,0);
  }
  function hand(type){
    const index={cup:0,knuckle:2,slice:1,throw:2}[type],key='palm'+index;
    if(textures.has(key))return textures.get(key);
    const im=images.hands,w=im.width/3,h=im.height,cv=surface(w,h),g=cv.getContext('2d');
    g.drawImage(im,index*w,0,w,h,0,0,w,h);
    const fade=g.createLinearGradient(0,h*.67,0,h*.99);
    fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');g.globalCompositeOperation='destination-in';
    g.fillStyle=fade;g.fillRect(0,0,w,h);textures.set(key,cv);return cv;
  }
  function bends(c,b){return [0,1,2,3].map(i=>P.gap(c,i,b));}
  // 每条边独立弯起。中心线性投影，纸边按弧度缩短，亮面和背面露出同一条纸边。
  function warped(g,c,heights,im,air){
    const w=c.w,h=c.h,x=-w/2,y=-h/2;
    const t=P.mat(c).id,thick=t==='thick'?2.5:t==='iron'?3.2:1.4;
    const back=Math.cos(c.theta||0)<0;
    if(air){
      const a=c.axis-c.angle;
      g.rotate(a);g.scale(Math.cos(c.theta),1);g.rotate(-a);
      if(back){g.scale(-1,1);}
    }
    g.save();box(g,x,y+thick,w,h,2.4,t==='iron'?'#774f2a':'#a58765');
    g.restore();
    if(back||air){
      g.drawImage(im,x,y,w,h);return;
    }
    const lengths=heights.map((a,i)=>a/41*(i%2?w:h)*.159);
    const [top,right,bottom,left]=lengths;
    g.save();
    g.beginPath();g.moveTo(x+left*.37,y-top*.32);
    g.quadraticCurveTo(0,y-top*.73,w*.5-right*.46,y-top*.27);
    g.quadraticCurveTo(w*.5-right*.65,0,w*.5-right*.28,h*.5-bottom*.69);
    g.quadraticCurveTo(0,h*.5-bottom*.39,x+left*.32,h*.5-bottom*.82);
    g.quadraticCurveTo(x+left*.74,0,x+left*.37,y-top*.32);g.closePath();g.clip();
    // 十六条切片随弧度改变投影宽、高，纸面文字也跟着折，不用固定假阴影。
    const vertical=top+bottom>left+right;
    const n=16;
    const curve=(t)=>vertical?
      y+h*t-top*.64*(1-t)**4-bottom*.58*t**4:
      x+w*t+left*.66*(1-t)**4-right*.66*t**4;
    for(let i=0;i<n;i++){
      const s=i/n,f=(i+1)/n,p=curve(s),q=curve(f);
      if(vertical)g.drawImage(im,0,im.height*s,im.width,im.height/n,x,p,w,q-p+.44);
      else g.drawImage(im,im.width*s,0,im.width/n,im.height,p,y-top*.63,q-p+.44,h+top*.63);
    }
    if(t==='film'){
      poly(g,[[x,y+.45*h],[x,y+.56*h],[w/2,y+.16*h],[w/2,y+.05*h]],'#deffff65');
      poly(g,[[x,y+.6*h],[x,y+.64*h],[w/2,y+.24*h],[w/2,y+.2*h]],'#ecffffaa');
    }
    for(let i=0;i<4;i++){
      if(heights[i]<6)continue;
      g.save();g.rotate(i*PI*.5);
      const width=i%2?h:w,d=(i%2?w:h)*.5;
      const grad=g.createLinearGradient(0,-d-lengths[i],0,-d+lengths[i]*1.45);
      grad.addColorStop(0,'#fffef0dc');grad.addColorStop(.54,'#fff8d78a');grad.addColorStop(.79,'#40332035');grad.addColorStop(1,'#32292300');
      g.fillStyle=grad;g.fillRect(-width*.55,-d-lengths[i],width*1.1,lengths[i]*2.45);g.restore();
    }
    g.restore();
    for(let i=0;i<4;i++){
      const a=heights[i];if(a<8)continue;
      g.save();g.rotate(i*PI*.5);
      const w2=(i%2?h:w)*.47,d=(i%2?w:h)*.5;
      const arc=lengths[i]*.77;
      g.beginPath();g.moveTo(-w2,-d+1);
      g.quadraticCurveTo(-w2*.1,-d-arc*1.24,w2,-d+(i%2?1.8:.5));
      g.quadraticCurveTo(0,-d+arc*1.04,-w2,-d+1);g.closePath();
      const backColor=g.createLinearGradient(0,-d-arc*.61,0,-d+arc*.49);
      backColor.addColorStop(0,'#fff9df');backColor.addColorStop(.47,'#f5e5c2');backColor.addColorStop(1,'#967e5a');
      fill(g,backColor);stroke(g,'#50382088',.65);
      g.beginPath();g.moveTo(-w2,-d+.8);g.quadraticCurveTo(0,-d-arc*1.24,w2,-d+.6);stroke(g,'#fff7dc',1);
      g.restore();
    }
  }
  function drawCard(g,c,b,perf,clock){
    const air=!!c.theta||c.z>0,back=Math.cos(c.theta||0)<0;
    const gap=air?[0,0,0,0]:bends(c,b);
    const under=c.level?b.cards.filter(o=>o.level<c.level&&!o.won&&P.contact(c,o)).length:0;
    const z=(c.z||0)+under*3,sc=1+z*.0017;
    const fade=c.won?clamp(1-(clock-c.landed-.19)*2.68,0,1):1;
    if(!fade)return;
    g.save();g.globalAlpha=fade;
    g.translate(c.x+z*.19+2,c.y+4+z*.13);g.rotate(c.angle);
    g.shadowColor='rgba(12,13,14,.68)';g.shadowBlur=4+z*.23;
    box(g,-c.w*.49,-c.h*.48,c.w*.99,c.h,3,air?'#1415156b':'#171812bb');
    if(!air){
      for(let i=0;i<4;i++){
        if(gap[i]<7)continue;
        g.save();g.rotate(i*PI/2);const d=(i%2?c.w:c.h)/2,dx=(i%2?c.h:c.w)*.45;
        g.beginPath();g.moveTo(-dx,-d+2);g.quadraticCurveTo(0,-d-gap[i]*.57,dx,-d+2);
        g.lineTo(0,-d+5);g.closePath();fill(g,'#130e0cc4');g.restore();
      }
    }
    g.restore();g.save();g.globalAlpha=fade;
    g.translate(c.x-z*.09,c.y-z*.58);
    g.rotate(c.angle);g.scale(sc,sc);
    if(perf){
      const col=perf.type==='press'?'#ff9265':perf.entry>12?'#ffe586':'#a3f9ec';
      g.shadowColor=col;g.shadowBlur=12;
      box(g,-c.w/2-3,-c.h/2-3,c.w+6,c.h+6,5);stroke(g,col,2.4);g.shadowBlur=0;
    }
    warped(g,c,gap,face(back?'back':c.id),air);
    g.restore();
  }
  function puddle(g,p){
    g.save();g.translate(p.x,p.y);g.scale(p.rx,p.ry);
    g.beginPath();g.moveTo(-1,0);
    g.bezierCurveTo(-1,-.85,-.38,-.77,0,-.95);
    g.bezierCurveTo(.58,-1.12,1.16,-.44,.99,.09);g.bezierCurveTo(.76,1,.44,.77,0,.97);
    g.bezierCurveTo(-.57,1.14,-1.1,.64,-1,0);
    const fillStyle=g.createLinearGradient(0,-1,0,1);
    fillStyle.addColorStop(0,'#6ddcfe6b');fillStyle.addColorStop(.45,'#3476b047');fillStyle.addColorStop(1,'#42ccdb58');
    fill(g,fillStyle);stroke(g,'#a9e4fbb5',.015);g.restore();
    g.beginPath();g.ellipse(p.x-.44*p.rx,p.y-.45*p.ry,p.rx*.25,2,-.17,0,T);fill(g,'#fffde1aa');
  }
  function arrow(g,a,amount,col,opacity=1){
    const angle=Math.atan2(a.dy,a.dx),d=Math.max(17,amount);
    g.save();g.translate(a.x,a.y);g.rotate(angle);g.globalAlpha=opacity;
    g.lineCap='round';g.lineJoin='round';
    g.beginPath();g.moveTo(3,0);g.lineTo(d,0);stroke(g,'#0e2529bf',7);stroke(g,col,3.1);
    poly(g,[[d+8,0],[d-4,-6],[d-3,0],[d-4,6]],col);
    g.beginPath();g.arc(0,0,7,0,T);fill(g,ink);stroke(g,col,2.3);g.restore();
  }
  function guide(g,c,b,time,style,teach){
    const e=P.best(c,b);
    const u=reduced?.5:(time/1650)%1;
    g.save();g.translate(e.wx,e.wy);g.rotate(Math.atan2(e.ny,e.nx));
    const alpha=teach?1:.83;
    g.globalAlpha=alpha;
    g.lineJoin='round';g.lineCap='round';
    g.beginPath();g.moveTo(7,-12);g.quadraticCurveTo(11,0,7,12);stroke(g,'#161d20a0',4.5);stroke(g,gold,2);
    for(let i=0;i<2;i++){
      const x=14+7*i+Math.sin(u*T)*2;
      g.beginPath();g.moveTo(x+3,-4);g.lineTo(x-1,0);g.lineTo(x+3,4);stroke(g,gold,2.1);
    }
    if(teach){
      const v=clamp((u-.1)*1.6,0,1);
      g.globalAlpha=1-clamp((u-.76)*5,0,1);
      g.beginPath();g.setLineDash([2,5]);g.moveTo(-15,0);g.lineTo(30,0);stroke(g,milk,1.9);g.setLineDash([]);
      const x=28-17*v;
      g.beginPath();g.arc(x,0,10,0,T);fill(g,'#fffbd8ae');stroke(g,milk,2);
      g.beginPath();g.arc(x,0,15+u*5,0,T);stroke(g,'#fffadc98',1.3);
    }
    g.restore();
  }
  function eventFX(g,e,age){
    if(age<0||age>.7)return;
    const u=age/.7,d=1-(1-u)**3;
    let col={splash:'#b2efff',fire:'#ff9c3f',turn:'#ffe275',gust:'#b2fbeb',monkey:'#ffd242',pad:'#a1f48a',spark:'#d1c0ff',steam:'#f2fcff',thump:'#ffd6a2'}[e.kind]||'#ffeba4';
    const count=e.kind==='turn'?16:9;
    g.save();g.translate(e.x,e.y);g.lineCap='round';g.lineJoin='round';
    g.globalAlpha=(1-u)**1.65;
    if(e.kind==='spark'||e.kind==='pad'||e.kind==='steam'){
      const x=e.fromX-e.x,y=e.fromY-e.y;
      g.beginPath();g.moveTo(x,y);g.lineTo(x*.7+7,y*.72-9);g.lineTo(x*.48-6,y*.45+5);g.lineTo(x*.28+5,y*.3-4);g.lineTo(0,0);
      stroke(g,col,5);stroke(g,'#fff',1.7);
    }
    if(['turn','slap','gust','fire','splash','monkey','thump','steam','pad'].includes(e.kind)){
      const radius=(e.size||51)*d+3;
      g.beginPath();g.ellipse(0,0,radius,radius*.83,0,-.1,PI*1.32);stroke(g,col,2.6*(1-u)+.3);
      if(e.kind==='fire'||e.kind==='monkey'||e.kind==='steam'){
        g.globalCompositeOperation='lighter';
        const hot=g.createRadialGradient(0,0,0,0,0,radius);
        hot.addColorStop(0,col+'b2');hot.addColorStop(.57,col+'45');hot.addColorStop(1,col+'00');
        g.fillStyle=hot;g.fillRect(-radius,-radius,2*radius,2*radius);
      }
    }
    if(['rim','slap','hit','pad','turn','fire','monkey','steam','splash'].includes(e.kind)){
      const heat=e.kind==='fire'||e.kind==='monkey';
      for(let i=0;i<count;i++){
        const a=i*2.405,phase=(i%5)/5,r=(d*.76+.23)*(27+phase*(heat?86:47));
        const x=Math.cos(a)*r,y=Math.sin(a)*r-12*d+(heat?-u*34:u*u*19);
        g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*5*(1-u),y+Math.sin(a)*5*(1-u));stroke(g,i%2?col:milk,1.35+phase*2);
      }
    }
    if(e.kind==='turn'){
      g.globalAlpha=.99*(1-clamp((u-.55)*2.25,0,1));
      g.rotate(-.08);
      const y=-45-19*d;
      g.font='1000 22px '+fonts;g.textAlign='center';g.lineWidth=4;g.strokeStyle='#48260d';
      g.strokeText(e.count===1?'翻！':e.count+' 连翻！',0,y);
      g.fillStyle='#fff2a0';g.fillText(e.count===1?'翻！':e.count+' 连翻！',0,y);
    }
    g.restore();
  }
  function strike(g,a,id,t){
    if(t> .32)return;
    const u=clamp((t+.16)/.17,0,1),back=clamp(t/.32,0,1);
    const angle=Math.atan2(a.dy,a.dx)+PI*.5;
    const offset=80*(1-u)+back*back*122;
    g.save();g.translate(a.x,a.y);g.rotate(angle);g.translate(0,offset);
    g.globalAlpha=(1-back**1.35)*Math.min(1,u*1.4);
    if(a.style==='throw'){
      g.save();g.translate(0,-120*back);g.rotate(-.65+back*5.7);
      g.drawImage(face(id),-24,-34,48,68);g.restore();
    }
    const w=a.style==='knuckle'?97:110;
    g.rotate(-.12+back*.19);
    g.drawImage(hand(a.style),-w*(a.style==='knuckle'||a.style==='throw'?.24:.51),-w*.36,w,2*w);
    g.restore();
  }
  class Table{
    constructor(canvas){this.cv=canvas;this.g=canvas.getContext('2d');this.resize();}
    resize(){
      const width=this.cv.getBoundingClientRect().width;
      const pixels=Math.ceil(width*Math.min(2.6,host.devicePixelRatio||1));
      this.cv.width=this.cv.height=Math.max(pixels,1);this.cache=null;
    }
    point(event){
      const box=this.cv.getBoundingClientRect();
      return {x:((event.clientX-box.left)/box.width-.5)*W,y:((event.clientY-box.top)/box.height-.5)*W};
    }
    base(g,b,time,preview,states,clock){
      for(const p of b.puddles)puddle(g,p);
      for(const p of b.pads){
        g.save();g.translate(p.x,p.y);g.rotate(p.angle);g.globalAlpha=.92;
        g.shadowColor='#81f291';g.shadowBlur=9;g.drawImage(face(p.id),-19,-27,38,54);
        g.shadowBlur=0;box(g,-20,-6,40,15,4,'#23634c');label(g,'垫卡',0,2,10,'#feffe6');g.restore();
      }
      const cards=states?b.cards.map((c,i)=>({...c,...states[i]})):b.cards;
      const world=states?{...b,cards}:b;
      for(const c of cards.slice().sort((a,b)=>(a.z||0)-(b.z||0)||a.level-b.level)){
        drawCard(g,c,world,preview?.find(h=>h.c.uid===c.uid),clock);
      }
    }
    draw(b,time,{aim=null,striker=null,run=null,t=0,tip=null,teach=false,style='cup',rival=false}={}){
      const g=this.g,cw=this.cv.width,sc=cw/W;
      g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cw,cw);
      g.setTransform(sc,0,0,sc,cw*.5,cw*.5);
      if(!run&&!aim){
        if(b!==this.cache){
          this.idle=surface(cw,cw);const h=this.idle.getContext('2d');
          h.setTransform(sc,0,0,sc,cw*.5,cw*.5);this.base(h,b,time);this.cache=b;
        }
        g.drawImage(this.idle,-W/2,-W/2,W,W);
      }else{
        const states=run?.frames[clamp(Math.floor(t*60),0,run.frames.length-1)];
        this.base(g,b,time,aim&&P.info(b,aim,striker),states,t);
      }
      if(run){
        for(const e of run.events)eventFX(g,e,t-e.time);
        strike(g,run.aim,run.cardId,t);
      }else if(aim){
        const color=rival?'#ffb896':gold;
        const d=28+aim.power*69;
        const x=aim.x,y=aim.y;
        g.save();g.translate(x,y);g.rotate(Math.atan2(aim.dy,aim.dx));g.setLineDash([4,4]);
        g.beginPath();g.moveTo(1,0);g.lineTo(d+14,0);stroke(g,'#fffff09f',1);
        g.beginPath();g.arc(0,0,10+aim.power*14,0,T);stroke(g,color,1.2);g.restore();
        arrow(g,aim,d,color);
      }else if(tip)guide(g,tip,b,time,style,teach);
    }
  }
  host.YardArt={load,asset,images,face,stamp,hand,Table,gradeInk,schoolInk};
})(globalThis);

