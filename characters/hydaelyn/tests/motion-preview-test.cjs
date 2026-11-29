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
  await page.locator('.fighter-card[data-id="hydaelyn"]').click();
  await page.click('#start');
  await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
  await page.evaluate(()=>{
   state='pause';
   window.hydaelynFixture=(job,face,color)=>{
    const f=makeFighter(0,color,'hydaelyn');
    Object.assign(f,{face,color,x:163,y:152,grounded:true,inv:0,stateDuration:24});
    return f;
   };
  });
  await page.waitForFunction(()=>{
   const state=hydaelynFixture(0,1,0);
   state.state='walk';
   state.stateFrame=5;
   const ground=hydaelynFixture(0,1,0),air=hydaelynFixture(0,1,0),wind=hydaelynFixture(0,1,0);
   attack(ground,'dash');ground.timer=8;
   attack(air,'fair');air.timer=3;
   attack(wind,'gale');wind.timer=16;
   return [state,ground,air,wind].every(f=>MotionPreview.draw(f,1,null,1));
  },null,{timeout:30000});

  const result=await page.evaluate(async()=>{
   await HydaelynLimitVFX.load();
   const failures=[];
   const expect=(value,label)=>{if(!value)failures.push(label);};
   const stateMoves={walk:5,run:3,crouch:3,jump:3,double:3,fall:4,guard:3,dodge:4,hit:2,fly:3,land:2,down:3,getup:5,caught:3,grab:3,throw:3};
   const modes={Turn:2,RunTurn:3,RunBrake:3,JumpSquat:2,ShieldDrop:2,Pummel:3,NeutralAirDodge:3,DirectionalAirDodge:3,FastFall:3,Helpless:3,LedgeCatch:3,LedgeHang:3,LedgeGetup:4,LedgeRoll:5,LedgeJump:3,LedgeDrop:3,LedgeTrump:3,HardLanding:3,AerialLanding:3,SpecialLanding:3};
   let attacks=0,states=0,cinematics=0;
   const draw=f=>MotionPreview.draw(f,1,null,1);
   for(const job of [0])for(const face of [-1,1])for(let color=0;color<5;color++){
    const label=job+'/'+face+'/'+color;
    for(const key of Object.keys(HydaelynMoves)){
     const f=hydaelynFixture(job,face,color);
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
     const f=hydaelynFixture(job,face,color);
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
    const f=hydaelynFixture(job,face,color),target=fighters[1],profile=LimitBreak.profile('hydaelyn');
    const times=Array.from({length:profile.duration},(_,tick)=>profile.shotTime(tick));
    const original=MotionPreview.cinematic;
    const rendered=[];
    MotionPreview.cinematic=(sprite,...args)=>{
     const used=original(sprite,...args);
     if(used)rendered.push(sprite.characterId);
     return used;
    };
    try{
     for(const shot of [0,18,20,31,41,43,47,65,75,77,84,104,117,119,124,145,153,156,165,191,199,201,209,227,229,234,246]){
      const time=times.indexOf(shot);
      expect(time>=0,label+' missing cinematic clock '+shot);
      if(time>=0){ctx.reset();LimitBreak.draw({profile,attacker:f,target,face,time});}
     }
    }finally{MotionPreview.cinematic=original;}
    expect(JSON.stringify(rendered)===JSON.stringify(Array(7).fill('hydaelyn')),label+' incorrect cinematic forms '+rendered);
    cinematics+=rendered.length;
   }
   let branches=0;
   const cases=[
    {name:'ray',type:'dragon',labels:['startup','fire','settle']},
    {name:'charged ray',type:'dragon',hold:48,labels:['startup','gather','fire','settle']},
    {name:'amplified ray',type:'dragon',anchor:true,labels:['startup','fire','settle']},
    {name:'wing rush',type:'dash',air:true,launch:true,labels:['startup','aim','fly','cut','settle']},
    {name:'wing cancel',type:'dash',air:true,cancel:true,labels:['startup','aim','settle']},
    {name:'short ascension',type:'rise',air:true,hold:22,labels:['startup','rise','ride','glide']},
    {name:'long ascension',type:'rise',air:true,hold:45,labels:['startup','rise','ride','glide']},
    {name:'ground crystal',type:'gale',labels:['startup','place']},
    {name:'air crystal',type:'airDrop',air:true,labels:['startup','place']}
   ];
   for(const face of [-1,1])for(let color=0;color<5;color++)for(const spec of cases){
    setupStage('0');
    const floor=platforms.find(p=>p.main),f=hydaelynFixture(0,face,color),target=makeFighter(1,0,'dragoon');
    fighters=[f,target];
    Object.assign(f,{x:floor.x+floor.w/2,y:spec.air?235:floor.y,grounded:!spec.air,ledgeCooldown:150});
    Object.assign(target,{x:face===1?2000:-500,y:floor.y,grounded:false,gravityOff:true});
    HydaelynRules.reset();
    if(spec.anchor){
     const crystal=HydaelynRules.spawn(f,{kind:'crystal',x:f.x+face*120,y:floor.y,vx:0,vy:0,life:280,delay:30,radius:22,damage:10});
     crystal.age=45;
    }
    const observed=new Set();
    attack(f,spec.type);
    for(let index=0;index<125&&f.attack;index++){
     frame++;
     const previous=f.attack;
     const trigger=previous.phase==='aim'&&f.timer===previous.aimAt+6;
     updateFighter(f,{...emptyInput(),specialHeld:index<(spec.hold??0),special:spec.launch&&trigger,guard:spec.cancel&&trigger});
     HydaelynRules.tick();
     const a=f.attack,t=f.timer;
     if(!a)continue;
     let label;
     if(a.hydaelynRay){
      if(t===8)label='startup';
      if(!a.released&&t===20)label='gather';
      if(t===a.releaseAt+2)label='fire';
      if(t===a.releaseAt+8)label='settle';
      if(label==='fire')expect(!!a.amplified===!!spec.anchor,face+'/'+color+'/'+spec.name+' incorrect amplification');
     }
     if(a.hydaelynWing){
      if(t===8)label='startup';
      if(t===a.aimAt+3)label='aim';
      if(a.phase==='fly'&&t===a.flyAt+3)label='fly';
      if(a.phase==='cut'&&t===a.cutAt+3)label='cut';
      if(t===a.cutAt+10||t===a.endAt+4)label='settle';
     }
     if(a.hydaelynAscend){
      if(t===5)label='startup';
      if(a.phase==='ride'&&t===a.rideAt+3)label='rise';
      if(a.phase==='ride'&&t===a.rideAt+8)label='ride';
      if(a.phase==='glide'&&t===a.glideAt+3)label='glide';
     }
     if(a.hydaelynCrystal)label=({9:'startup',16:'place'})[t];
     if(label){
      expect(draw(f),face+'/'+color+'/'+spec.name+'/'+label+' drew no intermediate');
      observed.add(label);
     }
     if(t===a.releaseAt||t===a.aimAt||t===a.flyAt||t===a.cutAt||t===a.rideAt||t===a.glideAt||
       a.hydaelynCrystal&&t===14||a.activeFrames.some(w=>w.start===t||w.end===t)){
      expect(!draw(f),face+'/'+spec.name+' replaced original phase boundary at '+t);
     }
    }
    expect(spec.labels.length===observed.size&&spec.labels.every(label=>observed.has(label)),
     face+'/'+color+'/'+spec.name+' incorrect phases '+[...observed]);
    branches+=observed.size;
   }
   training=false;
   const ordinary=hydaelynFixture(0,1,0);
   attack(ordinary,'heavy');ordinary.timer=3;
   expect(!draw(ordinary),'ordinary mode was affected');
   return {failures,attacks,states,cinematics,branches};
  });
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Hydaelyn motion preview',result);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
