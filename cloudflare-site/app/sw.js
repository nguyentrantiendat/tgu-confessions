const C='tgu-chat-v2', SHELL=['/app/','/app/manifest.webmanifest','/app/icon-192.png','/app/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.pathname.startsWith('/api/')||e.request.method!=='GET')return;
 if(u.pathname.startsWith('/app'))e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('/app/'))))});
// Thông báo đẩy: máy chủ gửi tín hiệu rỗng → hỏi /api/push/chatmoi (không chứa nội dung tin — tin vẫn mã hoá đầu-cuối)
self.addEventListener('push',e=>{e.waitUntil((async()=>{
  const cs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  if(cs.some(c=>c.visibilityState==='visible'&&new URL(c.url).pathname.startsWith('/app')))return; // đang mở chat thì thôi
  let n=null;try{const s=await self.registration.pushManager.getSubscription();const r=await fetch('/api/push/chatmoi'+(s?'?ep='+encodeURIComponent(s.endpoint):''),{cache:'no-store'});n=((await r.json()).list||[])[0]||null}catch(err){}
  n=n||{title:'💬 TGU Chat',body:'Bạn có tin nhắn mới',tag:'tgu-chat'};
  await self.registration.showNotification(n.title,{body:n.body||'Mở TGU Chat để đọc',icon:'/app/icon-192.png',badge:'/app/icon-192.png',tag:'tgu-chat-'+(n.tag||''),renotify:true,data:{url:'/app/'}});
})())});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{const c=cs.find(x=>new URL(x.url).pathname.startsWith('/app'));return c?c.focus():self.clients.openWindow('/app/')}))});
