const prefix='cliplist19:'+self.registration.scope+':'
const cacheName=prefix+'29bc0b533ce37352'
const resources=["transport.js", "personal.js", "index.html", "app.html", "manifest.webmanifest", "192.png", "512.png", "session.js", "offline.js"].map(f=>new URL(f,self.registration.scope).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(resources))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const n of await caches.keys())if(n.startsWith(prefix)&&n!==cacheName)await caches.delete(n)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||e.request.headers.has('authorization'))return
 let url=new URL(e.request.url)
 url.hash=''
 if(url.href===self.registration.scope)url=new URL('index.html',url)
 if(!resources.includes(url.href))return
 e.respondWith(caches.open(cacheName).then(async c=>await c.match(url.href)||fetch(e.request)))
})
