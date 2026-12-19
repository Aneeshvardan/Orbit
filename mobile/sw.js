const cacheKey='orbit-pocket-2'
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheKey).then(c=>c.addAll(['./','index.html','pocket.css','pocket.js','data.js','manifest.webmanifest','phone-180.png','phone-192.png','phone-512.png']))))
self.addEventListener('fetch',e=>{
  if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(cacheKey).then(async c=>await c.match(e.request)||fetch(e.request)))
})
