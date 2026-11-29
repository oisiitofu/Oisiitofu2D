require('node:fs').mkdirSync(require('node:path').resolve(__dirname,'../previews'),{recursive:true});
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'}),page=await browser.newPage({viewport:{width:1440,height:1300}}),errors=[];
 page.on('pageerror',e=>errors.push(e.stack));page.setDefaultTimeout(60000);
 await page.goto('http://localhost:4173');await page.waitForFunction(()=>AstralEdge.assetsLoaded);
 await page.click('#enter-training');await page.click('[data-id="lightning"]');
 await page.click('#select-cpu');await page.click('[data-id="lightning"]');await page.click('#select-player');
 await page.screenshot({path:'characters/lightning/previews/lightning-roster-preview.png'});await page.click('#start');await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
 const checks=await page.evaluate(()=>{
  const out=[],check=(name,pass,detail)=>out.push({name,pass:!!pass,...(!pass?{detail}:{})}),reset=()=>{resetTraining();return fighters;},tick=(f,n=1,i={})=>{for(let j=0;j<n;j++){frame++;updateFighter(f,{...emptyInput(),...i});}},shift=f=>{attack(f,'gale');f.timer=8;LightningRules.action(f);};
  let[f,o]=reset();check('Lightning selected',f.characterId==='lightning'&&f.character.weight===94);
  const art=characterArt.lightning;check('40 sprites',art.frames.length===40&&art.frames.every(c=>c.width>20&&c.width<600&&c.height>20&&c.height<600),art.frames.map(c=>[c.width,c.height]));
  check('all poses visible',art.frames.every(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>30)n++;return n>1000;}));check('five colors',art.tints.length===5);check('eight effects',art.effects.length===8);
  for(const[charge,count]of [[0,1],[1,3]]){[f,o]=reset();attack(f,'dragon');f.attack.charge=charge;f.timer=14;LightningRules.action(f);LightningRules.action(f);check('Ruin orb count '+charge,LightningRules.objects.length===count);const orb=LightningRules.objects[0];orb.x=o.x-orb.vx;orb.y=o.y-32;f.attack=null;LightningRules.tick();check('persistent projectile deals damage '+charge,o.damage>0&&LightningRules.objects.length===count-1);}
  [f,o]=reset();attack(f,'dragon');tick(f,20,{specialHeld:true});check('charge holds projectile',f.attack.hold&&!LightningRules.objects.length);tick(f,12);check('release fires projectile',LightningRules.objects.length===1);f.respawn=2;LightningRules.tick();check('KO removes projectile',!LightningRules.objects.length);
  [f,o]=reset();f.damage=40;shift(f);check('Ravager selected',f.paradigm===1&&f.paradigmReady);LightningRules.action(f);check('shift only once',f.paradigm===1);attack(f,'dragon');check('Ravager consumed on cast',f.attack.ravager&&!f.paradigmReady);f.timer=14;LightningRules.action(f);check('Ravager triple orbs',LightningRules.objects.length===3&&LightningRules.objects.every(o=>o.damage===6));
  shift(f);check('Medic heals two percent',f.paradigm===2&&f.damage===38);shift(f);check('Commando selected',f.paradigm===0&&f.paradigmReady);const base=LightningMoves.heavy.damage;attack(f,'heavy');check('Commando boosts next strike',Math.abs(f.attack.damage-base*1.2)<.001&&!f.paradigmReady&&LightningMoves.heavy.damage===base);attack(f,'heavy');check('Commando boost once',f.attack.damage===base);shift(f);shift(f);check('Medic cooldown',f.damage===38);frame+=300;shift(f);shift(f);shift(f);check('Medic cooldown expires',f.damage===36);frame+=300;f.damage=1;shift(f);shift(f);shift(f);check('Medic clamps zero',f.damage===0);
  [f,o]=reset();attack(f,'dash');f.timer=12;f.buffer={key:'special',x:1,y:0,frames:8};advanceAttack(f,emptyInput());check('side second stage',f.attack.type==='side2');f.timer=8;f.buffer={key:'special',x:1,y:0,frames:8};advanceAttack(f,emptyInput());check('side final stage',f.attack.type==='side3');[f,o]=reset();attack(f,'dash');tick(f,13,{specialHeld:true});check('hold does not chain',f.attack?.type==='dash');
  [f,o]=reset();attack(f,'rise');tick(f,7);check('Launch Drive rises',f.vy<0&&!f.grounded&&f.recovered);tick(f,15);tick(f,1,{jab:true});check('recovery to aerial attack',f.attack?.type==='air');check('no repeat recovery',!attack(f,'rise'));
  check('CPU selection',fighters[1].characterId==='lightning');[f,o]=reset();state='pause';
  for(const[id,a]of Object.entries(LightningMoves)){attack(f,id);f.timer=a.startupFrames-1;check(id+' no early collision',!attackBoxes(f).length);for(let t=1;t<=a.totalFrames;t++){f.timer=t;LightningVFX.draw(f);drawSprite(f);}f.timer=a.totalFrames+1;check(id+' no late collision',!attackBoxes(f).length);}
  check('frame guide',(renderFrameTable(movesFor(f)),$('#frame-rows').textContent.includes('パラダイムシフト')));
  resetTraining();[f,o]=fighters;f.x=620;o.x=1000;attack(f,'upsmash');f.timer=14;camera={x:720,y:425,z:1.09};render();return out;
 });
 await page.screenshot({path:'characters/lightning/previews/lightning-battle-preview.png'});console.log(JSON.stringify({total:checks.length,failed:checks.filter(c=>!c.pass),errors},null,2));await browser.close();if(errors.length||checks.some(c=>!c.pass))process.exit(1);
})();
