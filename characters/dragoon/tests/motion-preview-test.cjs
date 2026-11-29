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
  await page.locator('.fighter-card[data-id="dragoon"]').click();
  await page.click('#start');
  await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
  await page.evaluate(()=>{
   state='pause';
   window.dragoonFixture=(job,face,color)=>{
    const f=makeFighter(0,color,'dragoon');
    Object.assign(f,{face,color,x:163,y:152,grounded:true,inv:0,stateDuration:24});
    return f;
   };
  });
  await page.waitForFunction(()=>{
   const state=dragoonFixture(0,1,0);
   state.state='walk';
   state.stateFrame=5;
   const ground=dragoonFixture(0,1,0),air=dragoonFixture(0,1,0),wind=dragoonFixture(0,1,0);
   attack(ground,'dash');ground.timer=7;
   attack(air,'fair');air.timer=3;
   attack(wind,'dash');wind.timer=12;
   return [state,ground,air,wind].every(f=>MotionPreview.draw(f,1,null,1))&&MotionPreview.cinematic(state,DragoonMotionPreview.limit(32),1,3.15);
  },null,{timeout:30000});

  const result=await page.evaluate(async()=>{
   await DragoonLimitVFX.load();
   const failures=[];
   const expect=(value,label)=>{if(!value)failures.push(label);};
   const stateMoves={walk:5,run:3,crouch:3,jump:3,double:3,fall:4,guard:3,dodge:4,hit:2,fly:3,land:2,down:3,getup:5,caught:3,grab:3,throw:3};
   const modes={Turn:2,RunTurn:3,RunBrake:3,JumpSquat:2,ShieldDrop:2,Pummel:3,NeutralAirDodge:3,DirectionalAirDodge:3,FastFall:3,Helpless:3,LedgeCatch:3,LedgeHang:3,LedgeGetup:4,LedgeRoll:5,LedgeJump:3,LedgeDrop:3,LedgeTrump:3,HardLanding:3,AerialLanding:3,SpecialLanding:3};
   let attacks=0,states=0,cinematics=0;
   const draw=f=>MotionPreview.draw(f,1,null,1);
   for(const job of [0])for(const face of [-1,1])for(let color=0;color<5;color++){
    const label=job+'/'+face+'/'+color;
    for(const key of Object.keys(movesFor(dragoonFixture(job,face,color)))){
     const f=dragoonFixture(job,face,color);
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
     const f=dragoonFixture(job,face,color);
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
    const f=dragoonFixture(job,face,color),target=fighters[1],profile=LimitBreak.profile('dragoon');
    const times=Array.from({length:profile.duration},(_,tick)=>profile.shotTime(tick));
    const original=MotionPreview.cinematic;
    const rendered=[];
    MotionPreview.cinematic=(sprite,...args)=>{
     const used=original(sprite,...args);
     if(used)rendered.push(sprite.characterId);
     return used;
    };
    try{
     for(const shot of [0,30,34,36,42,44,51,56,58,67,76,78,92,94,106,115,119,143,147,153,173,191,194,203,216,220,233]){
      const time=times.indexOf(shot);
      expect(time>=0,label+' missing cinematic clock '+shot);
      if(time>=0){ctx.reset();LimitBreak.draw({profile,attacker:f,target,face,time});}
     }
    }finally{MotionPreview.cinematic=original;}
    expect(JSON.stringify(rendered)===JSON.stringify(Array(9).fill('dragoon')),label+' incorrect cinematic forms '+rendered);
    cinematics+=rendered.length;
   }
   let branches=0;
   const cases=[
    {name:'fang thrust',type:'dragon',labels:['windup','thrust']},
    {name:'ground rush',type:'dash',labels:['startup','drive','brake']},
    {name:'air rush',type:'dash',air:true,labels:['startup','drive','brake']},
    {name:'high jump',type:'rise',labels:['prepare','lift']},
    {name:'steep dive',type:'dair',air:true,labels:['startup','plunge','shockwave recovery']},
    {name:'counter',type:'gale',counter:true,labels:['ready','guard','turn','riposte']}
   ];
   for(const face of [-1,1])for(let color=0;color<5;color++)for(const spec of cases){
    setupStage('0');
    const floor=platforms.find(p=>p.main),f=dragoonFixture(0,face,color),target=makeFighter(1,0,'dragoon');
    fighters=[f,target];
    Object.assign(f,{x:floor.x+floor.w/2,y:spec.air?210:floor.y,grounded:!spec.air,ledgeCooldown:150});
    Object.assign(target,{x:face===1?2000:-500,y:floor.y,grounded:false,gravityOff:true});
    const observed=new Set();
    attack(f,spec.type);
    for(let index=0;index<125&&f.attack;index++){
     frame++;
     updateFighter(f,emptyInput());
     const a=f.attack,tick=f.timer;
     if(!a)continue;
     let label;
     if(a.type==='dragon')label=({8:'windup',13:'thrust'})[tick];
     if(a.type==='dash')label=({7:'startup',12:'drive',25:'brake'})[tick];
     if(a.type==='rise')label=({3:'prepare',8:'lift'})[tick];
     if(a.type==='dair')label=({6:'startup',11:'plunge'})[tick];
     if(a.type==='diveLanding'&&tick===7)label='shockwave recovery';
     if(a.type==='gale')label=({5:'ready',12:'guard'})[tick];
     if(a.type==='counter')label=({3:'turn',5:'riposte'})[tick];
     if(label){
      expect(draw(f),face+'/'+color+'/'+spec.name+'/'+label+' drew no intermediate');
      observed.add(label);
     }
     if(a.activeFrames.some(w=>w.start===tick||w.end===tick)){
      expect(!draw(f),face+'/'+spec.name+' replaced original phase boundary at '+tick);
     }
     if(spec.counter&&a.type==='gale'&&tick===12){
      Object.assign(target,{x:f.x+face*44,y:f.y,face:-face,grounded:true,inv:0});
      attack(target,'jab');
      target.timer=target.attack.activeStart;
      resolveCombat();
     }
    }
    expect(spec.labels.length===observed.size&&spec.labels.every(label=>observed.has(label)),
     face+'/'+color+'/'+spec.name+' incorrect phases '+[...observed]);
    branches+=observed.size;
   }
   training=false;
   const ordinary=dragoonFixture(0,1,0);
   attack(ordinary,'heavy');ordinary.timer=3;
   expect(!draw(ordinary),'ordinary mode was affected');
   return {failures,attacks,states,cinematics,branches};
  });
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Dragoon motion preview',result);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
