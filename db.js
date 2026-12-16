import {defaults,check,coords,modes,route,end} from './core.js'
export const fresh=()=>({version:1,speeds:[...defaults],plan:null,session:null,history:[],logs:[]})
const time=x=>Number.isSafeInteger(x)&&x>0&&x<8640000000000000
const range=(x,max)=>Number.isFinite(x)&&x>=0&&x<=max
const title=x=>typeof x==='string'&&x.length<=10000
function session(s,max){
 check(time(s.start)&&Array.isArray(s.fixes)&&range(s.rest,1e12)&&(!s.pause||time(s.pause))&&(!s.pred||time(s.pred))&&(!s.source||title(s.source))&&(s.count==null||range(s.count,1e7)))
 for(const f of s.fixes)check(time(f.t)&&range(f.d,max)&&typeof f.manual==='boolean'&&range(f.rest,1e12)&&(f.manual?f.gps===null:!!f.gps&&(coords(f.gps)&&range(f.gps.acc,100000)&&time(f.gps.t)&&(f.gps.z===null||Number.isFinite(f.gps.z)))))
}
export function validate(s){
 check(s.version===1&&Array.isArray(s.speeds)&&s.speeds.length===7&&s.speeds.every(v=>range(v,15)&&v>=.1)&&Array.isArray(s.history)&&Array.isArray(s.logs))
 const p=s.plan
 if(p){
  check(title(p.name)&&Array.isArray(p.pts)&&p.pts.length>=2&&p.pts.every(v=>coords(v)&&(v.z===null||Number.isFinite(v.z)&&Math.abs(v.z)<12000)&&(v.t===null||time(v.t)))&&modes.includes(p.mode)&&Array.isArray(p.marks)&&range(p.rest,1440))
  check((p.depart===undefined||time(p.depart)&&p.depart<253402214400000)&&[p.from,p.to].every(x=>x===undefined||title(x)))
  const max=end(route(p.pts))
  check(p.marks.every(x=>range(x.d,max)&&x.d>0&&x.d<max&&title(x.name)&&range(x.rest,1440)))
  check(p.marks.every((x,i)=>!i||x.d>=p.marks[i-1].d))
  if(s.session!==null)session(s.session,max)
 }else check(s.session===null)
 for(const h of s.history){session(h,1e9);check(title(h.name)&&time(h.finish)&&modes.includes(h.mode)&&(h.actual===null||time(h.actual))&&range(h.count,1e7))}
 const ids=new Set()
 for(const l of s.logs){
  check((l.added===undefined||time(l.added))&&(l.file===undefined||title(l.file)))
  check(typeof l.id==='string'&&/^[a-f0-9]{64}$/.test(l.id)&&!ids.has(l.id)&&title(l.name)&&modes.includes(l.mode)&&time(l.day)&&Array.isArray(l.bins)&&l.bins.length===7&&l.bins.every(x=>range(x.m,1e8)&&range(x.sec,1e9)&&Number.isInteger(x.n)&&range(x.n,1e8)&&(x.m===0?x.sec===0&&x.n===0:x.sec>0&&x.n>0&&x.m*3.6/x.sec<=10.001)))
  ids.add(l.id)
 }
 return s
}
// 初版の保存形式。将来は版ごとの変換を検証前に追加する。
export function migrate(data){
 check(data?.version===1,'未対応の保存形式です。バージョンを確認してください')
 return validate(data)
}
let db
export async function load(){
 db=await new Promise((yes,no)=>{
  const r=indexedDB.open('YamaNaviGuide',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('data')
  r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error)
 })
 return new Promise((yes,no)=>{
  const r=db.transaction('data').objectStore('data').get('state')
  r.onsuccess=()=>yes(r.result??fresh());r.onerror=()=>no(r.error)
 })
}
export function save(s){
 return new Promise((yes,no)=>{
  const tx=db.transaction('data','readwrite')
  tx.oncomplete=()=>yes();tx.onabort=()=>no(Error('端末への保存失敗。空き容量を確認してください'))
  tx.objectStore('data').put(s,'state')
 })
}

