// Record the game's master bus in a disposable headless browser. No microphone or OS capture.
import { browser,sleep } from './browser.mjs';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

function interceptBus() {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function(target, ...args) {
    if (target instanceof AudioDestinationNode && !window.captureBus) {
      const ctx=this.context, dest=ctx.createMediaStreamDestination();
      connect.call(this,dest);
      const probe=ctx.createAnalyser();
      probe.fftSize=4096;
      connect.call(this,probe);
      const buf=new Float32Array(probe.fftSize);
      const chunks=[],recorder=new MediaRecorder(dest.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:160000});
      recorder.ondataavailable=e=>chunks.push(e.data);
      recorder.start();
      const start=Date.now()/1000;
      window.captureBus={start,peak(){
        probe.getFloatTimeDomainData(buf);
        let value=0; for(const n of buf)value=Math.max(value,Math.abs(n));return value;
      },finish:()=>new Promise(resolve=>{
        recorder.onstop=()=>{
          const reader=new FileReader();
          reader.onload=()=>resolve({start,data:reader.result.split(',')[1],duration:ctx.currentTime});
          reader.readAsDataURL(new Blob(chunks,{type:'audio/webm'}));
        };
        recorder.stop();
      })};
    }
    return connect.call(this,target,...args);
  };
}
export async function capture(b) {
  await b.js('('+interceptBus.toString()+')()');
}
export async function finishCapture(b,filename) {
  const {start,duration,data}=await b.js('captureBus.finish()');
  await writeFile(filename,Buffer.from(data,'base64'));
  return {start,duration};
}

async function check() {
  const b=await browser(process.argv[2],390,844,1.5);
  const {click,js,until}=b;
  try {
    assert.equal(await js('V4SFX.load(V4SFX.settings())'),true);
    await capture(b);
    await click('#homeAudioBtn');
    await b.snap('audio-controls');
    await js('fxLevel.value=100;fxLevel.dispatchEvent(new Event("input"));fxLevel.dispatchEvent(new Event("change"));');
    await sleep(300);
    const tests={
      page:'page()',choose:'choose()',knuckle:'slap("knuckle",1,-80)',
      throw:'slap("throw",1,75)',slice:'slap("slice")',cup:'slap("cup")',
      combo:'slap("cup",1.36);V4SFX.flip(1,-80);V4SFX.flip(2,20);V4SFX.flip(3,70);V4SFX.perfectHit();V4SFX.comboUp(3)',
      foil:'tearFoil(.6)',rub:'rubCard(.65)',reveal:'reveal(4)',rare:'awaken()',prize:'stamp()',cash:'bankPot()'
    };
    for (const [label,expr] of Object.entries(tests)) {
      const peak=await js('(async()=>{V4SFX.'+expr+';let p=0;for(let i=0;i<27;i++){await new Promise(r=>setTimeout(r,20));p=Math.max(p,captureBus.peak())}return p})()');
      console.log(label,(20*Math.log10(peak)).toFixed(1),'dBFS');
      assert(peak>.007&&peak<.999,label+' peak '+peak);
    }
    await click('#muteAudio');await sleep(550);
    await js('V4SFX.slap("cup");V4SFX.flip(1);V4SFX.awaken()');await sleep(105);
    assert.equal(await js('captureBus.peak()'),0);
    await click('#togglePulse');
    console.log(await finishCapture(b,process.argv[3]||'work/sound.webm'));
    await b.send('Page.reload');await sleep(450);await b.ready();
    assert.deepEqual(await js('V4SFX.settings()'),{volume:100,muted:true,tactile:false});
    await click('#homeAudioBtn');await click('#muteAudio');await click('#soundTest');
    assert.equal(await js('V4SFX.isEnabled()'),true);
    assert.equal(b.events.filter(m=>m.method==='Runtime.exceptionThrown').length,0);
    console.log('OK · decodes, unmuted samples, silent mute, preference reload and unmute');
  } finally {await b.close()}
}
if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await check();
