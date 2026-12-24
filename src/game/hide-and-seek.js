export function createHideAndSeek({T,scene,resolve,height,onState=()=>{}}){
 const marker=new T.Mesh(
  new T.SphereGeometry(.48,18,14),
  new T.MeshBasicMaterial({color:0xff526b,transparent:true,opacity:.92})
 )
 marker.visible=false
 scene.add(marker)
 let phase='ready',seconds=90,ghostDeck=0,ghostActive=null,gx=0,gz=0,lastReport=''

 function report(player){
  const sameFloor=ghostDeck===player.deck&&ghostActive===player.active
  const whole=Math.ceil(seconds)
  const message=phase==='ready'?'先按開始。你是逃跑者，紅色球是追捕者。':
   phase==='caught'?'被抓到了，按「重新開始」再玩一次。':
   phase==='escaped'?'時間到，成功躲過追捕。按「重新開始」再玩一次。':
   sameFloor?'逃跑！紅色球正在追你。':'你已換樓層；雛型追捕者暫留在原樓層。'
  const key=[phase,whole,message].join('|')
  if(key!==lastReport){lastReport=key;onState({phase,seconds:whole,message})}
 }

 function start(player){
  phase='running';seconds=90
  const offsets=[[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707]]
  let placed=false
  for(const [dx,dz] of offsets){
   const distance=5.5
   const tx=player.x+dx*distance,tz=player.z+dz*distance
   const next=resolve(player.deck,player.active,player.x,player.z,tx,tz)
   if(next){gx=tx;gz=tz;ghostDeck=next.deck;ghostActive=next.active;placed=true;break}
  }
  if(!placed){gx=player.x+4;gz=player.z;ghostDeck=player.deck;ghostActive=player.active}
  marker.visible=true
  report(player)
 }

 function update(dt,player){
  if(phase!=='running')return
  seconds=Math.max(0,seconds-dt)
  const dx=player.x-gx,dz=player.z-gz,distance=Math.hypot(dx,dz)
  const sameFloor=ghostDeck===player.deck&&ghostActive===player.active
  if(sameFloor&&distance<1.45){phase='caught';report(player);return}
  if(sameFloor&&distance>.001){
   const angle=Math.atan2(dz,dx),step=Math.min(distance,2.7*dt)
   let best=null,bestScore=Infinity
   for(const turn of [0,.48,-.48,.95,-.95,1.55,-1.55,Math.PI]){
    const tx=gx+Math.cos(angle+turn)*step,tz=gz+Math.sin(angle+turn)*step
    const next=resolve(ghostDeck,ghostActive,gx,gz,tx,tz)
    if(!next)continue
    const remaining=Math.hypot(player.x-tx,player.z-tz)
    const floorPenalty=next.deck===player.deck&&next.active===player.active?0:100
    const score=remaining+floorPenalty
    if(score<bestScore){bestScore=score;best={x:tx,z:tz,...next}}
   }
   if(best){gx=best.x;gz=best.z;ghostDeck=best.deck;ghostActive=best.active}
  }
  if(seconds<=0)phase='escaped'
  marker.position.set(gx,height(ghostDeck,ghostActive,gx,gz)+1.12,gz)
  report(player)
 }

 return {start,update,marker,running:()=>phase==='running'}
}
