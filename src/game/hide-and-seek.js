import {coreX,coreZ,levels} from '../routes/stairway.js'

export function createHideAndSeek({T,scene,westShift,resolve,height,onState=()=>{}}){
 const marker=new T.Mesh(
  new T.SphereGeometry(.48,18,14),
  new T.MeshBasicMaterial({color:0xff526b,transparent:true,opacity:.92})
 )
 marker.visible=false
 scene.add(marker)
 let phase='ready',seconds=90,ghostDeck=0,ghostActive=null,gx=0,gz=0,lastReport='',ghostCoreStair=false,westRoute=null
 const stairSide=1.65,stairEntrySide=2.5
 const onCoreStair=(x,z)=>Math.abs(x-coreX)<4.2&&z<coreZ+.7&&z>coreZ-5.2
 const supportedDeck=deck=>deck===4||levels.includes(deck)

 function sameState(player){
  return ghostDeck===player.deck&&ghostActive===player.active
 }

 function canRoute(player){
  if(sameState(player))return true
  if(!supportedDeck(ghostDeck)||!supportedDeck(player.deck))return false
  if(ghostActive!==null&&!ghostCoreStair)return false
  if(player.active!==null&&!onCoreStair(player.x,player.z))return false
  return true
 }

 function westRouteGoal(){
  if(!westRoute)return null
  while(westRoute.index<westRoute.points.length&&
    Math.hypot(gx-westRoute.points[westRoute.index].x,gz-westRoute.points[westRoute.index].z)<.35)westRoute.index++
  if(westRoute.index>=westRoute.points.length){westRoute=null;return null}
  return westRoute.points[westRoute.index]
 }

 function westTarget(player){
  if(ghostActive!==null||player.active!==null||ghostDeck===player.deck||
    gx>=westShift-40||player.x>=westShift-40){westRoute=null;return null}
  if((ghostDeck===0&&player.deck===1)||(ghostDeck===1&&player.deck===0)){
   return {x:-58.15,z:player.deck>ghostDeck?41.28:41.36}
  }
  if(!((ghostDeck===1&&player.deck===2)||(ghostDeck===2&&player.deck===1))){westRoute=null;return null}
  if(!westRoute||westRoute.targetDeck!==player.deck){
   const stairs=[{lower:30,upper:28,center:29},{lower:44.52,upper:42.52,center:43.52}]
   stairs.sort((a,b)=>Math.abs(gz-a.center)+Math.abs(player.z-a.center)-Math.abs(gz-b.center)-Math.abs(player.z-b.center))
   const {lower,upper}=stairs[0]
   const forward=[[-56,33.26],[-58,33.26],[-58,lower],[-63,lower],[-63,upper],[-58,upper],[-58,33.26],[-56,33.26]]
   const points=(player.deck>ghostDeck?forward:[...forward].reverse()).map(([x,z])=>({x:westShift+x,z}))
   westRoute={targetDeck:player.deck,points,index:0}
  }
  return westRouteGoal()
 }

 const openStairs=[
  {x:6.67,z:-41.2,decks:[[1,2],[2,3]]},
  {x:40.2,z:32.28,decks:[[0,1],[1,2],[2,3],[3,4]]}
 ]

 function openStairTarget(player){
  if(ghostActive!==null||player.active!==null||ghostDeck===player.deck)return null
  const coreCost=Math.hypot(gx-coreX,gz-coreZ)+Math.hypot(player.x-coreX,player.z-coreZ)
  let best=null,bestCost=Infinity
  for(const stair of openStairs){
   if(!stair.decks.some(([a,b])=>(ghostDeck===a&&player.deck===b)||(ghostDeck===b&&player.deck===a)))continue
   const cost=Math.hypot(gx-stair.x,gz-stair.z)+Math.hypot(player.x-stair.x,player.z-stair.z)
   if(cost+4>=coreCost||cost>=bestCost)continue
   bestCost=cost
   best={x:stair.x,z:player.deck>ghostDeck?stair.z+.05:stair.z-.05}
  }
  return best
 }

 function target(player){
  if(westRoute&&player.deck===westRoute.targetDeck&&player.active===null){
   const routeGoal=westRouteGoal()
   if(routeGoal)return routeGoal
  }else westRoute=null
  if(sameState(player))return {x:player.x,z:player.z}
  if(!canRoute(player))return null
  const west=westTarget(player)
  if(west)return west
  const openStair=openStairTarget(player)
  if(openStair)return openStair
  if(ghostActive!==null){
   const side=player.deck>ghostDeck?-1:player.deck<ghostDeck?1:ghostActive===ghostDeck?1:-1
   const x=coreX+side*stairSide
   const crossed=gz<coreZ-2.9&&(gx-coreX)*side>.5
   return crossed?{x,z:coreZ+.14}:{x,z:coreZ-3.45}
  }
  if(player.active!==null){
   const side=player.active===player.deck?1:-1
   return {x:coreX+side*stairEntrySide,z:coreZ-.05}
  }
  if(ghostDeck!==player.deck){
   const side=player.deck>ghostDeck?1:-1
   return {x:coreX+side*stairEntrySide,z:coreZ-.05}
  }
  return {x:player.x,z:player.z}
 }

 function report(player){
  const same=sameState(player),reachable=canRoute(player)
  const whole=Math.ceil(seconds)
  const message=phase==='ready'?'先按開始。你是逃跑者，紅色球是追捕者。':
   phase==='caught'?'被抓到了，按「重新開始」再玩一次。':
   phase==='escaped'?'時間到，成功躲過追捕。按「重新開始」再玩一次。':
   same?'逃跑！紅色球正在追你。':
   reachable?'紅球正沿樓梯接近。':'這層或樓梯尚未接入追捕路線。'
  const key=[phase,whole,message].join('|')
  if(key!==lastReport){lastReport=key;onState({phase,seconds:whole,message})}
 }

 function start(player){
  phase='running';seconds=90;ghostCoreStair=false;westRoute=null
  const offsets=[[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707]]
  let placed=false
  for(const [dx,dz] of offsets){
   const distance=5.5
   const tx=player.x+dx*distance,tz=player.z+dz*distance
   const next=resolve(player.deck,player.active,player.x,player.z,tx,tz)
   if(next){
    gx=tx;gz=tz;ghostDeck=next.deck;ghostActive=next.active
    ghostCoreStair=next.active!==null&&onCoreStair(tx,tz)
    placed=true;break
   }
  }
  if(!placed){gx=player.x+4;gz=player.z;ghostDeck=player.deck;ghostActive=player.active;ghostCoreStair=ghostActive!==null&&onCoreStair(gx,gz)}
  marker.visible=true
  report(player)
 }

 function update(dt,player){
  if(phase!=='running')return
  seconds=Math.max(0,seconds-dt)
  const px=player.x-gx,pz=player.z-gz,distance=Math.hypot(px,pz)
  const same=sameState(player),goal=target(player)
  if(same&&distance<1.45){phase='caught';report(player);return}
  if(goal){
   const dx=goal.x-gx,dz=goal.z-gz,distanceToGoal=Math.hypot(dx,dz)
   if(distanceToGoal>.001){
    const angle=Math.atan2(dz,dx),step=Math.min(distanceToGoal,2.7*dt)
    let best=null,bestScore=Infinity
    for(const turn of [0,.48,-.48,.95,-.95,1.55,-1.55,Math.PI]){
     const tx=gx+Math.cos(angle+turn)*step,tz=gz+Math.sin(angle+turn)*step
     const next=resolve(ghostDeck,ghostActive,gx,gz,tx,tz)
     if(!next)continue
     const remaining=Math.hypot(goal.x-tx,goal.z-tz)
     if(remaining<bestScore){bestScore=remaining;best={x:tx,z:tz,...next}}
    }
    if(best){
     const wasCore=ghostCoreStair
     gx=best.x;gz=best.z;ghostDeck=best.deck;ghostActive=best.active
     ghostCoreStair=ghostActive===null?false:wasCore||onCoreStair(gx,gz)
    }
   }
  }
  if(seconds<=0)phase='escaped'
  marker.position.set(gx,height(ghostDeck,ghostActive,gx,gz)+1.12,gz)
  report(player)
 }

 return {start,update,marker,running:()=>phase==='running'}
}
