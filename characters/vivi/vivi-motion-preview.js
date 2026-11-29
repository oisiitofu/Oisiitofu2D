'use strict';

const ViviMotionPreview=(()=>{
 const drawings=[];
 function cell(sheet,index,height,root=.5,bottom=-1,ledge=false){
  const rect=ViviMotionPreviewArt[sheet][index-1];
  const width=height*rect[2]/rect[3];
  const drawing={src:'characters/vivi/assets/motion-preview-'+sheet+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const g=(index,height,root)=>cell('ground',index,height,root);
 const a=(index,height,root)=>cell('airborne',index,height,root);
 const s=(index,height,root,bottom,ledge)=>cell('state',index,height,root,bottom,ledge);
 const attacks={
  jab:[3,g(1,78,.50)],jab2:[3,g(2,72,.52)],jab3:[2,g(3,78,.51)],
  heavy:[5,g(4,79,.51)],up:[4,g(5,92,.51)],low:[5,g(6,65,.51)],
  dashAttack:[7,g(7,67,.47)],smash:[4,g(8,82,.52)],upsmash:[8,g(9,97,.50)],downsmash:[3,g(10,68,.51)],
  dragon:[9,g(11,80,.53)],dash:[7,g(12,80,.52)],rise:[5,g(13,87,.53)],gale:[6,g(14,79,.53)],
  air:[3,a(1,79,.51)],fair:[5,a(2,81,.52)],bair:[5,a(3,79,.54)],uair:[4,a(4,93,.50)],dair:[5,a(5,92,.52)],
  grab:[4,a(6,75,.52)],pummel:[3,a(7,75,.51)],forwardThrow:[3,a(8,81,.52)],
  backThrow:[3,a(9,79,.54)],upThrow:[3,a(10,83,.51)],downThrow:[3,a(11,73,.52)],
  ledge:[5,a(12,70,.53)],getupAttack:[4,a(13,72,.51)],limitBreak:[5,a(14,86,.52)]
 };
 const states={
  walk:[5,s(1,84,.52),24],run:[3,s(2,76,.54),12],crouch:[3,s(3,66,.52)],
  jump:[3,s(4,84,.51,-4)],double:[3,s(5,79,.52,-4)],fall:[4,s(6,84,.52,-4)],
  guard:[3,s(7,80,.51)],dodge:[4,s(8,65,.52)],hit:[2,s(9,79,.52)],
  fly:[3,s(10,81,.53,-3)],land:[2,s(11,67,.52)],down:[3,s(12,45,.53)],
  getup:[5,s(13,69,.52)],caught:[3,s(14,81,.53,-3)],
  grab:[3,attacks.grab[1]],throw:[3,attacks.forwardThrow[1]]
 };
 const ledge=[3,s(15,91,.77,89,true)];
 const modes={
  Turn:[2,states.walk[1]],RunTurn:[3,states.run[1]],RunBrake:[3,states.crouch[1]],
  JumpSquat:[2,states.crouch[1]],ShieldDrop:[2,states.guard[1]],Pummel:attacks.pummel,
  NeutralAirDodge:[3,states.dodge[1]],DirectionalAirDodge:[3,states.dodge[1]],
  FastFall:[3,states.fall[1]],Helpless:[3,states.fall[1]],LedgeCatch:ledge,LedgeHang:ledge,
  LedgeGetup:[4,s(16,81,.52)],LedgeRoll:[5,states.dodge[1]],
  LedgeJump:[3,states.jump[1]],LedgeDrop:[3,states.fall[1]],LedgeTrump:[3,states.fly[1]],
  HardLanding:[3,states.land[1]],AerialLanding:[3,states.land[1]],SpecialLanding:[3,states.land[1]]
 };
 const variant=(index,height,root,bottom)=>cell('variants',index,height,root,bottom);
 const fireWindup=variant(1,80,.53);
 const fireTiers=[variant(2,80,.52),variant(3,81,.52),variant(4,74,.50)];
 const firstCast=variant(5,85,.52);
 const secondWindup=variant(6,83,.51);
 const secondCast=variant(7,79,.52);
 const aeroRise=variant(8,89,.51,-4),aeroGlide=variant(9,85,.52,-4);
 const flareGather=variant(10,80,.53),flareLift=variant(11,95,.51),flareFinish=variant(12,80,.51);
 const spellRecovery=variant(13,81,.52);
 const airborneCast=variant(14,85,.52,-4);
 const ultimateTurn=variant(15,89,.51,-4),ultimateRelease=variant(16,96,.51);

 function sample(f){
  const a=f.attack;
  if(a){
   const tick=f.timer;
   if(a.activeFrames.some(w=>tick===w.start||tick===w.end))return;
   if(a.type==='dragon'&&a.spellShots){
    if(tick===13)return fireWindup;
    if(tick===16)return fireTiers[a.charge>=1?2:a.charge>=.5?1:0];
    if(tick===20)return spellRecovery;
   }
   if(a.doubleCast){
    if(tick===11)return firstCast;
    if(tick===16)return secondWindup;
    if(tick===21)return secondCast;
   }
   if(a.type==='rise'){
    if(tick===9)return aeroRise;
    if(tick===14)return aeroGlide;
   }
   if(a.flareBurst){
    if(tick===13)return flareGather;
    if(tick===24)return flareLift;
    if(tick===35)return flareFinish;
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
  [19,23,g(16,88,.52)],[42,46,attacks.limitBreak[1]],[82,86,airborneCast],[96,101,ultimateTurn],[166,171,a(16,90,.52)],[199,204,ultimateRelease],[224,229,a(15,88,.52)]
 ];
 function limit(time){
  return cinematic.find(([from,to])=>time>=from&&time<to)?.[2];
 }
 MotionPreview.register('vivi',{},{drawings,sample});
 return{limit};
})();
