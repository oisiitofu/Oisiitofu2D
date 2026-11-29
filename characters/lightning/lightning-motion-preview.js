'use strict';

const LightningMotionPreview=(()=>{
 const drawings=[];
 function cell(sheet,index,height,root=.5,bottom=-1,ledge=false){
  const rect=LightningMotionPreviewArt[sheet][index-1];
  const width=height*rect[2]/rect[3];
  const drawing={src:'characters/lightning/assets/motion-preview-'+sheet+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const g=(index,height,root)=>cell('ground',index,height,root);
 const a=(index,height,root)=>cell('airborne',index,height,root);
 const s=(index,height,root,bottom,ledge)=>cell('state',index,height,root,bottom,ledge);
 const attacks={
  jab:[3,g(1,93,.46)],jab2:[2,g(2,94,.51)],jab3:[3,g(3,87,.5)],smash:[4,g(8,91,.49)],
  heavy:[3,g(4,74,.51)],up:[2,g(5,110,.52)],low:[2,g(6,75,.52)],
  dashAttack:[3,g(7,84,.52)],upsmash:[6,g(9,119,.54)],downsmash:[7,g(10,89,.52)],
  dragon:[9,g(11,95,.5)],dash:[7,g(12,86,.53)],rise:[5,g(13,98,.51)],
  gale:[6,g(14,94,.52)],side2:[3,cell('variants',6,96,.52)],side3:[5,cell('variants',8,91,.51)],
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
 const ledge=[3,s(15,101,.56,102,true)];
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
 const ruinAim=variant(1,97,.53),ruinFollow=variant(2,93,.52);
 const ruingaFollow=variant(3,105,.52),ravagerFollow=variant(4,94,.53);
 const dashFollow=variant(5,90,.52),sideTwoFollow=variant(7,91,.51);
 const weaponLift=variant(9,111,.53,-4);
 const secondLift=variant(10,121,.51,-4),thirdLift=variant(11,111,.52,-5);
 const launchExit=variant(12,94,.52,-4);
 const shifts=[variant(13,99,.52),variant(14,102,.53),variant(15,98,.52)];
 const shiftExit=variant(16,99,.52);

 function sample(f){
  const a=f.attack;
  if(a){
   const tick=f.timer;
   if(a.activeFrames.some(w=>tick===w.start||tick===w.end))return;
   if(a.type==='dragon'){
    if(tick===12)return ruinAim;
    if(tick===15)return a.ravager?ravagerFollow:a.charge>=1?ruingaFollow:ruinFollow;
   }
   if(a.type==='dash'&&tick===10)return dashFollow;
   if(a.type==='side2'&&tick===6)return sideTwoFollow;
   if(a.type==='side3'&&tick===8)return attacks.side3[1];
   if(a.type==='rise'){
    if(tick===7)return weaponLift;
    if(tick===13)return secondLift;
    if(tick===19)return thirdLift;
    if(tick===23)return launchExit;
   }
   if(a.type==='gale'){
    if(tick===12)return shifts[f.paradigm||0];
    if(tick===17)return shiftExit;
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
  [16,20,g(16,96,.52)],[36,40,attacks.limitBreak[1]],[65,69,a(14,95,.51)],[112,116,a(15,104,.53)],[160,165,weaponLift],[189,194,a(16,97,.49)]
 ];
 function limit(time){
  return cinematic.find(([from,to])=>time>=from&&time<to)?.[2];
 }
 MotionPreview.register('lightning',{},{drawings,sample});
 return{limit};
})();
