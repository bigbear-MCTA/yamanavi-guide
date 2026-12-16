import {distance,clamp,end} from './core.js'
export function candidates(a,p){
 const k=Math.cos(p.lat*Math.PI/180),all=[]
 for(let i=1;i<a.length;i++){
  const u=a[i-1],v=a[i],x=(v.lon-u.lon)*k,y=v.lat-u.lat
  const f=clamp((((p.lon-u.lon)*k*x+(p.lat-u.lat)*y)/(x*x+y*y||1)),0,1)
  const err=distance(p,{lat:u.lat+y*f,lon:u.lon+(v.lon-u.lon)*f})
  all.push({f,d:u.d+(v.d-u.d)*f,err})
 }
 const best=all.reduce((b,c)=>Math.min(b,c.err),Infinity)
 return all.filter((c,i)=>c.err<=best+Math.max(10,p.acc||0)&&(c.f>0&&c.f<1||c.err<=(all[i-1]?.err??Infinity)&&c.err<=(all[i+1]?.err??Infinity)))
 .sort((a,b)=>a.err-b.err).reduce((r,c)=>{if(r.length<30&&r.every(x=>Math.abs(x.d-c.d)>30))r.push(c);return r},[])
}
export function marks(a,w){
 return w.flatMap((p,i)=>candidates(a,p).filter(x=>x.err<=60&&x.d>1&&x.d<end(a)-1).map(x=>({d:x.d,name:p.name||'地点'+(i+1),rest:0})))
}
export function peaks(a){
 return a.filter((p,i)=>p.z!=null&&a[i-1]?.z!=null&&a[i+1]?.z!=null&&p.z>a[i-1].z&&p.z>=a[i+1].z).map(p=>p.d)
}
export function locate(a,d){
 const i=Math.max(1,a.findIndex(x=>x.d>=d)),u=a[i-1],v=a[i],f=clamp((d-u.d)/(v.d-u.d||1),0,1)
 return Object.fromEntries(['lat','lon','z'].map(k=>[k,u[k]==null||v[k]==null?null:u[k]+(v[k]-u[k])*f]))
}

