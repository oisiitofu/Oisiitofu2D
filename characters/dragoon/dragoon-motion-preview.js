'use strict';

const DragoonMotionPreview=(()=>{
 const drawings=[];
 function cell(sheet,index,height,root=.5,bottom=-1,ledge=false){
  const rect=DragoonMotionPreviewArt[sheet][index-1];
  const width=height*rect[2]/rect[3];
  const drawing={src:'characters/dragoon/assets/motion-preview-'+sheet+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const g=(index,height,root)=>cell('ground',index,height,root);
 const a=(index,height,root)=>cell('airborne',index,height,root);
 const s=(index,height,root,bottom,ledge)=>cell('state',index,height,root,bottom,ledge);
 const attacks={
  jab:[3,g(1,62,.49)],jab2:[2,g(2,59,.49)],smash:[7,g(8,72,.50)],
  heavy:[4,g(4,58,.49)],up:[3,g(5,78,.53)],low:[4,g(6,50,.52)],
  dashAttack:[7,g(7,55,.51)],upsmash:[6,g(9,105,.54)],downsmash:[4,g(10,58,.51)],
  dragon:[8,g(11,61,.50)],dash:[7,g(12,58,.53)],rise:[3,g(13,76,.51)],
  gale:[5,g(14,68,.52)],counter:[2,g(3,70,.52)],diveLanding:[7,cell('variants',6,58,.52)],
  air:[4,a(1,65,.52)],fair:[3,a(2,65,.52)],bair:[3,a(3,67,.53)],
  uair:[3,a(4,87,.52)],dair:[6,a(5,106,.53)],
  grab:[3,a(6,57,.5)],pummel:[3,a(7,58,.52)],forwardThrow:[3,a(8,63,.52)],
  backThrow:[3,a(9,65,.53)],upThrow:[3,a(10,74,.51)],downThrow:[3,a(11,61,.51)],
  ledge:[4,a(12,55,.53)],getupAttack:[4,a(13,56,.52)],limitBreak:[5,a(14,78,.52)]
 };
 const states={
  walk:[5,s(1,77,.52),24],run:[3,s(2,70,.53),12],crouch:[3,s(3,57,.51)],
  jump:[3,s(4,74,.51,-4)],double:[3,s(5,71,.52,-4)],fall:[4,s(6,75,.53,-4)],
  guard:[3,s(7,77,.51)],dodge:[4,s(8,60,.52)],hit:[2,s(9,71,.55)],
  fly:[3,s(10,72,.55,-4)],land:[2,s(11,59,.52)],down:[3,s(12,39,.53)],
  getup:[5,s(13,61,.53)],caught:[3,s(14,74,.53,-4)],
  grab:[3,attacks.grab[1]],throw:[3,attacks.forwardThrow[1]]
 };
 const ledge=[3,s(15,82,.68,82,true)];
 const modes={
  Turn:[2,states.walk[1]],RunTurn:[3,states.run[1]],RunBrake:[3,states.crouch[1]],
  JumpSquat:[2,states.crouch[1]],ShieldDrop:[2,states.guard[1]],Pummel:attacks.pummel,
  NeutralAirDodge:[3,states.dodge[1]],DirectionalAirDodge:[3,states.dodge[1]],
  FastFall:[3,states.fall[1]],Helpless:[3,states.fall[1]],LedgeCatch:ledge,LedgeHang:ledge,
  LedgeGetup:[4,s(16,71,.52)],LedgeRoll:[5,states.dodge[1]],
  LedgeJump:[3,states.jump[1]],LedgeDrop:[3,states.fall[1]],LedgeTrump:[3,states.fly[1]],
  HardLanding:[3,states.land[1]],AerialLanding:[3,states.land[1]],SpecialLanding:[3,states.land[1]]
 };
 const variant=(index,height,root,bottom)=>cell('variants',index,height,root,bottom);
 const fangDrive=variant(1,65,.52),rushDrive=variant(2,55,.52),rushBrake=variant(3,69,.52);
 const highJump=variant(4,102,.51,-4),plunge=variant(5,100,.51,-3);
 const counterGuard=variant(7,84,.53),counterTurn=variant(8,66,.52),counterThrust=variant(9,76,.52);

 function sample(f){
  const a=f.attack;
  if(a){
   const tick=f.timer;
   if(a.activeFrames.some(w=>tick===w.start||tick===w.end))return;
   if(a.type==='dragon'&&tick===13)return fangDrive;
   if(a.type==='dash'){
    if(tick===12||tick===17)return rushDrive;
    if(tick===25)return rushBrake;
   }
   if(a.type==='rise'&&tick===8)return highJump;
   if(a.type==='dair'&&[11,16,22,29].includes(tick))return plunge;
   if(a.type==='gale'&&(tick===12||tick===23))return counterGuard;
   if(a.type==='counter'){
    if(tick===3)return counterTurn;
    if(tick===5)return counterThrust;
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
 const film=(index,height,root,bottom)=>cell('cinematic',index,height,root,bottom);
 const cinematic=[
  [30,34,film(1,70,.53,5)],[40,44,film(2,76,.51,5)],[55,58,film(3,87,.51,8)],
  [74,78,film(4,89,.52,9)],[90,94,film(5,104,.52,10)],[113,119,film(9,91,.53,10)],
  [141,147,film(6,108,.51,42)],[189,194,film(7,117,.52,47)],[212,220,film(8,106,.52,9)]
 ];
 function limit(time){
  return cinematic.find(([from,to])=>time>=from&&time<to)?.[2];
 }
 MotionPreview.register('dragoon',{},{drawings,sample});
 return{limit};
})();
