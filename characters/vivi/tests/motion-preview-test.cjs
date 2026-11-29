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
  await page.locator('.fighter-card[data-id="vivi"]').click();
  await page.click('#start');
  await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
  await page.evaluate(()=>{
   state='pause';
   window.viviFixture=(job,face,color)=>{
    const f=makeFighter(0,color,'vivi');
    Object.assign(f,{face,color,x:163,y:152,grounded:true,inv:0,stateDuration:24});
    return f;
   };
  });
  await page.waitForFunction(()=>{
   const state=viviFixture(0,1,0);
   state.state='walk';
   state.stateFrame=5;
   const ground=viviFixture(0,1,0),air=viviFixture(0,1,0),wind=viviFixture(0,1,0);
   attack(ground,'dash');ground.timer=7;
   attack(air,'fair');air.timer=5;
   attack(wind,'dash');wind.timer=11;
   return [state,ground,air,wind].every(f=>MotionPreview.draw(f,1,null,1));
  },null,{timeout:30000});

  const result=await page.evaluate(async()=>{
   await ViviLimitVFX.load();
   const failures=[];
   const expect=(value,label)=>{if(!value)failures.push(label);};
   const stateMoves={walk:5,run:3,crouch:3,jump:3,double:3,fall:4,guard:3,dodge:4,hit:2,fly:3,land:2,down:3,getup:5,caught:3,grab:3,throw:3};
   const modes={Turn:2,RunTurn:3,RunBrake:3,JumpSquat:2,ShieldDrop:2,Pummel:3,NeutralAirDodge:3,DirectionalAirDodge:3,FastFall:3,Helpless:3,LedgeCatch:3,LedgeHang:3,LedgeGetup:4,LedgeRoll:5,LedgeJump:3,LedgeDrop:3,LedgeTrump:3,HardLanding:3,AerialLanding:3,SpecialLanding:3};
   let attacks=0,states=0,cinematics=0;
   const draw=f=>MotionPreview.draw(f,1,null,1);
   for(const job of [0])for(const face of [-1,1])for(let color=0;color<5;color++){
    const label=job+'/'+face+'/'+color;
    for(const key of Object.keys(ViviMoves)){
     const f=viviFixture(job,face,color);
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
     const f=viviFixture(job,face,color);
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
    const f=viviFixture(job,face,color),target=fighters[1],profile=LimitBreak.profile('vivi');
    const times=Array.from({length:profile.duration},(_,tick)=>profile.shotTime(tick));
    const original=MotionPreview.cinematic;
    const rendered=[];
    MotionPreview.cinematic=(sprite,...args)=>{
     const used=original(sprite,...args);
     if(used)rendered.push(sprite.characterId);
     return used;
    };
    try{
     for(const shot of [0,20,23,39,44,46,54,71,83,86,90,98,101,110,129,149,168,171,201,204,207,227,229,241]){
      const time=times.indexOf(shot);
      expect(time>=0,label+' missing cinematic clock '+shot);
      if(time>=0){ctx.reset();LimitBreak.draw({profile,attacker:f,target,face,time});}
     }
    }finally{MotionPreview.cinematic=original;}
    expect(JSON.stringify(rendered)===JSON.stringify(Array(7).fill('vivi')),label+' incorrect cinematic forms '+rendered);
    cinematics+=rendered.length;
   }
   let branches=0;
   const cases=[
    ...[[0,0],[36,1],[68,2]].map(([hold,tier])=>({name:'fire tier '+tier,type:'dragon',hold,tier,labels:['windup','cast','recovery']})),
    {name:'double cast',type:'dash',labels:['fire','change','ice']},
    {name:'wind rise',type:'rise',labels:['lift','glide']},
    {name:'flare burst',type:'gale',hold:45,labels:['gather','lift','recovery']}
   ];
   for(const face of [-1,1])for(let color=0;color<5;color++)for(const spec of cases){
    setupStage('0');
    const floor=platforms.find(p=>p.main),f=viviFixture(0,face,color),target=makeFighter(1,0,'dragoon');
    fighters=[f,target];
    Object.assign(f,{x:floor.x+floor.w/2,y:floor.y,grounded:true,ledgeCooldown:150});
    Object.assign(target,{x:face===1?2000:-500,y:floor.y,grounded:false,gravityOff:true});
    ViviRules.reset();
    const observed=new Set();
    attack(f,spec.type);
    for(let index=0;index<130&&f.attack;index++){
     frame++;
     updateFighter(f,{...emptyInput(),specialHeld:index<(spec.hold??0)});
     ViviRules.tick();
     const a=f.attack,tick=f.timer;
     if(!a)continue;
     let label;
     if(a.type==='dragon')label=({13:'windup',16:'cast',20:'recovery'})[tick];
     if(a.doubleCast)label=({11:'fire',16:'change',21:'ice'})[tick];
     if(a.type==='rise')label=({9:'lift',14:'glide'})[tick];
     if(a.flareBurst)label=({13:'gather',24:'lift',35:'recovery'})[tick];
     if(label){
      expect(draw(f),face+'/'+color+'/'+spec.name+'/'+label+' drew no intermediate');
      observed.add(label);
     }
     if(a.hold)expect(!draw(f),face+'/'+spec.name+' replaced hold pose');
     if(a.spellShots?.includes(tick)||a.flareBurst&&tick===28||a.type==='rise'&&tick===7){
      expect(!draw(f),face+'/'+spec.name+' replaced original phase boundary at '+tick);
     }
     if(spec.tier!==undefined&&tick===16){
      expect(ViviRules.objects.some(o=>o.kind==='fire'&&o.tier===spec.tier),face+'/'+color+'/'+spec.name+' wrong tier '+a.charge);
     }
    }
    expect(spec.labels.length===observed.size&&spec.labels.every(label=>observed.has(label)),
     face+'/'+color+'/'+spec.name+' incorrect phases '+[...observed]);
    branches+=observed.size;
   }
   training=false;
   const ordinary=viviFixture(0,1,0);
   attack(ordinary,'heavy');ordinary.timer=3;
   expect(!draw(ordinary),'ordinary mode was affected');
   return {failures,attacks,states,cinematics,branches};
  });
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Vivi motion preview',result);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
