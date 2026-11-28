'use strict';

const TerraMotionPreview=(()=>{
 const drawings=[];
 const forms=['normal','trance'];
 function frameFor(form,sheet,index,height,root=.5,bottom=-1,ledge=false){
  const group=form+'-'+sheet;
  const rect=TerraMotionPreviewArt[group][index-1];
  const width=height*rect[2]/rect[3];
  const drawing={src:'characters/terra/assets/motion-preview-'+group+'.webp',rect,width,left:-width*root,bottom,ledge};
  drawings.push(drawing);
  return drawing;
 }
 const profiles=forms.map(form=>{
  const g=(index,height,root)=>frameFor(form,'ground',index,height,root);
  const a=(index,height,root)=>frameFor(form,'airborne',index,height,root);
  const s=(index,height,root,bottom,ledge)=>frameFor(form,'state',index,height,root,bottom,ledge);
  const attacks={
   jab:[3,g(1,92,.49)],jab2:[2,g(2,94,.51)],jab3:[3,g(3,90,.47)],
   heavy:[3,g(4,96,.52)],up:[2,g(5,104,.51)],low:[2,g(6,76,.52)],
   dashAttack:[3,g(7,83,.52)],smash:[7,g(8,92,.51)],upsmash:[6,g(9,111,.54)],downsmash:[7,g(10,87,.52)],
   dragon:[7,g(11,93,.49)],dash:[8,g(12,91,.49)],rise:[5,g(13,105,.52)],
   gale:[8,g(14,91,.52)],airDrop:[8,g(15,86,.51)],
   air:[2,a(1,93,.51)],fair:[3,a(2,90,.52)],bair:[3,a(3,98,.55)],
   uair:[2,a(4,112,.53)],dair:[4,a(5,122,.52)],
   grab:[2,a(6,89,.49)],pummel:[3,a(7,90,.5)],forwardThrow:[3,a(8,94,.49)],
   backThrow:[3,a(9,94,.55)],upThrow:[3,a(10,108,.52)],downThrow:[3,a(11,83,.51)],
   ledge:[2,a(12,84,.51)],getupAttack:[2,a(13,86,.51)],limitBreak:[5,a(14,99,.52)]
  };
  const states={
   walk:[5,s(1,94,.52),24],run:[3,s(2,91,.53),12],crouch:[3,s(3,78,.51)],
   jump:[3,s(4,93,.51,-4)],double:[3,s(5,95,.52,-4)],fall:[4,s(6,98,.53,-3)],
   guard:[3,s(7,92,.51)],dodge:[4,s(8,76,.51)],hit:[2,s(9,94,.55)],
   fly:[3,s(10,89,.55,-4)],land:[2,s(11,83,.53)],down:[3,s(12,61,.53)],
   getup:[5,s(13,79,.52)],caught:[3,s(14,95,.53,-4)],
   grab:[3,attacks.grab[1]],throw:[3,attacks.forwardThrow[1]]
  };
  // Align each form's raised hand with the ledge.
  const ledge=[3,s(15,104,form==='normal'?.63:.73,103,true)];
  const modes={
   Turn:[2,states.walk[1]],RunTurn:[3,states.run[1]],RunBrake:[3,states.crouch[1]],
   JumpSquat:[2,states.crouch[1]],ShieldDrop:[2,states.guard[1]],Pummel:attacks.pummel,
   NeutralAirDodge:[3,states.dodge[1]],DirectionalAirDodge:[3,states.dodge[1]],
   FastFall:[3,states.fall[1]],Helpless:[3,states.fall[1]],LedgeCatch:ledge,LedgeHang:ledge,
   LedgeGetup:[4,s(16,86,.52)],LedgeRoll:[5,states.dodge[1]],
   LedgeJump:[3,states.jump[1]],LedgeDrop:[3,states.fall[1]],LedgeTrump:[3,states.fly[1]],
   HardLanding:[3,states.land[1]],AerialLanding:[3,states.land[1]],SpecialLanding:[3,states.land[1]]
  };
  const cinematic=[g(16,99,.51),attacks.limitBreak[1],a(15,112,.53),a(16,98,.49)];
  return{attacks,states,modes,cinematic};
 });
 function sample(f){
  const transformed=terraTrans(f),profile=profiles[Number(transformed)];
  const a=f.attack;
  if(a){
   if(!transformed&&a.type==='smash')return;
   const track=profile.attacks[a.type];
   if(!track)return;
   const [tick,drawing]=track;
   if(f.timer===tick&&!a.activeFrames.some(window=>tick===window.start||tick===window.end))return drawing;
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
  [12,16,0],[36,40,1],[53,57,0],[72,76,2],[87,91,2],
  [98,101,1],[111,115,2],[132,136,0],[152,157,2],[173,178,1],[189,194,3]
 ];
 function limit(time,transformed){
  const range=cinematicRanges.find(([from,to])=>time>=from&&time<to);
  return range&&profiles[Number(transformed)].cinematic[range[2]];
 }

 // Keep the established three-frame normal-form bridge into the palm thrust.
 MotionPreview.register('terra',{
  smash:{
   label:'横スマッシュ',
   matches:f=>f.grounded&&f.attack.startupFrames===23&&BattleSize.imagePose(f,pose(f))===0,
   frames:{
    6:{src:'characters/terra/assets/motion-preview-smash-02.webp',left:-42,width:69,bottom:-1},
    7:{src:'characters/terra/assets/motion-preview-smash-03.webp',left:-49,width:92,bottom:-1},
    8:{src:'characters/terra/assets/motion-preview-smash-04.webp',left:-56,width:102,bottom:-1}
   }
  }
 },{drawings,sample});
 return{limit};
})();
