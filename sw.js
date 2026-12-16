// VALUS 슈퍼앱 PWA 서비스 워커 v5 (보안 하드닝: 민감 경로·암호화 볼트·외부 오리진 캐시 원천 차단)
const SHELL_CACHE = 'valus-shell-v128';
const DATA_CACHE = 'valus-data-v128';

const CORE_SHELL_ASSETS = [
  './',
  './index.html',
  './valus-security-shield.js',
  './valus-billing-client.js',
  './app-shell.js',
  './ads-config.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

const DATA_JSON_FILES = [
  'briefings.json',
  'macro_pulse.json',
  'market_quotes.json',
  'real_trades.json',
  'subway_lines.json',
  'apartments_kr.json',
  'catalog.json'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      return Promise.all(
        CORE_SHELL_ASSETS.map(function (asset) {
          return cache.add(asset).catch(function () {});
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (k) { return k !== SHELL_CACHE && k !== DATA_CACHE; })
          .map(function (k) { return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

function isDataJsonRequest(url) {
  return DATA_JSON_FILES.some(function (name) {
    return url.pathname.endsWith('/' + name) || url.pathname === '/' + name;
  });
}

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;

  var url;
  try {
    url = new URL(event.request.url);
  } catch (e) {
    return;
  }

  // 타 도메인 요청(지도 타일/CDN/폰트)은 브라우저 기본 캐시에 위임
  if (url.origin !== self.location.origin) return;

  // 보안 하드닝: 암호화 볼트·인증 파라미터(?unlock=/?key=/?token=) 포함 요청은 절대 캐시하지 않음
  if (url.pathname.indexOf('vault.enc') !== -1 || url.searchParams.has('unlock') || url.searchParams.has('key') || url.searchParams.has('token')) {
    return;
  }

  // JSON 데이터: Stale-While-Revalidate (즉시 캐시 반환 + 백그라운드 최신화 -> 토스급 0.1초 체감 속도)
  if (isDataJsonRequest(url)) {
    event.respondWith(
      caches.open(DATA_CACHE).then(function (cache) {
        return cache.match(event.request).then(function (cached) {
          var networkFetch = fetch(event.request)
            .then(function (resp) {
              if (resp && resp.status === 200) {
                cache.put(event.request, resp.clone());
              }
              return resp;
            })
            .catch(function () { return cached; });
          return cached || networkFetch;
        });
      })
    );
    return;
  }

  // HTML / JS / 정적 에셋: 네트워크 우선 + 오프라인 캐시 폴백
  event.respondWith(
    fetch(event.request)
      .then(function (resp) {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          var clone = resp.clone();
          caches.open(SHELL_CACHE).then(function (cache) {
            cache.put(event.request, clone);
          });
        }
        return resp;
      })
      .catch(function () {
        return caches.match(event.request).then(function (cached) {
          if (cached) return cached;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('오프라인 상태입니다.', { status: 503, statusText: 'Offline' });
        });
      })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
