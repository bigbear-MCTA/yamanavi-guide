import {coords,check} from './core.js'
export function verify(p,now=Date.now()){
 check(coords(p)&&Number.isFinite(p.acc)&&p.acc>=0&&p.acc<=50,'精度不足（±'+Math.round(p.acc)+' m）。再取得または手動補正してください')
 check(Number.isFinite(p.t)&&Math.abs(now-p.t)<=30000,'古い測位結果です。再取得してください')
 return p
}
export async function measure(){
 check(isSecureContext&&navigator.geolocation,'HTTPSまたはlocalhostで位置情報を許可してください')
 const r=await new Promise((ok,fail)=>navigator.geolocation.getCurrentPosition(ok,e=>fail(Error(['測位失敗','位置情報の権限がありません','測位できません','測位タイムアウト'][e.code]||'測位失敗')),{enableHighAccuracy:true,maximumAge:0,timeout:15000}))
 return verify({lat:r.coords.latitude,lon:r.coords.longitude,z:r.coords.altitude,acc:r.coords.accuracy,t:Math.round(r.timestamp)})
}

