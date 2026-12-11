'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const manifest=require('./assets/ready/manifest.json');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 try{
  const pages=[],errors=[],loadErrors=[];for(let n=0;n<2;n++){
   const p=await(await browser.newContext({viewport:{width:1440,height:1000}})).newPage();pages.push(p);p.on('pageerror',e=>errors.push(e.stack));
   p.on('console',msg=>{if(msg.text().startsWith('Online match art failed'))loadErrors.push(msg.text());});
   await p.addInitScript(()=>{navigator.getGamepads=()=>[];});await p.goto(process.env.TEST_URL||'http://localhost:4173');await p.waitForFunction(()=>AstralEdge.assetsLoaded);await p.click('#enter-online');
   await p.evaluate(()=>{window.artRounds={};addEventListener('online-frame',e=>{const c=Net.config,r=artRounds[c.matchId]??={snapshots:{}};
    if(e.detail===1){r.resident=ArtLoader.diagnostics.resident.slice().sort();r.ready=ArtLoader.prepared(matchArtPlayers(c));r.stageReady=StageVisuals.prepared(c.stage);r.portraitsReady=fighters.every(f=>ArtLoader.victoryPortrait(f.characterId,f.color)?.width>0);}
    if([1,185,215,245].includes(e.detail))r.snapshots[e.detail]=fighters.map(f=>({character:f.characterId,x:f.x,y:f.y,vx:f.vx,vy:f.vy,mode:f.mode,stocks:f.stocks}));
    if(e.detail===250){fighters[1].stocks=1;fighters[1].respawn=0;fighters[1].x=StageRules.blast.right+20;ko(fighters[1]);}
   });});
  }
  await pages[0].click('#open-room-create');await pages[0].click('#create-room');await pages[0].waitForFunction(()=>Net.code.length===6);const code=await pages[0].evaluate(()=>Net.code);
  await pages[1].click('.room-code-entry summary');await pages[1].fill('#room-code',code);await pages[1].click('#join-room');await pages[1].waitForFunction(()=>Net.code.length===6);
  const stage='11',stageBackground=await pages[1].evaluate(id=>StageArtData[StageCatalog.get(id).theme].background,stage);
  const transient=new Map([[manifest.characters.tifa.image,0],[stageBackground,0]]);
  const optional=new Set(manifest.characters.battlemage.presentationPortraits);
  let portraitFailures=0;
  await pages[1].route('**/assets/ready/**',route=>{
   const url=new URL(route.request().url()),file=url.pathname.slice(1);
   if(optional.has(file)){portraitFailures++;return route.fulfill({status:404});}
   if(!transient.has(file))return route.continue();
   const count=transient.get(file);transient.set(file,count+1);
   return count===0||!url.searchParams.has('art-retry')?route.fulfill({status:503}):route.continue();
  });
  const records=[];
  for(const [round,characters]of [['1',['tifa','battlemage']],['2',['agumon','hanajs']]]){
   for(let n=0;n<2;n++)await pages[n].evaluate(({character,stage})=>{Roster.closePanels();Roster.chooseForSlot(character);document.querySelector('#stage').value=stage;}, {character:characters[n],stage});
   // One peer deliberately holds its load acknowledgement. No simulation frames
   // may arrive until the real preparation and this peer's acknowledgement finish.
   if(round==='1')await pages[1].evaluate(()=>{const prepare=ArtLoader.prepare;ArtLoader.prepare=async players=>{await prepare(players);await new Promise(r=>setTimeout(r,600));};});
   for(const p of pages)await p.evaluate(()=>Net.ready());
   try{await Promise.all(pages.map(p=>p.waitForFunction(round=>state==='result'&&artRounds[round]?.snapshots[245],round,{timeout:30000})));}
   catch(error){
    const peers=await Promise.all(pages.map(p=>p.evaluate(()=>({state,frame,stage:Net.config?.stage,status:document.querySelector('#online-status')?.textContent,frames:Object.values(artRounds).map(r=>Object.keys(r.snapshots))}))));
    throw new Error(`Online round ${round} did not finish: ${JSON.stringify({peers,loadErrors})}`,{cause:error});
   }
   const rows=await Promise.all(pages.map(p=>p.evaluate(round=>artRounds[round],round)));assert.deepEqual(rows[0],rows[1]);assert.ok(rows[0].ready&&rows[0].stageReady&&rows[0].portraitsReady);assert.deepEqual(rows[0].snapshots[1].map(f=>f.character),characters);records.push(rows[0]);
   for(const p of pages){await p.bringToFront();await p.click('#result .back');assert.equal(await p.evaluate(()=>Net.code),code);}
  }
  assert.deepEqual(records[0].resident,['battlemage','tifa']);assert.deepEqual(records[1].resident,['agumon','greymon','hanajd','hanajk','hanajs','metalgreymon','omegamon','wargreymon']);assert.deepEqual(errors,[]);
  assert.ok([...transient.values()].every(count=>count>=2));assert.equal(portraitFailures,3);
  const preview=await pages[1].evaluate(id=>StageArtData[StageCatalog.get(id).theme].preview,stage);
  await pages[1].route('**/'+preview+'*',route=>new URL(route.request().url()).searchParams.has('art-retry')?route.continue():route.fulfill({status:503}));
  await pages[1].click('#stage-details');
  const thumbnail=pages[1].locator(`#stage-list-grid [data-stage="${stage}"] image`);
  await thumbnail.scrollIntoViewIfNeeded();
  await pages[1].waitForFunction(id=>document.querySelector(`#stage-list-grid [data-stage="${id}"] image`)?.getAttribute('href')?.includes('art-retry='),stage);
  await pages[1].evaluate(()=>document.querySelector('#stage-list-dialog').close());
  console.log(JSON.stringify({rounds:2,matchingSnapshots:8,sameRoom:true,preloadedAndReleased:true,delayedPeer:true,recoveredFighterAndStage:true,recoveredStagePreview:true,victoryPortraitFallback:true,errors}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
