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
  await page.locator('.fighter-card[data-id="noctis"]').click();
  await page.click('#start');
  await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
  await page.evaluate(()=>{
   state='pause';
   window.noctisFixture=(job,face,color)=>{
    const f=makeFighter(0,color,'noctis');
    Object.assign(f,{face,color,x:163,y:152,grounded:true,inv:0,stateDuration:24});
    return f;
   };
  });
  await page.waitForFunction(()=>{
   const state=noctisFixture(0,1,0);
   state.state='walk';
   state.stateFrame=5;
   const ground=noctisFixture(0,1,0),air=noctisFixture(0,1,0),wind=noctisFixture(0,1,0);
   attack(ground,'dash');ground.timer=6;
   attack(air,'fair');air.timer=3;
   attack(wind,'dash');wind.timer=9;
   return [state,ground,air,wind].every(f=>MotionPreview.draw(f,1,null,1));
  },null,{timeout:30000});

  const result=await page.evaluate(async()=>{
   await NoctisLimitVFX.load();
   const failures=[];
   const expect=(value,label)=>{if(!value)failures.push(label);};
   const stateMoves={walk:5,run:3,crouch:3,jump:3,double:3,fall:4,guard:3,dodge:4,hit:2,fly:3,land:2,down:3,getup:5,caught:3,grab:3,throw:3};
   const modes={Turn:2,RunTurn:3,RunBrake:3,JumpSquat:2,ShieldDrop:2,Pummel:3,NeutralAirDodge:3,DirectionalAirDodge:3,FastFall:3,Helpless:3,LedgeCatch:3,LedgeHang:3,LedgeGetup:4,LedgeRoll:5,LedgeJump:3,LedgeDrop:3,LedgeTrump:3,HardLanding:3,AerialLanding:3,SpecialLanding:3};
   let attacks=0,states=0,cinematics=0;
   const draw=f=>MotionPreview.draw(f,1,null,1);
   for(const job of [0])for(const face of [-1,1])for(let color=0;color<5;color++){
    const label=job+'/'+face+'/'+color;
    for(const key of Object.keys(NoctisMoves)){
     const f=noctisFixture(job,face,color);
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
     const f=noctisFixture(job,face,color);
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
    const f=noctisFixture(job,face,color),target=fighters[1],profile=LimitBreak.profile('noctis');
    const times=Array.from({length:profile.duration},(_,tick)=>profile.shotTime(tick));
    const original=MotionPreview.cinematic;
    const rendered=[];
    MotionPreview.cinematic=(sprite,...args)=>{
     const used=original(sprite,...args);
     if(used)rendered.push(sprite.characterId);
     return used;
    };
    try{
     for(const shot of [0,19,20,34,42,44,45,46,64,74,76,81,82,89,91,102,119,122,129,132,142,168,195,201,203,232]){
      const time=times.indexOf(shot);
      expect(time>=0,label+' missing cinematic clock '+shot);
      if(time>=0){ctx.reset();LimitBreak.draw({profile,attacker:f,target,face,time});}
     }
    }finally{MotionPreview.cinematic=original;}
    expect(JSON.stringify(rendered)===JSON.stringify(Array(6).fill('noctis')),label+' incorrect cinematic forms '+rendered);
    cinematics+=rendered.length;
   }
   let branches=0;
   const cases=[
    ...[[0,1],[37,3],[69,5]].map(([hold,count])=>({name:'phantom '+count,type:'dragon',hold,count,labels:['startup','summon','release']})),
    {name:'marker and warp',type:'dash',marker:true,labels:['marker aim','marker release','warp start','arrival','warp recovery']},
    ...[-1,0,1].map(x=>({name:'directional warp '+x,type:'rise',x,labels:['indicate','aim','warp','cut','fall']})),
    ...[0,1,2].map(element=>({name:'flask '+element,type:'gale',element,hold:38,labels:['load','throw','recover']}))
   ];
   for(const face of [-1,1])for(let color=0;color<5;color++)for(const spec of cases){
    setupStage('0');
    const floor=platforms.find(p=>p.main),f=noctisFixture(0,face,color),target=makeFighter(1,0,'dragoon');
    fighters=[f,target];
    Object.assign(f,{x:floor.x+floor.w/2,y:spec.type==='rise'?320:floor.y,grounded:spec.type!=='rise',ledgeCooldown:150});
    Object.assign(target,{x:face===1?2000:-500,y:floor.y,grounded:false,gravityOff:true});
    NoctisRules.reset();
    f.noctisElementIndex=spec.element??0;
    const observed=new Set();
    let warpStarted=false;
    attack(f,spec.type);
    for(let index=0;index<125;index++){
     if(!f.attack){
      if(!spec.marker||warpStarted||!NoctisRules.marker(f))break;
      attack(f,'dash');
      warpStarted=true;
     }
     frame++;
     updateFighter(f,{...emptyInput(),specialHeld:index<(spec.hold??0),x:spec.x??0});
     NoctisRules.tick();
     const a=f.attack,t=f.timer;
     if(!a)continue;
     let label;
     if(a.type==='dragon')label=({8:'startup',10:'summon',13:'release'})[t];
     if(a.type==='dash')label=({6:'marker aim',9:'marker release'})[t];
     if(a.type==='warpStrike')label=({3:'warp start',6:'arrival',12:'warp recovery'})[t];
     if(a.type==='rise')label=({7:'indicate',12:'aim',17:'warp',20:'cut',24:'fall'})[t];
     if(a.type==='gale')label=({13:'load',17:'throw',21:'recover'})[t];
     if(label){
      expect(draw(f),face+'/'+color+'/'+spec.name+'/'+label+' drew no intermediate');
      observed.add(label);
     }
     if(a.hold||a.spellShots?.includes(t)||t===a.warpFrame||a.activeFrames.some(w=>w.start===t||w.end===t)){
      expect(!draw(f),face+'/'+spec.name+' replaced original phase boundary at '+t);
     }
     if(spec.count&&t===13)expect(NoctisRules.objects.filter(o=>o.kind==='sword').length===spec.count,face+'/'+color+'/'+spec.name+' incorrect projectile count');
     if(spec.element!==undefined&&t===17){
      expect(NoctisRules.objects.some(o=>o.kind==='flask'&&o.elementIndex===spec.element),face+'/'+color+'/'+spec.name+' incorrect element');
     }
    }
    expect(spec.labels.length===observed.size&&spec.labels.every(label=>observed.has(label)),
     face+'/'+color+'/'+spec.name+' incorrect phases '+[...observed]);
    branches+=observed.size;
   }
   training=false;
   const ordinary=noctisFixture(0,1,0);
   attack(ordinary,'heavy');ordinary.timer=3;
   expect(!draw(ordinary),'ordinary mode was affected');
   return {failures,attacks,states,cinematics,branches};
  });
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Noctis motion preview',result);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
