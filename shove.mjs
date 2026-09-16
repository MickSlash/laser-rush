export const SHOVE_COOLDOWN = 7;
export const SHOVE_DURATION = .42;
export const SHOVE_REACH = 76;
const canFight = p => !p.spectator && !p.eliminated && !p.dead && p.finish === null;
// Called by the shared player simulation, including prediction and command replay.
export function tickShove(p,dt) {
  p.shoveCooldown=Math.max(0,(p.shoveCooldown||0)-dt);
  p.shoveTime=Math.max(0,(p.shoveTime||0)-dt);
  p.pushShield=Math.max(0,(p.pushShield||0)-dt);
  p.hitFlash=Math.max(0,(p.hitFlash||0)-dt);
  p.knockLock=Math.max(0,(p.knockLock||0)-dt);
  p.knockX=(p.knockX||0)*Math.exp(-4.5*dt);
  if(Math.abs(p.knockX)<1)p.knockX=0;
  const pressed=!!p.input.shove;
  if(canFight(p)&&pressed&&!p.shoveHeld&&p.shoveCooldown<=0&&p.knockLock<=0){
    p.shoveTime=SHOVE_DURATION;p.shoveCooldown=SHOVE_COOLDOWN;p.shoveFacing=p.input.right?1:p.input.left?-1:p.facing;
    p.shoveResolved=false;
  }
  p.shoveHeld=pressed;
}
export function shoveTarget(attacker,players) {
  const facing=attacker.shoveFacing||attacker.facing;
  return players.filter(p=>p.id!==attacker.id&&canFight(p)&&!(p.pushShield>0))
    .map(p=>({p,distance:(p.x+p.w/2-attacker.x-attacker.w/2)*facing}))
    .filter(({p,distance})=>distance>0&&distance<SHOVE_REACH+attacker.w/2+p.w/2&&p.y+p.h>attacker.y+4&&p.y<attacker.y+attacker.h-2)
    .sort((a,b)=>a.distance-b.distance||a.p.id.localeCompare(b.p.id))[0]?.p;
}
// All attacks are collected before applying impulses: simultaneous hits are order independent.
// Clients predict their own animation only. They cannot choose a victim or an impulse.
export function resolveShoves(players) {
  const impacts=[];
  for(const p of players){
    if(!canFight(p)||p.shoveResolved||!(p.shoveTime>0&&p.shoveTime<=.21))continue;
    p.shoveResolved=true;
    const victim=shoveTarget(p,players);
    if(victim)impacts.push({p,victim,distance:Math.abs(p.x-victim.x)});
  }
  const hit=new Set();
  impacts.sort((a,b)=>a.distance-b.distance||a.p.id.localeCompare(b.p.id));
  for(const {p,victim} of impacts){
    if(hit.has(victim.id))continue;hit.add(victim.id);
    victim.knockX=(p.shoveFacing||p.facing)*620;victim.knockLock=.18;
    victim.vy=Math.min(victim.vy,-220);victim.ground=false;victim.coyote=0;
    victim.dashTime=0;victim.pushShield=.9;victim.hitFlash=.3;
    victim.shovedBy=p.id;victim.shoveHits=(victim.shoveHits||0)+1;
    p.shoveLanded=(p.shoveLanded||0)+1;
  }
}
export function botShove(p,players,time){
  if(!canFight(p)||p.shoveCooldown>0||p.x<430)return false;
  // Brief opportunities, offset by personality; bots never spam or target protected respawns.
  const window=p.difficulty==='hard'?.7:p.difficulty==='easy'?.18:.4;
  if((time+(p.botIndex||0)*.71)%2.5>window)return false;
  return !!shoveTarget({...p,shoveFacing:p.facing},players);
}
