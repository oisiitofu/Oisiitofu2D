'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const manifest=require('./assets/ready/manifest.json');
const rounds=[
 ['11',['tifa','battlemage']],['2',['agumon','hanajs']],['185',['chiikawa','estelle']],
 ['0',['roxas','diana']],['7',['noctis','miku']]
];
const inject=process.env.ART_FAULTS!=='0';
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 try{
  let manifestAttempts=0;
  const pages=[],errors=[],loadErrors=[],rateLimits=[];for(let n=0;n<2;n++){
   const p=await(await browser.newContext({viewport:{width:1440,height:1000}})).newPage();pages.push(p);p.on('pageerror',e=>errors.push(e.stack));
   p.on('console',msg=>{if(msg.text().startsWith('Online match art failed'))loadErrors.push(msg.text());});
   p.on('response',response=>{if(response.status()===429)rateLimits.push(new URL(response.url()).pathname);});
   if(inject&&n===1){
    await p.route('**/assets/ready/manifest.json',route=>++manifestAttempts===1?route.fulfill({
     status:429,headers:{'Retry-After':new Date(Date.now()+2000).toUTCString()}
    }):route.continue());
   }
   await p.addInitScript(()=>{navigator.getGamepads=()=>[];});await p.goto(process.env.TEST_URL||'http://localhost:4173');await p.waitForFunction(()=>AstralEdge.assetsLoaded);await p.click('#enter-online');
   await p.evaluate(()=>{window.artRounds={};addEventListener('online-frame',e=>{const c=Net.config,r=artRounds[c.matchId]??={snapshots:{}};
    if(e.detail===1){r.resident=ArtLoader.diagnostics.resident.slice().sort();r.ready=ArtLoader.prepared(matchArtPlayers(c));r.stageReady=StageVisuals.prepared(c.stage);r.portraitsReady=fighters.every(f=>ArtLoader.victoryPortrait(f.characterId,f.color)?.width>0);}
    if(e.detail===185){
     const draw=ctx.drawImage,images=[];
     ctx.drawImage=function(image,...args){images.push(image);return draw.call(this,image,...args);};
     const pixels=image=>image?.width>1&&image.height>1;
     try{
      background();r.background=images.splice(0).some(pixels);
      r.platforms=platforms.map(p=>{drawPlatform(p);return images.splice(0).some(pixels);});
      r.fighters=fighters.map(f=>{drawFighterBody(f);const drawn=images.splice(0);return drawn.some(image=>pixels(image)&&characterArt[f.characterId].tints[f.color].includes(image));});
     }finally{ctx.drawImage=draw;}
    }
    if([1,185,215,245].includes(e.detail))r.snapshots[e.detail]=fighters.map(f=>({character:f.characterId,x:f.x,y:f.y,vx:f.vx,vy:f.vy,mode:f.mode,stocks:f.stocks}));
    if(e.detail===250){fighters[1].stocks=1;fighters[1].respawn=0;fighters[1].x=StageRules.blast.right+20;ko(fighters[1]);}
   });});
  }
  await pages[0].click('#open-room-create');await pages[0].click('#create-room');await pages[0].waitForFunction(()=>Net.code.length===6);const code=await pages[0].evaluate(()=>Net.code);
  await pages[1].click('.room-code-entry summary');await pages[1].fill('#room-code',code);await pages[1].click('#join-room');await pages[1].waitForFunction(()=>Net.code.length===6);
  const firstStage=rounds[0][0],stageBackground=await pages[1].evaluate(id=>StageArtData[StageCatalog.get(id).theme].background,firstStage);
  const rateLimited=manifest.characters.tifa.image;
  const transient=new Map([[rateLimited,[]],[stageBackground,[]]]);
  const optional=new Set(manifest.characters.battlemage.presentationPortraits);
  let portraitFailures=0;
  if(inject)await pages[1].route('**/assets/ready/**',route=>{
   const url=new URL(route.request().url()),file=url.pathname.slice(1);
   if(optional.has(file)){portraitFailures++;return route.fulfill({status:404});}
   if(!transient.has(file))return route.continue();
   const attempts=transient.get(file);attempts.push(Date.now());
   if(file===rateLimited&&attempts.length===1)return route.fulfill({status:429,headers:{'Retry-After':'2'}});
   if(file===stageBackground&&attempts.length===1)return route.fulfill({status:503});
   return route.continue();
  });
  const records=[];
  for(const [index,[stage,characters]]of rounds.entries()){
   const round=String(index+1);
   for(let n=0;n<2;n++)await pages[n].evaluate(({character,stage})=>{Roster.closePanels();Roster.chooseForSlot(character);document.querySelector('#stage').value=stage;}, {character:characters[n],stage});
   // One peer deliberately holds its load acknowledgement. No simulation frames
   // may arrive until the real preparation and this peer's acknowledgement finish.
   if(round==='1')await pages[1].evaluate(()=>{const prepare=ArtLoader.prepare;ArtLoader.prepare=async players=>{await prepare(players);await new Promise(r=>setTimeout(r,600));};});
   for(const p of pages)await p.evaluate(()=>Net.ready());
   try{await Promise.all(pages.map(p=>p.waitForFunction(round=>state==='result'&&artRounds[round]?.snapshots[245],round,{timeout:50000})));}
   catch(error){
    const peers=await Promise.all(pages.map(p=>p.evaluate(()=>({state,frame,stage:Net.config?.stage,status:document.querySelector('#online-status')?.textContent,frames:Object.values(artRounds).map(r=>Object.keys(r.snapshots))}))));
    throw new Error(`Online round ${round} did not finish: ${JSON.stringify({peers,loadErrors})}`,{cause:error});
   }
   const rows=await Promise.all(pages.map(p=>p.evaluate(round=>artRounds[round],round)));
   assert.deepEqual(rows[0],rows[1]);assert.ok(rows[0].ready&&rows[0].stageReady&&rows[0].portraitsReady);
   assert.ok(rows[0].background&&rows[0].platforms.every(Boolean)&&rows[0].fighters.every(Boolean),JSON.stringify(rows[0]));
   assert.deepEqual(rows[0].snapshots[1].map(f=>f.character),characters);records.push(rows[0]);
   console.log(JSON.stringify({round,stage,characters,imagesDrawn:true}));
   for(const p of pages){await p.bringToFront();await p.click('#result .back');assert.equal(await p.evaluate(()=>Net.code),code);}
  }
  assert.deepEqual(records[0].resident,['battlemage','tifa']);assert.deepEqual(records[1].resident,['agumon','greymon','hanajd','hanajk','hanajs','metalgreymon','omegamon','wargreymon']);assert.deepEqual(errors,[]);
  if(inject){
   assert.equal(manifestAttempts,2);
   assert.ok([...transient.values()].every(attempts=>attempts.length>=2));assert.equal(portraitFailures,1);
   const [limited,retried]=transient.get(rateLimited);assert.ok(retried-limited>=2000);
  }
  const preview=await pages[1].evaluate(id=>StageArtData[StageCatalog.get(id).theme].preview,firstStage);
  let previewAttempts=0;
  if(inject)await pages[1].route('**/'+preview,route=>++previewAttempts===1?route.fulfill({status:503}):route.continue());
  await pages[1].click('#stage-details');
  const thumbnail=pages[1].locator(`#stage-list-grid [data-stage="${firstStage}"] image`);
  await thumbnail.scrollIntoViewIfNeeded();
  await pages[1].waitForFunction(id=>document.querySelector(`#stage-list-grid [data-stage="${id}"] image`)?.getAttribute('href')?.startsWith('blob:'),firstStage);
  if(inject)assert.ok(previewAttempts>=2);
  await pages[1].evaluate(()=>document.querySelector('#stage-list-dialog').close());
  console.log(JSON.stringify({rounds:rounds.length,matchingSnapshots:rounds.length*4,sameRoom:true,imagesDrawn:true,simulatedFailures:inject,rateLimits,errors}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
