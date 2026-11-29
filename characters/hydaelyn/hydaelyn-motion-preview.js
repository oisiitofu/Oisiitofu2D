'use strict';

const HydaelynMotionPreview=(()=>{
 const drawings=[];
 function cell(sheet,index,height,root=.5,bottom=-1,ledge=false){
  const rect=HydaelynMotionPreviewArt[sheet][index-1];
  const width=height*1.23*rect[2]/rect[3];
  const drawing={src:'characters/hydaelyn/assets/motion-preview-'+sheet+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const g=(index,height,root)=>cell('ground',index,height,root);
 const a=(index,height,root)=>cell('airborne',index,height,root);
 const s=(index,height,root,bottom,ledge)=>cell('state',index,height,root,bottom,ledge);
 const attacks={
  jab:[3,g(1,93,.46)],jab2:[2,g(2,94,.51)],jab3:[3,g(3,87,.5)],smash:[7,g(8,91,.49)],
  heavy:[3,g(4,74,.51)],up:[2,g(5,110,.52)],low:[2,g(6,75,.52)],
  dashAttack:[3,g(7,84,.52)],upsmash:[6,g(9,119,.54)],downsmash:[7,g(10,89,.52)],
  dragon:[8,g(11,95,.5)],dash:[8,g(12,86,.53)],rise:[5,g(13,98,.51)],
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
 const ledge=[3,s(15,101,.65,123,true)];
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
 const rayGather=variant(1,102,.52),rayRelease=variant(2,98,.52),rayBoost=variant(3,106,.52),raySettle=variant(4,98,.52);
 const aimWing=variant(5,90,.53),flyWing=variant(6,86,.51,-3);
 const cutWing=variant(7,100,.52,-3),landWing=variant(8,93,.53);
 const riseStart=variant(9,96,.52,-4),ride=variant(10,92,.52,-4);
 const glide=variant(11,94,.52,-5),land=variant(12,94,.52);
 const crystalGround=variant(13,95,.52),crystalAir=variant(14,93,.52,-4);
 const turn=variant(15,102,.52,-4),diving=variant(16,107,.52,-4);

 function sample(f){
  const a=f.attack;
  if(a){
   const tick=f.timer;
   if(a.activeFrames.some(w=>tick===w.start||tick===w.end))return;
   if(a.hydaelynRay){
    if(!a.released&&(tick===20||tick===39))return rayGather;
    if(a.released&&tick===a.releaseAt+2)return a.amplified?rayBoost:rayRelease;
    if(a.released&&tick===a.releaseAt+8)return raySettle;
   }
   if(a.hydaelynWing){
    if(a.phase==='aim'&&tick===a.aimAt+3)return aimWing;
    if(a.phase==='fly'&&[a.flyAt+3,a.flyAt+8].includes(tick))return flyWing;
    if(a.phase==='cut'&&tick===a.cutAt+3)return cutWing;
    if(a.phase==='cut'&&tick===a.cutAt+10||['land','end'].includes(a.phase)&&tick===a.endAt+4)return landWing;
   }
   if(a.hydaelynAscend){
    if(a.phase==='ride'&&tick===a.rideAt+3)return riseStart;
    if(a.phase==='ride'&&[a.rideAt+8,a.rideAt+19,a.rideAt+31].includes(tick))return ride;
    if(a.phase==='glide'&&[a.glideAt+3,a.glideAt+17].includes(tick))return glide;
    if(a.phase==='land'&&tick===a.endAt+4)return land;
   }
   if(a.hydaelynCrystal&&tick===16)return a.type==='airDrop'?crystalAir:crystalGround;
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
  [16,20,g(16,96,.52)],[39,43,attacks.limitBreak[1]],[73,77,a(15,105,.53)],[115,119,turn],[151,156,diving],[197,201,a(16,97,.49)],[225,229,glide]
 ];
 function limit(time){
  return cinematic.find(([from,to])=>time>=from&&time<to)?.[2];
 }
 MotionPreview.register('hydaelyn',{},{drawings,sample});
 return{limit};
})();
