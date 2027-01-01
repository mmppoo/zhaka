import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
const project=fileURLToPath(new URL('../..',import.meta.url));
const base=path.join(project,'work','screens');
export const sleep=delay;
export async function browser(page='v4-neon/index.html',width=390,height=844,dpr=2,enableTouch=true) {
  await fs.mkdir(base,{recursive:true});
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'zk-ui-'));
  const binary=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const proc=spawn(binary,['--headless=new','--mute-audio','--no-first-run','--no-default-browser-check','--disable-background-networking',
    '--disable-default-apps','--disable-sync','--disable-extensions','--disable-component-update','--no-proxy-server',
    '--remote-debugging-port=0','--user-data-dir='+tmp,...(page==='v4-neon/index.html'?['--allow-file-access-from-files']:[]),'about:blank'],{stdio:['ignore','ignore','pipe']});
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
    const click=async selector=>{
      const el=await js(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.disabled)return null;e.scrollIntoView({block:"nearest"});const b=e.getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2];})()`);
      assert(el,'No enabled button '+selector);await tap(...el);
    };
    const aim=async(x,y,tx,ty)=>{
      const {left,top,scale,cy}=await js(`(()=>{const b=document.querySelector('#field').getBoundingClientRect(); return {left:b.left,top:b.top,scale:b.width/390,cy:V4Size.cy};})()`);
      const move=(type,dx,dy)=>touch(type,left+(dx+195)*scale,top+(dy+cy)*scale);
      await move('touchStart',x,y);await delay(30);
      for(const s of [.24,.55,.82,1]){await move('touchMove',x+(tx-x)*s,y+(ty-y)*s);await delay(15);}
    };
    const ready=async()=>{await until('!!window.V4App && document.readyState === "complete"',16000);await delay(480);};
    await send('Runtime.enable');await send('Log.enable');await send('Page.enable');
    await viewport(width,height,dpr);await send('Emulation.setTouchEmulationEnabled',{enabled:enableTouch,maxTouchPoints:5});
    const url=page.startsWith('http')?page:pathToFileURL(path.resolve(project,page)).href;
    await send('Page.navigate',{url});await ready();
    return {send,viewport,until,js,click,tap,touch,aim,events,snap,close,ready,record,stop};
  }catch(e){await close();throw e;}
}
