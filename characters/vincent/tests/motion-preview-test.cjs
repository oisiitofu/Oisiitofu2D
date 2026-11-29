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
  await page.locator('.fighter-card[data-id="vincent"]').click();
  await page.click('#start');
  await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
  await page.evaluate(()=>{
   state='pause';
   window.vincentFixture=(job,face,color)=>{
    const f=makeFighter(0,color,'vincent');
    Object.assign(f,{face,color,x:163,y:152,grounded:true,inv:0,stateDuration:24});
    return f;
   };
  });
  await page.waitForFunction(()=>{
   const state=vincentFixture(0,1,0);
   state.state='walk';
   state.stateFrame=5;
   const ground=vincentFixture(0,1,0),air=vincentFixture(0,1,0),wind=vincentFixture(0,1,0);
   attack(ground,'dash');ground.timer=6;
   attack(air,'fair');air.timer=3;
   attack(wind,'slideJump');wind.timer=3;
   return [state,ground,air,wind].every(f=>MotionPreview.draw(f,1,null,1));
  },null,{timeout:30000});

  const result=await page.evaluate(async()=>{
   await VincentLimitVFX.load();
   const failures=[];
   const expect=(value,label)=>{if(!value)failures.push(label);};
   const stateMoves={walk:5,run:3,crouch:3,jump:3,double:3,fall:4,guard:3,dodge:4,hit:2,fly:3,land:2,down:3,getup:5,caught:3,grab:3,throw:3};
   const modes={Turn:2,RunTurn:3,RunBrake:3,JumpSquat:2,ShieldDrop:2,Pummel:3,NeutralAirDodge:3,DirectionalAirDodge:3,FastFall:3,Helpless:3,LedgeCatch:3,LedgeHang:3,LedgeGetup:4,LedgeRoll:5,LedgeJump:3,LedgeDrop:3,LedgeTrump:3,HardLanding:3,AerialLanding:3,SpecialLanding:3};
   let attacks=0,states=0,cinematics=0;
   const draw=f=>MotionPreview.draw(f,1,null,1);
   for(const job of [0])for(const face of [-1,1])for(let color=0;color<5;color++){
    const label=job+'/'+face+'/'+color;
    for(const key of Object.keys(VincentMoves)){
     const f=vincentFixture(job,face,color);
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
     const f=vincentFixture(job,face,color);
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
    const f=vincentFixture(job,face,color),target=fighters[1],profile=LimitBreak.profile('vincent');
    const times=Array.from({length:profile.duration},(_,tick)=>profile.shotTime(tick));
    const original=MotionPreview.cinematic;
    const rendered=[];
    MotionPreview.cinematic=(sprite,...args)=>{
     const used=original(sprite,...args);
     if(used)rendered.push(sprite.characterId);
     return used;
    };
    try{
     for(const shot of [0,17,21,34,39,42,46,63,82,92,102,114,117,123,143,175,178,205,219,222,228,231,232,240]){
      const time=times.indexOf(shot);
      expect(time>=0,label+' missing cinematic clock '+shot);
      if(time>=0){ctx.reset();LimitBreak.draw({profile,attacker:f,target,face,time});}
     }
    }finally{MotionPreview.cinematic=original;}
    expect(JSON.stringify(rendered)===JSON.stringify(Array(6).fill('vincent')),label+' incorrect cinematic forms '+rendered);
    cinematics+=rendered.length;
   }
   let branches=0;
   const cases=[
    {name:'volley',type:'dragon',held:true,labels:['startup','recoil1','recoil2','recoil3']},
    {name:'reload',type:'dragon',ammo:1,labels:['startup','reload1','reload2','ready']},
    {name:'reverse slide',type:'dash',reverse:true,labels:['startup','slide','reverse']},
    {name:'slide jump',type:'dash',jump:true,labels:['startup','slide','jump']},
    {name:'vertical flight',type:'rise',air:true,labels:['startup','gather','climb','glide','release']},
    {name:'steering flight',type:'rise',air:true,steer:true,labels:['startup','gather','bank','glide','release']},
    {name:'claw bite',type:'rise',air:true,bite:true,labels:['startup','gather','climb','bite','release']},
    {name:'ground Chaos',type:'gale',held:true,labels:['startup','charge','release']},
    {name:'air Chaos',type:'airDrop',air:true,held:true,labels:['startup','charge','release']}
   ];
   for(const face of [-1,1])for(let color=0;color<5;color++)for(const spec of cases){
    setupStage('0');
    const floor=platforms.find(p=>p.main);
    const f=vincentFixture(0,face,color),target=makeFighter(1,0,'dragoon');
    fighters=[f,target];
    Object.assign(f,{x:spec.air?850:floor.x+floor.w/2,y:spec.air?300:floor.y,grounded:!spec.air,ledgeCooldown:100});
    Object.assign(target,{x:1450,y:floor.y,grounded:true});
    VincentRules.reset();
    f.vincentAmmo=spec.ammo??6;
    const observed=new Set();
    attack(f,spec.type);
    for(let index=0;index<91&&f.attack;index++){
     frame++;
     const previous=f.attack,t=f.timer;
     const elapsed=t-previous.flightStart;
     if(spec.bite&&previous.phase==='flight'&&elapsed===8)VincentRules.onHit(f,target,previous);
     updateFighter(f,{...emptyInput(),x:spec.reverse&&t>=13?-face:spec.steer?face:0,
      jump:spec.jump&&t===12,special:spec.type==='rise'&&!spec.bite&&previous.phase==='flight'&&elapsed===22,
      specialHeld:!!spec.held});
     VincentRules.tick();
     const a=f.attack,tick=f.timer;
     if(!a)continue;
     let label;
     if(a.vincentGun){
      if(tick===7)label='startup';
      if(a.phase==='reload')label=({26:'reload1',53:'reload2',57:'ready'})[tick]??label;
      else label=({10:'recoil1',17:'recoil2',24:'recoil3'})[tick]??label;
     }
     if(a.vincentSlide){
      if(tick===6)label='startup';
      if(tick===11)label='slide';
      if(tick===19)label='reverse';
     }
     if(a.vincentJump&&tick===3)label='jump';
     if(a.vincentFlight){
      if(tick===5)label='startup';
      if(a.phase==='flight'){
       const flight=tick-a.flightStart;
       if(flight===2)label='gather';
       if(flight===6)label=a.pose===45?'bank':'climb';
       if(flight===16)label='glide';
      }
      if(a.phase==='bite'&&tick===a.biteAt+3)label='bite';
      if(a.phase==='release'&&tick===a.totalFrames-21)label='release';
     }
     if(a.vincentChaos){
      if(tick===9)label='startup';
      if(tick===19&&a.charge===12)label='charge';
      if(a.fired&&tick===23)label='release';
     }
     if(label){
      expect(draw(f),face+'/'+color+'/'+spec.name+'/'+label+' drew no intermediate');
      observed.add(label);
     }
     if(tick===a.flightStart||tick===a.biteAt||
        a.vincentGun&&[9,16,23,55].includes(tick)||a.vincentSlide&&[8,16,24].includes(tick)||
        a.vincentJump&&tick===5||a.vincentChaos&&tick===22){
      expect(!draw(f),face+'/'+spec.name+' replaced original phase boundary at '+tick);
     }
    }
    expect(spec.labels.length===observed.size&&spec.labels.every(label=>observed.has(label)),
     face+'/'+color+'/'+spec.name+' incorrect phases '+[...observed]);
    branches+=observed.size;
   }
   training=false;
   const ordinary=vincentFixture(0,1,0);
   attack(ordinary,'heavy');ordinary.timer=3;
   expect(!draw(ordinary),'ordinary mode was affected');
   return {failures,attacks,states,cinematics,branches};
  });
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Vincent motion preview',result);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
