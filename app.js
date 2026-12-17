import {duration,localDate,summits,preview,totals} from './guide.js'
import {edges,parse,route,end,metrics,modes,defaults,check,eta} from './core.js'
import {load,save,migrate} from './db.js'
import {measure} from './gps.js'
import {candidates,marks,locate} from './match.js'
import {learn,model,forecast} from './model.js'
import {draw} from './chart.js'
import {offline} from './offline.js'
const $=q=>document.querySelector(q),page=$('#page'),msg=$('#msg')
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const km=m=>(m/1000).toFixed(2)+' km',z=v=>v==null?'不明':Math.round(v)+' m'
const clock=t=>new Date(t).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'})
const date=t=>new Date(t).toLocaleDateString('ja-JP')
const when=t=>date(t)+' '+clock(t)
const arrival=(t,min)=>{const e=eta(t,min);return date(t)===date(e)?clock(e):when(e)}
const btn=(id,name,cl='')=>`<button data-a="${id}" class="${cl}">${name}</button>`
const file=(id,name,multi=false)=>`<label class="file">${name}<input type="file" id="${id}" accept="${id==='restore'?'.json':'.gpx,.xml'}" ${multi?'multiple':''}></label>`
const field=(id,label,v,max=1440,min=0)=>`<label>${label}<input id="${id}" type="number" min="${min}" max="${max}" step="any" value="${v}"></label>`
const num=id=>{const el=$('#'+id);check(el.value!==''&&el.checkValidity(),'数値と範囲を確認してください');return el.valueAsNumber}
const select=(id,v)=>`<label>登山モード<select id="${id}">${modes.map(x=>`<option ${x===v?'selected':''}>${x}</option>`).join('')}</select></label>`
const grid=items=>'<div class="grid">'+items.map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')+'</div>'
const stats=r=>`<b class="accent">累積上昇　↑ ${z(r.up)}</b>${grid([['残り距離',km(r.m)],['累積下降 ↓',z(r.down)],['標高差（目的地 − 現在地）',(r.diff>0?'+':'')+z(r.diff)]])}${r.missing?'<p class="warn">標高欠損あり。該当部分は平坦と仮定した参考値です。</p>':''}`
let S,P,A,H,F,tab=0,mode=modes[0],pending=null,choices=[],state='',valid=false,seq=0,report='',busy=false
function sync(){P=S.plan;A=P?route(P.pts):null;H=S.session;F=H?.fixes.at(-1)}
let selection=null,options=[],defaultDepart=Date.now()
const from=()=>P.from||'出発地点',to=()=>P.to||'下山地点（終点）'
function list(){return [...P.marks,{name:to(),d:end(A),rest:0}]}
const parts=r=>grid([['歩行',duration(r.min-Math.round(r.rest))],['予定休憩',duration(r.rest)],['合計',duration(r.min)]])
function schedule(m,t,session){
 const d=session.fixes.at(-1).d
 return list().filter(x=>x.d>d).map(x=>{
  const r=forecast(A,P,session,m,x.d)
  return `<article><b>${esc(x.name)}</b>　${r.missing?'参考 ':''}${arrival(t,r.min)} 着
  <div>${duration(r.min)} ・ ${km(r.m)} ・ ↑ ${z(r.up)}　↓ ${z(r.down)}</div>
  <small>歩行 ${duration(r.min-Math.round(r.rest))} ＋ 休憩 ${duration(r.rest)}${x.rest?' ／ 到着後 '+duration(x.rest)+' 休憩':''}</small></article>`
 }).join('')
}
function planPreview(){
 const t=P.depart||defaultDepart,m=model(S,P.mode),{total:r,standard}=preview(A,P,m,S.speeds)
 return `<section class="hero"><small>下山予定 ・ ${esc(to())}</small>
 <h1>${arrival(t,r.min)} 着</h1>${parts(r)}
 ${r.missing?'標高不足のため参考値 ・ ':''}${r.source}</section>
 <section><h2>所要時間の比較</h2>${grid([['標準ペース',duration(standard)],['個人（不足分は標準）',duration(r.min)]])}
 <small>同じ休憩時間を含みます。地点別の休憩は到着後、追加分は終点のみに加算します。</small>
 <h2>行程表</h2>${esc(from())}　${when(t)} 発
 ${schedule(m,t,{fixes:[{d:0}]})}</section>`
}
function home(){
 if(!H)return `<h1>登山の準備</h1><section>${file('plan','＋ 計画GPXを読み込む')}
 ${pending?`<label>使用するトラック・区間<select id="track">${pending.tracks.map((x,i)=>`<option value="${i}">${esc(x.name)}</option>`).join('')}</select></label>${btn('choose','この区間を使う')}`:'<small>GPX 1.0 / 1.1　端末内で処理します</small>'}</section>
 ${P?`<section><h2>${esc(P.name)}</h2>${stats(metrics(A,0,end(A))).replace('残り距離','全行程')}
 <label>出発予定日時<input type="datetime-local" id="depart" min="1970-01-02T00:00" max="9998-12-31T23:59" value="${localDate(P.depart||defaultDepart)}"></label>
 <div class="row">${select('mode',P.mode)}${field('rest','追加休憩（分）',P.rest)}</div>
 ${btn('tab1','ルート・通過地点を確認（'+P.marks.length+'）')}
 </section><p>終点が下山地点か確認してください。開始後は実際の時刻を使用します。</p>
 ${pending?'使用する区間を選んでください。':btn('start','登山開始','primary')}<div id="preview">${planPreview()}</div>`:
 '<section><h2>山行に備えて</h2><p>① 計画GPXを選択し、ルートを確認</p><p>② 学習画面で過去の実績GPXを登録</p><p>③ 圏外に出る前にオフライン準備を確認</p></section>'}`
 const d=F?.d??0,m=model(S,P.mode),now=F?.t,goal=valid&&d>=end(A)
 const manual=`<details ${!valid&&!H.pause?'open':''}><summary>手動位置補正</summary>${field('pos','出発点からの距離（m）',Math.round(d),Math.ceil(end(A)))}${btn('manual','この位置に設定')} ${btn('goal','終点に設定')}</details>`
 const gps=btn('gps','現在地取得・予測更新','primary')
 if(goal){
  const r=metrics(A,0,end(A)),time=Date.now()
  return `<section class="hero"><small>${esc(P.name)}</small><h1>${F.manual?'終点に設定済み（手動位置）':'ゴール到着（GPS判定）'}</h1>${esc(to())} ・ ${when(now)}
  ${grid([['全行程',km(end(A))],['累積上昇',z(r.up)],['累積下降',z(r.down)],['経過時間',duration((time-H.start)/60000)],['休憩時間',duration((H.rest+(H.pause?time-H.pause:0))/60000)]])}</section>
  <section>終点での実到着を確認した場合だけ誤差を記録します。
  ${btn('finish','登山終了・記録を保存','primary')}${manual}${gps}</section>`
 }
 let cards=''
 if(valid&&!H.pause){
  const x=list().find(x=>x.d>d),r=forecast(A,P,H,m,x.d),g=forecast(A,P,H,m,end(A))
  cards=`<section class="hero"><small>次の地点 ・ ${clock(now)} 時点</small><h2>${esc(x.name)}</h2>
  <div class="big">${r.missing?'参考 ':''}あと ${duration(r.min)}</div><h2>到着予想　${arrival(now,r.min)}</h2>
  <b class="accent">累積上昇 ↑ ${z(r.up)}　${km(r.m)}</b>
  <article>下山予想 ${g.missing?'（標高不足・参考）':''}<div class="big">${arrival(now,g.min)}</div>あと ${duration(g.min)}</article>
  <small>次の地点 ・ ${r.source}</small></section>`
  cards+=gps+`<section><h2>次の地点まで</h2>${stats(r)}${parts(r)}
  <h2>下山まで ・ ${esc(to())}</h2>${stats(g)}${parts(g)}${g.source}</section>`
 }else cards=`<p class="warn">${H.pause?'休憩中':esc(state||'現在地を確認してください')} ／ 予測保留</p>${gps}`
 return `<small>登山中 ・ ${esc(P.name)}　${P.mode} ・ 学習 ${m.count} 回</small>
 ${cards}<section>${F?`<b>${valid?'確定位置':'前回の確定位置'}　${Math.floor(d/end(A)*100)}%　${km(d)} / ${km(end(A))}</b><progress value="${d}" max="${end(A)}"></progress>
 <p>${when(F.t)}　${F.manual?'手動位置':'GPS ±'+z(F.gps.acc)}<br>${valid?'現在':'前回'}標高 ${z(F.gps?.z??locate(A,d).z)}（${F.gps?.z!=null?'GPS':'GPX推定'}）</p><canvas id="profile"></canvas>`:''}
 ${choices.map((x,i)=>btn('pick'+i,'候補 '+km(x.d)+'（距離差 '+z(x.err)+'）')).join(' ')}
 ${manual}<div class="row">${btn('pause',H.pause?'休憩終了':'休憩開始')+btn('finish','登山終了','danger')}</div></section>
 <section><h2>今後のポイント</h2>${valid&&!H.pause?schedule(m,now,H):'予測保留'}
 ${field('rest','終点予測用の残り追加休憩（分）',P.rest)}<small>地点休憩と別枠です。消化分を減らしてください。</small></section>`
}
function picker(){
 return `${options.length>1?'<p>進行順に候補を表示しています。位置を選択してください。</p>'+options.map((d,i)=>btn('option'+i,(i+1)+' ・ '+km(d)+' ／ '+z(locate(A,d).z))).join(' '):''}
 ${selection!=null?`<b>選択中　${km(selection)} ・ 標高 ${z(locate(A,selection).z)}</b>`:''}`
}
function choosePosition(ds){
 if(!ds.length){msg.textContent='ルート線の近くを選択してください';return}
 msg.textContent='';options=ds;selection=ds.length===1?ds[0]:null
 $('#picked').innerHTML=picker()
 $('#distance').value=selection==null?'':selection.toFixed(2)
 draw(A,P.marks,F?.d,selection,choosePosition)
}
function routeView(){
 if(!P)return '<section>ホームで計画GPXを読み込んでください。</section>'
 return `<h1>ルート</h1><section><h2>${esc(P.name)}</h2>線または標高図をタップして地点を選択
 <canvas id="map"></canvas><canvas id="profile"></canvas>
 <small>黒■ 両端　茶● 地点　青● 選択中　赤■ 最終確定</small>
 <div id="picked" aria-live="polite">${picker()}</div>
 <label>地点名<input id="name" maxlength="80"></label><div class="row">${field('distance','出発から（m）',selection?.toFixed(2)??'',Math.ceil(end(A)))}${field('newRest','休憩（分）',0)}</div>
 <div class="row">${btn('add','地点を登録','primary')}${btn('cancel','キャンセル')}</div></section>
 <section><h2>通過ポイント</h2>
 ${btn('peaks','主要ピークを追加（推奨）','primary')}${btn('detail','詳細ピークを追加')}
 <div class="row">${btn('step500','500 m 間隔')+btn('step1000','1 km 間隔')}</div>
 <article>出発 ・ 0 km ・ ${z(A[0].z)}<label>出発地点名<input id="from" maxlength="80" value="${esc(from())}"></label>${btn('setFrom','出発名を保存')}</article>
 ${P.marks.map((x,i)=>`<article>${i+1}　${km(x.d)} ・ 標高 ${z(locate(A,x.d).z)}<div class="row"><label>名称<input id="n${i}" value="${esc(x.name)}"></label>${field('r'+i,'休憩（分）',x.rest)}</div>${btn('edit'+i,'変更を保存')} ${btn('del'+i,'削除','danger')}</article>`).join('')}
 <article>終点 ・ ${km(end(A))} ・ ${z(A.at(-1).z)}<label>終点名<input id="to" maxlength="80" value="${esc(to())}"></label>${btn('setTo','終点名を保存')}</article>
 ${btn('clearMarks','途中のポイントを一括削除','danger')}</section>`
}
const names=['急下り','下り','緩い下り','平坦','緩い登り','登り','急登']
function learning(){
 const m=model(S,mode),max=Math.max(...m.speeds,...S.speeds)
 const bar=(v,c)=>`<div class="bar"><span>${c} ${v.toFixed(2)}</span><div><i style="width:${100*v/max}%"></i></div></div>`
 return `<h1>個人ペース</h1><section>${select('learnMode',mode)}
 ${grid([['学習済み登山回数',m.count+' 回'],['学習距離',km(m.total)],['学習区間数',m.bins.reduce((s,b)=>s+b.n,0)]])}
 ${file('logs','実績GPXを一括選択',true)}<small>時刻・標高付き。選択中のモードで取り込みます。</small><p>${esc(report)}</p>
 <h2>傾斜別の速度（km/h）</h2><small>同日・同モードは1回と集計。学習量は精度を保証しません。</small>
 ${m.bins.map((b,i)=>{
 const v=m.speeds[i],base=S.speeds[i],pct=(v/base-1)*100
 return `<article><b>${names[i]}</b>　<small>${i?edges[i-1]+'%以上':''}${i<6?edges[i]+'%未満':''}</small>
 ${bar(base,'標準')}${bar(v,'採用')}
 <small>${pct>=0?'+':''}${pct.toFixed(1)}% ・ ${b.n}区間 ・ ${km(b.m)}</small>
 ${b.n<3||b.m<100?'<div>学習不足 ・ 標準速度で代替</div>':''}</article>`
 }).join('')}</section>
 <section><h2>学習に使用した記録</h2>${S.logs.map((x,i)=>x.mode===mode?`<article><b>${esc(x.file||x.name)}</b> ${x.file?esc(x.name):''}
 <div>登山日 ${date(x.day)} ／ ${x.mode}</div>${km(totals(x).m)} ・ ${totals(x).n} 区間<br>登録日 ${x.added?date(x.added):'不明（旧記録）'}
 ${select('move'+i,x.mode)}${btn('assign'+i,'モード変更')} ${btn('remove'+i,'削除','danger')}</article>`:'').join('')||'記録なし'}
 <article>${btn('wipe','全モードの学習をリセット','danger')}</article></section>`
}
function historyView(){
 return `<h1>登山履歴</h1><p>初回の有効な下山予想と、終了時に確認した実到着を比較。＋は予想より遅い到着です。</p>${S.history.map((h,i)=>`<section><h2>${esc(h.name)}</h2>${when(h.start)} 〜 ${when(h.finish)}<p>${h.mode} ・ 学習 ${h.count} 回<br>${esc(h.source||'予測なし')}</p>
 予想 ${h.pred?when(h.pred):'なし'}<br>実到着 ${h.actual?when(h.actual):'未確認'}<p><b>${h.pred&&h.actual?'誤差 '+(h.actual>=h.pred?'+':'')+Math.round((h.actual-h.pred)/60000)+' 分':'評価対象外'}</b></p>${btn('drop'+i,'履歴を削除','danger')}</section>`).join('')||'<section>まだ登山履歴がありません。</section>'}`
}
function settings(){
 return `<h1>設定</h1><section><h2>仮の標準速度（km/h）</h2>実測値ではありません。0.1〜15 km/h
 <div class="grid">${S.speeds.map((v,i)=>field('v'+i,names[i],v,15,.1)).join('')}</div>
 ${btn('speeds','保存')} ${btn('reset','初期値に戻す')}</section>
 <section><h2>バックアップと復元</h2><p>位置や履歴を含む全データです。非公開で保管してください。復元は全件置換です。</p>
 ${btn('backup','JSONを保存')+file('restore','JSONを選んで復元')}</section>
 <section><h2>オフライン ・ Ver.1.1.1</h2>初回準備と更新はオンラインで行ってください。サイトデータの削除で履歴やキャッシュが失われます。
 ${btn('offline','準備状況を再確認','primary')}</section>`
}
function render(){
 sync()
 $('nav').innerHTML=['ホーム','ルート','履歴','学習','設定'].map((x,i)=>btn('tab'+i,'<span>'+['⌂','△','◷','▥','⚙'][i]+'</span>'+x,i===tab?'on':'')).join('')
 page.innerHTML=[home,routeView,historyView,learning,settings][tab]()
 if(P&&(tab===1||tab===0&&H))draw(A,P.marks,F?.d,tab===1?selection:null,tab===1?choosePosition:null)
}
function error(e){msg.textContent=e.message||String(e);msg.scrollIntoView({block:'nearest'})}
function hold(reason){seq++;valid=false;state=reason;choices=[]}
function fix(d,gps=null){
 const t=gps?.t??Date.now()
 H.fixes.push({d,t,gps,manual:!gps,rest:H.rest+(H.pause?Math.max(0,t-H.pause):0)})
 sync();valid=true;seq++;choices=[]
 if(!H.pred&&!H.pause&&end(A)-d>30){
  const m=model(S,P.mode),r=forecast(A,P,H,m,end(A))
  if(!r.missing){H.pred=eta(t,r.min);H.source=r.source;H.count=m.count}
 }
}
async function request(){
 if(!H||document.hidden)return
 hold('GPS取得中…');const id=seq
 if(tab===0)render()
 try{
  const gps=await measure()
  if(id!==seq||!H||document.hidden)return
  const hits=candidates(A,gps)
  check(hits.length&&hits[0].err<=Math.max(35,gps.acc),'ルートから離れています')
  const prev=F,limit=prev?Math.max(0,gps.t-prev.t)/1000*3+60:Infinity
  const plausible=x=>!prev||x.d>=prev.d-25&&x.d<=prev.d+limit
  hits.sort((x,y)=>Number(plausible(y))-Number(plausible(x))||x.err-y.err)
  if(hits.length>1||!plausible(hits[0])){
   state='位置を確定できません（GPS ±'+z(gps.acc)+' ／ '+clock(gps.t)+'）。候補または手動補正を選択';choices=hits
  }else{
   const d=hits[0].d
   if(d===end(A)&&hits[0].err>15){state='終点から離れています。位置を確認してください';choices=hits}
   else fix(end(A)-d<=Math.min(12,Math.max(3,gps.acc))&&hits[0].err<=15&&d>end(A)*.95?end(A):d,gps)
   if(valid)await save(S)
  }
 }catch(e){if(id===seq)state=e.message;else error(e)}
 if(tab===0)render();else if(tab===1)draw(A,P.marks,F?.d,selection,choosePosition)
}
function setPlan(i){
 const x=pending.tracks[i],a=route(x.pts)
 defaultDepart=Math.floor(Date.now()/60000)*60000
 S.plan={...x,mode,rest:0,marks:marks(a,pending.w).sort((a,b)=>a.d-b.d)}
 pending=null
}
async function importLogs(files){
 const seen=new Set(S.logs.map(l=>l.id)),add=[],errors=[]
 let dup=0
 for(const f of files){
  try{
   const {tracks}=parse(await f.text())
   for(const tr of tracks){
    try{
     const l=await learn(tr,mode)
     if(seen.has(l.id))dup++
     else{l.file=f.name;l.added=Date.now();seen.add(l.id);add.push(l)}
    }catch(e){errors.push(f.name+' '+tr.name+' '+e.message)}
   }
  }catch(e){errors.push(f.name+' '+e.message)}
 }
 S.logs.push(...add)
 report=`追加 ${add.length} 区間 ・ 重複 ${dup} ・ 除外 ${errors.length}　${errors.join(' / ')}`
}
function finish(){
 if(!confirm('登山を終了して履歴に保存しますか？'))return
 const finish=Date.now(),actual=valid&&F&&!F.manual&&F.d>=end(A)&&confirm('今、ルート終点に到着しましたか？ OKで現在時刻を実到着として記録。キャンセルで未確認として終了します。')?finish:null
 S.history.unshift({...H,name:P.name,mode:P.mode,finish,actual,count:H.count??model(S,P.mode).count})
 S.session=null;hold('');tab=2
}
async function action(id,el){
 const n=Number(id.match(/\d+$/)?.[0])
 if(id.startsWith('tab')){const before=tab;tab=n;render();scrollTo(0,0);if(n===0&&before!==0&&H&&!valid&&!choices.length)request();return}
 if(id==='gps'){request();return}
 if(id==='offline')return offline()
 if(id==='backup'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}))
  a.download='TrailTime-private-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return
 }
 if(id==='cancel'){selection=null;options=[];render();return}
 if(id.startsWith('option')){choosePosition([options[n]]);return}
 if(id==='clearMarks'){
  if(!confirm('途中の通過地点と地点休憩をすべて削除しますか？ 出発点と終点は残ります。'))return
  P.marks=[]
 }else if(id==='setFrom'||id==='setTo'){
  const key=id==='setFrom'?'from':'to'
  P[key]=$('#'+key).value.trim()
 }else if(id==='wipe'){
  if(!confirm('全モードの学習記録 '+S.logs.length+' 件を削除しますか？ 登山履歴は残ります。'))return
  S.logs=[];report=''
 }else if(id.startsWith('assign')){
  const target=$('#move'+n).value
  if(target===S.logs[n].mode)return
  if(!confirm('この記録を'+target+'に変更して再集計しますか？'))return
  S.logs[n].mode=mode=target;report=''
 }else if(id==='restore'){
  const v=migrate(JSON.parse(await el.files[0].text()))
  if(!confirm('現在の全データ（重複を含む）を置換します。履歴 '+v.history.length+' 件・学習 '+v.logs.length+' 区間を復元しますか？'))return
  hold('位置を再取得してください');S=v;pending=null;report='';tab=0
 }else if(id==='plan'){
  if(P&&!confirm('現在の計画を置き換えますか？'))return
  pending=parse(await el.files[0].text())
  if(pending.tracks.length===1){try{setPlan(0)}catch(e){pending=null;throw e}}
 }else if(id==='choose')setPlan(+$('select#track').value)
 else if(id==='depart'){
  const t=new Date(el.value).getTime()
  check(el.checkValidity()&&Number.isFinite(t),'出発予定日時を入力してください')
  P.depart=t
  $('#preview').innerHTML=planPreview();await save(S);return
 }
 else if(id==='mode')P.mode=el.value
 else if(id==='rest'){
  P.rest=num('rest');await save(S)
  if(H)render();else $('#preview').innerHTML=planPreview()
  return
 }
 else if(id==='start'){
  if(H)return
  check($('#depart').value&&$('#depart').checkValidity(),'出発予定日時を確認してください')
  P.rest=num('rest');S.session={start:Date.now(),rest:0,pause:null,fixes:[]}
  sync();await save(S);scrollTo(0,0);request();return
 }else if(id==='manual'||id==='goal'||id.startsWith('pick')){
  fix(id==='manual'?Math.min(end(A),num('pos')):id==='goal'?end(A):choices[n].d)
 }else if(id==='pause'){
  if(H.pause){H.rest+=Math.max(0,Date.now()-H.pause);H.pause=null}
  else H.pause=Date.now()
  hold('再測位してください')
 }else if(id==='finish')finish()
 else if(id==='learnMode'){mode=el.value;report=''}
 else if(id==='logs')await importLogs([...el.files])
 else if(id==='speeds'||id==='reset')S.speeds=id==='reset'?[...defaults]:defaults.map((_,i)=>num('v'+i))
 else if(/^(remove|drop|del)/.test(id)){
  if(confirm('この記録を削除しますか？'))(id.startsWith('remove')?S.logs:id.startsWith('drop')?S.history:P.marks).splice(n,1)
 }else if(id.startsWith('edit')){
  const name=$('#n'+n).value.trim();check(name&&name.length<=10000,'名称を入力してください')
  Object.assign(P.marks[n],{name,rest:num('r'+n)})
 }else if(id==='add'||id==='peaks'||id==='detail'||id.startsWith('step')){
  if(id==='add')check(num('distance')>0&&num('distance')<end(A)&&P.marks.every(x=>Math.abs(x.d-num('distance'))>1),'両端と既存地点を避けて位置を選択してください')
  const ds=id==='add'?[num('distance')]:['peaks','detail'].includes(id)?summits(A,id==='detail'):Array.from({length:Math.floor(end(A)/n)},(_,i)=>(i+1)*n)
  check(ds.length<=2000,'候補が多すぎます。区間を分けてください')
  let count=0
  for(const d of ds)if(d>0&&d<end(A)&&P.marks.every(x=>Math.abs(x.d-d)>1)){
   P.marks.push({d,name:id==='add'?$('#name').value.trim()||km(d):['peaks','detail'].includes(id)?'ピーク候補 '+km(d):km(d),rest:id==='add'?num('newRest'):0});count++
  }
  P.marks.sort((a,b)=>a.d-b.d);msg.textContent=count+' 地点追加（両端・重複は除外）'
 }else return
 selection=null;options=[];sync();await save(S);render()
 if(H&&(id==='restore'||id==='pause'&&!H.pause))request()
}
async function run(id,el){
 if(busy){if(el?.isConnected||id==='start')setTimeout(()=>run(id,el),80);return}
 busy=true;msg.textContent=''
 try{await action(id,el)}catch(e){error(e)}
 finally{busy=false;if(el?.type==='file')el.value=''}
}
async function init(){
 S=migrate(await load());render()
 window.addEventListener('resize',()=>{if(P)draw(A,P.marks,F?.d,tab===1?selection:null,tab===1?choosePosition:null)})
 document.addEventListener('click',e=>{const b=e.target.closest('button');if(b)run(b.dataset.a,b)})
 page.addEventListener('change',e=>{const el=e.target;if(['mode','learnMode','plan','logs','restore','rest','depart'].includes(el.id))run(el.id,el)})
 document.addEventListener('visibilitychange',()=>{
  if(!H)return
  if(document.hidden){hold('再測位してください');if(tab===0)render()}
  else request()
 })
 window.addEventListener('pageshow',e=>{if(e.persisted)request()})
 setInterval(()=>{
  if(H&&valid&&F&&Date.now()-F.t>300000){
   hold('前回の確定から5分が経過しました。再取得してください')
   if(tab===0)render()
  }
 },15000)
 if(H)request()
}
offline();init().catch(error)

