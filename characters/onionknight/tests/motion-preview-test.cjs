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
  await page.locator('.fighter-card[data-id="onionknight"]').click();
  await page.click('#start');
  await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
  await page.evaluate(()=>{
   state='pause';
   window.onionFixture=(job,face,color)=>{
    const f=makeFighter(0,color,'onionknight');
    Object.assign(f,{onionJob:job,face,color,x:163,y:152,grounded:true,inv:0,stateDuration:24});
    return f;
   };
  });
  await page.waitForFunction(()=>[0,1,2].every(job=>{
   const probe=onionFixture(job,1,0);
   probe.state='walk';
   probe.stateFrame=5;
   const stateReady=MotionPreview.draw(probe,1,null,1);
   const cast=onionFixture(job,1,0);
   attack(cast,'dragon');
   cast.timer=6;
   const attackReady=MotionPreview.draw(cast,1,null,1);
   const limitReady=MotionPreview.cinematic(probe,OnionKnightMotionPreview.limit(49,job),1,3.2);
   return stateReady&&attackReady&&limitReady;
  }),null,{timeout:30000});

  const result=await page.evaluate(async()=>{
   await OnionKnightLimitVFX.load();
   const failures=[];
   const expect=(value,label)=>{if(!value)failures.push(label);};
   const stateMoves={walk:5,run:3,crouch:3,jump:3,double:3,fall:4,guard:3,dodge:4,hit:2,fly:3,land:2,down:3,getup:5,caught:3,grab:3,throw:3};
   const modes={Turn:2,RunTurn:3,RunBrake:3,JumpSquat:2,ShieldDrop:2,Pummel:3,NeutralAirDodge:3,DirectionalAirDodge:3,FastFall:3,Helpless:3,LedgeCatch:3,LedgeHang:3,LedgeGetup:4,LedgeRoll:5,LedgeJump:3,LedgeDrop:3,LedgeTrump:3,HardLanding:3,AerialLanding:3,SpecialLanding:3};
   let attacks=0,states=0,cinematics=0;
   const draw=f=>MotionPreview.draw(f,1,null,1);
   for(const job of [0,1,2])for(const face of [-1,1])for(let color=0;color<5;color++){
    const label=job+'/'+face+'/'+color;
    for(const key of Object.keys(OnionKnightKits[job])){
     const f=onionFixture(job,face,color);
     f.grounded=!['air','fair','bair','uair','dair','airDrop','rise'].includes(key);
     attack(f,key);
     const a=f.attack;
     if(!a){failures.push(label+'/'+key+' could not start');continue;}
     const original=a.activeFrames.map(w=>[w.start,w.end,w.pose,w.index]);
     const frames=[];
     for(let tick=1;tick<=a.totalFrames;tick++){
      f.timer=tick;
      const before=[f.x,f.y,f.onionJob,f.mode,f.faf,f.damage].join('/');
      if(draw(f))frames.push(tick);
      expect(before===[f.x,f.y,f.onionJob,f.mode,f.faf,f.damage].join('/'),label+'/'+key+' affected simulation');
     }
     expect(frames.length,label+'/'+key+' drew no intermediate');
     expect(frames.every(t=>t>1&&t<a.totalFrames&&!original.some(([start,end])=>t===start||t===end)),label+'/'+key+' replaced a key frame');
     expect(JSON.stringify(original)===JSON.stringify(a.activeFrames.map(w=>[w.start,w.end,w.pose,w.index])),label+'/'+key+' changed attack windows');
     attacks++;
    }
    for(const [records,isMode] of [[stateMoves,false],[modes,true]])for(const [key,tick] of Object.entries(records)){
     const f=onionFixture(job,face,color);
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
    const f=onionFixture(job,face,color),target=fighters[1],profile=LimitBreak.profile('onionknight');
    const times=Array.from({length:profile.duration},(_,tick)=>profile.shotTime(tick));
    const original=MotionPreview.cinematic;
    const rendered=[];
    MotionPreview.cinematic=(sprite,...args)=>{
     const used=original(sprite,...args);
     if(used)rendered.push(sprite.onionJob);
     return used;
    };
    try{
     for(const shot of [0,11,26,27,35,49,62,69,70,79,91,100,105,106,118,145,185,196,225,226,232]){
      const time=times.indexOf(shot);
      expect(time>=0,label+' missing cinematic clock '+shot);
      if(time>=0){ctx.reset();LimitBreak.draw({profile,attacker:f,target,face,time});}
     }
    }finally{MotionPreview.cinematic=original;}
    expect(JSON.stringify(rendered)===JSON.stringify([job,0,0,0,1,1,1,2,2,2]),label+' incorrect cinematic forms '+rendered);
    cinematics+=rendered.length;
   }
   training=false;
   const ordinary=onionFixture(0,1,0);
   attack(ordinary,'heavy');ordinary.timer=3;
   expect(!draw(ordinary),'ordinary mode was affected');
   return {failures,attacks,states,cinematics};
  });
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Onion Knight motion preview',result);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
