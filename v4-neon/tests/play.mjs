import {browser,sleep} from './browser.mjs';
import assert from 'node:assert/strict';
const [base='v4-neon/index.html', w='390', h='844', prefix='play', reward='1']=process.argv.slice(2);
const b=await browser(base,+w,+h,1.75);
const {js,until,click,touch,aim}=b;
const snap=async(name, t=300)=>b.snap(prefix+'-'+name,t);
const has=sel=>js('!!document.querySelector('+JSON.stringify(sel)+')');
const ready=()=>until('!V4Cine.isBusy()');
const state=()=>js('JSON.parse(localStorage.getItem(V4World.SAVE_KEY))');
const reload=async()=>{await b.send('Page.reload');await sleep(350);await b.ready();};
try {
  await snap('home');
  await click('#homeStartBtn');await sleep(680);await ready();
  await snap('invite');
  if(await has('#dispatchAcceptBtn'))await click('#dispatchAcceptBtn');
  else {await click('#mapQuickGoBtn');await sleep(430);await click('#preStartBtn');}
  await ready(); await sleep(360);
  if(await has('#comicSkipBtn')){await snap('comic');await click('#comicSkipBtn');}
  await snap('field');
  for(let i=0; i<5; i++) {
    const p=await js('V4App.getSim().getTutorialTargetPoint()');
    if(!p) break;
    const {x,y,nx,ny}=p;
    await aim(x,y,x+nx*95,y+ny*95);
    if(!i) await snap('aim',130);
    console.log('shot',i+1,await js('(()=>{let p=V4App.getSim().preview;return [p?.valid,p?.sweet,p?.impacts.map(c=>c.willFlip)]})()'));
    await touch('touchEnd');
    if(i===0)await snap('hit',108);
    await until('!V4App.getSim().simulating',6600);
    await sleep(240);
    if(await js('V4App.getBattle().ended'))break;
    await snap('table'+i);
  }
  await ready();await sleep(260);
  if(await has('#comicSkipBtn')){await snap('result');await click('#comicSkipBtn');}
  await until('!!document.querySelector("#prizeConfirm")',3500);
  await snap('reward');
  const before=await state();assert.equal(before.stats.totalWins,1);assert.equal(before.pendingPrize.choices.length,3);
  for(const index of [1,2,0]){await click('[data-draft="'+index+'"]');await snap('pick'+index,190);}
  assert.deepEqual(await state(),before,'browsing must not grant prizes');
  await click('#scoreDetails');await snap('stats');await click('#scoreReturn');
  await reload();await click('#homeStartBtn');await sleep(300);
  assert.deepEqual((await state()).pendingPrize,before.pendingPrize);
  await click('[data-draft="'+reward+'"]');
  let target;
  if(reward!=='2'){
    target=await js(`Array.from(document.querySelectorAll('[data-slot]:not(:disabled)')).at(-1).dataset.slot`);
    await click('[data-slot="'+target+'"]');
  }
  await snap('selected');
  await click('#prizeConfirm');await snap('receipt');
  const claimed=await state(), choice=before.pendingPrize.choices[Number(reward)];
  assert.ok(claimed.pendingPrize.received);
  assert.equal(claimed.pendingPrize.choices,undefined);
  if(reward==='0'){assert.equal(claimed.handIds[target],choice.cardId);assert.equal(claimed.collection.length,before.collection.length+1);}
  if(reward==='1'){assert.equal(claimed.collection.find(c=>c.cardId===before.handIds[target]).modId,choice.modId);}
  if(reward==='2')assert.deepEqual(claimed.relics,[choice.relicId]);
  await reload();await click('#homeStartBtn');await sleep(330);
  assert.equal(await has('#prizeConfirm'),false);
  await click('#winCashOut');await sleep(680);
  const after=await state();
  assert.ok(!after.pendingPrize);assert.equal(after.moneyMao,before.moneyMao+before.pot.mao);
  assert.equal(after.pot.mao,0);assert.deepEqual(after.collection,claimed.collection);
  await snap('after');
  const errors=b.events.filter(m=>m.method==='Runtime.exceptionThrown'||m.params.entry?.level==='error'||m.params.type==='error');
  assert.deepEqual(errors.map(m=>m.params.entry?.text||m.params.exceptionDetails?.exception?.description||m.params.args?.[0]?.value),[]);
  console.log('OK',+w,+h,reward,choice.title,after.moneyMao,after.stats.totalWins);
} catch(err) { await snap('error',30);console.error(await js('document.body.innerText.slice(-600)'));throw err; }
finally {await b.close();}
