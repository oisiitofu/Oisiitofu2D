'use strict';

const VincentMotionPreview=(()=>{
 const drawings=[];
 function cell(sheet,index,height,root=.5,bottom=-1,ledge=false){
  const rect=VincentMotionPreviewArt[sheet][index-1];
  const width=height*rect[2]/rect[3];
  const drawing={src:'characters/vincent/assets/motion-preview-'+sheet+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const g=(index,height,root)=>cell('ground',index,height,root);
 const a=(index,height,root)=>cell('airborne',index,height,root);
 const s=(index,height,root,bottom,ledge)=>cell('state',index,height,root,bottom,ledge);
 const attacks={
  jab:[3,g(1,93,.46)],jab2:[2,g(2,94,.51)],jab3:[3,g(3,87,.5)],smash:[7,g(8,91,.49)],
  heavy:[3,g(4,83,.50)],up:[2,g(5,110,.55)],low:[2,g(6,73,.52)],
  dashAttack:[3,g(7,84,.52)],upsmash:[6,g(9,119,.54)],downsmash:[7,g(10,89,.52)],
  dragon:[7,g(11,97,.56)],dash:[6,g(12,73,.55)],rise:[5,g(13,109,.52)],slideJump:[3,cell('variants',6,92,.52,-3)],
  gale:[9,g(14,94,.52)],airDrop:[9,g(15,89,.52)],
  air:[2,a(1,96,.52)],fair:[3,a(2,80,.52)],bair:[3,a(3,97,.55)],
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
 const ledge=[3,s(15,110,.36,111,true)];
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
 const gunRecoil=variant(1,99,.53);
 const reloadHands=variant(2,99,.52);
 const reloadSet=variant(3,99,.54);
 const slideFire=variant(4,73,.55);
 const slideReverse=variant(5,74,.54);
 const wingGather=variant(7,106,.52,-3);
 const wingLift=variant(8,114,.52,-4);
 const wingBank=variant(9,107,.41,-4);
 const wingGlide=variant(10,110,.54,-4);
 const wingBite=variant(11,111,.53,-4);
 const release=variant(12,109,.54,-3);
 const chaosCharge=variant(13,99,.52);
 const chaosFire=variant(14,98,.53);
 const chaosDive=variant(15,119,.55,-5);
 const chaosReturn=variant(16,111,.54,-3);

 function sample(f){
  const a=f.attack;
  if(a){
   const tick=f.timer;
   if(a.activeFrames.some(w=>tick===w.start||tick===w.end))return;
   if(a.vincentGun){
    if(a.phase==='reload'){
     if(tick===26||tick===53)return reloadHands;
     if(tick===57)return reloadSet;
    }else if(tick===10||a.specialWas&&[17,24].includes(tick))return gunRecoil;
   }
   if(a.vincentSlide&&[11,19,26].includes(tick))return a.reversed?slideReverse:slideFire;
   if(a.vincentFlight&&a.phase!=='startup'){
    if(a.phase==='flight'){
     const elapsed=tick-a.flightStart;
     if(elapsed===2)return wingGather;
     if(elapsed===6)return a.pose===45?wingBank:wingLift;
     if(elapsed===16||elapsed===29)return a.pose===45?wingGlide:wingLift;
    }
    if(a.phase==='bite'&&tick===a.biteAt+3)return wingBite;
    if(a.phase==='release'&&tick===a.totalFrames-21)return release;
    return;
   }
   if(a.vincentChaos){
    if(tick===19&&[4,12,20,28].includes(a.charge))return chaosCharge;
    if(tick===23&&a.fired)return chaosFire;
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
  [17,21,g(16,106,.54)],[37,42,attacks.limitBreak[1]],[112,117,a(15,111,.53)],[173,178,chaosDive],[216,222,a(16,119,.52)],[226,231,chaosReturn]
 ];
 function limit(time){
  return cinematic.find(([from,to])=>time>=from&&time<to)?.[2];
 }
 MotionPreview.register('vincent',{},{drawings,sample});
 return{limit};
})();
