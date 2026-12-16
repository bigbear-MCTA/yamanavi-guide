export async function offline(){
 const el=document.querySelector('#status')
 el.textContent='オフライン準備を確認中…'
 try{
  const sw=navigator.serviceWorker
  if(!sw)throw Error()
  const reg=await sw.register('./sw.js')
  const timeout=new Promise((_,no)=>setTimeout(()=>no(Error()),20000))
  await Promise.race([sw.ready,timeout])
  const channel=new MessageChannel()
  const result=new Promise(ok=>channel.port1.onmessage=e=>ok(e.data))
  reg.active.postMessage('check',[channel.port2])
  const missing=await Promise.race([result,timeout])
  if(missing.length)throw Error()
  el.textContent='✓ オフライン準備完了'+(reg.waiting?' ・ 全画面を閉じて再起動すると更新されます':'')
 }catch{el.textContent='⚠ オフライン準備未確認　オンラインで再確認してください'}
}
