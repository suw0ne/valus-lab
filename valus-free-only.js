/**
 * VALUS LAB v185.0 — 무료버전 단독 공개 & 로컬 소유자 전용 완성본 가드 (valus-free-only.js)
 * - 사용자 직접 지시(GEMINI.md 제26조):
 *   1) 공개 웹(suw0ne.github.io) 및 모바일 앱: 유료(PRO) 진입점·페이월·/pro/ 접근을 예외 없이 원천 차단 (무료버전 체험만 허용)
 *   2) 소유자 로컬 PC(127.0.0.1:8780): 기본 무료 화면 미리보기 + 로컬 전용 1클릭 토글(?owner=1 / /pro/)로 나만의 완성본(PRO 포함) 열람 가능
 * - 비파괴 원칙: 로컬 pro/ 자산·파일은 100% 보존, 공개 배포 스테이징에서만 /pro/를 리다이렉트 스텁으로 분리
 */
(function () {
  'use strict';

  var FREE_ONLY_PUBLIC = true;
  var OWNER_SS_KEY = 'valus_local_owner_full_v1';

  var isCapacitorApp = false;
  try {
    isCapacitorApp = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  } catch (e) {}

  var host = String(window.location.hostname || '').toLowerCase();
  var port = String(window.location.port || '');
  var isLocalOwnerHost = !isCapacitorApp && (host === '127.0.0.1' || (host === 'localhost' && port !== ''));

  var path = String(window.location.pathname || '');
  var search = String(window.location.search || '');
  var isProPath = /\/pro(?:\/|\/index\.html)?$/i.test(path);

  // 소유자 로컬 모드 판정 (공개 웹에서는 어떤 쿼리 파라미터로도 절대 true 불가)
  var ownerFullActive = false;
  if (isLocalOwnerHost) {
    try {
      if (/[?&]owner=1(?:&|$)/.test(search) || isProPath) {
        sessionStorage.setItem(OWNER_SS_KEY, '1');
      } else if (/[?&]owner=0(?:&|$)/.test(search)) {
        sessionStorage.removeItem(OWNER_SS_KEY);
      }
      ownerFullActive = sessionStorage.getItem(OWNER_SS_KEY) === '1';
    } catch (e) {
      ownerFullActive = /[?&]owner=1(?:&|$)/.test(search) || isProPath;
    }
  }

  var enforceFreeOnly = FREE_ONLY_PUBLIC && !ownerFullActive;
  window.VALUS_FREE_ONLY_MODE = enforceFreeOnly;
  window.VALUS_LOCAL_OWNER_HOST = isLocalOwnerHost;

  // 1) 공개 웹/앱에서 /pro/ 직접 접근 시 예외 없이 무료 메인으로 즉시 리다이렉트
  if (!isLocalOwnerHost && isProPath) {
    try { window.location.replace('../index.html'); } catch (e) {}
    return;
  }

  // 2) 무료버전 단독 모드일 때 첫 페인트 전 모든 PRO·유료·페이월 UI 비노출 CSS 주입
  if (enforceFreeOnly) {
    try {
      var css = [
        'html body a[href*="/pro/"],',
        'html body a[href*="./pro"],',
        'html body a[href*="../pro"],',
        'html body .site-header .header-action[href*="pro"],',
        'html body .home-pro-slim-banner,',
        'html body .radar-pro-link,',
        'html body .pro-bridge-bar,',
        'html body .pro-bridge-cta,',
        'html body .toss-sub-cta-card,',
        'html body .toss-sub-cta-btn,',
        'html body #map-pro-auth-btn,',
        'html body .map-pro-auth-btn,',
        'html body #valus-paywall-modal,',
        'html body .tr-report-paywall,',
        'html body .asset-pro-btn-main,',
        'html body .asset-pro-btn-code,',
        'html body .vic-pro-overlay-btn,',
        'html body .pro-upsell-card,',
        'html body .nav-pro-link,',
        'html body .tk-store-btn,',
        'html body [data-store-key],',
        'html body #slide-toolkits,',
        'html body [data-cat="guide"] {',
        '  display: none !important;',
        '  visibility: hidden !important;',
        '  pointer-events: none !important;',
        '}'
      ].join('\n');
      var styleEl = document.createElement('style');
      styleEl.id = 'valus-free-only-css';
      styleEl.textContent = css;
      (document.head || document.documentElement).appendChild(styleEl);
    } catch (e) {}
  }

  function neutralizePaywall() {
    if (!enforceFreeOnly) return;
    window.openValusPaywallModal = function () {
      if (typeof window.showValusToast === 'function') {
        window.showValusToast('현재 무료 버전의 모든 핵심 기능을 자유롭게 체험하실 수 있습니다.');
      }
      return false;
    };
    try {
      var modal = document.getElementById('valus-paywall-modal');
      if (modal) modal.classList.remove('open');
      document.querySelectorAll('.site-header a.header-action[href*="pro"], .mobile-cat-pill[href*="pro"], .home-pro-slim-banner, .toss-sub-cta-card, .pro-bridge-bar, #map-pro-auth-btn').forEach(function (el) {
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });
    } catch (e) {}
  }

  // 3) 소유자 로컬 PC(127.0.0.1:8780) 전용 전환 배지 (공개 웹·모바일 앱에서는 절대 생성 안 됨)
  function mountLocalOwnerDock() {
    if (!isLocalOwnerHost || !document.body) return;
    if (document.getElementById('valus-owner-local-dock')) return;

    var dock = document.createElement('div');
    dock.id = 'valus-owner-local-dock';
    dock.setAttribute('aria-label', '로컬 소유자 전용 완성본 전환');
    dock.style.cssText = [
      'position:fixed',
      'left:14px',
      'bottom:54px',
      'z-index:99999',
      'display:inline-flex',
      'align-items:center',
      'gap:6px',
      'padding:6px 10px',
      'border-radius:999px',
      'background:rgba(15,23,42,0.92)',
      'color:#f8fafc',
      'font-family:Pretendard,-apple-system,sans-serif',
      'font-size:12px',
      'font-weight:700',
      'box-shadow:0 6px 20px rgba(0,0,0,0.22)',
      'backdrop-filter:blur(8px)'
    ].join(';');

    var btnStyle = 'border:0;border-radius:999px;padding:4px 9px;font-size:11px;font-weight:800;cursor:pointer;font-family:inherit;text-decoration:none;display:inline-flex;align-items:center;';

    if (ownerFullActive) {
      dock.innerHTML =
        '<span style="color:#fbbf24;">👑 로컬 완성본 모드</span>' +
        (!isProPath ? '<a href="./pro/" style="' + btnStyle + 'background:#fbbf24;color:#111827;">PRO 포털 열기</a>' : '<a href="../index.html?owner=1" style="' + btnStyle + 'background:#3b82f6;color:#fff;">완성본 메인</a>') +
        '<button type="button" id="valus-owner-to-free" style="' + btnStyle + 'background:rgba(255,255,255,0.16);color:#fff;">대중 무료화면 보기</button>';
    } else {
      dock.innerHTML =
        '<span style="color:#94a3b8;">🔒 로컬 전용 · 대중 무료화면</span>' +
        '<button type="button" id="valus-owner-to-full" style="' + btnStyle + 'background:#fbbf24;color:#111827;">👑 완성본(PRO) 열기</button>';
    }

    document.body.appendChild(dock);

    var toFull = document.getElementById('valus-owner-to-full');
    if (toFull) {
      toFull.onclick = function () {
        try { sessionStorage.setItem(OWNER_SS_KEY, '1'); } catch (e) {}
        var u = new URL(window.location.href);
        u.searchParams.set('owner', '1');
        window.location.href = u.toString();
      };
    }
    var toFree = document.getElementById('valus-owner-to-free');
    if (toFree) {
      toFree.onclick = function () {
        try { sessionStorage.removeItem(OWNER_SS_KEY); } catch (e) {}
        if (isProPath) {
          window.location.href = '../index.html?owner=0';
        } else {
          var u = new URL(window.location.href);
          u.searchParams.set('owner', '0');
          window.location.href = u.toString();
        }
      };
    }
  }

  neutralizePaywall();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      neutralizePaywall();
      mountLocalOwnerDock();
    });
  } else {
    mountLocalOwnerDock();
  }
  window.addEventListener('load', function () {
    neutralizePaywall();
    mountLocalOwnerDock();
  });
})();
