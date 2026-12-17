const VERSION='1.1.1'
const files=['./','./index.html','./style.css','./app.js','./core.js','./guide.js','./db.js','./gps.js','./chart.js','./model.js','./match.js','./offline.js','./manifest.webmanifest','./trailtime-192.png','./trailtime-512.png','./trailtime-maskable-512.png']
const prefix='yn-'+self.registration.scope+'-',name=prefix+VERSION
async function fill(c,needed){
 const check=await fetch('./sw.js',{cache:'no-store'})
 if(!check.ok||!(await check.text()).startsWith("const VERSION='"+VERSION+"'"))throw Error('更新が必要です')
 await c.addAll(needed.map(f=>new Request(f,{cache:'reload'})))
}
self.oninstall=e=>e.waitUntil((async()=>{
 const c=await caches.open(name)
 await fill(c,files)
})())
self.onactivate=e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key)
 await clients.claim()
})())
self.onfetch=e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||!files.some(x=>new URL(x,self.registration.scope).href===url.href))return
 e.respondWith(caches.open(name).then(async c=>(await c.match(e.request))||await fill(c,[e.request.url]).then(()=>c.match(e.request))))
}
self.onmessage=e=>e.waitUntil((async()=>{
 const c=await caches.open(name)
 const missing=[]
 for(const f of files)if(!(await c.match(f))?.ok)missing.push(f)
 if(missing.length)try{await fill(c,missing);missing.length=0}catch{}
 e.ports[0].postMessage(missing)
})())
