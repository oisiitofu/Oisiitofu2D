'use strict';

const YuffieMotionPreview=(()=>{
 const drawings=[];
 function cell(sheet,index,height,root=.5,bottom=-1,ledge=false){
  const rect=YuffieMotionPreviewArt[sheet][index-1];
  const width=height*rect[2]/rect[3];
  const drawing={src:'characters/yuffie/assets/motion-preview-'+sheet+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const g=(index,height,root)=>cell('ground',index,height,root);
 const a=(index,height,root)=>cell('airborne',index,height,root);
 const s=(index,height,root,bottom,ledge)=>cell('state',index,height,root,bottom,ledge);
 const attacks={
  jab:[3,g(1,79,.51)],jab2:[2,g(2,80,.49)],jab3:[3,g(3,64,.51)],smash:[7,g(8,91,.49)],
  heavy:[3,g(4,63,.52)],up:[2,g(5,93,.52)],low:[2,g(6,61,.52)],
  dashAttack:[3,g(7,84,.52)],upsmash:[6,g(9,119,.54)],downsmash:[7,g(10,89,.52)],
  dragon:[8,g(11,86,.5)],dash:[8,g(12,86,.53)],rise:[5,g(13,98,.51)],
  gale:[9,g(14,94,.52)],airDrop:[9,g(15,89,.52)],
  air:[2,a(1,96,.52)],fair:[3,a(2,80,.52)],bair:[3,a(3,97,.55)],
  uair:[2,a(4,117,.52)],dair:[4,a(5,120,.53)],
  grab:[2,a(6,89,.5)],pummel:[3,a(7,90,.52)],forwardThrow:[3,a(8,92,.52)],
  backThrow:[3,a(9,93,.55)],upThrow:[3,a(10,107,.53)],downThrow:[3,a(11,81,.52)],fumaSlash:[3,cell('variants',6,86,.52)],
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
 const ledge=[3,s(15,101,.84,102,true)];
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
 const starWindup=variant(1,85,.52);
 const starFollow=variant(2,89,.51);
 const catchReach=variant(3,84,.55,-3);
 const catchBrake=variant(5,88,.52,-3);
 const hookCast=variant(7,108,.52);
 const hookPull=variant(8,90,.70,2);
 const hookRebound=variant(9,96,.53,-4);
 const branchSide=variant(10,65,.52,-4);
 const branchUp=variant(11,97,.52,-4);
 const branchDown=variant(12,106,.52,-5);
 const jumpWithoutHook=variant(13,91,.52,-5);
 const smokeRelease=variant(14,80,.53);
 const smokeDismiss=variant(15,82,.52);
 const airSmokeRelease=variant(4,65,.52,-4);
 const catchMiss=variant(16,90,.53,-4);
 const flipBranches={side:branchSide,up:branchUp,down:branchDown};

 function sample(f){
  const a=f.attack;
  if(a){
   const tick=f.timer;
   if(a.activeFrames.some(w=>tick===w.start||tick===w.end))return;
   if(a.yuffieStars){
    if(tick===9)return starWindup;
    if(tick===11||a.specialWas&&[17,23,29,35].includes(tick))return starFollow;
   }
   if(a.yuffieFuma&&a.catchStart){
    if(a.phase==='catch'&&tick===a.catchStart+3)return catchReach;
    if(a.phase==='caught'&&tick===a.caughtAt+2)return catchBrake;
    if(a.phase==='miss'&&[a.catchStart+4,a.catchStart+38].includes(tick))return catchMiss;
    return;
   }
   if(a.yuffieFlip){
    if(a.phase==='hook'&&tick===a.hookStart+1)return hookCast;
    if(a.phase==='latch'&&tick===a.hookStart+9)return hookPull;
    if(a.phase==='flight'){
     if(a.followed&&tick===a.activeFrames.at(-1).start+1)return flipBranches[a.branch];
     if(!a.followed&&tick===a.launchFrame+3)return a.rebounded?hookRebound:jumpWithoutHook;
     return;
    }
   }
   if(a.yuffieSmoke){
    if(a.dismiss&&tick===4)return smokeDismiss;
    if(a.fired&&tick===19)return a.type==='airDrop'?airSmokeRelease:smokeRelease;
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
  [19,23,g(16,92,.53)],[38,43,attacks.limitBreak[1]],[69,73,a(15,98,.53)],[189,193,a(16,96,.49)]
 ];
 function limit(time){
  return cinematic.find(([from,to])=>time>=from&&time<to)?.[2];
 }
 MotionPreview.register('yuffie',{},{drawings,sample});
 return{limit};
})();
