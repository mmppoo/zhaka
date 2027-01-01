import { browser, sleep } from './browser.mjs';
import assert from 'node:assert/strict';
const [page='v4-neon/index.html',width=390,height=844,prefix='pack']=process.argv.slice(2);
const b=await browser(page,+width,+height,1.5);
const {js,click,until}=b;
const snap=(n,t=240)=>b.snap(prefix+'-'+n,t);
const read=()=>js('JSON.parse(localStorage.getItem(V4World.SAVE_KEY))');
const reload=async()=>{
  await b.send('Page.reload');await sleep(480);await b.ready();
  assert.equal(await js('homeStartText.textContent'),'继续拆包');
  await click('#homeStartBtn');await sleep(550);await until('!V4Cine.isBusy()');
};
try {
  await js('V4App.switchView("shop",{immediate:true})');
  await snap('shop');await click('#packRules');await snap('rules');await click('#ovClose');
  await click('#openModBoxBtn');await snap('tools');await click('#tbDoneBtn');
  await click('#openBinBtn');await click('.bin-item');await snap('bin');await click('#ovClose');
  await click('[data-buy-pack="0"]');await snap('seal');
  const paid=await read();assert.equal(paid.moneyMao,15);assert.equal(paid.pendingPack.cards.length,3);
  await reload();assert.deepEqual(await read(),paid);
  await click('#packActionBtn');await snap('rub',650);
  await click('#packActionBtn');await snap('got',540);
  const one=await read();assert.equal(one.pendingPack.next,1);assert(one.pendingPack.opened);
  await reload();
  const resume=await read();assert.deepEqual(resume.pendingPack,one.pendingPack);assert.equal(resume.moneyMao,15);
  assert.equal(await js('packActionBtn.textContent'),'翻开这张');
  for(let i=1;i<3;i++){
    await click('#packActionBtn');await sleep(340);
    await click('#packActionBtn');await sleep(160);
  }
  await snap('done');const finished=await read();
  assert.equal(finished.pendingPack,undefined);assert.equal(finished.moneyMao,15);
  const count=s=>s.collection.reduce((sum,c)=>sum+c.shards+(c.stars===3?6:c.stars===2?3:1),0);
  assert.equal(count(finished)-count(paid),3);
  await click('#packReturnCounterBtn');await click('[data-buy-pack="1"]');await sleep(180);
  await click('#shopBackBtn');assert.equal((await read()).pendingPack,undefined);
  assert.equal(count(await read())-count(finished),4);assert.equal((await read()).moneyMao,5);
  for(const i of [1,3,6,8]) {
    await js('V4App.openDispatchOverlay(V4Story.DISPATCH_EVENTS['+i+'])');await snap('invite'+i,415);
    await js('document.querySelector("#overlay").replaceChildren()');
  }
  await js('V4App.openReputationOverlay()');await snap('rep');await click('#ovClose');
  await js('V4App.startBattle("rain",false)');await sleep(900);await until('!!document.querySelector(".comic-next")');
  await click('.comic-next');await snap('dialog');await click('[data-comic-choice="0"]');await click('.comic-next');await click('.comic-next');
  await click('#battleHelpBtn');await snap('help');await click('#guideGotItBtn');
  const errors=b.events.filter(m=>m.method==='Runtime.exceptionThrown'||(m.method==='Log.entryAdded'&&m.params.entry.level==='error'));
  assert.deepEqual(errors,[]);
  console.log('OK',width,height,'unopened reload, paid once, partial pack resumed 2/3, +3 and +4 cards, dialogs');
}finally{await b.close();}
