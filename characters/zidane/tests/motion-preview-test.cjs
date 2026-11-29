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
  await page.locator('.fighter-card[data-id="zidane"]').click();
  await page.click('#start');
  await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
  await page.evaluate(()=>{
   state='pause';
   window.zidaneFixture=(job,face,color)=>{
    const f=makeFighter(0,color,'zidane');
    Object.assign(f,{face,color,x:163,y:152,grounded:true,inv:0,stateDuration:24});
    return f;
   };
  });
  await page.waitForFunction(()=>{
   const state=zidaneFixture(0,1,0);
   state.state='walk';
   state.stateFrame=5;
   const ground=zidaneFixture(0,1,0),air=zidaneFixture(0,1,0),wind=zidaneFixture(0,1,0);
   attack(ground,'dash');ground.timer=8;
   attack(air,'fair');air.timer=3;
   attack(wind,'dash');wind.timer=18;
   return [state,ground,air,wind].every(f=>MotionPreview.draw(f,1,null,1));
  },null,{timeout:30000});

  const result=await page.evaluate(async()=>{
   await ZidaneLimitVFX.load();
   const failures=[];
   const expect=(value,label)=>{if(!value)failures.push(label);};
   const stateMoves={walk:5,run:3,crouch:3,jump:3,double:3,fall:4,guard:3,dodge:4,hit:2,fly:3,land:2,down:3,getup:5,caught:3,grab:3,throw:3};
   const modes={Turn:2,RunTurn:3,RunBrake:3,JumpSquat:2,ShieldDrop:2,Pummel:3,NeutralAirDodge:3,DirectionalAirDodge:3,FastFall:3,Helpless:3,LedgeCatch:3,LedgeHang:3,LedgeGetup:4,LedgeRoll:5,LedgeJump:3,LedgeDrop:3,LedgeTrump:3,HardLanding:3,AerialLanding:3,SpecialLanding:3};
   let attacks=0,states=0,cinematics=0;
   const draw=f=>MotionPreview.draw(f,1,null,1);
   for(const job of [0])for(const face of [-1,1])for(let color=0;color<5;color++){
    const label=job+'/'+face+'/'+color;
    for(const key of Object.keys(ZidaneMoves)){
     const f=zidaneFixture(job,face,color);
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
     const f=zidaneFixture(job,face,color);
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
    const f=zidaneFixture(job,face,color),target=fighters[1],profile=LimitBreak.profile('zidane');
    const times=Array.from({length:profile.duration},(_,tick)=>profile.shotTime(tick));
    const original=MotionPreview.cinematic;
    const rendered=[];
    MotionPreview.cinematic=(sprite,...args)=>{
     const used=original(sprite,...args);
     if(used)rendered.push(sprite.characterId);
     return used;
    };
    try{
     for(const shot of [0,19,23,35,40,43,47,65,72,74,83,92,94,103,122,142,163,175,178,194,209,212,216,228]){
      const time=times.indexOf(shot);
      expect(time>=0,label+' missing cinematic clock '+shot);
      if(time>=0){ctx.reset();LimitBreak.draw({profile,attacker:f,target,face,time});}
     }
    }finally{MotionPreview.cinematic=original;}
    expect(JSON.stringify(rendered)===JSON.stringify(Array(6).fill('zidane')),label+' incorrect cinematic forms '+rendered);
    cinematics+=rendered.length;
   }
   let branches=0;
   const cases=[
    {name:'steal',type:'dragon',labels:['startup','reach','recover']},
    ...[0,1,2].map(item=>({name:'item '+item,type:'dragon',item,labels:['startup','item']})),
    {name:'trance',type:'dash',labels:['startup','windup','recover']},
    {name:'trance echo',type:'jab',echo:true,labels:['echo']},
    {name:'ground silence',type:'gale',labels:['startup','cast']},
    {name:'air silence',type:'airDrop',air:true,labels:['startup','cast']},
    {name:'rope swing',type:'rise',rope:'outside',labels:['startup','shoot','forward','back','release','fall']},
    {name:'rope under stage',type:'rise',rope:'below',labels:['startup','shoot','route','forward','back','release','fall']},
    {name:'rope missed',type:'rise',rope:'miss',labels:['startup','shoot','release','fall']}
   ];
   for(const face of [-1,1])for(let color=0;color<5;color++)for(const spec of cases){
    setupStage('0');
    const floor=platforms.find(p=>p.main);
    const f=zidaneFixture(0,face,color),target=makeFighter(1,0,'dragoon');
    fighters=[f,target];
    const air=spec.air||spec.rope;
    const x=spec.rope==='below'?(face===1?floor.x+130:floor.x+floor.w-130):
      spec.rope==='outside'?(face===1?floor.x-180:floor.x+floor.w+180):
      spec.rope==='miss'?(face===1?floor.x-750:floor.x+floor.w+750):floor.x+floor.w/2;
    const y=spec.rope==='below'?floor.y+220:spec.rope==='outside'?floor.y+130:
      spec.rope==='miss'?floor.y+15:spec.air?260:floor.y;
    Object.assign(f,{x,y,grounded:!air,ledgeCooldown:150});
    Object.assign(target,{x:1450,y:floor.y,grounded:true});
    ZidaneRules.reset();
    if(spec.item!==undefined){f.zidaneItem=spec.item;f.shield=20;}
    if(spec.echo)f.zidaneTranceTime=360;
    const observed=new Set();
    attack(f,spec.type);
    for(let index=0;index<120&&f.attack;index++){
     frame++;
     const previous=f.attack;
     const swing=previous.phase==='swing',age=f.timer-previous.swingFrame;
     const xInput=spec.rope==='outside'||spec.rope==='below'?(swing?previous.swingSign:face):0;
     updateFighter(f,{...emptyInput(),x:xInput,y:spec.rope?-1:0,special:swing&&age===6});
     ZidaneRules.tick();
     const a=f.attack,tick=f.timer;
     if(!a)continue;
     let label;
     if(a.zidaneSteal){
      if(tick===5)label='startup';
      if(a.item===undefined&&tick===8)label='reach';
      if(a.item===undefined&&tick===16)label='recover';
      if(a.item!==undefined&&tick===12)label='item';
     }
     if(a.zidaneTrance)label=({8:'startup',18:'windup',28:'recover'})[tick];
     if(spec.echo&&tick===3)label='echo';
     if(a.zidaneSilence)label=({9:'startup',19:'cast'})[tick];
     if(a.zidaneRope){
      if(tick===5)label='startup';
      if(a.phase==='shoot'&&tick===13)label='shoot';
      if(a.phase==='route'&&tick%8===4)label='route';
      if(a.phase==='swing'&&tick===a.swingFrame+2)label='forward';
      if(a.phase==='swing'&&tick===a.swingFrame+4)label='back';
      if(a.phase==='release'&&tick===a.totalFrames-19)label='release';
      if(a.phase==='release'&&tick===a.totalFrames-11)label='fall';
     }
     if(label){
      expect(draw(f),face+'/'+color+'/'+spec.name+'/'+label+' drew no intermediate');
      observed.add(label);
     }
     if(tick===a.swingFrame||a.zidaneRope&&tick===10||a.zidaneTrance&&tick===24||
        a.zidaneSilence&&tick===20||a.zidaneSteal&&tick===10){
      expect(!draw(f),face+'/'+spec.name+' replaced original phase boundary at '+tick);
     }
    }
    expect(spec.labels.length===observed.size&&spec.labels.every(label=>observed.has(label)),
     face+'/'+color+'/'+spec.name+' incorrect phases '+[...observed]);
    branches+=observed.size;
   }
   training=false;
   const ordinary=zidaneFixture(0,1,0);
   attack(ordinary,'heavy');ordinary.timer=3;
   expect(!draw(ordinary),'ordinary mode was affected');
   return {failures,attacks,states,cinematics,branches};
  });
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Zidane motion preview',result);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
