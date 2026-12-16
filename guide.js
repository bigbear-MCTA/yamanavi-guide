import {metrics,end} from './core.js'
import {forecast} from './model.js'
export function duration(min){
 const n=Math.max(0,Math.round(min))
 return (n>=60?Math.floor(n/60)+'時間':'')+(n%60||n===0?n%60+'分':'')
}
export function preview(a,p,m,standard){
 const session={fixes:[{d:0}]}
 const total=forecast(a,p,session,m,end(a))
 return {total,standard:Math.round(metrics(a,0,end(a),standard).min+total.rest)}
}
// ルート上で左右それぞれ上位峰に達するまでの最低鞍部を探す
export function summits(a,detail=false){
 const peaks=[]
 for(let i=1;i<a.length-1;i++){
  const h=a[i].z
  if(h==null||a[i-1].z==null||h<=a[i-1].z)continue
  let j=i
  while(a[j+1]?.z===h)j++
  if(a[j+1]?.z!=null&&a[j+1].z<h)peaks.push({i,h,d:(a[i].d+a[j].d)/2})
  i=j
 }
 if(detail)return peaks.map(x=>x.d)
 function drop(i,step){
  const h=a[i].z
  let low=h
  for(let j=i+step;a[j]?.z!=null&&a[j].z<=h;j+=step){
   low=Math.min(low,a[j].z)
   if(h-low>=50)break
  }
  return h-low
 }
 const top=a.reduce((v,x)=>Math.max(v,x.z??-Infinity),-Infinity)
 const keep=[]
 for(const x of peaks.sort((x,y)=>y.h-x.h)){
  if(keep.some(d=>Math.abs(x.d-d)<500))continue
  if((!keep.length&&x.h===top)||Math.min(drop(x.i,1),drop(x.i,-1))>=50)keep.push(x.d)
 }
 return keep.sort((a,b)=>a-b)
}
export function totals(log){
 return log.bins.reduce((s,x)=>({n:s.n+x.n,m:s.m+x.m}),{n:0,m:0})
}
export function localDate(t){
 const d=new Date(t)
 return new Date(t-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
