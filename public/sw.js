// 오프라인 실행용: 설치할 때 게임 파일을 전부 받아 두고, 받아 둔 파일로 바로 엶
// 아래 두 값은 빌드할 때 vite.config.js가 채움 (파일이 바뀌면 VERSION도 바뀌어 새 판을 통째로 다시 받음)
const VERSION = '__VERSION__';
const FILES = ['__FILES__'];
const PREFIX = 'table-war-', CACHE = PREFIX + VERSION;
// 하나라도 못 받으면 설치 실패 → 옛 판이 그대로 남음 (반쪽만 받은 판으로 바뀌지 않게)
self.addEventListener('install', (e) => e.waitUntil(
  caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()),
));
// 같은 주소(github.io)의 다른 앱 캐시는 건드리지 않음
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const root = req.mode === 'navigate' && [self.registration.scope, self.registration.scope + 'index.html'].includes(req.url.split(/[?#]/)[0]);
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(root ? './' : req, { ignoreSearch: true }))
    .then((r) => r || fetch(req)));
});
