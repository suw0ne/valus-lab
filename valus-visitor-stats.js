/* ==========================================================================
   VALUS LAB v56.0 — 0원 쿠키리스 실시간 접속자 통계 (valus-visitor-stats.js)
   - Abacus 공개 카운터 API (CORS *, 가입 없음, 개인정보·쿠키 0%) 연동
   - 세션당 1회 중복 방지 카운트 + 로컬 미리보기 오염 방지(GET 조회)
   - 홈 1줄 라이브 스트립 + 클릭 시 상세 모달 (오늘/누적/내 방문/기능 인기/7일 추이)
   ========================================================================== */
(function () {
  'use strict';

  var NS = 'valus-lab-kr-live';
  var API_BASE = 'https://abacus.jasoncameron.dev';
  var LOCAL_KEY = 'valus_visitor_local_v1';
  var SESS_TOTAL_KEY = 'valus_sess_counted_total_v1';
  var SESS_FEAT_PREFIX = 'valus_sess_feat_';

  var FEATURES = [
    { key: 'feat-map', cat: 'map', label: '🗺️ 전국 43,973 아파트 실거래 지도', color: '#5344f5' },
    { key: 'feat-kr', cat: 'kr', label: '📈 한·미 16,537 전종목 주식 · 채권', color: '#e11d48' },
    { key: 'feat-btc', cat: 'btc', label: '₿ 업비트·바이낸스 코인 전종목 · 김프', color: '#f59e0b' },
    { key: 'feat-calc', cat: 'simulator', label: '🧮 세금 · 대출 · 청약 계산기 모음', color: '#3182f6' }
  ];

  var state = {
    liveOk: false,
    isLocalHost: false,
    today: 0,
    total: 0,
    localVisits: 1,
    dailyMap: {},
    features: { 'feat-map': 0, 'feat-calc': 0, 'feat-kr': 0, 'feat-btc': 0 },
    loading: true
  };

  function esc(s) {
    if (window.ValusSecurity && typeof window.ValusSecurity.escHtml === 'function') {
      return window.ValusSecurity.escHtml(s);
    }
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmtNum(n) {
    return (Math.max(0, Math.round(Number(n) || 0))).toLocaleString('ko-KR');
  }

  function getKstDateKey(offsetDays) {
    var d = new Date(Date.now() + 9 * 3600 * 1000 + (offsetDays || 0) * 86400 * 1000);
    var y = d.getUTCFullYear();
    var m = String(d.getUTCMonth() + 1).padStart(2, '0');
    var day = String(d.getUTCDate()).padStart(2, '0');
    return y + m + day;
  }

  function getKstShortLabel(offsetDays) {
    var d = new Date(Date.now() + 9 * 3600 * 1000 + (offsetDays || 0) * 86400 * 1000);
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate();
  }

  function loadLocalData() {
    var base = { visits: 0, days: {}, feats: {} };
    try {
      var raw = localStorage.getItem(LOCAL_KEY);
      if (raw) {
        var parsed = window.ValusSecurity && window.ValusSecurity.safeJsonParse
          ? window.ValusSecurity.safeJsonParse(raw, base)
          : JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          base.visits = Number(parsed.visits) || 0;
          base.days = parsed.days && typeof parsed.days === 'object' ? parsed.days : {};
          base.feats = parsed.feats && typeof parsed.feats === 'object' ? parsed.feats : {};
        }
      }
    } catch (e) {}
    return base;
  }

  function saveLocalData(data) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function fetchCounter(action, key) {
    var url = API_BASE + '/' + action + '/' + encodeURIComponent(NS) + '/' + encodeURIComponent(key);
    return fetch(url, { method: 'GET', mode: 'cors', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { return d && typeof d.value === 'number' ? d.value : null; })
      .catch(function () { return null; });
  }

  function syncCounters(forceRefresh) {
    var host = (location.hostname || '').toLowerCase();
    state.isLocalHost = host === '127.0.0.1' || host === 'localhost' || host === '';

    var todayKey = 'day-' + getKstDateKey(0);
    var local = loadLocalData();
    var alreadyCounted = false;
    try { alreadyCounted = sessionStorage.getItem(SESS_TOTAL_KEY) === '1'; } catch (e) {}

    if (!alreadyCounted && !forceRefresh) {
      local.visits = (Number(local.visits) || 0) + 1;
      local.days[todayKey] = (Number(local.days[todayKey]) || 0) + 1;
      saveLocalData(local);
      try { sessionStorage.setItem(SESS_TOTAL_KEY, '1'); } catch (e) {}
    }

    state.localVisits = Math.max(1, Number(local.visits) || 1);
    state.dailyMap = local.days || {};

    // 배포 도메인(suw0ne.github.io)에서는 세션당 1회 hit, 로컬에서는 미생성 일자 키 404 방지 위해 total만 조회
    var mode = (!state.isLocalHost && !alreadyCounted && !forceRefresh) ? 'hit' : 'get';

    var jobs = [
      fetchCounter(mode, 'total'),
      state.isLocalHost ? Promise.resolve(null) : fetchCounter(mode, todayKey)
    ];

    Promise.all(jobs).then(function (res) {
      var totalVal = res[0];
      var todayVal = res[1];
      if (typeof totalVal === 'number') {
        state.liveOk = true;
        state.total = totalVal;
      } else {
        state.total = Math.max(state.total, state.localVisits);
      }
      if (typeof todayVal === 'number') {
        state.liveOk = true;
        state.today = todayVal;
        local.days[todayKey] = Math.max(Number(local.days[todayKey]) || 0, todayVal);
        saveLocalData(local);
        state.dailyMap = local.days;
      } else {
        state.today = Math.max(1, Number(local.days[todayKey]) || 1);
      }
      state.loading = false;
      renderBar();
      renderModalIfOpen();
    });
  }

  function syncFeatureCounts() {
    var local = loadLocalData();
    var jobs = FEATURES.map(function (f) { return fetchCounter('get', f.key); });
    Promise.all(jobs).then(function (vals) {
      FEATURES.forEach(function (f, idx) {
        var v = vals[idx];
        var lv = Number(local.feats[f.key]) || 0;
        state.features[f.key] = typeof v === 'number' ? Math.max(v, lv) : lv;
      });
      renderModalIfOpen();
    });
  }

  function trackFeature(cat) {
    var target = null;
    if (cat === 'map') target = 'feat-map';
    else if (cat === 'simulator' || cat === 'platform') target = 'feat-calc';
    else if (cat === 'kr') target = 'feat-kr';
    else if (cat === 'btc') target = 'feat-btc';
    if (!target) return;

    var sessKey = SESS_FEAT_PREFIX + target;
    try {
      if (sessionStorage.getItem(sessKey) === '1') return;
      sessionStorage.setItem(sessKey, '1');
    } catch (e) {}

    var local = loadLocalData();
    local.feats[target] = (Number(local.feats[target]) || 0) + 1;
    saveLocalData(local);
    state.features[target] = Math.max(Number(state.features[target]) || 0, local.feats[target]);

    if (!state.isLocalHost) {
      fetchCounter('hit', target).then(function (v) {
        if (typeof v === 'number') state.features[target] = v;
      });
    }
  }

  function renderBar() {
    // v68.0: 메인 첫 화면 품격 보존 — 방문자 통계 바는 푸터 메타 상단에 단정히 배치
    var host = document.querySelector('.footer-meta') || document.getElementById('vtoss-home-feed');
    if (!host) return;

    var bar = document.getElementById('valus-stats-bar');
    if (!bar) {
      bar = document.createElement('button');
      bar.type = 'button';
      bar.id = 'valus-stats-bar';
      bar.className = 'vstat-bar';
      bar.style.marginBottom = '10px';
      bar.setAttribute('aria-label', '실시간 접속 통계 상세 보기');
      bar.onclick = openModal;
      host.insertBefore(bar, host.firstChild);
    }

    var badgeTxt = state.liveOk ? 'LIVE 접속' : (state.loading ? '집계 중' : '내 기기');
    bar.innerHTML =
      '<span class="vstat-bar-left">' +
        '<span class="vstat-live-badge"><span class="vstat-dot"></span>' + esc(badgeTxt) + '</span>' +
        '<span class="vstat-metrics">' +
          '<span class="vstat-metric accent">오늘 <strong>' + esc(fmtNum(state.today)) + '</strong>명</span>' +
          '<span class="vstat-metric">누적 <strong>' + esc(fmtNum(state.total)) + '</strong>회</span>' +
          '<span class="vstat-metric">내 방문 <strong>' + esc(fmtNum(state.localVisits)) + '</strong>회</span>' +
        '</span>' +
      '</span>' +
      '<span class="vstat-bar-more">통계 보기 ›</span>';
  }

  function ensureModal() {
    var bd = document.getElementById('valus-stats-backdrop');
    if (bd) return bd;
    bd = document.createElement('div');
    bd.id = 'valus-stats-backdrop';
    bd.className = 'vstat-backdrop';
    bd.innerHTML = '<div class="vstat-modal" id="valus-stats-modal" role="dialog" aria-modal="true" aria-label="실시간 접속자 통계"></div>';
    bd.addEventListener('click', function (e) {
      if (e.target === bd) closeModal();
    });
    document.body.appendChild(bd);
    return bd;
  }

  function closeModal() {
    var bd = document.getElementById('valus-stats-backdrop');
    if (bd) bd.classList.remove('open');
  }

  function renderModal() {
    var bd = ensureModal();
    var box = bd.querySelector('#valus-stats-modal');
    if (!box) return;

    // 최근 7일 추이 데이터 구성
    var days = [];
    var maxDay = 1;
    for (var i = -6; i <= 0; i++) {
      var k = 'day-' + getKstDateKey(i);
      var val = i === 0 ? Math.max(state.today, Number(state.dailyMap[k]) || 0) : (Number(state.dailyMap[k]) || 0);
      if (val > maxDay) maxDay = val;
      days.push({ lbl: i === 0 ? '오늘' : getKstShortLabel(i), val: val, isToday: i === 0 });
    }

    var dayBarsHtml = days.map(function (d) {
      var h = d.val > 0 ? Math.max(12, Math.round((d.val / maxDay) * 44)) : 4;
      return '<div class="vstat-day-col' + (d.isToday ? ' today' : '') + '">' +
        '<span class="vstat-day-num">' + esc(fmtNum(d.val)) + '</span>' +
        '<span class="vstat-day-bar" style="height:' + h + 'px;"></span>' +
        '<span class="vstat-day-lbl">' + esc(d.lbl) + '</span>' +
      '</div>';
    }).join('');

    // 기능별 인기 비중 계산
    var featTotal = 0;
    FEATURES.forEach(function (f) { featTotal += (Number(state.features[f.key]) || 0); });
    var featHtml = FEATURES.map(function (f) {
      var c = Number(state.features[f.key]) || 0;
      var pct = featTotal > 0 ? Math.round((c / featTotal) * 100) : 0;
      return '<div class="vstat-feat-row">' +
        '<div class="vstat-feat-top"><span>' + esc(f.label) + '</span><strong>' + esc(fmtNum(c)) + '회 (' + pct + '%)</strong></div>' +
        '<div class="vstat-feat-track"><div class="vstat-feat-fill" style="width:' + Math.max(pct, c > 0 ? 6 : 0) + '%;background:' + f.color + ';"></div></div>' +
      '</div>';
    }).join('');

    var statusSub = state.liveOk
      ? '전세계 실시간 익명 카운터 연결됨' + (state.isLocalHost ? ' (로컬 미리보기 조회 모드)' : '')
      : '오프라인 · 내 기기 방문 이력 기준';

    box.innerHTML =
      '<div class="vstat-modal-head">' +
        '<div>' +
          '<h3 class="vstat-modal-title">📊 실시간 접속자 통계</h3>' +
          '<p class="vstat-modal-sub">' + esc(statusSub) + '</p>' +
        '</div>' +
        '<button type="button" class="vstat-x" id="vstat-close-x" aria-label="닫기">✕</button>' +
      '</div>' +

      '<div class="vstat-kpi-grid">' +
        '<div class="vstat-kpi primary"><span class="vstat-kpi-lbl">오늘 접속</span><span class="vstat-kpi-val">' + esc(fmtNum(state.today)) + '명</span></div>' +
        '<div class="vstat-kpi"><span class="vstat-kpi-lbl">누적 접속</span><span class="vstat-kpi-val">' + esc(fmtNum(state.total)) + '회</span></div>' +
        '<div class="vstat-kpi"><span class="vstat-kpi-lbl">내 기기 방문</span><span class="vstat-kpi-val">' + esc(fmtNum(state.localVisits)) + '회</span></div>' +
      '</div>' +

      '<div class="vstat-sec-title"><span>인기 기능 실시간 조회</span><span class="vstat-sec-note">탭 진입 기준</span></div>' +
      '<div class="vstat-feat-list">' + featHtml + '</div>' +

      '<div class="vstat-sec-title"><span>최근 7일 추이 (KST)</span><span class="vstat-sec-note">오늘 글로벌 · 과거 로컬 기록</span></div>' +
      '<div class="vstat-chart-box"><div class="vstat-chart-bars">' + dayBarsHtml + '</div></div>' +

      '<p class="vstat-foot-note">쿠키·IP·개인정보 수집 0% · 세션당 1회 중복 방지 익명 카운트만 집계합니다.</p>' +

      '<div class="vstat-actions">' +
        '<button type="button" class="vstat-btn-sec" id="vstat-refresh-btn">🔄 새로고침</button>' +
        '<button type="button" class="vstat-btn-pri" id="vstat-close-btn">확인</button>' +
      '</div>';

    box.querySelector('#vstat-close-x').onclick = closeModal;
    box.querySelector('#vstat-close-btn').onclick = closeModal;
    box.querySelector('#vstat-refresh-btn').onclick = function () {
      syncCounters(true);
      syncFeatureCounts();
    };
  }

  function renderModalIfOpen() {
    var bd = document.getElementById('valus-stats-backdrop');
    if (bd && bd.classList.contains('open')) renderModal();
  }

  function openModal() {
    var bd = ensureModal();
    renderModal();
    bd.classList.add('open');
    syncFeatureCounts();
  }

  function hookTabNavigation() {
    // 홈 리렌더 시 통계 바 자동 유지 (MutationObserver)
    var feed = document.getElementById('vtoss-home-feed');
    if (feed && typeof MutationObserver !== 'undefined') {
      var mo = new MutationObserver(function () {
        if (!document.getElementById('valus-stats-bar')) renderBar();
      });
      mo.observe(feed, { childList: true });
    }

    // jumpToCategory 훅으로 탭 진입 익명 집계
    if (typeof window.jumpToCategory === 'function' && !window.jumpToCategory._vstatHooked) {
      var origJump = window.jumpToCategory;
      window.jumpToCategory = function (cat) {
        trackFeature(cat);
        return origJump.apply(this, arguments);
      };
      window.jumpToCategory._vstatHooked = true;
    }

    // URL 초기 ?cat= 반영
    try {
      var p = new URLSearchParams(location.search);
      var initCat = p.get('cat');
      if (initCat) trackFeature(initCat);
    } catch (e) {}
  }

  function init() {
    renderBar();
    hookTabNavigation();
    syncCounters(false);
    // valus-toss-ux.js가 늦게 DOM을 만들 경우 1회 보정
    setTimeout(function () {
      renderBar();
      hookTabNavigation();
    }, 450);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.ValusVisitorStats = {
    openModal: openModal,
    refresh: function () { syncCounters(true); syncFeatureCounts(); },
    getState: function () { return Object.assign({}, state); }
  };
})();
