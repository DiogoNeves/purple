import { revise } from './studio-model.js';

// This module is shipped as editable game source, just like a generated game.
export function starfall() {
  return {
    title: 'Starfall', engine: 'canvas', build: 1, id: crypto.randomUUID(),
    brief: 'Pilot a glider through a meteor shower. Collect golden stars and dodge the falling rocks.',
    controls: 'Drag or use ← → to fly. Catch gold stars and dodge red meteors. Survive the shower.',
    history: [], starter:true, nodes: decisions, release: {},
    modules: flight(decisions),
  };
}

const source = `
const saved = purpleRun.resume;
let wave = saved.wave || 1, shields = saved.shields || 3, score = saved.score || 0;
let x = 480, t = 0, next = 0, flash = 0, started = false, finished = false;
const drops = [], sparks = [];
const stars = Array.from({length: 150}, () => [Math.random()*W, Math.random()*H, Math.random()*2]);
const sky = ctx.createLinearGradient(0,0,0,H);
['#110e38','#392682','#9a51a4','#ff9c7e'].forEach((color,i)=>sky.addColorStop(i/3,color));
function disc(x,y,r,color) {
  ctx.fillStyle=color; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
}
function shape(points,color) {
  ctx.fillStyle=color; ctx.beginPath();
  for(const [px,py] of points) ctx.lineTo(px,py);
  ctx.closePath(); ctx.fill();
}
function label(text,x,y,size,color='#fff') {
  ctx.font='bold '+size+'px system-ui'; ctx.textAlign='center'; ctx.fillStyle=color; ctx.fillText(text,x,y);
}
function item(d) {
  ctx.save(); ctx.translate(d.x,d.y);
  ctx.shadowBlur=25; ctx.shadowColor=d.rock?'#ff584d':'#ffd64e';
  if(d.rock) {
    shape([[-19,0],[0,-70],[19,0]],'#ff856e');
    disc(0,0,21,'#ff564b'); disc(0,0,14,'#601e52');
  } else {
    ctx.rotate(t*2);
    shape(Array.from({length:10},(_,i)=>[Math.sin(i*Math.PI/5)*(i%2?10:24),Math.cos(i*Math.PI/5)*(i%2?10:24)]),'#ffe668');
    disc(0,0,6,'#fffbc5');
  }
  ctx.restore();
}
function frame(dt) {
  if(finished) {
    label('Flight over · '+score,480,260,48);
    label('Restart to fly again',480,314,26);
    return;
  }
  const dir = Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
  if(pointer.down || pointer.clicked || dir || pressed.has('Space')) started=true;
  if(started) {
    t+=dt; next-=dt; flash-=dt;
    x=Math.max(38,Math.min(W-38,pointer.down || pointer.clicked ? pointer.x : x+dir*dt*590));
    if(next<=0 && t<10) {
      drops.push({x:t<0.1?480:45+Math.random()*870,y:-30,rock:t>1 && Math.random()<.25+wave*.07});
      next=.68-wave*.09;
    }
    for(const d of drops) {
      d.y+=dt*(210+wave*65);
      if(Math.abs(x-d.x)<55 && Math.abs(d.y-492)<32) {
        if(d.rock) {shields--; flash=.2;} else score+=100;
        for(let i=0;i<15;i++) sparks.push({x:d.x,y:d.y,vx:Math.random()*340-170,vy:Math.random()*340-170,life:.4});
        d.y=700;
      }
    }
    while(drops[0]?.y>640) drops.shift();
    if(shields<=0 || (t>=12.5 && wave===3)) {
      finished=true; purpleRun.finish(score,shields>0); return;
    }
    if(t>=12.5) {
      wave++; t=0; next=0;
      purpleRun.save({wave,shields,score});
    }
  }
  ctx.fillStyle=sky; ctx.fillRect(0,0,W,H);
  for(const [a,b,r] of stars) disc(a,(b+t*r*14)%H,r,'#fff9dfbb');
  disc(758,161,94,'#ffd3bd19'); disc(758,161,79,'#ffd3bd25');
  disc(758,161,64,'#ffcfaa'); disc(738,148,56,'#533285');
  for(let j=0;j<3;j++) {
    const ridge=[[0,H]];
    for(let i=0;i<=24;i++) ridge.push([i*40,410+j*78+Math.sin(i*.72+j)*54+Math.sin(i*3+j)*19]);
    shape([...ridge,[W,H]],['#633c89','#35255e','#171636'][j]);
  }
  for(const d of drops) item(d);
  for(const p of sparks) {p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life>0)disc(p.x,p.y,p.life*10,'#fff4aa');}
  while(sparks[0]?.life<=0) sparks.shift();
  shape([[x-13,509],[x,546+6*Math.sin(36*t)],[x+13,509]],'#42ffed');
  shape([[x-45,513],[x,464],[x+45,513],[x,504]],'#fff4ed');
  shape([[x,464],[x+45,513],[x,504]],'#9b95fa');
  disc(x,493,9,'#493aab');
  if(flash>0){ctx.fillStyle='#ff464644';ctx.fillRect(0,0,W,H);}
  label('★  '+score,100,56,32,'#ffe989');
  label('WAVE  '+wave+' / 3',480,56,24);
  label('♥ '.repeat(shields),850,56,32,'#ffaaa8');
  if(!started) {
    item({x:245,y:182}); item({x:730,y:357,rock:true});item({x:355,y:392});
    label('STARFALL',480,266,76);
    label('Tap or press Space to launch',480,321,27,'#ffebce');
  }
}
`;

const options = (id,question,values,parent=null) => ({
  id,question,parent,answer:values[0][0],risk:'reversible',
  options:values.map(([name,tradeoff])=>({name,tradeoff})),
});
const decisions = [
  options('pace','How long is a flight?', [['Three waves','Survive a full meteor shower.'],['One wave','A quick round for passing the phone.']]),
  options('shield','How many hits can you take?', [['Three shields','Room for a mistake.'],['One shield','The first impact ends the flight.']], 'pace/Three waves'),
  options('reward','What is a star worth?', [['100 points','Every star counts equally.'],['Wave multiplier','Risk later waves for bigger rewards.']], 'pace/Three waves'),
];

export function editStarter(game,node,answer) {
  if (!game.starter || !decisions.some(d=>d.id===node.id && d.options.some(o=>o.name===answer))) return;
  const next = revise(game,{nodes:[],modules:[],edits:[],reply:answer},
    {type:'choose',id:node.id,answer,message:node.question});
  return {...next,starter:true,build:game.build+1,modules:flight(next.nodes)};
}

function flight(nodes) {
  const selected = id => nodes.find(n=>n.id===id)?.answer;
  const long = selected('pace')==='Three waves';
  const waves = long ? 3 : 1;
  const shields = long && selected('shield')==='One shield'?1:3;
  const scale = long && selected('reward')==='Wave multiplier';
  return [{id:'flight',code:source.replace('saved.wave || 1','Math.min(saved.wave || 1,'+waves+')')
    .replace('saved.shields || 3','Math.min(saved.shields || '+shields+','+shields+')')
    .replace('wave===3','wave==='+waves).replace(' / 3',' / '+waves)
    .replace('score+=100',scale?'score+=100*wave':'score+=100')}];
}
