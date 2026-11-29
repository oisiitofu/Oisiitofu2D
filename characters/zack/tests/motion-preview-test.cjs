'use strict';

const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function main(){
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:4251');
  await page.waitForFunction(()=>AstralEdge.assetsLoaded);
  await page.click('#enter-training');
  await page.locator('.roster-toolbar .open-settings').click();
  await page.check('#motion-preview-enabled');
  await page.click('#close-settings');
  await page.locator('.fighter-card[data-id="zack"]').click();
  await page.click('#start');
  await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
  await page.evaluate(()=>{
   state='pause';
   window.zackFixture=(job,face,color)=>{
    const f=makeFighter(0,color,'zack');
    Object.assign(f,{face,color,x:163,y:152,grounded:true,inv:0,stateDuration:24});
    return f;
   };
  });
  await page.waitForFunction(()=>[0].every(job=>{
   const probe=zackFixture(job,1,0);
   probe.state='walk';
   probe.stateFrame=5;
   const stateReady=MotionPreview.draw(probe,1,null,1);
   const cast=zackFixture(job,1,0);
   attack(cast,'dragon');
   cast.timer=6;
   const attackReady=MotionPreview.draw(cast,1,null,1);
   const limitReady=MotionPreview.cinematic(probe,ZackMotionPreview.limit(41),1,3.2);
   const octa=zackFixture(job,1,0);
   octa.zackLimitReady=true;
   attack(octa,'dragon');
   octa.timer=6;
   return stateReady&&attackReady&&limitReady&&MotionPreview.draw(octa,1,null,1);
  }),null,{timeout:30000});

  const result=await page.evaluate(async()=>{
   await ZackLimitVFX.load();
   const failures=[];
   const expect=(value,label)=>{if(!value)failures.push(label);};
   const stateMoves={walk:5,run:3,crouch:3,jump:3,double:3,fall:4,guard:3,dodge:4,hit:2,fly:3,land:2,down:3,getup:5,caught:3,grab:3,throw:3};
   const modes={Turn:2,RunTurn:3,RunBrake:3,JumpSquat:2,ShieldDrop:2,Pummel:3,NeutralAirDodge:3,DirectionalAirDodge:3,FastFall:3,Helpless:3,LedgeCatch:3,LedgeHang:3,LedgeGetup:4,LedgeRoll:5,LedgeJump:3,LedgeDrop:3,LedgeTrump:3,HardLanding:3,AerialLanding:3,SpecialLanding:3};
   let attacks=0,states=0,cinematics=0;
   const draw=f=>MotionPreview.draw(f,1,null,1);
   for(const job of [0])for(const face of [-1,1])for(let color=0;color<5;color++){
    const label=job+'/'+face+'/'+color;
    for(const key of Object.keys(ZackMoves)){
     const f=zackFixture(job,face,color);
     f.grounded=!['air','fair','bair','uair','dair','airDrop','rise'].includes(key);
     attack(f,key);
     const a=f.attack;
     if(!a){failures.push(label+'/'+key+' could not start');continue;}
     const original=a.activeFrames.map(w=>[w.start,w.end,w.pose,w.index]);
     const frames=[];
     for(let tick=1;tick<=a.totalFrames;tick++){
      f.timer=tick;
      const before=[f.x,f.y,f.stateFrame,f.mode,f.faf,f.damage].join('/');
      if(draw(f))frames.push(tick);
      expect(before===[f.x,f.y,f.stateFrame,f.mode,f.faf,f.damage].join('/'),label+'/'+key+' affected simulation');
     }
     expect(frames.length,label+'/'+key+' drew no intermediate');
     expect(frames.every(t=>t>1&&t<a.totalFrames&&!original.some(([start,end])=>t===start||t===end)),label+'/'+key+' replaced a key frame');
     expect(JSON.stringify(original)===JSON.stringify(a.activeFrames.map(w=>[w.start,w.end,w.pose,w.index])),label+'/'+key+' changed attack windows');
     attacks++;
    }
    for(const [records,isMode] of [[stateMoves,false],[modes,true]])for(const [key,tick] of Object.entries(records)){
     const f=zackFixture(job,face,color);
     if(isMode){f.mode=key;f.state=PlayerStates.visual[key];}
     else f.state=key;
     if(key.startsWith('Ledge'))f.ledge={x:194,y:147,face};
     f.stateFrame=1;
     expect(!draw(f),label+'/'+key+' replaced first pose');
     f.stateFrame=tick;
     expect(draw(f),label+'/'+key+' drew no intermediate');
     f.stateFrame=f.stateDuration;
     expect(!draw(f),label+'/'+key+' replaced last pose');
     states++;
    }
    const f=zackFixture(job,face,color),target=fighters[1],profile=LimitBreak.profile('zack');
    const times=Array.from({length:profile.duration},(_,tick)=>profile.shotTime(tick));
    const original=MotionPreview.cinematic;
    const rendered=[];
    MotionPreview.cinematic=(sprite,...args)=>{
     const used=original(sprite,...args);
     if(used)rendered.push(sprite.characterId);
     return used;
    };
    try{
     for(const shot of [0,14,34,41,46,63,71,81,100,120,141,155,175,182,191,220]){
      const time=times.indexOf(shot);
      expect(time>=0,label+' missing cinematic clock '+shot);
      if(time>=0){ctx.reset();LimitBreak.draw({profile,attacker:f,target,face,time});}
     }
    }finally{MotionPreview.cinematic=original;}
    expect(JSON.stringify(rendered)===JSON.stringify(['zack','zack','zack','zack']),label+' incorrect cinematic forms '+rendered);
    cinematics+=rendered.length;
   }
   let branches=0;
   const variants=[
    {name:'octaslash',type:'dragon',limit:true,ticks:63,times:[6,12,17,22,27,32,37,42],hit:a=>a.zackOcta},
    {name:'rush',type:'dash',limit:true,ticks:42,times:[6],hit:a=>a.zackRush},
    {name:'healing',type:'gale',limit:true,ticks:44,times:[17],hit:a=>a.zackHeal},
    {name:'punch',type:'gale',ticks:40,held:25,jabAt:24,times:[],release:true,hit:a=>a.punch},
    {name:'charged fire',type:'dragon',ticks:45,held:35,times:[30],release:true,hit:a=>a.zackFire},
    {name:'high jump',type:'rise',ticks:43,air:true,times:[8,22],hit:a=>a.zackJump&&a.phase==='launch'},
    {name:'twister descent',type:'dash',ticks:43,air:true,times:[32],hit:a=>a.zackTwister&&a.phase==='down'}
   ];
   for(const face of [-1,1])for(const spec of variants){
    setupStage('0');
    const f=zackFixture(0,face,0),target=makeFighter(1,0,'dragoon');
    fighters=[f,target];
    Object.assign(f,{x:700,y:spec.air?210:560,grounded:!spec.air,ledgeCooldown:100});
    Object.assign(target,{x:1360,y:560,grounded:true});
    ZackRules.reset();
    f.zackLimitReady=!!spec.limit;
    const observed=[];
    attack(f,spec.type);
    for(let index=0;index<spec.ticks&&f.attack;index++){
     frame++;
     updateFighter(f,{...emptyInput(),specialHeld:index<(spec.held??0),jab:index===spec.jabAt,x:face});
     ZackRules.tick();
     const a=f.attack,t=f.timer;
     if(a&&spec.hit(a)&&(spec.times.includes(t)||spec.release&&t===a.released+1))observed.push([t,draw(f)]);
    }
    const expected=spec.times.length+Number(!!spec.release);
    expect(observed.length===expected&&observed.every(([,used])=>used),face+'/'+spec.name+' incorrect branch ticks '+JSON.stringify(observed));
    branches+=observed.length;
   }
   training=false;
   const ordinary=zackFixture(0,1,0);
   attack(ordinary,'heavy');ordinary.timer=3;
   expect(!draw(ordinary),'ordinary mode was affected');
   return {failures,attacks,states,cinematics,branches};
  });
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Zack motion preview',result);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
