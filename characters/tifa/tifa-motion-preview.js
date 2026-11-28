'use strict';

const TifaMotionPreview=(()=>{
 const drawings=[];
 function cell(sheet,index,height,root=.5,bottom=-2,ledge=false){
  const rect=TifaMotionPreviewArt[sheet][index-1];
  const width=height*rect[2]/rect[3];
  const drawing={src:'characters/tifa/assets/motion-preview-'+sheet+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const g=(index,height,root)=>cell('ground',index,height,root);
 const a=(index,height,root)=>cell('airborne',index,height,root);
 const s=(index,height,root,bottom,ledge)=>cell('state',index,height,root,bottom,ledge);
 const attacks={
  jab:[10,g(1,92,.52)],jab2:[4,g(2,93,.51)],jab3:[3,g(3,96,.50)],
  heavy:[3,g(4,92,.52)],up:[3,g(5,99,.51)],low:[4,g(6,69,.51)],
  dashAttack:[3,g(7,83,.55)],upsmash:[7,g(9,97,.51)],downsmash:[6,g(10,86,.50)],
  dragon:[2,g(11,93,.54)],dash:[2,g(12,91,.52)],rise:[4,g(13,91,.50)],
  gale:[8,g(14,93,.51)],airDrop:[8,g(15,88,.50)],
  air:[3,a(1,92,.51)],fair:[3,a(2,86,.52)],bair:[3,a(3,92,.53)],
  uair:[3,a(4,101,.53)],dair:[4,a(5,108,.52)],
  grab:[4,a(6,90,.50)],pummel:[5,a(7,91,.52)],forwardThrow:[5,a(8,92,.53)],
  backThrow:[5,a(9,90,.52)],upThrow:[5,a(10,101,.52)],downThrow:[5,a(11,75,.51)],
  ledge:[3,a(12,80,.51)],getupAttack:[4,a(13,76,.52)],
  limitBreak:[5,a(14,93,.52)]
 };
 const states={
  walk:[4,s(1,94,.52),32],run:[4,s(2,90,.53),16],crouch:[3,s(3,80,.51)],
  jump:[4,s(4,92,.51,-4)],double:[3,s(5,87,.52,-4)],fall:[4,s(6,96,.52,-3)],
  guard:[5,s(7,94,.51)],dodge:[4,s(8,77,.51)],hit:[5,s(9,94,.55)],
  fly:[5,s(10,92,.55,-4)],land:[2,s(11,79,.53)],down:[3,s(12,57,.53)],
  getup:[5,s(13,82,.52)],caught:[3,s(14,96,.53,-4)],
  grab:[3,attacks.grab[1]],throw:[3,attacks.forwardThrow[1]]
 };
 const ledge=[3,s(15,107,.63,106,true)];
 const modes={
  Turn:[2,states.walk[1]],RunTurn:[3,states.run[1]],RunBrake:[3,states.crouch[1]],
  JumpSquat:[2,states.crouch[1]],ShieldDrop:[2,states.guard[1]],Pummel:attacks.pummel,
  NeutralAirDodge:[3,states.dodge[1]],DirectionalAirDodge:[3,states.dodge[1]],
  FastFall:[3,states.fall[1]],Helpless:[3,states.fall[1]],LedgeCatch:ledge,LedgeHang:ledge,
  LedgeGetup:[4,s(16,89,.52)],LedgeRoll:[5,states.dodge[1]],
  LedgeJump:[3,states.jump[1]],LedgeDrop:[3,states.fall[1]],LedgeTrump:[3,states.fly[1]],
  HardLanding:[3,states.land[1]],AerialLanding:[3,states.land[1]],SpecialLanding:[3,states.land[1]]
 };
 function sample(f){
  const a=f.attack;
  if(a){
   const track=attacks[a.type];
   if(!track)return;
   const [tick,drawing]=track;
   // The added drawings occupy held slots, preserving the original key art.
   if(f.timer===tick&&!a.activeFrames.some(window=>tick===window.start||tick===window.end))return drawing;
   return;
  }
  const tick=f.stateFrame;
  if(tick<=1||tick>=f.stateDuration)return;
  const track=modes[f.mode]||states[f.state];
  if(!track)return;
  const [at,drawing,period]=track;
  if((period?(tick-1)%period+1:tick)===at)return drawing;
 }
 const cinematic=[
  [12,16,g(16,93,.52)],[40,43,attacks.limitBreak[1]],[71,75,a(15,102,.53)],[179,184,a(16,94,.47)]
 ];
 function limit(time){
  return cinematic.find(([from,to])=>time>=from&&time<to)?.[2];
 }
 MotionPreview.register('tifa',{
  smash:{
   label:'横スマッシュ',
   matches:f=>f.grounded&&TifaRasterAnimation.sample(f)?.pose===49,
   frames:{
    6:{src:'characters/tifa/assets/motion-preview-smash-02.webp',left:-44,width:87,bottom:-2},
    7:{src:'characters/tifa/assets/motion-preview-smash-03.webp',left:-44,width:87,bottom:-2},
    8:{src:'characters/tifa/assets/motion-preview-smash-04.webp',left:-44,width:87,bottom:-2}
   }
  }
 },{drawings,sample});
 return{limit};
})();
