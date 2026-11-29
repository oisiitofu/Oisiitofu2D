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
  await page.locator('.fighter-card[data-id="tidus"]').click();
  await page.click('#start');
  await page.waitForFunction(()=>state==='battle'&&training&&!countdown);
  await page.evaluate(()=>{
   state='pause';
   window.tidusFixture=(job,face,color)=>{
    const f=makeFighter(0,color,'tidus');
    Object.assign(f,{face,color,x:163,y:152,grounded:true,inv:0,stateDuration:24});
    return f;
   };
  });
  await page.waitForFunction(()=>{
   const state=tidusFixture(0,1,0);
   state.state='walk';
   state.stateFrame=5;
   const ground=tidusFixture(0,1,0),air=tidusFixture(0,1,0),wind=tidusFixture(0,1,0);
   attack(ground,'dash');ground.timer=5;
   attack(air,'fair');air.timer=3;
   attack(wind,'dragon');wind.timer=7;
   const combo=tidusFixture(0,1,0);
   attack(combo,'gale');combo.timer=15;
   return [state,ground,air,wind,combo].every(f=>MotionPreview.draw(f,1,null,1));
  },null,{timeout:30000});

  const result=await page.evaluate(async()=>{
   await TidusLimitVFX.load();
   const failures=[];
   const expect=(value,label)=>{if(!value)failures.push(label);};
   const stateMoves={walk:5,run:3,crouch:3,jump:3,double:3,fall:4,guard:3,dodge:4,hit:2,fly:3,land:2,down:3,getup:5,caught:3,grab:3,throw:3};
   const modes={Turn:2,RunTurn:3,RunBrake:3,JumpSquat:2,ShieldDrop:2,Pummel:3,NeutralAirDodge:3,DirectionalAirDodge:3,FastFall:3,Helpless:3,LedgeCatch:3,LedgeHang:3,LedgeGetup:4,LedgeRoll:5,LedgeJump:3,LedgeDrop:3,LedgeTrump:3,HardLanding:3,AerialLanding:3,SpecialLanding:3};
   let attacks=0,states=0,cinematics=0;
   const draw=f=>MotionPreview.draw(f,1,null,1);
   for(const job of [0])for(const face of [-1,1])for(let color=0;color<5;color++){
    const label=job+'/'+face+'/'+color;
    for(const key of Object.keys(TidusMoves)){
     const f=tidusFixture(job,face,color);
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
     const f=tidusFixture(job,face,color);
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
    const f=tidusFixture(job,face,color),target=fighters[1],profile=LimitBreak.profile('tidus');
    const times=Array.from({length:profile.duration},(_,tick)=>profile.shotTime(tick));
    const original=MotionPreview.cinematic;
    const rendered=[];
    MotionPreview.cinematic=(sprite,...args)=>{
     const used=original(sprite,...args);
     if(used)rendered.push(sprite.characterId);
     return used;
    };
    try{
     for(const shot of [0,19,22,34,39,42,45,62,71,74,80,99,106,109,119,139,162,185,188,191,199,207,209,234]){
      const time=times.indexOf(shot);
      expect(time>=0,label+' missing cinematic clock '+shot);
      if(time>=0){ctx.reset();LimitBreak.draw({profile,attacker:f,target,face,time});}
     }
    }finally{MotionPreview.cinematic=original;}
    expect(JSON.stringify(rendered)===JSON.stringify(Array(6).fill('tidus')),label+' incorrect cinematic forms '+rendered);
    cinematics+=rendered.length;
   }
   let branches=0;
   const cases=[
    {type:'dragon',name:'aqua shot',labels:['setup','release']},
    {type:'dragon',name:'jecht shot',hold:46,labels:['setup','kick','release']},
    {type:'dash',name:'ground charge and assault',labels:['chase','finish','exit']},
    {type:'dash',name:'air charge and assault',air:true,reinput:true,labels:['chase','finish','exit']},
    {type:'rise',name:'spiral rise',air:true,labels:['leap','cut','spin','launch','exit']},
    {type:'gale',name:'quick trick',labels:['transition1','transition2','transition3','finish']},
    {type:'airDrop',name:'air quick trick',air:true,labels:['transition1','transition2','transition3','finish']},
    ...['smash','upsmash','downsmash'].map(type=>({type,name:'overdrive '+type,gauge:100,labels:['overdrive']}))
   ];
   for(const face of [-1,1])for(let color=0;color<5;color++)for(const spec of cases){
    setupStage('0');
    const floor=platforms.find(p=>p.main),f=tidusFixture(0,face,color),target=makeFighter(1,0,'dragoon');
    fighters=[f,target];
    Object.assign(f,{x:floor.x+floor.w/2,y:spec.air?280:floor.y,grounded:!spec.air,ledgeCooldown:150});
    Object.assign(target,{x:face===1?2000:-500,y:floor.y,grounded:false,gravityOff:true});
    TidusRules.reset();
    f.tidusGauge=spec.gauge??0;
    const observed=new Set();
    attack(f,spec.type);
    for(let index=0;index<110&&f.attack;index++){
     frame++;
     const previous=f.attack;
     updateFighter(f,{...emptyInput(),specialHeld:index<(spec.hold??0),
      special:spec.reinput&&previous.phase==='chase'&&f.timer===previous.chaseAt+8,
      x:spec.type==='rise'?face:0,y:spec.type==='rise'?-1:0});
     TidusRules.tick();
     const a=f.attack,tick=f.timer;
     if(!a)continue;
     let label;
     if(a.tidusNB){
      if(tick===7)label='setup';
      if(!a.released&&tick===27)label='kick';
      if(tick===a.released+2)label='release';
     }
     if(a.tidusSide){
      if(a.phase==='chase'&&tick===a.chaseAt+4)label='chase';
      if(a.phase==='finish'&&tick===a.finishAt+3)label='finish';
      if(a.phase==='finish'&&tick===a.finishAt+10)label='exit';
     }
     if(a.tidusRise){
      if(tick-a.launchAt===({leap:4,cut:16,spin:25,launch:34,exit:43})[a.phase])label=a.phase;
     }
     if(a.tidusQuick)label=({15:'transition1',23:'transition2',33:'transition3',42:'finish'})[tick];
     if(a.overdrive&&tick===({smash:7,upsmash:6,downsmash:7})[spec.type])label='overdrive';
     if(label){
      expect(draw(f),face+'/'+color+'/'+spec.name+'/'+label+' drew no intermediate');
      observed.add(label);
     }
     if(tick===a.released||tick===a.chaseAt||tick===a.finishAt||tick===a.launchAt||
        a.activeFrames.some(w=>w.start===tick||w.end===tick)){
      expect(!draw(f),face+'/'+spec.name+' replaced original phase boundary at '+tick);
     }
    }
    expect(spec.labels.length===observed.size&&spec.labels.every(label=>observed.has(label)),
     face+'/'+color+'/'+spec.name+' incorrect phases '+[...observed]);
    branches+=observed.size;
   }
   training=false;
   const ordinary=tidusFixture(0,1,0);
   attack(ordinary,'heavy');ordinary.timer=3;
   expect(!draw(ordinary),'ordinary mode was affected');
   return {failures,attacks,states,cinematics,branches};
  });
  assert.deepEqual(result.failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Tidus motion preview',result);
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
