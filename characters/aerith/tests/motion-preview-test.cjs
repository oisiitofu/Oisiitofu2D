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
  await page.locator('.fighter-card[data-id="aerith"]').click();
  await page.click('#start');
  await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
  await page.evaluate(()=>{
   state='pause';
   window.aerithFixture=(job,face,color)=>{
    const f=makeFighter(0,color,'aerith');
    Object.assign(f,{face,color,x:163,y:152,grounded:true,inv:0,stateDuration:24});
    return f;
   };
  });
  await page.waitForFunction(()=>{
   const state=aerithFixture(0,1,0);
   state.state='walk';
   state.stateFrame=5;
   const ground=aerithFixture(0,1,0),air=aerithFixture(0,1,0),wind=aerithFixture(0,1,0);
   attack(ground,'dragon');ground.timer=10;
   attack(air,'fair');air.timer=3;
   attack(wind,'dash');wind.timer=11;
   return [state,ground,air,wind].every(f=>MotionPreview.draw(f,1,null,1));
  },null,{timeout:30000});

  const result=await page.evaluate(async()=>{
   await AerithLimitVFX.load();
   const failures=[];
   const expect=(value,label)=>{if(!value)failures.push(label);};
   const stateMoves={walk:5,run:3,crouch:3,jump:3,double:3,fall:4,guard:3,dodge:4,hit:2,fly:3,land:2,down:3,getup:5,caught:3,grab:3,throw:3};
   const modes={Turn:2,RunTurn:3,RunBrake:3,JumpSquat:2,ShieldDrop:2,Pummel:3,NeutralAirDodge:3,DirectionalAirDodge:3,FastFall:3,Helpless:3,LedgeCatch:3,LedgeHang:3,LedgeGetup:4,LedgeRoll:5,LedgeJump:3,LedgeDrop:3,LedgeTrump:3,HardLanding:3,AerialLanding:3,SpecialLanding:3};
   let attacks=0,states=0,cinematics=0;
   const draw=f=>MotionPreview.draw(f,1,null,1);
   for(const job of [0])for(const face of [-1,1])for(let color=0;color<5;color++){
    const label=job+'/'+face+'/'+color;
    for(const key of Object.keys(AerithMoves)){
     const f=aerithFixture(job,face,color);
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
     const f=aerithFixture(job,face,color);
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
    const f=aerithFixture(job,face,color),target=fighters[1],profile=LimitBreak.profile('aerith');
    const times=Array.from({length:profile.duration},(_,tick)=>profile.shotTime(tick));
    const original=MotionPreview.cinematic;
    const rendered=[];
    MotionPreview.cinematic=(sprite,...args)=>{
     const used=original(sprite,...args);
     if(used)rendered.push(sprite.characterId);
     return used;
    };
    try{
     for(const shot of [0,16,20,36,41,44,48,66,74,76,84,143,185,194,198,201,233]){
      const time=times.indexOf(shot);
      expect(time>=0,label+' missing cinematic clock '+shot);
      if(time>=0){ctx.reset();LimitBreak.draw({profile,attacker:f,target,face,time});}
     }
    }finally{MotionPreview.cinematic=original;}
    expect(JSON.stringify(rendered)===JSON.stringify(['aerith','aerith','aerith','aerith']),label+' incorrect cinematic forms '+rendered);
    cinematics+=rendered.length;
   }
   let branches=0;
   const variants=[
    ...['gale','airDrop'].flatMap(type=>[-1,0,1].map((x,command)=>({
     type,air:type==='airDrop',name:type+' command '+command,x,y:x===0?-1:0,
     checks:[['cast',a=>a.phase==='cast'&&a.command===command&&a.castAt+2]]
    }))),
    {name:'flower without jump',type:'rise',air:true,checks:[
     ['rise',a=>a.phase==='rise'&&a.stepAt+3],
     ['perch',a=>a.phase==='perch'&&a.perchAt+4],
     ['fall',a=>a.phase==='fall'&&a.perchAt+14]
    ]},
    {name:'flower with jump',type:'rise',air:true,second:true,checks:[
     ['rise',a=>a.phase==='rise'&&a.stepAt+3],
     ['perch',a=>a.phase==='perch'&&a.perchAt+4],
     ['second',a=>a.phase==='second'&&a.stepAt+3],
     ['fall',a=>a.phase==='fall'&&a.stepAt+14]
    ]},
    {name:'charged fire',type:'dragon',hold:16,checks:[['release',a=>a.fired&&a.charge>0&&15]]},
    {name:'wind',type:'dash',checks:[['sweep',()=>11]]}
   ];
   for(const face of [-1,1])for(let color=0;color<5;color++)for(const spec of variants){
    setupStage('0');
    const f=aerithFixture(0,face,color),target=makeFighter(1,0,'dragoon');
    fighters=[f,target];
    Object.assign(f,{x:700,y:spec.air?235:560,grounded:!spec.air,ledgeCooldown:100,damage:20});
    Object.assign(target,{x:1360,y:560,grounded:true});
    AerithRules.reset();
    const observed=new Set();
    attack(f,spec.type);
    for(let index=0;index<75&&f.attack;index++){
     frame++;
     const special=spec.second&&f.attack.phase==='perch'&&f.timer===f.attack.perchAt+5;
     updateFighter(f,{...emptyInput(),special,specialHeld:index<(spec.hold??0),x:spec.x??0,y:spec.y??0});
     AerithRules.tick();
     const a=f.attack;
     if(!a)continue;
     for(const [label,at] of spec.checks){
      if(f.timer!==at(a))continue;
      expect(draw(f),face+'/'+color+'/'+spec.name+'/'+label+' drew no intermediate');
      observed.add(label);
     }
     if(f.timer===a.castAt||f.timer===a.stepAt||f.timer===a.perchAt||
        a.aerithFire&&f.timer===14||a.aerithWind&&f.timer===12){
      expect(!draw(f),face+'/'+spec.name+' replaced original phase boundary at '+f.timer);
     }
    }
    expect(observed.size===spec.checks.length,face+'/'+color+'/'+spec.name+' incorrect phases '+[...observed]);
    branches+=observed.size;
   }

   training=false;
   const ordinary=aerithFixture(0,1,0);
   attack(ordinary,'heavy');ordinary.timer=3;
   expect(!draw(ordinary),'ordinary mode was affected');
   return {failures,attacks,states,cinematics,branches};
  });
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Aerith motion preview',result);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
