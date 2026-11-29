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
  await page.locator('.fighter-card[data-id="yuffie"]').click();
  await page.click('#start');
  await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
  await page.evaluate(()=>{
   state='pause';
   window.yuffieFixture=(job,face,color)=>{
    const f=makeFighter(0,color,'yuffie');
    Object.assign(f,{face,color,x:163,y:152,grounded:true,inv:0,stateDuration:24});
    return f;
   };
  });
  await page.waitForFunction(()=>{
   const state=yuffieFixture(0,1,0);
   state.state='walk';
   state.stateFrame=5;
   const ground=yuffieFixture(0,1,0),air=yuffieFixture(0,1,0),wind=yuffieFixture(0,1,0);
   attack(ground,'dash');ground.timer=8;
   attack(air,'fair');air.timer=3;
   attack(wind,'dragon');wind.timer=9;
   return [state,ground,air,wind].every(f=>MotionPreview.draw(f,1,null,1));
  },null,{timeout:30000});

  const result=await page.evaluate(async()=>{
   await YuffieLimitVFX.load();
   const failures=[];
   const expect=(value,label)=>{if(!value)failures.push(label);};
   const stateMoves={walk:5,run:3,crouch:3,jump:3,double:3,fall:4,guard:3,dodge:4,hit:2,fly:3,land:2,down:3,getup:5,caught:3,grab:3,throw:3};
   const modes={Turn:2,RunTurn:3,RunBrake:3,JumpSquat:2,ShieldDrop:2,Pummel:3,NeutralAirDodge:3,DirectionalAirDodge:3,FastFall:3,Helpless:3,LedgeCatch:3,LedgeHang:3,LedgeGetup:4,LedgeRoll:5,LedgeJump:3,LedgeDrop:3,LedgeTrump:3,HardLanding:3,AerialLanding:3,SpecialLanding:3};
   let attacks=0,states=0,cinematics=0;
   const draw=f=>MotionPreview.draw(f,1,null,1);
   for(const job of [0])for(const face of [-1,1])for(let color=0;color<5;color++){
    const label=job+'/'+face+'/'+color;
    for(const key of Object.keys(YuffieMoves)){
     const f=yuffieFixture(job,face,color);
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
     const f=yuffieFixture(job,face,color);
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
    const f=yuffieFixture(job,face,color),target=fighters[1],profile=LimitBreak.profile('yuffie');
    const times=Array.from({length:profile.duration},(_,tick)=>profile.shotTime(tick));
    const original=MotionPreview.cinematic;
    const rendered=[];
    MotionPreview.cinematic=(sprite,...args)=>{
     const used=original(sprite,...args);
     if(used)rendered.push(sprite.characterId);
     return used;
    };
    try{
     for(const shot of [0,19,23,35,40,43,47,64,70,73,82,140,182,191,193,198,231]){
      const time=times.indexOf(shot);
      expect(time>=0,label+' missing cinematic clock '+shot);
      if(time>=0){ctx.reset();LimitBreak.draw({profile,attacker:f,target,face,time});}
     }
    }finally{MotionPreview.cinematic=original;}
    expect(JSON.stringify(rendered)===JSON.stringify(['yuffie','yuffie','yuffie','yuffie']),label+' incorrect cinematic forms '+rendered);
    cinematics+=rendered.length;
   }
   let branches=0;
   const cases=[
    {name:'star volley',type:'dragon',hold:true,labels:['windup','volley']},
    {name:'return disk',type:'dash',labels:['throw','reach','catch','slash']},
    {name:'lost disk',type:'dash',miss:true,labels:['throw','reach','miss']},
    {name:'tether rebound',type:'rise',hook:true,labels:['startup','hook','pull','rebound']},
    ...['side','up','down'].map(branch=>({name:'flip '+branch,type:'rise',branch,labels:['startup','jump',branch]})),
    {name:'ground smoke',type:'gale',labels:['startup','release']},
    {name:'air smoke',type:'airDrop',air:true,labels:['startup','release']},
    {name:'smoke dismiss',type:'gale',dismiss:true,labels:['dismiss']}
   ];
   for(const face of [-1,1])for(let color=0;color<5;color++)for(const spec of cases){
    setupStage('0');
    const f=yuffieFixture(0,face,color),target=makeFighter(1,0,'dragoon');
    fighters=[f,target];
    const main=platforms.find(p=>p.main);
    const x=spec.hook?(face===1?main.x-200:main.x+main.w+200):spec.branch?-300:800;
    const y=spec.hook?main.y+95:spec.branch?200:spec.air?235:560;
    Object.assign(f,{x,y,grounded:!(spec.hook||spec.branch||spec.air),ledgeCooldown:100});
    Object.assign(target,{x:1450,y:560,grounded:true});
    YuffieRules.reset();
    if(spec.dismiss)YuffieRules.spawn(f,{kind:'smoke',x:f.x,y:f.y-45,vx:0,vy:0,radius:110,life:210,burst:true});
    const observed=new Set();
    attack(f,spec.type);
    for(let index=0;index<95&&f.attack;index++){
     frame++;
     const previous=f.attack,t=f.timer;
     const catchInput=spec.type==='dash'&&(t===22||previous.phase==='caught'&&t===previous.caughtAt+4);
     const flipInput=spec.branch&&previous.phase==='flight'&&!previous.followed&&t===previous.followStart+1;
     if(spec.miss&&previous.phase==='catch'&&t===previous.catchStart+3){
      YuffieRules.objects.find(q=>q.id===previous.diskId).dead=true;
     }
     updateFighter(f,{...emptyInput(),special:!!(catchInput||flipInput),specialHeld:!!spec.hold,
      x:flipInput&&spec.branch==='side'?face:0,y:flipInput&&spec.branch!=='side'?(spec.branch==='up'?-1:1):0});
     YuffieRules.tick();
     const a=f.attack,tick=f.timer;
     if(!a)continue;
     let label;
     if(a.yuffieStars)label=tick===9?'windup':tick===23?'volley':null;
     if(a.yuffieFuma){
      if(tick===8)label='throw';
      if(a.phase==='catch'&&tick===a.catchStart+3)label='reach';
      if(a.phase==='caught'&&tick===a.caughtAt+2)label='catch';
      if(a.phase==='miss'&&tick===a.catchStart+4)label='miss';
     }
     if(a.yuffieFinisher&&tick===3)label='slash';
     if(a.yuffieFlip){
      if(tick===5)label='startup';
      if(a.phase==='hook'&&tick===a.hookStart+1)label='hook';
      if(a.phase==='latch'&&tick===a.hookStart+9)label='pull';
      if(a.phase==='flight'&&!a.followed&&tick===a.launchFrame+3)label=a.rebounded?'rebound':'jump';
      if(a.followed&&tick===a.activeFrames.at(-1).start+1)label=a.branch;
     }
     if(a.yuffieSmoke){
      if(tick===9&&!a.dismiss)label='startup';
      if(a.fired&&tick===19)label='release';
      if(a.dismiss&&tick===4)label='dismiss';
     }
     if(label){
      expect(draw(f),face+'/'+color+'/'+spec.name+'/'+label+' drew no intermediate');
      observed.add(label);
     }
     if(tick===a.catchStart||tick===a.caughtAt||tick===a.hookStart||tick===a.launchFrame||
       a.yuffieStars&&[10,16,22,28,34].includes(tick)||a.yuffieFuma&&tick===12||a.yuffieSmoke&&tick===18){
      expect(!draw(f),face+'/'+spec.name+' replaced original phase boundary at '+tick);
     }
    }
    expect(spec.labels.length===observed.size&&spec.labels.every(label=>observed.has(label)),
     face+'/'+color+'/'+spec.name+' incorrect phases '+[...observed]);
    branches+=observed.size;
   }

   const hidden=yuffieFixture(0,1,0);
   Object.assign(hidden,{state:'walk',stateFrame:5,yuffieHidden:true});
   const originalImage=ctx.drawImage,alphas=[];
   ctx.drawImage=function(...args){
    alphas.push(this.globalAlpha);
    return originalImage.apply(this,args);
   };
   try{
    ctx.reset();
    drawSprite(hidden,1);
    training=false;
    drawSprite(hidden,1);
   }finally{ctx.drawImage=originalImage;}
   expect(alphas.length===2&&alphas.every(alpha=>Math.abs(alpha-.28)<.01),'smoke visibility changed '+alphas);
   const ordinary=yuffieFixture(0,1,0);
   attack(ordinary,'heavy');ordinary.timer=3;
   expect(!draw(ordinary),'ordinary mode was affected');
   return {failures,attacks,states,cinematics,branches};
  });
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Yuffie motion preview',result);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
