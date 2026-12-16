export const modes=['一般登山','冬山','岩稜帯'], edges=[-20,-10,-3,3,10,20], defaults=[2,3,3.6,4,3,2,1.3]
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const grade=g=>edges.filter(e=>g>=e).length
const rad=Math.PI/180
export function distance(a,b){
 const h=Math.sin((a.lat-b.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2
 return 12742000*Math.asin(Math.sqrt(Math.min(1,h)))
}
export function check(ok,msg='データ形式が不正です'){if(!ok)throw Error(msg)}
export function coords(p){return Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180}
export function parse(xml){
 check(xml.trim()&&!/<!DOCTYPE/i.test(xml),'空または未対応のXMLです')
 const doc=new DOMParser().parseFromString(xml,'application/xml'), root=doc.documentElement
 check(root.localName==='gpx'&&!doc.querySelector('parsererror')&&['1.0','1.1'].includes(root.getAttribute('version')),'GPX 1.0 / 1.1 を確認してください')
 const kids=(n,k)=>Array.from(n.children).filter(c=>c.localName===k&&c.namespaceURI===root.namespaceURI)
 const val=(n,k)=>(kids(n,k)[0]?.textContent.trim()||'').slice(0,500)
 function point(n){
  const num=k=>Number(n.getAttribute(k)?.trim()||NaN)
  const z=val(n,'ele'),t=val(n,'time')
  const p={lat:num('lat'),lon:num('lon'),z:z&&Number.isFinite(+z)&&Math.abs(+z)<12000?+z:null,t:/^\d{4}-\d\d-\d\dT/.test(t)&&Date.parse(t)>0?Date.parse(t):null}
  check(coords(p),'緯度・経度が不正です')
  return p
 }
 const tracks=[],w=kids(root,'wpt').map(n=>({...point(n),name:val(n,'name')}))
 function add(n,s,k,i){
  const pts=kids(s,k).map(point)
  if(pts.length>=2)tracks.push({name:(val(n,'name')||'ルート')+' '+(tracks.length+1)+(i?'（区間'+i+'）':''),pts})
 }
 for(const n of kids(root,'trk'))kids(n,'trkseg').forEach((s,i)=>add(n,s,'trkpt',i+1))
 for(const n of kids(root,'rte'))add(n,n,'rtept',0)
 check(tracks.length,'有効なルートがありません')
 return {tracks,w}
}
export function route(pts){
 let d=0
 const a=pts.map((p,i)=>{
  if(i)d+=distance(pts[i-1],p)
  const zs=pts.slice(Math.max(0,i-1),i+2).map(x=>x.z)
  return {...p,d,z:i&&zs.length===3&&zs.every(Number.isFinite)?(zs[0]+2*p.z+zs[2])/4:p.z}
 })
 check(d>1,'ルートが短すぎます')
 return a
}
export const end=a=>a.at(-1).d
export function metrics(a,start,stop,speeds=defaults){
 let up=0,down=0,h=0,missing=false
 const bins=defaults.map(()=>0)
 for(let i=1;i<a.length;i++){
  const p=a[i-1],q=a[i],m=Math.min(stop,q.d)-Math.max(start,p.d)
  if(m<=0)continue
  const bad=p.z==null||q.z==null
  missing||=bad
  const g=bad?0:(q.z-p.z)/(q.d-p.d),b=grade(100*g)
  up+=Math.max(0,m*g);down+=Math.max(0,-m*g)
  bins[b]+=m;h+=m/1000/speeds[b]
 }
 return {m:stop-start,up:missing?null:up,down:missing?null:down,diff:missing?null:up-down,min:h*60,missing,bins}
}
export function eta(t,min){return t+Math.round(min)*60000}

