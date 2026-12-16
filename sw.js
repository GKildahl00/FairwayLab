const prefix='fairwaylab-'+self.registration.scope+'-'
const version=prefix+'v7'
const files=['./','./index.html','./manifest.webmanifest','./style.css',
  ...['app','icons','camera','frame-worker','lab','camera-ui','demo','overlay','picker','calibration','vision','tracker','swing','analysis','clubs','classify','physics','game','stats','storage','ui','render'].map(n=>'./src/'+n+'.js'),
  ...['icon-180','icon-192','icon-512','maskable'].map(n=>'./icons/'+n+'.png')]
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files.map(f=>new Request(f,{cache:'reload'}))))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return
  e.respondWith(caches.open(version).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request)))
})
