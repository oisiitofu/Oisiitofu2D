'use strict';

const OnionKnightMotionPreview=(()=>{
 const drawings=[];
 const names=['knight','ninja','sage'];
 function cell(job,sheet,index,height,root=.5,bottom=-2,ledge=false){
  const group=names[job]+'-'+sheet;
  const rect=OnionKnightMotionPreviewArt[group][index-1];
  const width=height*rect[2]/rect[3];
  const drawing={src:'characters/onionknight/assets/motion-preview-'+group+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const profiles=names.map((_,job)=>{
  const g=(index,h,root)=>cell(job,'ground',index,h,root);
  const a=(index,h,root)=>cell(job,'airborne',index,h,root);
  const s=(index,h,root,bottom,ledge)=>cell(job,'state',index,h,root,bottom,ledge);
  const attacks={
   jab:[3,g(1,77,.46)],jab2:[2,g(2,77,.51)],jab3:[3,g(3,77,.46)],
   heavy:[3,g(4,80,.51)],up:[2,g(5,87,.51)],low:[2,g(6,65,.49)],
   dashAttack:[3,g(7,71,.51)],smash:[7,g(8,76,.48)],upsmash:[6,g(9,98,.52)],downsmash:[7,g(10,76,.52)],
   dragon:[6,g(11,80,.47)],dash:[job===1?6:7,g(12,74,.51)],rise:[5,g(13,88,.52)],
   gale:[8,g(14,78,.52)],airDrop:[8,g(15,83,.51)],
   air:[2,a(1,84,.5)],fair:[3,a(2,82,.5)],bair:[3,a(3,83,.54)],
   uair:[2,a(4,97,.52)],dair:[4,a(5,103,.52)],
   grab:[2,a(6,76,.48)],pummel:[3,a(7,76,.5)],forwardThrow:[3,a(8,77,.48)],
   backThrow:[3,a(9,78,.54)],upThrow:[3,a(10,91,.52)],downThrow:[3,a(11,66,.5)],
   ledge:[2,a(12,69,.49)],getupAttack:[2,a(13,74,.51)],
   limitBreak:[5,a(14,88,.53)]
  };
  if(job===1)attacks.jab[0]=null; // Preserve its early first hit and insert during recovery.
  const states={
   walk:[5,s(1,77,.52),24],run:[3,s(2,73,.53),12],crouch:[3,s(3,68,.51)],
   jump:[3,s(4,81,.51,-4)],double:[3,s(5,85,.52,-4)],fall:[4,s(6,84,.52,-3)],
   guard:[3,s(7,76,.51)],dodge:[4,s(8,65,.51)],hit:[2,s(9,79,.55)],
   fly:[3,s(10,82,.54,-4)],land:[2,s(11,70,.53)],down:[3,s(12,61,.53)],
   getup:[5,s(13,66,.53)],caught:[3,s(14,80,.52,-4)],
   grab:[3,attacks.grab[1]],throw:[3,attacks.forwardThrow[1]]
  };
  // The raised fingertips stay on the ledge during the inserted frame.
  const ledgeCatch=[3,s(15,87,.92,86,true)];
  const climbing=[4,s(16,74,.49)];
  const modes={
   Turn:[2,states.walk[1]],RunTurn:[3,states.run[1]],RunBrake:[3,states.crouch[1]],
   JumpSquat:[2,states.crouch[1]],ShieldDrop:[2,states.guard[1]],Pummel:attacks.pummel,
   NeutralAirDodge:[3,states.dodge[1]],DirectionalAirDodge:[3,states.dodge[1]],
   FastFall:[3,states.fall[1]],Helpless:[3,states.fall[1]],
   LedgeCatch:ledgeCatch,LedgeHang:ledgeCatch,LedgeGetup:climbing,LedgeRoll:[5,states.dodge[1]],
   LedgeJump:[3,states.jump[1]],LedgeDrop:[3,states.fall[1]],LedgeTrump:[3,states.fly[1]],
   HardLanding:[3,states.land[1]],AerialLanding:[3,states.land[1]],SpecialLanding:[3,states.land[1]]
  };
  const cinematic=[g(16,78,.51),attacks.limitBreak[1],a(15,94,.52),a(16,82,.47)];
  return{attacks,states,modes,cinematic};
 });

 function sample(f){
  const job=onionknightJob(f),profile=profiles[job];
  const attack=f.attack;
  if(attack){
   if(job===0&&attack.type==='smash')return;
   const track=profile.attacks[attack.type];
   if(!track)return;
   const [at,drawing]=track;
   const tick=at??((attack.activeFrames.at(-1)?.end??attack.startupFrames)+2);
   if(f.timer===tick&&!attack.activeFrames.some(window=>f.timer===window.start||f.timer===window.end))return drawing;
   return;
  }
  const tick=f.stateFrame;
  if(tick<=1||tick>=f.stateDuration)return;
  const track=profile.modes[f.mode]||profile.states[f.state];
  if(!track)return;
  const [at,drawing,period]=track;
  if((period?(tick-1)%period+1:tick)===at)return drawing;
 }

 const cinematicRanges=[
   [10,13,0],[34,37,1],[48,52,2],[61,64,3],
   [78,82,1],[90,93,2],[99,102,3],[117,121,1],[143,147,2],[183,188,3]
 ];
 function limit(time,job){
  const range=cinematicRanges.find(([from,to])=>time>=from&&time<to);
  return range&&profiles[job].cinematic[range[2]];
 }

 // Preserve the first experiment's longer bridge for the normal forward smash.
 MotionPreview.register('onionknight',{
 smash:{
  label:'横スマッシュ',
  matches:f=>f.grounded&&f.attack.startupFrames===23&&BattleSize.imagePose(f,pose(f))===0,
  frames:{
   6:{src:'characters/onionknight/assets/motion-preview-smash-02.webp',left:-43,width:71,bottom:-2},
   7:{src:'characters/onionknight/assets/motion-preview-smash-03.webp',left:-49,width:85,bottom:-2},
   8:{src:'characters/onionknight/assets/motion-preview-smash-04.webp',left:-58,width:111,bottom:-2}
  }
 }
 },{drawings,sample});
 return{limit};
})();
