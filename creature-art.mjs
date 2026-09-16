import { CREATURES, CREATURE_KEYS } from './bestiary.mjs';
const images={};
export function preloadCreatures(types){for(const k of types){if(CREATURES[k]&&!images[k]){const i=new Image();i.src='/assets/'+k+'.png';images[k]=i;}}}
// Rectangles partition each drawing; pivots belong to its anatomy, not to a generic sprite.
function part(c,img,b,dx=0,dy=0,angle=0,sx=1,sy=1,pivot=[.5,.5],crop=[0,0,1,1]){
  const [x,y,w,h]=b,[cx,cy,cw,ch]=crop;
  c.save();c.translate(x+w*pivot[0]+dx,y+h*pivot[1]+dy);c.rotate(angle);c.scale(sx,sy);
  c.drawImage(img,(cx+x*cw)*img.width,(cy+y*ch)*img.height,w*cw*img.width,h*ch*img.height,-w*pivot[0],-h*pivot[1],w,h);c.restore();
}
export function drawCreature(c,h,a,t){
  const d=CREATURES[h.type];if(!d)return false;preloadCreatures([h.type]);const img=images[h.type];
  const move=['patrol','chase'].includes(a.mode), charge=a.mode==='windup', strike=a.mode==='attack';
  const s=Math.sin(t*(a.mode==='chase'?13:5)+(h.phase||0)), pulse=(1+Math.sin(t*15))*.5;
  const power=charge?Math.max(0,Math.min(1,1-(a.until-t)/d.windup)):strike?1:0;
  const facing=a.facing||-1, x=a.x+h.w/2, floor=a.y+h.h;
  c.save();
  c.fillStyle='#0b111850';c.beginPath();c.ellipse(x,h.y+h.h+3,26,4,0,0,Math.PI*2);c.fill();
  if(charge){
    c.strokeStyle=d.color;c.lineWidth=2;c.setLineDash([4,5]);
    c.beginPath();c.moveTo(x,a.y+h.h*.45);
    if(d.reach)c.lineTo(x+facing*(h.w/2+d.reach+30),a.y+h.h*.45);
    else c.lineTo(x+Math.cos(Math.atan2(a.aimY-(a.y+h.h*.45),a.aimX-x))*95,a.y+h.h*.45+Math.sin(Math.atan2(a.aimY-(a.y+h.h*.45),a.aimX-x))*95);
    c.stroke();c.setLineDash([]);c.font='bold 18px sans-serif';c.textAlign='center';c.fillStyle=d.color;c.fillText('!',x,a.y-30);
    c.beginPath();c.arc(x,a.y-37,14,-Math.PI/2,-Math.PI/2+power*Math.PI*2);c.stroke();
  }
  if(strike&&d.reach){
    c.strokeStyle=d.color;c.lineWidth=4;c.beginPath();c.ellipse(x+facing*(h.w/2+d.reach*.6),a.y+h.h*.45,d.reach+5,17,0,-1.2,1.2);c.stroke();
  }
  const w=h.type==='crown'?94:82,height=h.type==='crown'?65:84;
  c.translate(x,floor);c.scale((['crown','turret'].includes(h.type)?facing:-facing)*w,height);c.translate(-.5,-1);
  if(!img.complete||!img.naturalWidth){c.fillStyle=d.color;c.fillRect(.25,.45,.5,.55);c.restore();return true;}
  const p=(b,dx=0,dy=0,angle=0,sx=1,sy=1,pivot=[.5,.5])=>part(c,img,b,dx,dy,angle,sx,sy,pivot,h.type==='crown'?[.025,.2,.94,.59]:[0,0,1,1]);
  switch(h.type){
    case 'crown':
      p([0,0,.46,1],strike?-.1:0,0,s*.035,strike?1.3:1,1+s*.04,[1,.5]);p([.46,0,.54,1],0,0,charge?-.08:0);break;
    case 'ghost':
      p([.72,0,.28,1],s*.025,0,s*.07,1,1,[0,.5]);p([0,0,.72,.6]);p([0,.6,.72,.4],s*.025,power*.045,s*.04,1,1,[.6,0]);break;
    case 'shark':
      p([0,0,1,.36],0,charge?-.02:0,strike?-.08:0,1,1,[.65,.9]);p([0,.36,1,.2],0,power*.035,power*.08,1,1,[.75,0]);
      p([0,.56,1,.24],0,0,charge?.035:0);p([0,.8,.5,.2],0,move?s*.025:0,move?s*.1:0,1,1,[.7,0]);p([.5,.8,.5,.2],0,move?-s*.025:0,move?-s*.1:0,1,1,[.3,0]);break;
    case 'ember':
      p([0,0,1,.2],0,-power*.025,s*.06,1,1+pulse*.12,[.5,1]);p([0,.2,1,.34],s*.018,0,s*.055);p([0,.54,1,.25]);p([0,.79,1,.21],0,power*.08,0,1,1+pulse*.15,[.5,0]);break;
    case 'battery':
      p([0,0,.34,.62],0,0,s*.18,1-.15*pulse,1,[1,.55]);p([.66,0,.34,.62],0,0,-s*.18,1-.15*pulse,1,[0,.55]);p([.34,0,.32,.62],0,0,0,1+power*.04,1);p([0,.62,1,.38],0,s*.018,-s*.025);break;
    case 'cannon':
      p([.35,0,.65,1]);p([0,0,.35,1],strike?-.36:power*.045,0,0,strike?1.5:1,1,[1,.5]);break;
    case 'mech':
      p([0,0,.35,.72],strike?.04:0,0,-power*.13,1,1,[1,.4]);p([.7,0,.3,.72],0,s*.008,s*.03,1,1,[0,.4]);p([.35,0,.35,.72]);p([0,.72,.5,.28],0,move?s*.015:0,s*.04,1,1,[.8,0]);p([.5,.72,.5,.28],0,move?-s*.015:0,-s*.04,1,1,[.2,0]);break;
    case 'octopus':
      p([0,0,1,.62],0,-power*.018,0,1+power*.035,1);p([0,.62,1,.2],0,0,0,1+power*.08,1-power*.07);for(let i=0;i<3;i++)p([i/3,.82,1/3,.18],0,Math.sin(t*8+i)*.025,Math.sin(t*8+i)*.13,1,1,[.5,0]);break;
    case 'fur':
      p([0,0,1,.44],charge?s*.012:0,-power*.025,0,1,1+power*.03);p([0,.44,1,.4],0,power*.035,0,1+power*.03,1);p([0,.84,.5,.16],0,s*.04,s*.1);p([.5,.84,.5,.16],0,-s*.04,-s*.1);break;
    case 'stilts':
      p([0,0,1,.66],0,Math.abs(s)*-.018,s*.02);p([0,.66,.5,.34],strike?-.12:0,-Math.max(0,s)*.045,strike?.25:s*.11,1,1,[.8,0]);p([.5,.66,.5,.34],0,-Math.max(0,-s)*.045,-s*.11,1,1,[.2,0]);break;
    case 'turret':
      p([0,.36,1,.64]);p([0,0,1,.36],strike?-.045*(1+pulse):0,0,charge?-.04:0,1,1,[.45,.9]);break;
    case 'fly':
      p([0,0,1,.2],0,-pulse*.015,s*.04);p([0,.2,.38,.38],strike?-.055:0,0,0,1+power*.13,1,[1,.5]);p([.38,.2,.62,.38]);for(let i=0;i<4;i++)p([i/4,.58,.25,.42],Math.sin(t*7+i)*.02,0,Math.sin(t*7+i)*.06,1,1,[.5,0]);break;
    case 'cyclops':
      p([0,0,.3,.85],0,-power*.08,strike?.2:-power*.4,1,1,[1,.5]);p([.3,0,.7,.85],0,strike?.03:0);p([0,.85,.5,.15],0,s*.014);p([.5,.85,.5,.15],0,-s*.014);break;
    case 'pirate':
      p([0,0,1,.5],0,charge?-.025:0,charge?-.025:0);p([0,.5,1,.38],strike?-.035:0,power*.04);p([0,.88,.5,.12],s*.015,0,s*.08);p([.5,.88,.5,.12],-s*.015,0,-s*.08);break;
    case 'eye':
      p([0,0,1,.62],0,0,s*.025,1-power*.055,1-power*.055);p([0,.62,1,.38],0,0,-s*.06,1,1,[.5,0]);
      c.strokeStyle=d.color;c.lineWidth=.018;c.globalAlpha=.3+power*.6;c.beginPath();c.arc(.5,.36,.12+power*.06,0,Math.PI*2);c.stroke();c.globalAlpha=1;break;
    case 'rift':
      p([0,0,.28,.29],s*.035,-s*.025,t*.25,1,1,[.5,.5]);p([.28,0,.72,.29]);p([0,.29,.77,.36],0,0,-power*.018);p([.77,.29,.23,.36],-s*.025,s*.03,-t*.3);p([0,.65,.21,.35],s*.03,s*.03,t*.2);p([.21,.65,.79,.35],0,power*.025,power*.025);break;
  }
  c.restore();return true;
}
