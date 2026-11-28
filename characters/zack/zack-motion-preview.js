'use strict';

const ZackMotionPreview=(()=>{
 const drawings=[];
 function cell(sheet,index,height,root=.5,bottom=-1,ledge=false){
  const rect=ZackMotionPreviewArt[sheet][index-1];
  const width=height*rect[2]/rect[3];
  const drawing={src:'characters/zack/assets/motion-preview-'+sheet+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const g=(index,height,root)=>cell('ground',index,height,root);
 const a=(index,height,root)=>cell('airborne',index,height,root);
 const s=(index,height,root,bottom,ledge)=>cell('state',index,height,root,bottom,ledge);
 const d=(index,height,root)=>cell('dmw',index,height,root);
 const attacks={
  jab:[3,g(1,93,.46)],jab2:[2,g(2,94,.51)],jab3:[3,g(3,101,.5)],jab4:[3,g(8,113,.51)],
  heavy:[3,g(4,93,.51)],up:[2,g(5,110,.52)],low:[2,g(6,75,.52)],
  dashAttack:[3,g(7,84,.52)],upsmash:[6,g(9,119,.54)],downsmash:[7,g(10,89,.52)],
  dragon:[6,g(11,97,.5)],dash:[6,g(12,86,.53)],rise:[3,g(13,110,.51)],
  gale:[7,g(14,94,.52)],airDrop:[7,g(15,89,.52)],
  air:[2,a(1,96,.52)],fair:[3,a(2,92,.52)],bair:[3,a(3,97,.55)],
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
 const ledge=[3,s(15,110,.75,107,true)];
 const modes={
  Turn:[2,states.walk[1]],RunTurn:[3,states.run[1]],RunBrake:[3,states.crouch[1]],
  JumpSquat:[2,states.crouch[1]],ShieldDrop:[2,states.guard[1]],Pummel:attacks.pummel,
  NeutralAirDodge:[3,states.dodge[1]],DirectionalAirDodge:[3,states.dodge[1]],
  FastFall:[3,states.fall[1]],Helpless:[3,states.fall[1]],LedgeCatch:ledge,LedgeHang:ledge,
  LedgeGetup:[4,s(16,86,.52)],LedgeRoll:[5,states.dodge[1]],
  LedgeJump:[3,states.jump[1]],LedgeDrop:[3,states.fall[1]],LedgeTrump:[3,states.fly[1]],
  HardLanding:[3,states.land[1]],AerialLanding:[3,states.land[1]],SpecialLanding:[3,states.land[1]]
 };
 const octaslash={
  6:d(1,103,.54),12:d(2,93,.51),17:d(3,99,.51),22:d(4,105,.52),
  27:d(5,92,.54),32:d(6,91,.52),37:d(7,95,.55),42:d(8,116,.53)
 };
 const rush=d(9,88,.55),heal=d(10,99,.53),punch=d(11,94,.53);
 const highJump=d(12,115,.52),steerJump=d(13,98,.53),descending=d(14,113,.53);
 const fireCharge=d(15,96,.5),fireRelease=d(16,96,.49);
 function variant(f,a){
  const t=f.timer;
  if(a.zackOcta)return octaslash[t];
  if(a.zackRush&&t===6)return rush;
  if(a.zackHeal&&t===17)return heal;
  if(a.zackStrong&&a.punch&&t===a.released+1)return punch;
  if(a.zackJump&&a.phase==='launch'){
   if(t===a.phaseAt+3)return highJump;
   if(t===a.phaseAt+17)return steerJump;
  }
  if(a.zackTwister&&a.phase==='down'&&t===a.phaseAt+1)return descending;
  if(a.zackFire){
   if(!a.released&&t===30)return fireCharge;
   if(t===a.released+1)return fireRelease;
  }
 }
 function sample(f){
  const a=f.attack;
  if(a){
   if(a.activeFrames.some(w=>f.timer===w.start||f.timer===w.end))return;
   const special=variant(f,a);
   if(special)return special;
   const track=attacks[a.type];
   return track?.[0]===f.timer?track[1]:undefined;
  }
  const tick=f.stateFrame;
  if(tick<=1||tick>=f.stateDuration)return;
  const track=modes[f.mode]||states[f.state];
  if(!track)return;
  const [at,drawing,period]=track;
  if((period?(tick-1)%period+1:tick)===at)return drawing;
 }
 const cinematic=[
  [13,17,g(16,96,.52)],[39,43,attacks.limitBreak[1]],[69,74,a(15,112,.53)],[179,185,a(16,98,.49)]
 ];
 function limit(time){
  return cinematic.find(([from,to])=>time>=from&&time<to)?.[2];
 }
 MotionPreview.register('zack',{
  smash:{
   label:'横スマッシュ',
   matches:f=>f.grounded&&f.attack.startupFrames===23&&BattleSize.imagePose(f,pose(f))===69,
   frames:{
    6:{src:'characters/zack/assets/motion-preview-smash-06.webp',left:-68,width:132,bottom:-1},
    7:{src:'characters/zack/assets/motion-preview-smash-07.webp',left:-48,width:140,bottom:-1},
    8:{src:'characters/zack/assets/motion-preview-smash-08.webp',left:-70,width:181,bottom:-1}
   }
  }
 },{drawings,sample});
 return{limit};
})();