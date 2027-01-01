import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
const project=fileURLToPath(new URL('..',import.meta.url));
const base=path.join(project,'work','screens');
export const sleep=delay;
export async function browser(page='web/index.html',width=390,height=844,dpr=2,enableTouch=true) {
  await fs.mkdir(base,{recursive:true});
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'zk-ui-'));
  const binary=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const proc=spawn(binary,['--headless=new','--mute-audio','--no-first-run','--no-default-browser-check','--disable-background-networking',
    '--disable-default-apps','--disable-sync','--disable-extensions','--disable-component-update','--no-proxy-server',
    '--remote-debugging-port=0','--user-data-dir='+tmp,...(page==='web/index.html'?['--allow-file-access-from-files']:[]),'about:blank'],{stdio:['ignore','ignore','pipe']});
  let browserLog='';
  proc.stderr.on('data',chunk=>{browserLog=(browserLog+String(chunk)).slice(-2200);});
  let socket,events=[],wait=new Map(),i=0,port,frameWriter=null;
  const close=async()=>{
    socket?.close();
    if(proc.exitCode===null){proc.kill('SIGTERM');await Promise.race([new Promise(r=>proc.once('exit',r)),delay(1000)]);}
    // A child crash reporter may inherit the browser's stderr and outlive it.
    proc.stderr.destroy();
    if(proc.exitCode!==null||proc.signalCode)await fs.rm(tmp,{recursive:true,force:true,maxRetries:3});
  };
  try{
    for(let i=0;i<120;i++){
      try{port=(await fs.readFile(path.join(tmp,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}
      catch(e){if(e.code!=='ENOENT')throw e;await delay(50);}
    }
    if(!port)throw Error('Chrome failed to start: '+browserLog);
    const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
    socket=new WebSocket(tabs.find(x=>x.type==='page').webSocketDebuggerUrl);
    await new Promise((ok,no)=>{socket.onopen=ok;socket.onerror=no;});
    socket.onmessage=e=>{
      const m=JSON.parse(e.data);
      if(m.method==='Page.screencastFrame'){
        send('Page.screencastFrameAck',{sessionId:m.params.sessionId});
        if(frameWriter)frameWriter(m.params);
        return;
      }
      if(m.id&&wait.has(m.id)){const [resolve,reject]=wait.get(m.id);wait.delete(m.id);m.error?reject(new Error(m.error.message)):resolve(m.result);}
      else if(['Runtime.exceptionThrown','Runtime.consoleAPICalled','Log.entryAdded','Page.javascriptDialogOpening'].includes(m.method)){
        events.push(m);
        if(m.method==='Runtime.exceptionThrown')console.log('Page error:',m.params.exceptionDetails.exception?.description);
      }
    };
    const send=(method,params={})=>new Promise((resolve,reject)=>{
      wait.set(++i,[resolve,reject]);socket.send(JSON.stringify({id:i,method,params}));
    });
    const record=async(writer,opts={})=>{
      frameWriter=writer;
      return send('Page.startScreencast',{format:'jpeg',quality:93,everyNthFrame:1,...opts});
    };
    const stop=async()=>{await send('Page.stopScreencast');frameWriter=null;};
    const js=async expression=>{
      const x=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
      if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value;
    };
    const viewport=async(w,h,dpr=1)=>{await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:dpr,mobile:true,screenWidth:w,screenHeight:h});await delay(90);};
    const until=async(expr,timeout=5000)=>{
      const started=Date.now();let value;
      do{value=await js(expr);if(value)return value;await delay(40);}while(Date.now()-started<timeout);
      throw Error('Timed out '+expr+'\n'+await js('document.body.innerText.slice(0,500)'));
    };
    const snap=async(name,settle=310)=>{
      await delay(settle);const x=await send('Page.captureScreenshot',{format:'png',fromSurface:true});
      await fs.writeFile(path.join(base,name+'.png'),Buffer.from(x.data,'base64'));
    };
    const touch=(type,x,y)=>send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:1,radiusX:3,radiusY:3,force:.65}]});
    const tap=async(x,y)=>{await touch('touchStart',x,y);await delay(24);await touch('touchEnd');await delay(70);};
    const click=async(act)=>{
      const el=await js(`(()=>{const e=document.querySelector('#overlay [data-act="${act}"]')||document.querySelector('[data-act="${act}"]');if(!e||e.disabled)return null;const b=e.getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2];})()`);
      assert(el,'No action '+act);await tap(...el);
    };
    const aim=async(x,y,tx,ty)=>{
      const {left,top,scale,cy}=await js(`(()=>{const b=document.querySelector('#field').getBoundingClientRect(); return {left:b.left,top:b.top,scale:b.width/390,cy:GameSize.cy};})()`);
      const move=(type,dx,dy)=>touch(type,left+(dx+195)*scale,top+(dy+cy)*scale);
      await move('touchStart',x,y);await delay(30);
      for(const s of [.24,.55,.82,1]){await move('touchMove',x+(tx-x)*s,y+(ty-y)*s);await delay(15);}
    };
    const ready=async()=>{await until('document.querySelector("#loader")?.hidden && document.querySelector(".home")!==null',16000);await delay(480);};
    await send('Runtime.enable');await send('Log.enable');await send('Page.enable');
    await viewport(width,height,dpr);await send('Emulation.setTouchEmulationEnabled',{enabled:enableTouch,maxTouchPoints:5});
    const url=page.startsWith('http')?page:pathToFileURL(path.resolve(project,page)).href;
    await send('Page.navigate',{url});await ready();
    return {send,viewport,until,js,click,tap,touch,aim,events,snap,close,ready,record,stop};
  }catch(e){await close();throw e;}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const b=await browser(process.argv[2]);const {js,click,snap,aim,touch,until,close}=b;
  const settle=()=>delay(245);
  const state=()=>js("JSON.parse(localStorage.getItem('zk.afterclass.v2'))");
  const reload=async()=>{await b.send('Page.reload');await delay(250);await b.ready();};
  const has=act=>'!!document.querySelector(\'[data-act="'+act+'"]\')';
  const act=async what=>{await click(what);await settle();};
  try{
    await snap('01-home');await click('packs');await snap('02-kiosk');
    // A short drag returns the unopened pack. A full swipe commits it and deals three backs.
    await touch('touchStart',102,306);await touch('touchMove',134,300);await touch('touchEnd');await delay(310);
    assert.equal(await js('!!document.querySelector("#booster.ready")'),true);
    await touch('touchStart',92,323);await touch('touchMove',165,314);await delay(55);await touch('touchMove',304,299);await touch('touchEnd');
    await until(has('reveal:2'));await snap('03-pulls',705);
    const sealed=await state();assert.equal(sealed.packs,0);assert.equal(sealed.pending.length,3);
    assert.ok(!sealed.owned.includes(0)&&!sealed.custom.includes(0));
    await act('reveal:2');await snap('04-SSR',660);const opened=await state();assert.ok(opened.owned.includes(0));
    await reload();await click('packs');await delay(750);assert.deepEqual(await state(),opened);
    await click('reveal-all');await delay(720);await act('close');await snap('05-opened');await act('finish-pack');
    assert.equal((await state()).pending,null);
    await click('page:0');await snap('06-album');await click('card:0');await snap('07-card');
    await act('assign');await act('slot:2');assert.equal((await state()).custom[2],0);
    await act('lineup');await snap('08-lineup');await act('close');await act('duos');await snap('09-duos');
    await act('close');await act('journal');await snap('10-rivals');await act('close');await click('home');
    await act('tour');await snap('11-opener');await click('choose:0');await snap('12-battle',690);
    const first=await state();
    await aim(0,4,0,101);await touch('touchCancel');await delay(140);assert.deepEqual(await state(),first);
    await aim(0,3,0,101);await snap('13-aim',52);await touch('touchEnd');await snap('14-hit',166);
    await until('!!document.querySelector(".pick")');await snap('15-choice',370);
    await act('risk');await click('reroll');await delay(420);
    const action=await js('document.querySelector(".reward").dataset.act');await click(action);
    await snap('16-second',630);await act('pause');await snap('17-pause');await click('help');await snap('18-how');
    await act('close');await act('bag');await snap('19-bag');await act('duos');await click('close');await act('resume');
    await act('swap');await act('pause');await click('save-home');await snap('20-resume');
    const saved=await state();assert.ok(saved.active.risk);assert.equal(saved.active.level,2);
    await act('practice');await act('shuffle');await act('bag');await snap('21-train');
    await js('document.querySelector(\'[data-act="manage:26"]\').scrollIntoView({block:"center"})');await delay(170);await act('manage:26');await act('try-card');
    assert.match(await js('document.querySelector("#skill").innerText'),/如来/);
    await act('pause');await act('save-home');assert.deepEqual(await state(),saved);
    await act('daily');await snap('22-daily');await act('close');await act('tour');
    assert.deepEqual((await state()).active,saved.active);
    await act('pause');await act('confirm-retire');await act('retire');await snap('23-end');
    assert.equal((await state()).active,null);
    const errors=b.events.filter(x=>x.method==='Runtime.exceptionThrown'||x.params.entry?.level==='error'||['error','warning'].includes(x.params.type));
    assert.deepEqual(errors,[]);console.log('OK, 23 screens, '+b.events.length+' browser messages');
  }catch(e){await snap('smoke-error');console.log(await js('document.body.innerText.slice(0,540)'));throw e;}
  finally{await close();}
}
