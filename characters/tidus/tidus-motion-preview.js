'use strict';

const TidusMotionPreview=(()=>{
 const drawings=[];
 function cell(sheet,index,height,root=.5,bottom=-1,ledge=false){
  const rect=TidusMotionPreviewArt[sheet][index-1];
  const width=height*rect[2]/rect[3];
  const drawing={src:'characters/tidus/assets/motion-preview-'+sheet+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const g=(index,height,root)=>cell('ground',index,height,root);
 const a=(index,height,root)=>cell('airborne',index,height,root);
 const s=(index,height,root,bottom,ledge)=>cell('state',index,height,root,bottom,ledge);
 const attacks={
  jab:[3,g(1,93,.46)],jab2:[2,g(2,94,.51)],jab3:[3,g(3,87,.5)],smash:[7,g(8,91,.49)],
  heavy:[3,g(4,74,.39)],up:[2,g(5,110,.52)],low:[2,g(6,75,.52)],
  dashAttack:[3,g(7,84,.52)],upsmash:[6,g(9,119,.54)],downsmash:[7,g(10,89,.52)],
  dragon:[5,g(11,95,.5)],dash:[5,g(12,86,.53)],rise:[4,g(13,98,.51)],
  gale:[7,g(14,94,.52)],airDrop:[7,g(15,89,.52)],
  air:[2,a(1,96,.52)],fair:[3,a(2,88,.33)],bair:[3,a(3,97,.55)],
  uair:[2,a(4,117,.52)],dair:[4,a(5,120,.53)],
  grab:[2,a(6,89,.5)],pummel:[3,a(7,90,.52)],forwardThrow:[3,a(8,92,.52)],
  backThrow:[3,a(9,93,.55)],upThrow:[3,a(10,107,.53)],downThrow:[3,a(11,81,.52)],
  ledge:[2,a(12,80,.53)],getupAttack:[2,a(13,87,.52)],limitBreak:[5,a(14,101,.52)]
 };
 const states={
  walk:[5,s(1,97,.52),24],run:[3,s(2,91,.53),12],crouch:[3,s(3,79,.51)],
  jump:[3,s(4,95,.51,-6)],double:[3,s(5,92,.52,-6)],fall:[4,s(6,97,.53,-4)],
  guard:[3,s(7,95,.51)],dodge:[4,s(8,75,.52)],hit:[2,s(9,92,.55)],
  fly:[3,s(10,96,.55,-4)],land:[2,s(11,81,.52)],down:[3,s(12,50,.53)],
  getup:[5,s(13,77,.53)],caught:[3,s(14,95,.53,-4)],
  grab:[3,attacks.grab[1]],throw:[3,attacks.forwardThrow[1]]
 };
 const ledge=[3,s(15,101,.74,102,true)];
 const modes={
  Turn:[2,states.walk[1]],RunTurn:[3,states.run[1]],RunBrake:[3,states.crouch[1]],
  JumpSquat:[2,states.crouch[1]],ShieldDrop:[2,states.guard[1]],Pummel:attacks.pummel,
  NeutralAirDodge:[3,states.dodge[1]],DirectionalAirDodge:[3,states.dodge[1]],
  FastFall:[3,states.fall[1]],Helpless:[3,states.fall[1]],LedgeCatch:ledge,LedgeHang:ledge,
  LedgeGetup:[4,s(16,86,.52)],LedgeRoll:[5,states.dodge[1]],
  LedgeJump:[3,states.jump[1]],LedgeDrop:[3,states.fall[1]],LedgeTrump:[3,states.fly[1]],
  HardLanding:[3,states.land[1]],AerialLanding:[3,states.land[1]],SpecialLanding:[3,states.land[1]]
 };
 const variant=(index,height,root,bottom)=>cell('variants',index,height,root,bottom);
 const aquaSet=variant(1,98,.51),aquaCast=variant(2,95,.52);
 const kickLoad=variant(3,99,.50),kickRelease=variant(4,99,.51);
 const groundChase=variant(5,91,.52),airChase=variant(6,87,.52,-4);
 const chaseFinish=variant(7,104,.50,-3),chaseExit=variant(8,98,.51,-4);
 const spiralLeap=variant(9,102,.52,-4),spiralCut=variant(10,99,.51,-4);
 const spiralSpin=variant(11,94,.53,-4),spiralLaunch=variant(12,111,.52,-5),spiralFall=variant(13,101,.52,-5);
 const quickGround=[cell('combo',1,89,.52),cell('combo',2,97,.51),cell('combo',3,82,.52),cell('combo',7,86,.52)];
 const quickAir=[cell('combo',4,98,.53,-4),cell('combo',5,96,.51,-4),cell('combo',6,96,.51,-4),cell('combo',8,91,.52,-4)];
 const quickLanding=cell('combo',9,88,.52);
 const quickTicks=[15,23,33,42];

 function sample(f){
  const a=f.attack;
  if(a){
   const tick=f.timer;
   if(a.activeFrames.some(w=>tick===w.start||tick===w.end))return;
   if(a.tidusNB){
    if(a.released&&tick===a.released+2)return a.charged?kickRelease:aquaCast;
    if(!a.released){
     if(tick===7)return aquaSet;
     if(tick===27||tick===44)return kickLoad;
    }
   }
   if(a.tidusSide){
    if(a.phase==='chase'&&(tick===a.chaseAt+4||tick===a.chaseAt+11))return a.originGrounded?groundChase:airChase;
    if(a.phase==='finish'){
     if(tick===a.finishAt+3)return chaseFinish;
     if(tick===a.finishAt+10)return chaseExit;
    }
   }
   if(a.tidusRise){
    const age=tick-a.launchAt;
    if(a.phase==='leap'&&age===4)return spiralLeap;
    if(a.phase==='cut'&&age===16)return spiralCut;
    if(a.phase==='spin'&&age===25)return spiralSpin;
    if(a.phase==='launch'&&age===34)return spiralLaunch;
    if(a.phase==='exit'&&age===43)return spiralFall;
   }
   if(a.tidusQuick){
    const index=quickTicks.indexOf(tick);
    if(index>=0)return (a.type==='airDrop'?quickAir:quickGround)[index];
    if(tick===47&&f.grounded)return quickLanding;
   }
   const track=attacks[a.type];
   return track?.[0]===tick?track[1]:undefined;
  }
  const tick=f.stateFrame;
  if(tick<=1||tick>=f.stateDuration)return;
  const track=modes[f.mode]||states[f.state];
  if(!track)return;
  const [at,drawing,period]=track;
  if((period?(tick-1)%period+1:tick)===at)return drawing;
 }
 const cinematic=[
  [18,22,g(16,99,.52)],[38,42,attacks.limitBreak[1]],[69,74,a(14,100,.53)],[104,109,a(15,100,.53)],[184,188,kickLoad],[205,209,a(16,97,.49)]
 ];
 function limit(time){
  return cinematic.find(([from,to])=>time>=from&&time<to)?.[2];
 }
 MotionPreview.register('tidus',{},{drawings,sample});
 return{limit};
})();
