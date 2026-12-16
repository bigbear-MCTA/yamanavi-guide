import {defaults,route,distance,grade,check,clamp,metrics} from './core.js'
const empty=()=>defaults.map(()=>({m:0,sec:0,n:0}))
export async function learn(track,mode){
 const a=route(track.pts),bins=empty()
 let high=-Infinity,base=null,day
 for(const p of a){
  if(p.t==null||p.z==null||p.t<=high){base=null;continue}
  high=p.t
  if(!base){base=p;continue}
  const sec=(p.t-base.t)/1000,m=distance(base,p),speed=m*3.6/sec
  if(sec>120||speed>10||Math.abs(p.z-base.z)>sec*2+5||sec>=30&&speed<.4){base=p;continue}
  if(m<12)continue
  const g=(p.z-base.z)*100/m
  if(Math.abs(g)<=100&&speed>=.4){
   day??=base.t
   const b=bins[grade(g)]
   b.m+=m;b.sec+=sec;b.n++
  }
  base=p
 }
 check(day,'学習できる時刻・標高付き歩行区間がありません')
 const bytes=new TextEncoder().encode(JSON.stringify(a.map(p=>[p.lat,p.lon,p.t])))
 const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
 return {id,mode,name:track.name,day,bins}
}
export function model(s,mode){
 const logs=s.logs.filter(l=>l.mode===mode),bins=empty()
 for(const l of logs)l.bins.forEach((v,i)=>{for(const k of ['m','sec','n'])bins[i][k]+=v[k]})
 const speeds=bins.map(({m,sec,n},i)=>{
  const v=s.speeds[i]
  return n<3||m<100?v:(m+1000)/(sec/3.6+1000/v)
 })
 return {bins,speeds,count:new Set(logs.map(l=>new Date(l.day).toDateString())).size,total:bins.reduce((t,b)=>t+b.m,0)}
}
export function correction(a,fixes,speeds){
 let m=0,sec=0,expected=0
 for(let i=fixes.length-1;i>=1;i--){
  const x=fixes[i-1],y=fixes[i],d=y.d-x.d,t=(y.t-x.t-y.rest+x.rest)/1000
  if(x.manual||y.manual||x.gps.acc>30||y.gps.acc>30||d<0||t<=0||t>7200||d>t*3)break
  const r=metrics(a,x.d,y.d,speeds)
  if(r.missing)break
  m+=d;sec+=t;expected+=r.min*60
  if(m>=500&&sec>=600)break
 }
 const ratio=sec/expected
 return m>=500&&sec>=600&&ratio>=.55&&ratio<=1.7?clamp(1+(ratio-1)*.5,.8,1.2):1
}
export function forecast(a,p,s,model,target){
 const f=s.fixes.at(-1),r=metrics(a,f.d,target,model.speeds)
 const personal=r.bins.some((m,i)=>m>0&&model.bins[i].n>=3&&model.bins[i].m>=100)
 const factor=r.missing?1:correction(a,s.fixes,model.speeds)
 const rest=p.marks.filter(x=>x.d>f.d&&x.d<target).reduce((m,x)=>m+x.rest,0)+(target===a.at(-1).d&&target>f.d?p.rest:0)
 return {...r,min:Math.round(r.min*factor+rest),rest,source:(personal?'個人ペース':'標準ペース')+(factor!==1?'＋当日補正':'')+'による予測'}
}

