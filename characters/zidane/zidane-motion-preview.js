'use strict';

const ZidaneMotionPreview=(()=>{
 const drawings=[];
 function cell(sheet,index,height,root=.5,bottom=-1,ledge=false){
  const rect=ZidaneMotionPreviewArt[sheet][index-1];
  const width=height*rect[2]/rect[3];
  const drawing={src:'characters/zidane/assets/motion-preview-'+sheet+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const g=(index,height,root)=>cell('ground',index,height,root);
 const a=(index,height,root)=>cell('airborne',index,height,root);
 const s=(index,height,root,bottom,ledge)=>cell('state',index,height,root,bottom,ledge);
 const attacks={
  jab:[3,g(1,77,.46)],jab2:[2,g(2,78,.51)],jab3:[3,g(3,80,.5)],smash:[7,g(8,91,.49)],
  heavy:[3,g(4,74,.51)],up:[2,g(5,110,.52)],low:[2,g(6,75,.52)],
  dashAttack:[3,g(7,51,.49)],upsmash:[6,g(9,119,.54)],downsmash:[7,g(10,89,.52)],
  dragon:[5,g(11,75,.48)],dash:[8,g(12,86,.53)],rise:[5,g(13,99,.51)],
  gale:[9,g(14,94,.52)],airDrop:[9,g(15,89,.52)],
  air:[2,a(1,96,.52)],fair:[3,a(2,73,.52)],bair:[3,a(3,97,.55)],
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
 const ledge=[3,s(15,105,.49,106,true)];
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
 const stealReach=variant(1,71,.51);
 const stealRecover=variant(2,75,.51);
 const thrownKnife=variant(3,82,.52);
 const usedCharm=variant(4,86,.52);
 const usedEther=variant(5,82,.53);
 const items=[thrownKnife,usedCharm,usedEther];
 const tranceWindup=variant(6,88,.53);
 const tranceRecover=variant(7,91,.52);
 const silenceCast=variant(8,86,.53);
 const shootRope=variant(9,103,.53);
 const riseOnRope=variant(10,111,.54);
 const swingForward=variant(11,101,.54);
 const swingBack=variant(12,101,.54);
 const releaseRope=variant(13,91,.52,-3);
 const freeFall=variant(14,95,.52,-4);
 const dualCross=variant(15,101,.52);
 const dualReturn=variant(16,95,.53);

 function sample(f){
  const a=f.attack;
  if(a){
   const tick=f.timer;
   if(a.activeFrames.some(w=>tick===w.start||tick===w.end))return;
   if(a.zidaneSteal){
    if(a.item!==undefined){
     if(tick===12)return items[a.item];
    }else{
     if(tick===8)return stealReach;
     if(tick===16)return stealRecover;
    }
   }
   if(a.zidaneTrance){
    if(tick===18)return tranceWindup;
    if(tick===28)return tranceRecover;
   }
   if(a.zidaneSilence&&tick===19)return silenceCast;
   if(a.zidaneRope&&a.phase!=='startup'){
    if(a.phase==='shoot'&&tick===13)return shootRope;
    if(a.phase==='route'&&tick%8===4)return riseOnRope;
    if(a.phase==='swing'){
     const age=tick-a.swingFrame;
     if(age===2)return swingForward;
     if(age===4||age===12)return swingBack;
    }
    if(a.phase==='release'){
     if(tick===a.totalFrames-19)return releaseRope;
     if(tick===a.totalFrames-11)return freeFall;
    }
    return;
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
  [19,23,g(16,94,.52)],[39,43,attacks.limitBreak[1]],[70,74,a(15,93,.52)],[90,94,a(14,90,.52)],[174,178,dualCross],[207,212,dualReturn]
 ];
 function limit(time){
  return cinematic.find(([from,to])=>time>=from&&time<to)?.[2];
 }
 MotionPreview.register('zidane',{},{drawings,sample});
 return{limit};
})();
