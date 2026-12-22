/* 할망수첩 서비스 워커
 * - 앱 파일을 미리 저장해 두어 비행기 모드·지하철에서도 수첩이 열리게 한다.
 * - 화면(index.html)은 네트워크를 먼저 확인해 새 버전을 바로 반영하고, 안 되면 저장본을 연다.
 * - 메모 데이터는 여기 저장하지 않는다(메모는 기기 localStorage에, 사진·음성은 IndexedDB에만 있음).
 * 앱 파일을 바꿔 다시 배포할 때는 VERSION 숫자를 올려 주세요.
 */
var VERSION = 'halmang-v21';
var FONT_CACHE = 'halmang-fonts-v1';
var CORE = [
  './',
  './index.html',
  './halmang.png',
  './Grandpa_sharing.woff',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION)
      // 브라우저 HTTP 캐시에 남은 예전 파일을 새 버전 저장본으로 담지 않도록 항상 새로 받는다
      .then(function (cache) { return cache.addAll(CORE.map(function (u) { return new Request(u, { cache: 'reload' }); })); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      // 같은 주소(feelfill.github.io)의 다른 앱(필노트 등) 캐시는 지우지 않도록 'halmang-'으로 시작하는 캐시만 정리한다
      return Promise.all(keys.filter(function (k) { return k.indexOf('halmang-') === 0 && k !== VERSION && k !== FONT_CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function withTimeout(promise, ms) {
  return new Promise(function (resolve, reject) {
    var timer = setTimeout(function () { reject(new Error('timeout')); }, ms);
    promise.then(function (v) { clearTimeout(timer); resolve(v); }, function (e) { clearTimeout(timer); reject(e); });
  });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // 1) 화면 열기: 네트워크 우선(4초), 실패하면 저장해 둔 index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      withTimeout(fetch(req), 4000).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put('./index.html', copy); });
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || caches.match('./');
        }).then(function (hit) { return hit || Response.error(); });
      })
    );
    return;
  }

  // 2) 같은 사이트의 사진·폰트·아이콘: 저장본을 바로 쓰고 뒤에서 새로 받아 둔다
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(VERSION).then(function (cache) {
        return cache.match(req, { ignoreSearch: true }).then(function (hit) {
          var net = fetch(req).then(function (res) {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          }).catch(function () { return null; });
          if (hit) {
            event.waitUntil(net);
            return hit;
          }
          return net.then(function (res) { return res || Response.error(); });
        });
      })
    );
    return;
  }

  // 3) 본문 폰트(Pretendard, jsDelivr): 한 번 받으면 저장본 사용
  if (url.hostname === 'cdn.jsdelivr.net') {
    event.respondWith(
      caches.open(FONT_CACHE).then(function (cache) {
        return cache.match(req).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (res) {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          });
        });
      })
    );
  }
});
