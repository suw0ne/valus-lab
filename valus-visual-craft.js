/**
 * VALUS LAB v43.0 — 프리미엄 입체감 · 생동감 인터랙션 엔진
 * - 60fps 3D 틸트 & 마우스 스페큘러 하이라이트 (PC 포인터 전용 · 모바일 과부하 0%)
 * - 라이브 KPI 숫자 부드러운 카운트업 + 라이브 펄스 도트 주입
 * - 지도 줌인 시 3D 입체 건물 자동 활성화 + 뷰 전환 스태거드 리빌
 * - prefers-reduced-motion 100% 존중 · 추가 비용 0원
 */
(function () {
  'use strict';

  if (window.__valusVisualCraftLoaded) return;
  window.__valusVisualCraftLoaded = true;

  var prefersReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var isFinePointer = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

  // 1. 3D 틸트 & 스페큘러 글래스 하이라이트 바인딩 (PC 포인터 전용)
  var TILT_SELECTORS = '.home-asset-card, .home-mf-card, .macro-kpi-card, .tier-card, .vph-kpi, .vts-m-card';

  function bindTiltCards(root) {
    if (prefersReduced || !isFinePointer) return;
    var nodes = (root || document).querySelectorAll(TILT_SELECTORS);
    nodes.forEach(function (card) {
      if (card.dataset.vvcTilt === '1') return;
      card.dataset.vvcTilt = '1';
      card.classList.add('vvc-tilt-card');

      var rafId = 0;
      card.addEventListener('mousemove', function (ev) {
        if (rafId) return;
        rafId = window.requestAnimationFrame(function () {
          rafId = 0;
          var rect = card.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          var px = (ev.clientX - rect.left) / rect.width;
          var py = (ev.clientY - rect.top) / rect.height;
          var rotY = (px - 0.5) * 7.5;
          var rotX = (0.5 - py) * 7.5;
          card.style.setProperty('--vvc-mx', (px * 100).toFixed(1) + '%');
          card.style.setProperty('--vvc-my', (py * 100).toFixed(1) + '%');
          card.style.transform = 'perspective(880px) rotateX(' + rotX.toFixed(2) + 'deg) rotateY(' + rotY.toFixed(2) + 'deg) translateY(-3px)';
        });
      });

      card.addEventListener('mouseleave', function () {
        card.style.transform = '';
      });
    });
  }

  // 2. 라이브 KPI 숫자 부드러운 카운트업 (토스증권·애플 스타일)
  function animateCountEl(el) {
    if (prefersReduced || !el || el.dataset.vvcCounted === '1') return;
    var raw = (el.textContent || '').trim();
    var m = raw.match(/^([^0-9+-]*)([+-]?\d[\d,]*(?:\.\d+)?)(.*)$/);
    if (!m) return;
    var prefix = m[1];
    var numStr = m[2].replace(/,/g, '');
    var suffix = m[3];
    var target = parseFloat(numStr);
    if (!Number.isFinite(target) || target === 0) return;

    var decimals = (numStr.indexOf('.') !== -1) ? numStr.split('.')[1].length : 0;
    var useComma = m[2].indexOf(',') !== -1;
    el.dataset.vvcCounted = '1';

    var start = target * 0.72;
    var t0 = performance.now();
    var dur = 540;

    function tick(now) {
      var p = Math.min(1, (now - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      var cur = start + (target - start) * eased;
      var formatted = decimals > 0
        ? cur.toFixed(decimals)
        : Math.round(cur).toString();
      if (useComma) {
        var parts = formatted.split('.');
        parts[0] = Number(parts[0]).toLocaleString('ko-KR');
        formatted = parts.join('.');
      }
      el.textContent = prefix + formatted + suffix;
      if (p < 1) window.requestAnimationFrame(tick);
      else el.textContent = raw;
    }
    window.requestAnimationFrame(tick);
  }

  // 3. 실시간 연동 영역에 라이브 펄스 도트 주입
  function injectLiveDots() {
    var targets = [
      document.querySelector('.home-mf-title'),
      document.getElementById('mk-updated'),
      document.querySelector('.vph-kicker')
    ].filter(Boolean);
    targets.forEach(function (el) {
      if (el.querySelector('.vvc-live-dot')) return;
      var dot = document.createElement('span');
      dot.className = 'vvc-live-dot';
      dot.setAttribute('aria-hidden', 'true');
      el.insertBefore(dot, el.firstChild);
    });
  }

  // 4. 뷰 전환 시 카드 스태거드 등장 & 동적 카드 3D 틸트 재바인딩
  function applyViewVitality(viewName) {
    if (prefersReduced) return;
    var activeSec = document.querySelector('section[data-view="' + (viewName || 'home') + '"]') || document.querySelector('section.view-active');
    if (!activeSec) return;
    bindTiltCards(activeSec);
    injectLiveDots();

    if (viewName !== 'map') {
      var cards = activeSec.querySelectorAll('.home-asset-card, .macro-kpi-card, .tier-card, .vph-card');
      cards.forEach(function (c, i) {
        c.classList.remove('vvc-stagger');
        c.style.setProperty('--vvc-delay', Math.min(280, i * 45) + 'ms');
        void c.offsetWidth;
        c.classList.add('vvc-stagger');
      });
    }
    setTimeout(function () {
      activeSec.querySelectorAll('.macro-kpi-val, .vph-kpi-v').forEach(animateCountEl);
    }, 180);
  }

  // 5. 지도 확대 시(zoom >= 13.6) 3D 입체 건물 자동 활성화로 생동감 부여
  var auto3DBound = false;
  function attachMap3DAutoElevation() {
    if (auto3DBound) return;
    var map = typeof window.valusMapInst !== 'undefined' ? window.valusMapInst : null;
    if (!map || typeof map.on !== 'function') return;
    auto3DBound = true;
    map.on('zoomend', function () {
      if (!map.isStyleLoaded()) return;
      var z = map.getZoom();
      if (z >= 13.6) {
        if (typeof window.mount3DBuildingsLayer === 'function') window.mount3DBuildingsLayer();
        if (map.getLayer('valus-3d-buildings')) {
          map.setLayoutProperty('valus-3d-buildings', 'visibility', 'visible');
        }
      }
    });
  }

  function init() {
    bindTiltCards(document);
    injectLiveDots();
    applyViewVitality(document.body ? (document.body.getAttribute('data-active-view') || 'home') : 'home');
    setInterval(attachMap3DAutoElevation, 1200);

    // 동적으로 마운트되는 카드(플랫폼·토스증권·상세 시트) 자동 틸트 적용
    if (typeof window.MutationObserver === 'function') {
      var mutTimer = 0;
      new MutationObserver(function () {
        if (mutTimer) return;
        mutTimer = window.setTimeout(function () {
          mutTimer = 0;
          bindTiltCards(document);
          injectLiveDots();
        }, 160);
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  window.addEventListener('valus:view-changed', function (ev) {
    var v = ev && ev.detail ? ev.detail.view : 'home';
    setTimeout(function () { applyViewVitality(v); }, 40);
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
