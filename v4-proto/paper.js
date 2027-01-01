/* 井盖上的纸片。单位为桌面像素、弧度和秒。固定步长，回放和实拍共用同一个解算。 */
(function(host){
  'use strict';
  const S=host.School, M=host.V4Cards.MATERIALS;
  const R=168, PI=Math.PI, G=1640, H=1/120;
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  const len=Math.hypot, dist=(a,b)=>len(a.x-b.x,a.y-b.y);
  function edge(c,i){
    const angle=c.angle+(i-1)*PI/2,nx=Math.cos(angle),ny=Math.sin(angle);
    const d=(i%2?c.w:c.h)/2;
    return {nx,ny,wx:c.x+nx*d,wy:c.y+ny*d};
  }
  // 对齐本篇井盖原画的两圈铁筋。边缘被凸棱垫起比平地多出一条可用的缝。
  function ridge(x,y){
    const r=len(x,y),spoke=Math.abs(Math.sin(4*Math.atan2(y,x)));
    return Math.max(0,6.5*(1-Math.abs(r-79)/7),7.5*(1-Math.abs(r-118)/7),
      clamp((r-138)/26,0,1)*14,r>79&&r<153?5.2*(1-spoke/.08):0);
  }
  const mat=c=>M[S.deck[c.id].mat];
  const wet=(c,b)=>b.puddles.some(p=>((c.x-p.x)/p.rx)**2+((c.y-p.y)/p.ry)**2<=1);
  function paper(id,uid,x,y,angle=0,i=2,lift=15,level=0,w=59){
    const curls=[2,2,2,2];curls[i]=lift;
    return {id,uid,x,y,angle,w,h:w*1.4,curls,level};
  }
  function layout(s){
    const style=S.places[s.spot][4],r=S.rngFor(s,394);
    const b={cards:[],pads:[],puddles:[],style};
    if(!s.day){
      b.cards=[
        [paper('horse',1,-3,-7,-.19,2,30,0,79)],
        [paper('hare',1,-50,0,-.31,3,29,0,68),paper('sand',2,50,-6,.29,1,29,0,68)],
        [paper('hound',1,-23,19,-.3,3,12,0,67),paper('pig',2,20,-23,.29,1,21,1,66)]
      ][s.round];
      // 两张常年夹在书里，中线低、两侧翘。从左右任一头飞卡都能贯穿。
      if(s.round===1){b.cards[0].curls[1]=28;b.cards[1].curls[3]=28;}
      return b;
    }
    const spread3=[
      [[-76,22],[2,-48],[78,25]],
      [[-75,-32],[0,44],[75,-34]],
      [[-57,-41],[-39,54],[65,2]],
      [[-69,23],[-8,-23,1],[77,17]],
      [[-83,-13],[2,15],[87,-16]]
    ];
    const spread5=[
      [[-83,-50],[7,-67],[83,-24],[-45,44],[45,59]],
      [[-82,22],[-36,-14,1],[28,57],[81,-22],[-4,-80]],
      [[-91,-8],[-28,-64],[53,-57],[80,47],[-18,51]],
      [[-85,-32],[-17,-42,1],[63,-57],[-54,54],[42,46]]
    ];
    const n=S.days[s.day].boards[s.round],stack=style==='stack'||(style==='mix'&&s.round===2);
    const arrangement=n===3?(stack?spread3[3]:S.choose(spread3,r)):(stack?spread5[1]:S.choose(spread5,r));
    const pools={
      thick:['bear','pig','bird','sand','hound'],rim:['ox','horse','carp','bear','hound'],air:['hare','moon','sand','horse','mirror'],
      wet:['carp','mirror','princess','horse','pig'],stack:['turtle','bird','bear','moon','red'],
      heat:['lotus','red','flame','horse','bear'],mix:['tiger','mirror','bull','bird','lotus']
    };
    const ids=pools[style].slice();
    const invert=r()<.5?-1:1;
    for(let j=0;j<n;j++){
      const [x,y,level=0]=arrangement[j];
      const index=j===0?0:Math.floor(r()*ids.length),id=ids.splice(index,1)[0];
      const airy=style==='air'||style==='heat';
      const lift=j===n-1?20+r()*8:(airy?10:3)+r()*14;
      const c=paper(id,j+1,x*invert+r()*8-4,y+r()*8-4,r()*1.2-.6,Math.floor(r()*4),lift,level,n===5?53:60);
      c.curls[(c.curls.indexOf(lift)+1)%4]=2+4*r();b.cards.push(c);
    }
    if(style==='wet'||(style==='mix'&&s.round===1)){
      b.puddles.push({x:0,y:-17,rx:119,ry:60},{x:58*invert,y:47,rx:62,ry:27});
    }
    return b;
  }
  function contains(c,x,y,margin=0){
    const dx=x-c.x,dy=y-c.y,ca=Math.cos(c.angle),sa=Math.sin(c.angle);
    return Math.abs(dx*ca+dy*sa)<c.w*.5+margin&&Math.abs(dy*ca-dx*sa)<c.h*.5+margin;
  }
  // 纸片沿指定方向的投影半径。用于四轴矩形碰撞、井沿和支点力臂。
  function arm(c,nx,ny){
    const a=Math.cos(c.angle),b=Math.sin(c.angle);
    return (Math.abs(a*nx+b*ny)*c.w+Math.abs(-b*nx+a*ny)*c.h)*.5;
  }
  function contact(a,b){
    let depth=Infinity,nx,ny;
    for(const c of [a,b]){
      const x=Math.cos(c.angle),y=Math.sin(c.angle);
      for(const [ax,ay] of [[x,y],[-y,x]]){
        const dot=(b.x-a.x)*ax+(b.y-a.y)*ay;
        const d=arm(a,ax,ay)+arm(b,ax,ay)-Math.abs(dot);
        if(d<=0)return null;
        if(d<depth){depth=d;nx=dot<0?-ax:ax;ny=dot<0?-ay:ay;}
      }
    }
    return {nx,ny,depth};
  }
  function gap(c,i,b){
    const e=edge(c,i);
    let a=c.curls[i]+Math.max(0,ridge(e.wx,e.wy)-.4*ridge(c.x,c.y))*.86;
    for(const other of b.cards){
      if(c.uid===other.uid||other.won)continue;
      if(contains(other,e.wx,e.wy,1)){
        if(other.level>c.level)return 0;
        if(other.level<c.level)a+=10;
      }
    }
    for(const p of b.pads)if(len(p.x-e.wx,p.y-e.wy)<36)a+=p.height;
    return clamp(a,0,43);
  }
  function best(c,b){
    let lift=-1,i=0;
    for(let j=0;j<4;j++){const a=gap(c,j,b);if(a>lift){lift=a;i=j;}}
    return {lift,i,...edge(c,i)};
  }
  function aimAt(c,b,style='cup',strength=.92,i=best(c,b).i){
    const e=edge(c,i),inset=style==='knuckle'?-6:style==='throw'?27:9;
    return {x:e.wx+e.nx*inset,y:e.wy+e.ny*inset,dx:-e.nx,dy:-e.ny,power:strength,style};
  }
  function gesture(board,a,p,style){
    const l=dist(a,p);
    if(l<8){
      const c=board.cards.slice().sort((u,v)=>dist(a,u)-dist(a,v))[0],d=dist(a,c);
      const e=best(c,board);
      return {x:a.x,y:a.y,dx:d>.5?(c.x-a.x)/d:-e.nx,dy:d>.5?(c.y-a.y)/d:-e.ny,power:.76,style};
    }
    return {x:a.x,y:a.y,dx:(p.x-a.x)/l,dy:(p.y-a.y)/l,power:clamp(.19+l/112,.2,1),style};
  }
  // 投影算风从哪条边进。角度、桌面落点、边的位置和被压的面积分别参与计算。
  function sample(b,c,a,striker){
    const {dx,dy,power:p,style}=a,{def,mod:m}=striker;
    const rx=c.x-a.x,ry=c.y-a.y,d=len(rx,ry),forward=rx*dx+ry*dy,side=ry*dx-rx*dy;
    const width=1+(m.width||0)+(def.school==='wind'?.11:0);
    const onBody=contains(c,a.x,a.y,-c.w*.165);
    const material=mat(c),mass=material.mass,water=wet(c,b);
    const press=style==='cup'&&onBody;
    let i=0,score=-Infinity,align=0,edgeDist=0;
    for(let j=0;j<4;j++){
      const e=edge(c,j),ed=len(e.wx-a.x,e.wy-a.y);
      const face=-(dx*e.nx+dy*e.ny);
      const quality=style==='knuckle'?-ed:face*1.35-ed/Math.max(46,c.w);
      if(quality>score){score=quality;i=j;align=clamp(face,0,1);edgeDist=ed;}
    }
    const entry=gap(c,i,b),up=clamp(entry+(m.gap||0),0,45);
    const covered=b.cards.some(o=>o!==c&&o.level>c.level&&contact(c,o)?.depth>8);
    const buried=covered?Math.min(1,.38+(m.split||0)):1;
    const damp=clamp(material.suction*(water?1.19:1)*(1-(m.dry||0))*(def.school==='volt'?.42:1),0,.95);
    const heavy=mass>1.3?1+(m.thick||0):1;
    const control=(1+(m.wet||0)*(water?1:0))*heavy/Math.sqrt(mass);
    const pulse=(1+(m.weight||0))*(def.school==='impact'?1.16:1);
    const drive=(.41+.59*p)*pulse;
    let field=0,jump=0,push=0,pry=0,twist=0,type=style;
    if(style==='cup'){
      if(press)return {c,i,entry,field:1,jump:0,push:0,pry:-12,twist:0,type:'press'};
      if(forward<=0)return null;
      const radial=clamp(forward/Math.max(1,d),0,1);
      const focus=clamp(1-Math.pow(Math.max(0,edgeDist-10)/(65*width),1.6),0,1);
      field=focus*(.12+.88*align)*(.18+.82*radial*radial);
      const sail=def.school==='wind'?1.08:1;
      // 低风口下，硬纸的弯曲刚度和膜的密封会吃掉大部分风。扣角或从井沿撞回来可以破局。
      const sealed=material.id==='film'?.68+.32*(1-damp):mass>1.3?clamp(.58+up/71,.58,1):1;
      const catchAir=(.28+Math.min(1.26,up/22))*(1-.49*damp);
      jump=(117+151*p+106*(1-p)*(m.soft||0))*field*catchAir*control*buried*sail*sealed;
      push=(48+108*p)*field*drive/mass;
      pry=field*(4+9*p)*material.curlEase*(mass>1.3||damp>.6?.39:1);
      twist=side*.037;
    }else if(style==='knuckle'){
      field=clamp(1-(edgeDist/46)**2,0,1)*(onBody?.43:1);
      const leverage=(def.school==='heavy'?1.32:1)*Math.sqrt(heavy);
      pry=(17+19*p+(m.pry||0))*field*leverage*Math.sqrt(material.curlEase);
      jump=(65+96*p)*field*control*leverage*(.72+entry/48);
      push=(27+56*p)*field/mass;twist=side*.055;
    }else{
      const reach=(style==='slice'?184:203)+(m.reach||0);
      const w=(style==='slice'?47:37)*width;
      if(forward< -12||forward>reach*(.68+.32*p))return null;
      field=clamp(1-(side/w)**2,0,1)*(1-.26*(forward/reach)**2);
      if(style==='slice'){
        const slip=(material.id==='film'?1.23:1)*(water?1.21:1);
        push=(198+272*p)*drive*field*slip*(1+(m.slice||0))/Math.sqrt(mass);
        jump=(53+114*p)*field*(.72+up/29)*control*buried*slip;
        pry=(8+11*p)*field;twist=3+side*.08;
      }else{
        const weight=Math.sqrt(M[def.mat].mass)*(def.school==='heavy'?1.14:1)*(1+(m.weight||0));
        jump=(91+135*p)*field*(.76+up/36)*control*weight*buried;
        push=(168+155*p)*field*weight*drive/mass;
        pry=(9+19*p)*field*weight;twist=side<0?-3:3;
      }
    }
    if(field<.065)return null;
    return {c,i,entry,field,jump,push,pry,twist,type};
  }
  function info(b,a,striker){
    return b.cards.map(c=>sample(b,c,a,striker)).filter(Boolean).sort((x,y)=>y.field-x.field);
  }
  function still(c){
    const {uid,id,x,y,angle,w,h,curls,level}=c;
    return {uid,id,x,y,angle,w,h,curls:curls.slice(),level};
  }
  function body(c){
    return {...still(c),vx:0,vy:0,z:0,vz:0,spin:0,theta:0,omega:0,axis:0,
      pivot:false,arm:0,won:false,peak:0,landed:-1,hitAt:-1};
  }
  function compact(c){
    return {uid:c.uid,x:c.x,y:c.y,z:c.z,angle:c.angle,theta:c.theta,axis:c.axis,
      curls:c.curls.slice(),won:c.won,landed:c.landed};
  }
  function simulate(base,a,striker,record=true){
    const {mod:m,def}=striker,school=def.school;
    const b={style:base.style,cards:base.cards.map(body),pads:base.pads.map(x=>({...x})),puddles:base.puddles.map(x=>({...x}))};
    const events=[],frames=[],touch=new Set(),flips=[];
    const output={cardId:def.id,aim:a,events,frames,flips,collisions:0,combo:null,pressed:false,
      touched:[],popped:false,peak:0,links:0,padsUsed:0};
    let time=0;
    const emit=(kind,x,y,extra={})=>{if(record)events.push({kind,x,y,time,...extra});};
    const saveFrame=()=>{if(record)frames.push(b.cards.map(compact));};
    const curl=(c,i,amount)=>{c.curls[i]=clamp(c.curls[i]+amount,0,41);};
    function launch(c,up,dx,dy){
      if(c.won||up<=8)return;
      const power=clamp(up,0,394);
      if(c.theta>.3&&power<c.vz+50)return;
      if(power<=c.vz)return;
      c.axis=Math.atan2(dy,dx);
      c.arm=clamp(arm(c,dx,dy)*.88,21,49);
      c.vz=power;c.pivot=false;
      c.omega=Math.max(c.omega,Math.min(10.5,.945*power/c.arm));
      c.hitAt=time;
    }
    function wave(x,y,strength,radius,ignore,kind){
      emit(kind,x,y,{size:radius});
      for(const c of b.cards){
        if(c.uid===ignore||c.won)continue;
        const dx=c.x-x,dy=c.y-y,d=len(dx,dy)||1;
        if(d>=radius)continue;
        const t=(1-d/radius)**.63;
        const value=strength*t/Math.sqrt(mat(c).mass);
        const top=best(c,b);
        curl(c,top.i,9*t+(m.flare||0)*t);
        c.vx+=dx/d*value*.5;c.vy+=dy/d*value*.5;
        launch(c,value*(.74+top.lift/53),dx/d,dy/d);
      }
    }
    function win(c){
      c.won=true;c.landed=time;c.vz=0;c.theta=PI;c.omega=0;c.z=0;c.pivot=false;
      c.vx*=.26;c.vy*=.26;
      flips.push(c.uid);emit('turn',c.x,c.y,{who:c.uid,count:flips.length});
      const hot=school==='ember'||m.hot;
      wave(c.x,c.y,hot?272:119,(hot?116:90)+(m.wake||0),c.uid,hot?'fire':'gust');
    }
    saveFrame();
    if(m.rain){
      b.puddles.push({x:a.x+a.dx*41,y:a.y+a.dy*41,rx:m.rain+12,ry:m.rain*.8});
      if(b.puddles.length>4)b.puddles.shift();
      emit('splash',a.x,a.y,{size:m.rain});
    }
    const hits=info(b,a,striker);
    const energy=clamp(.38+.62*a.power,0,1);
    emit('slap',a.x,a.y,{style:a.style,size:38+42*a.power});
    for(const hit of hits){
      const {c,i,pry,push,twist,field,jump,type}=hit;
      if(type==='press'){
        c.curls=c.curls.map(x=>Math.max(.5,x-15));output.pressed=true;emit('press',c.x,c.y);continue;
      }
      touch.add(c.uid);
      const liftSide=type==='knuckle'?(i+2)%4:i;
      curl(c,liftSide,pry);
      if(type==='knuckle'||type==='throw')curl(c,(liftSide+2)%4,pry*.47+(m.pry||0));
      c.vx+=a.dx*push;c.vy+=a.dy*push;c.spin+=twist*field;
      launch(c,jump,a.dx,a.dy);
      if(pry>11)emit('bend',c.x,c.y,{who:c.uid,side:liftSide});
    }
    if(touch.size){
      output.combo=striker.combo;
      if(m.thread){
        const source=b.cards.find(c=>touch.has(c.uid));
        const second=b.cards.filter(c=>c!==source).sort((a,d)=>dist(source,a)-dist(source,d))[0];
        if(second){
          for(const c of [source,second]){
            const e=best(c,b);curl(c,e.i,18);
            launch(c,258*energy/Math.sqrt(mat(c).mass),-e.nx,-e.ny);
          }
          emit('spark',second.x,second.y,{fromX:source.x,fromY:source.y});output.links++;
        }
      }
      if(m.backwind&&a.style==='cup'){
        const x=a.x+98*a.dx,y=a.y+98*a.dy;wave(x,y,302,116,-1,'gust');
      }
      if(m.quake||m.flare)wave(a.x,a.y,110*energy,116,-1,m.quake?'thump':'fire');
      if(m.quake)for(const c of b.cards)if(dist(c,a)<117)curl(c,best(c,b).i,m.quake);
      const source=b.cards.find(c=>touch.has(c.uid)&&(wet(c,b)||mat(c).id==='film'));
      if(source&&(school==='volt'||m.shock||m.steam)){
        for(const c of b.cards){
          if(!wet(c,b)&&mat(c).id!=='film')continue;
          const e=best(c,b);curl(c,e.i,12);
          launch(c,(m.steam?279:186)*(1+(m.shock||0))*energy/Math.sqrt(mat(c).mass),-e.nx,-e.ny);
          emit(m.steam?'steam':'spark',c.x,c.y,{fromX:source.x,fromY:source.y});output.links++;
        }
      }
    }
    // 弹射点须在手势经过的轨迹上。垫卡可被双方借走，一次后移走。
    b.pads=b.pads.filter(p=>{
      const x=p.x-a.x,y=p.y-a.y,along=x*a.dx+y*a.dy;
      if(along< -29||along>(a.style==='cup'?76:159)+(m.reach||0)||Math.abs(x*a.dy-y*a.dx)>47)return true;
      const goal=b.cards.slice().sort((l,r)=>dist(p,l)-dist(p,r))[0];
      if(!goal||dist(goal,p)>145+(m.reach||0))return true;
      const d=dist(p,goal)||1,dx=(goal.x-p.x)/d,dy=(goal.y-p.y)/d;
      touch.add(goal.uid);output.padsUsed++;output.combo=striker.combo;
      emit('pad',goal.x,goal.y,{fromX:p.x,fromY:p.y,id:p.id});
      launch(goal,(207+44*energy)*(1+(m.pad||0)+p.kick)/Math.sqrt(mat(goal).mass),dx,dy);
      goal.vx+=135*dx;goal.vy+=135*dy;
      if(m.flare||m.bridge)wave(p.x,p.y,162,108,-1,m.flare?'fire':'gust');
      return false;
    });
    if(a.style==='throw'||(school==='echo'&&touch.size&&a.style==='knuckle')){
      const reach=(a.style==='throw'?76+51*a.power:39)+(m.reach||0)*.4;
      let x=a.x+a.dx*reach,y=a.y+a.dy*reach;const sc=Math.min(1,133/(len(x,y)||1));
      x*=sc;y*=sc;
      b.pads.push({x,y,angle:Math.atan2(a.dy,a.dx)+1.25,id:def.id,height:12+(m.bridge||0),kick:m.pad||0});
      if(b.pads.length>2)b.pads.shift();emit('leave',x,y,{id:def.id});
    }
    output.touched=[...touch];
    let somersault=!!m.somersault&&touch.size>0;
    function move(c){
      const g=mat(c),flying=c.z>.7||c.vz>0;
      const drag=flying?1.26:g.friction*(wet(c,b)?.53:1);
      const damp=Math.exp(-drag*H);
      c.vx*=damp;c.vy*=damp;c.spin*=Math.exp(-(flying?2.1:6.6)*H);
      c.x+=c.vx*H;c.y+=c.vy*H;c.angle+=c.spin*H;
      if(!c.won&&(c.z>0||c.vz>0||c.pivot)){
        // 腾起时按抛物线和角速度转动。低边触地后以接触边为轴，重力决定倒回还是越过竖直位置。
        if(!c.pivot){
          c.vz-=G*H;c.z+=c.vz*H;c.omega*=Math.exp(-.36*H);
          c.theta+=c.omega*H;
          if(c.vz<0&&c.z<=c.arm*Math.abs(Math.sin(c.theta))){
            c.pivot=true;c.omega*=c.theta>PI?.41:.77;c.vz=0;
            c.bottom=Math.floor(c.theta/PI)*PI;
          }
        }else{
          c.omega+=(-.75*G/c.arm*Math.cos(c.theta)*Math.sign(Math.sin(c.theta))-1.18*c.omega)*H;
          c.theta+=c.omega*H;
        }
        if(c.pivot)c.z=c.arm*Math.abs(Math.sin(c.theta));
        c.peak=Math.max(c.peak,c.theta);output.peak=Math.max(output.peak,c.theta);
        if((c.pivot&&(c.theta<=c.bottom||c.theta>=c.bottom+PI))||(!c.pivot&&c.z<=0&&c.vz<0)){
          if(Math.cos(c.theta)<0)win(c);
          else{
            c.theta=c.omega=c.z=c.vz=0;c.pivot=false;
            c.vx*=.76;c.vy*=.76;
            if(c.peak>.47)emit('drop',c.x,c.y,{metal:g.id==='iron'});
          }
        }
        if(somersault&&(c.won||(!c.z&&!c.pivot&&c.hitAt>=0))&&touch.has(c.uid)){
          somersault=false;output.popped=true;
          wave(c.x,c.y,337,154,c.uid,'monkey');
        }
      }
      const r=len(c.x,c.y)||1,nx=c.x/r,ny=c.y/r;
      const limit=R-arm(c,nx,ny)*.84;
      if(r>limit){
        c.x=nx*limit;c.y=ny*limit;
        const speed=c.vx*nx+c.vy*ny;
        if(speed>0){
          const restitution=clamp(.44+(m.rim||0)+(g.id==='film'?.12:0),0,.91);
          c.vx-=(1+restitution)*speed*nx;c.vy-=(1+restitution)*speed*ny;
          c.spin+=(c.vy*nx-c.vx*ny)*.008;
          if(!c.won&&speed>61&&!c.pivot){
            curl(c,best(c,b).i,Math.min(13,speed*.038));
            launch(c,speed*(.49+(m.rim||0))/Math.sqrt(g.mass),-nx,-ny);
            emit('rim',c.x+nx*19,c.y+ny*19);output.collisions++;
          }
        }
      }
    }
    const separated=new Set();
    function collide(c,d){
      if(c.won||d.won||Math.abs(c.z-d.z)>14||dist(c,d)>123)return;
      const hit=contact(c,d),key=c.uid+'-'+d.uid;
      if(!hit){separated.add(key);return;}
      if(c.level!==d.level&&!separated.has(key))return;
      const {nx,ny,depth}=hit,rel=(d.vx-c.vx)*nx+(d.vy-c.vy)*ny;
      if(rel>=-1)return;
      const inv=1/mat(c).mass,inv2=1/mat(d).mass,sum=inv+inv2;
      const j=-(1+.55)*rel/sum,amount=Math.min(depth,3)/sum;
      c.x-=nx*inv*amount;c.y-=ny*inv*amount;d.x+=nx*inv2*amount;d.y+=ny*inv2*amount;
      c.vx-=j*inv*nx;c.vy-=j*inv*ny;d.vx+=j*inv2*nx;d.vy+=j*inv2*ny;
      if(rel< -57){
        output.collisions++;emit('hit',(c.x+d.x)/2,(c.y+d.y)/2);
        c.spin-=1;d.spin+=1;
        for(const u of [c,d]){
          const boost=1+(m.crash||0)+(school==='impact'?.2:0);
          curl(u,best(u,b).i,Math.min(23,-rel*.053)+(m.flare||0)*.55);
          if(!u.pivot)launch(u,-rel*.61*boost/Math.sqrt(mat(u).mass),nx,ny);
        }
      }
    }
    for(let tick=1;tick<=300;tick++){
      time=tick*H;
      for(const c of b.cards)move(c);
      for(let i=0;i<b.cards.length;i++)for(let j=i+1;j<b.cards.length;j++)collide(b.cards[i],b.cards[j]);
      if(tick%2===0)saveFrame();
      if(tick%2===0&&tick>64&&b.cards.every(c=>c.z<.01&&!c.pivot&&!c.vz&&len(c.vx,c.vy)<11))break;
    }
    output.duration=time;
    output.board={...b,cards:b.cards.filter(c=>!c.won).map(still)};
    if(!output.board.cards.length)output.board.pads=[];
    return output;
  }
  // 伙伴只能看牌面，不预先试算哪一拍会赢。每个人擅长的手法和落点误差不同。
  function friend(s){
    const r=S.rngFor(s,23171+s.shots*1429);
    const b=s.board,calm=s.noFlip>=5,skill=calm?.96:.28+s.day*.124;
    const list=b.cards.map(c=>{
      const e=best(c,b),kind=mat(c).id;
      const cover=b.cards.some(o=>o.level>c.level&&contact(o,c)?.depth>5);
      return {c,e,kind,score:e.lift/Math.sqrt(mat(c).mass)+(cover?-20:0)+r()*(1-skill)*35};
    }).sort((a,b)=>b.score-a.score);
    const {c,e,kind}=list[0];
    let card=['','pig','mirror','bird','tiger'][s.day],style='cup';
    const tough=kind==='iron'||kind==='thick';
    if(kind==='film'){style=r()<.72?'slice':'cup';if(calm||s.day===2)card='mirror';}
    else if(tough&&e.lift<15)style=s.day===1?'knuckle':'throw';
    else if(r()>skill+.17)style=['slice','knuckle','throw'][Math.floor(r()*3)];
    if(calm){card=tough?'bear':kind==='film'?'mirror':'sand';style=tough&&e.lift<15?'knuckle':'cup';}
    const noise=1-skill;
    const a=aimAt(c,b,style,.99-r()*.61*noise,e.i);
    const angle=Math.atan2(a.dy,a.dx)+(r()-.5)*noise*1.85;
    a.x+=noise*(r()-.5)*64;a.y+=noise*(r()-.5)*64;
    a.dx=Math.cos(angle);a.dy=Math.sin(angle);
    return {aim:a,striker:S.build(card,s.prev[1])};
  }
  host.Paper={clamp,edge,arm,gap,best,info,layout,paper,aimAt,gesture,simulate,mat,wet,contact,friend};
})(globalThis);

