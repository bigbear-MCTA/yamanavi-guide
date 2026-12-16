import {end,clamp} from './core.js'
import {locate,candidates} from './match.js'
export function draw(a,marks,d,selection,onPick){
 for(const profile of [false,true]){
  const el=document.querySelector(profile?'#profile':'#map')
  if(!el)continue
  const w=el.clientWidth||320,h=profile?210:235
  el.width=w*2;el.height=h*2
  const ctx=el.getContext('2d');ctx.scale(2,2)
  const k=Math.cos(a[0].lat*Math.PI/180)
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
  const xy=p=>profile?[p.d,p.z]:[p.lon*k,p.lat]
  for(const p of a){const [x,y]=xy(p);l=Math.min(l,x);r=Math.max(r,x);if(y!=null){b=Math.min(b,y);t=Math.max(t,y)}}
  const unknown=!isFinite(t)
  if(unknown){b=0;t=6}
  if(profile&&t-b<6){t+=3;b-=3}
  const left=profile?49:18,right=profile?25:18,top=24,bottom=profile?42:20
  const W=w-left-right,H=h-top-bottom
  const sx=W/(r-l||1),sy=H/(t-b||1),scale=Math.min(l===r?Infinity:sx,b===t?Infinity:sy)
  const cx=left+W/2,cy=top+H/2
  function pos(p){
   const [x,y]=xy(p)
   return [cx+(x-(l+r)/2)*(profile?sx:scale),cy-(y-(t+b)/2)*(profile?sy:scale)]
  }
  ctx.font='12px system-ui';ctx.fillStyle='#23483f'
  if(profile){
   ctx.strokeStyle='#cfddd3';ctx.lineWidth=1
   for(let i=0;i<=4;i++){
    const y=top+H*i/4,x=left+W*i/4
    ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(left+W,y);ctx.moveTo(x,top);ctx.lineTo(x,top+H);ctx.stroke()
    ctx.textAlign='right';if(!unknown)ctx.fillText(Math.round(t-(t-b)*i/4),left-7,y+4)
    ctx.textAlign='center';ctx.fillText((end(a)*i/4000).toFixed(end(a)<500?2:1),x,top+H+17)
   }
   if(unknown)ctx.fillText('標高不明 ・ 横軸で距離を選択',cx,cy);else ctx.fillText('標高 m',25,13);ctx.fillText('距離 km',cx,h-5)
   ctx.fillText('出発',left,h-5);ctx.fillText('終点',left+W,h-5)
  }else ctx.fillText('北 ↑',8,17)
  ctx.strokeStyle='#147556';ctx.lineWidth=3;ctx.beginPath()
  let gap=true
  for(const p of a){if(profile&&p.z==null){gap=true;continue}
   ctx[gap?'moveTo':'lineTo'](...pos(p));gap=false}
  ctx.stroke()
  function dot(m,color,size,shape){
   const p={...locate(a,m),d:m}
   const [x,y]=pos(p),yy=profile&&p.z==null?top+H:y
   ctx.beginPath()
   if(shape==='box')ctx.rect(x-size,yy-size,size*2,size*2)
   else ctx.arc(x,yy,size,0,Math.PI*2)
   ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=1.5;ctx.stroke()
  }
  for(const x of marks)dot(x.d,'#995309',4)
  dot(0,'#153630',5,'box');dot(end(a),'#153630',5,'box')
  if(d!=null)dot(d,'#d33823',7,'box')
  if(selection!=null){
   const [x]=pos({...locate(a,selection),d:selection})
   if(profile){ctx.fillStyle='#215fc9';ctx.fillRect(x-1,top,2,H)}
   dot(selection,'#215fc9',6)
  }
  if(!onPick)continue
  let down
  el.onpointerdown=e=>{down=[e.clientX,e.clientY]}
  el.onpointercancel=()=>{down=null}
  el.onpointerup=e=>{
   if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>9)return
   down=null
   const rect=el.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top
   if(profile)return onPick([clamp((x-left)/sx,0,end(a))])
   const p={lon:((x-cx)/scale+(l+r)/2)/k,lat:(cy-y)/scale+(t+b)/2,acc:Math.min(80,8*111195/scale)}
   const hits=candidates(a,p).filter(c=>c.err*scale/111195<26).map(c=>c.d).sort((a,b)=>a-b)
   onPick(hits)
  }
 }
}
