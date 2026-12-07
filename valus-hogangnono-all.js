/**
 * VALUS LAB v49.0 — 호갱노노(Hogangnono) 1:1 UI/UX 완벽 재현 엔진 (valus-hogangnono-all.js)
 * - 전국 169개 아파트 2단 꼬리 말풍선(▼) 가격 핀 · 60fps 뷰포트 동적 렌더링
 * - 상단 단일 슬림 필터 바(매매/전세/평당가/갭/변동률 · 조건 필터 드로어 · 학원가 · 인기TOP10)
 * - 좌측 392px 호갱노노 로얄 퍼플 헤더 · 급상승 인기 티커 · 실시간 뷰포트 아파트 목록 동기화
 * - PC 좌측 패널(지도 무가림) / 모바일 82vh 바텀시트: 보라 히어로 + 4탭(시세·차트 | 단지정보 | 학군·교통 | 이야기)
 * - 보안: escHtml + ValusSecurity.stripPII + rel="noopener noreferrer" 100% 준수
 */
(function () {
  'use strict';

  if (window.ValusHogangnonoAll) return;

  var STORY_KEY = 'valus_vhn_stories_v1';
  var FAV_KEY = 'valus_vhn_favs_v1';

  var ACADEMY_ZONES = [
    { name: '대치동 학원가', count: '1,020+', lat: 37.4995, lng: 127.0602 },
    { name: '목동 학원가', count: '680+', lat: 37.5305, lng: 126.8742 },
    { name: '중계 은행사거리', count: '440+', lat: 37.6512, lng: 127.0772 },
    { name: '분당 수내·정자 학원가', count: '520+', lat: 37.3762, lng: 127.1155 },
    { name: '평촌 학원가', count: '480+', lat: 37.3865, lng: 126.9602 },
    { name: '수지 풍덕천 학원가', count: '310+', lat: 37.3248, lng: 127.0952 },
    { name: '인천 송도 학원가', count: '350+', lat: 37.3915, lng: 126.6485 },
    { name: '부산 해운대 좌동·센텀', count: '410+', lat: 35.1715, lng: 129.1745 },
    { name: '대구 수성 범어·만촌', count: '560+', lat: 35.8598, lng: 128.6342 },
    { name: '대전 둔산 학원가', count: '390+', lat: 36.3528, lng: 127.3888 }
  ];

  var state = {
    map: null,
    apts: [],
    markers: [],
    acadMarkers: [],
    mode: 'sale', // sale | jeonse | pyeong | gap | chg
    priceRange: 'all', // all | u10 | 10_20 | 20_30 | o30
    minUnits: 0, // 0 | 500 | 1000 | 2000
    ageMode: 'all', // all | y5 | y10 | y20p
    regionJump: '서울',
    filter: 'all',
    activeLayer: 'apt', // apt | cheongyak | school | dev
    openPop: '', // region | mode | price | cond | ''
    acadVisible: false,
    sunSeason: 'equinox',
    sunHour: 13,
    selectedId: '',
    detailTab: 'price', // price | budget | deal | info | story
    tradeType: 'S', // S(매매) | J(전세) | W(월세)
    molitMap: {},
    areaScale: 1.0,
    compareIds: [],
    favIds: [],
    stories: {},
    renderTimer: null,
    tickerIdx: 0,
    mounted: false
  };

  function esc(v) {
    if (window.ValusSecurity && typeof window.ValusSecurity.escHtml === 'function') {
      return window.ValusSecurity.escHtml(v);
    }
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function loadLocal(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      if (window.ValusSecurity && window.ValusSecurity.safeJsonParse) {
        return window.ValusSecurity.safeJsonParse(raw, fallback) || fallback;
      }
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function saveLocal(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  function fmtUk(v) {
    return (Number(v) || 0).toFixed(1) + '억';
  }

  function getFilteredApts() {
    return state.apts.filter(function (a) {
      if (state.filter !== 'all') {
        if (!Array.isArray(a.tags) || a.tags.indexOf(state.filter) === -1) return false;
      }
      var p = Number(a.price_uk) || 0;
      if (state.priceRange === 'u10' && p > 10) return false;
      if (state.priceRange === '10_20' && (p <= 10 || p > 20)) return false;
      if (state.priceRange === '20_30' && (p <= 20 || p > 30)) return false;
      if (state.priceRange === 'o30' && p < 30) return false;
      if (state.minUnits > 0 && (Number(a.units) || 0) < state.minUnits) return false;
      var age = Math.max(0, 2026 - (Number(a.year) || 2015));
      if (state.ageMode === 'y5' && age > 5) return false;
      if (state.ageMode === 'y10' && age > 10) return false;
      if (state.ageMode === 'y20p' && age < 20) return false;
      return true;
    });
  }

  function formatPinText(ap, mode) {
    if (mode === 'jeonse') {
      return { top: '전세 ' + ap.j_ratio + '%', main: fmtUk(ap.jeonse_uk), cls: 'mode-jeonse' };
    }
    if (mode === 'pyeong') {
      var pyTxt = ap.py_man >= 10000 ? (ap.py_man / 10000).toFixed(2) + '억' : ap.py_man.toLocaleString('ko-KR') + '만';
      return { top: ap.short, main: pyTxt + '/평', cls: 'mode-pyeong' };
    }
    if (mode === 'gap') {
      return { top: ap.short + ' 갭', main: fmtUk(ap.gap_uk), cls: 'mode-gap' };
    }
    if (mode === 'chg') {
      var sign = ap.chg_pct > 0 ? '+' : '';
      var cls = ap.chg_pct >= 2.0 ? 'mode-chg-up' : (ap.chg_pct <= 0.6 ? 'mode-chg-down' : 'mode-chg-flat');
      return { top: ap.short, main: sign + ap.chg_pct.toFixed(1) + '%', cls: cls };
    }
    var tier = ap.price_uk >= 28 ? 'tier-high' : (ap.price_uk >= 14 ? 'tier-mid' : 'tier-low');
    var fire = (ap.tags && ap.tags.indexOf('신고가') !== -1) ? '🔥' : '';
    return { top: fire + '34평 ' + ap.short, main: fmtUk(ap.price_uk), cls: 'mode-sale ' + tier };
  }

  function clearMarkers() {
    state.markers.forEach(function (m) { m.remove(); });
    state.markers = [];
  }

  // 좌측 호갱노노 사이드바에 현재 지도 화면 아파트 목록 실시간 동기화
  function renderSidebarAptList(inView) {
    var quickList = document.getElementById('map-quick-list');
    if (!quickList) return;
    var box = document.getElementById('vhn-side-list');
    if (!box) {
      box = document.createElement('div');
      box.id = 'vhn-side-list';
      box.className = 'vhn-side-list';
      quickList.insertBefore(box, quickList.firstChild);
    }
    // 청약·학군·호재 탭 선택 시에는 해당 전용 목록이 좌측 맨 위에 바로 보이도록 아파트 목록 숨김
    box.style.display = state.activeLayer === 'apt' ? '' : 'none';
    if (state.activeLayer !== 'apt') return;
    var slice = inView.slice(0, 18);
    if (!slice.length) {
      box.innerHTML = '<div class="vhn-side-head"><span>이 지역 아파트 0건</span><span>지도를 이동해 보세요</span></div>';
      return;
    }
    box.innerHTML =
      '<div class="vhn-side-head">' +
        '<span>💜 현재 지도 아파트 (' + inView.length + '곳)</span>' +
        '<span>84㎡ 참고 실거래</span>' +
      '</div>' +
      slice.map(function (a) {
        var fire = (a.tags && a.tags.indexOf('신고가') !== -1) ? '<span style="color:#f04452;font-size:0.68rem;">🔥신고가</span>' : '';
        var tb = a.tier_badge ? '<span class="vhn-tier-chip' + (a.tier_badge.indexOf('지방') === 0 ? ' local' : '') + '">' + esc(a.tier_badge) + '</span>' : '';
        var act = a.id === state.selectedId ? ' is-active' : '';
        return (
          '<button type="button" class="vhn-side-row' + act + '" data-side-apt="' + esc(a.id) + '">' +
            '<div style="min-width:0;">' +
              '<div class="vhn-side-name">' + esc(a.name) + ' ' + tb + ' ' + fire + '</div>' +
              '<div class="vhn-side-meta">' + esc(a.gu + ' ' + a.dong) + ' · ' + a.units.toLocaleString('ko-KR') + '세대 · ' + a.year + '년</div>' +
            '</div>' +
            '<div class="vhn-side-price">' +
              '<strong>' + fmtUk(a.price_uk) + '</strong>' +
              '<small>전세 ' + fmtUk(a.jeonse_uk) + ' (' + a.j_ratio + '%)</small>' +
            '</div>' +
          '</button>'
        );
      }).join('');

    box.querySelectorAll('[data-side-apt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (typeof window.closeHgnMobileDrawer === 'function') window.closeHgnMobileDrawer();
        openAptDetail(btn.dataset.sideApt, true);
      });
    });
  }

  function renderViewportMarkers() {
    if (!state.map || typeof maplibregl === 'undefined' || !state.apts.length) return;
    clearMarkers();

    var zoom = state.map.getZoom();
    var countEl = document.getElementById('vhn-visible-count');
    var list = getFilteredApts();

    // 구형 자치구 오버레이는 항상 숨기고 호갱노노·네이버부동산식 클린 클러스터/핀만 단독 노출
    if (document.body) {
      document.body.classList.add('vhn-hide-region-bubbles');
    }

    var bounds = state.map.getBounds();
    var pad = 0.03;
    var inView = list.filter(function (a) {
      return a.lat >= bounds.getSouth() - pad && a.lat <= bounds.getNorth() + pad &&
             a.lng >= bounds.getWest() - pad && a.lng <= bounds.getEast() + pad;
    });

    inView.sort(function (a, b) {
      if (a.id === state.selectedId) return -1;
      if (b.id === state.selectedId) return 1;
      var fa = (a.tags && a.tags.indexOf('신고가') !== -1) ? 1 : 0;
      var fb = (b.tags && b.tags.indexOf('신고가') !== -1) ? 1 : 0;
      if (fa !== fb) return fb - fa;
      return (b.units || 0) - (a.units || 0);
    });

    renderSidebarAptList(inView.length ? inView : list);

    // 1. 광역 뷰 (zoom < 11.2): 네이버부동산·호갱노노식 깔끔한 시·구 평균 시세 클러스터 버블
    if (zoom < 11.2) {
      var groups = {};
      (inView.length ? inView : list).forEach(function (a) {
        var key = zoom < 9.5 ? (a.city || a.gu) : (a.gu || a.city);
        if (!groups[key]) groups[key] = { name: key, sumPrice: 0, sumLat: 0, sumLng: 0, cnt: 0 };
        groups[key].sumPrice += (Number(a.price_uk) || 0);
        groups[key].sumLat += a.lat;
        groups[key].sumLng += a.lng;
        groups[key].cnt += 1;
      });
      var clusters = Object.keys(groups).map(function (k) {
        var g = groups[k];
        return {
          name: g.name,
          avg: g.sumPrice / g.cnt,
          lat: g.sumLat / g.cnt,
          lng: g.sumLng / g.cnt,
          cnt: g.cnt
        };
      }).sort(function (a, b) { return b.cnt - a.cnt || b.avg - a.avg; });

      var placedC = [];
      var shownC = 0;
      clusters.forEach(function (c) {
        var pt = state.map.project([c.lng, c.lat]);
        var hit = placedC.some(function (p) { return Math.abs(pt.x - p.x) < 92 && Math.abs(pt.y - p.y) < 48; });
        if (hit) return;
        placedC.push(pt);
        shownC++;

        var root = document.createElement('div');
        root.className = 'vhn-pin-root';
        root.style.zIndex = '16';

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'vhn-cluster';
        btn.setAttribute('aria-label', c.name + ' 평균 ' + fmtUk(c.avg));
        btn.innerHTML =
          '<span class="vhn-cluster-name">' + esc(c.name) + '</span>' +
          '<span class="vhn-cluster-price">' + esc(fmtUk(c.avg)) + '</span>';
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          state.map.flyTo({ center: [c.lng, c.lat], zoom: zoom < 9.5 ? 11.6 : 12.6, pitch: 0, bearing: 0, duration: 650 });
        });

        root.appendChild(btn);
        var mk = new maplibregl.Marker({ element: root, anchor: 'center' })
          .setLngLat([c.lng, c.lat])
          .addTo(state.map);
        state.markers.push(mk);
      });
      if (countEl) countEl.textContent = shownC + '권역 · ' + inView.length + '단지';
      return;
    }

    // 2. 동네·단지 뷰 (zoom >= 11.2): 확대 시 화면 내 모든 아파트 실거래 핀 노출 + 광역/중간 줌 0px 충돌 회피
    var minDx = zoom >= 13.8 ? 42 : (zoom >= 13.0 ? 58 : (zoom >= 12.4 ? 76 : 90));
    var minDy = zoom >= 13.8 ? 26 : (zoom >= 13.0 ? 36 : (zoom >= 12.4 ? 46 : 54));
    var maxPins = zoom >= 13.8 ? 220 : (zoom >= 12.8 ? 95 : (zoom >= 12.0 ? 44 : 24));
    var placedPts = [];
    var shown = [];

    for (var i = 0; i < inView.length && shown.length < maxPins; i++) {
      var ap = inView[i];
      var pt = state.map.project([ap.lng, ap.lat]);
      if (ap.id !== state.selectedId) {
        var overlaps = false;
        for (var j = 0; j < placedPts.length; j++) {
          if (Math.abs(pt.x - placedPts[j].x) < minDx && Math.abs(pt.y - placedPts[j].y) < minDy) {
            overlaps = true;
            break;
          }
        }
        if (overlaps) continue;
      }
      placedPts.push(pt);
      shown.push(ap);
    }

    if (countEl) countEl.textContent = shown.length + '/' + inView.length;

    shown.forEach(function (ap) {
      var info = formatPinText(ap, state.mode);
      var root = document.createElement('div');
      root.className = 'vhn-pin-root';
      root.style.zIndex = ap.id === state.selectedId ? '40' : '12';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vhn-pin ' + info.cls + (ap.id === state.selectedId ? ' is-active' : '');
      btn.setAttribute('aria-label', ap.name + ' ' + info.main);
      btn.innerHTML =
        '<span class="vhn-pin-top">' + esc(info.top) + '</span>' +
        '<span class="vhn-pin-main">' + esc(info.main) + '</span>';

      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        hideHoverTip();
        openAptDetail(ap.id, true);
      });
      btn.addEventListener('mouseenter', function () {
        showHoverTip(ap, btn);
      });
      btn.addEventListener('mouseleave', hideHoverTip);

      root.appendChild(btn);
      var mk = new maplibregl.Marker({ element: root, anchor: 'bottom' })
        .setLngLat([ap.lng, ap.lat])
        .addTo(state.map);
      state.markers.push(mk);
    });
  }

  function showHoverTip(ap, anchorEl) {
    if (!ap || !anchorEl || window.innerWidth < 768) return;
    var stage = document.querySelector('.hgn-map-stage');
    if (!stage) return;
    var tip = document.getElementById('vhn-hover-tip');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'vhn-hover-tip';
      tip.className = 'vhn-hover-tip';
      stage.appendChild(tip);
    }
    var hiTag = (ap.high_pct >= 100 || (ap.tags && ap.tags.indexOf('신고가') !== -1))
      ? '<span class="vhn-ht-badge">🔥신고가</span>' : '';
    var wStr = ap.wolse_dep ? ('월세 ' + ap.wolse_dep.toFixed(1) + '억/' + ap.wolse_man + '만') : '';
    tip.innerHTML =
      '<div class="vhn-ht-top"><strong>' + esc(ap.name) + '</strong>' + hiTag + '</div>' +
      '<div class="vhn-ht-meta">' + esc(ap.gu + ' ' + ap.dong) + ' · ' + (ap.units || 0).toLocaleString('ko-KR') + '세대 · ' + (ap.year || '') + '년</div>' +
      '<div class="vhn-ht-row"><span>최근 실거래 (' + esc(ap.last_date || '26.11') + ' · ' + (ap.last_floor || 12) + '층)</span><strong class="purple">' + fmtUk(ap.price_uk) + '</strong></div>' +
      '<div class="vhn-ht-row"><span>전세 (' + ap.j_ratio + '%)</span><strong class="teal">' + fmtUk(ap.jeonse_uk) + '</strong></div>' +
      (wStr ? '<div class="vhn-ht-row"><span>월세 참고</span><strong>' + esc(wStr) + '</strong></div>' : '');

    var sRect = stage.getBoundingClientRect();
    var aRect = anchorEl.getBoundingClientRect();
    var left = Math.min(Math.max(12, aRect.left - sRect.left - 70), Math.max(12, sRect.width - 252));
    var top = aRect.top - sRect.top - 118;
    if (top < 56) top = aRect.bottom - sRect.top + 8;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
    tip.classList.add('open');
  }

  function hideHoverTip() {
    var tip = document.getElementById('vhn-hover-tip');
    if (tip) tip.classList.remove('open');
  }

  function scheduleRender() {
    if (state.renderTimer) clearTimeout(state.renderTimer);
    state.renderTimer = setTimeout(renderViewportMarkers, 70);
  }

  function toggleAcademyOverlay(force) {
    state.acadVisible = typeof force === 'boolean' ? force : !state.acadVisible;
    state.acadMarkers.forEach(function (m) { m.remove(); });
    state.acadMarkers = [];

    var btn = document.getElementById('vhn-btn-acad');
    if (btn) btn.classList.toggle('is-acad-on', state.acadVisible);

    if (!state.acadVisible || !state.map || typeof maplibregl === 'undefined') return;
    ACADEMY_ZONES.forEach(function (z) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'vhn-acad-pin';
      el.textContent = '🏫 ' + z.name + ' (' + z.count + ')';
      el.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.map.flyTo({ center: [z.lng, z.lat], zoom: 13.3, duration: 750 });
      });
      var mk = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([z.lng, z.lat])
        .addTo(state.map);
      state.acadMarkers.push(mk);
    });
  }

  // 호갱노노 스타일 보라 면적 그라데이션 + 매매·전세 5년 동시 추이 SVG 차트
  function build5YearChartSvg(ap, scale) {
    var years = ['22', '23', '24', '25', '26'];
    var sales = (ap.sale_5y || [ap.price_uk]).map(function (v) { return Math.round(v * scale * 10) / 10; });
    var jeons = (ap.jeonse_5y || [ap.jeonse_uk]).map(function (v) { return Math.round(v * scale * 10) / 10; });
    var allVals = sales.concat(jeons);
    var minV = Math.min.apply(null, allVals) * 0.88;
    var maxV = Math.max.apply(null, allVals) * 1.09;
    var span = Math.max(0.5, maxV - minV);
    var W = 340, H = 148, padL = 22, padR = 22, padT = 22, padB = 24;

    function ptX(i) { return padL + (i / (years.length - 1)) * (W - padL - padR); }
    function ptY(v) { return padT + (1 - (v - minV) / span) * (H - padT - padB); }

    var sPts = sales.map(function (v, i) { return ptX(i).toFixed(1) + ',' + ptY(v).toFixed(1); }).join(' ');
    var jPts = jeons.map(function (v, i) { return ptX(i).toFixed(1) + ',' + ptY(v).toFixed(1); }).join(' ');
    var areaPts = ptX(0).toFixed(1) + ',' + (H - padB) + ' ' + sPts + ' ' + ptX(years.length - 1).toFixed(1) + ',' + (H - padB);

    var dots = sales.map(function (v, i) {
      var x = ptX(i), y = ptY(v), jy = ptY(jeons[i]);
      return (
        '<line x1="' + x.toFixed(1) + '" y1="' + padT + '" x2="' + x.toFixed(1) + '" y2="' + (H - padB) + '" stroke="#e8ecf1" stroke-dasharray="2 2"/>' +
        '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.8" fill="#ffffff" stroke="#5344f5" stroke-width="2.2"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (y - 8).toFixed(1) + '" text-anchor="middle" font-size="9.5" font-weight="800" fill="#4b3be8">' + v.toFixed(1) + '</text>' +
        '<circle cx="' + x.toFixed(1) + '" cy="' + jy.toFixed(1) + '" r="3" fill="#00a99d"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="#64748b">20' + years[i] + '</text>'
      );
    }).join('');

    return (
      '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block;background:#fafaff;border-radius:11px;border:1px solid #ece9ff;" role="img" aria-label="호갱노노식 5년 매매 전세 시세 추이">' +
        '<defs><linearGradient id="vhnAreaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5344f5" stop-opacity="0.22"/><stop offset="100%" stop-color="#5344f5" stop-opacity="0.01"/></linearGradient></defs>' +
        '<polygon fill="url(#vhnAreaGrad)" points="' + areaPts + '"/>' +
        '<polyline fill="none" stroke="#5344f5" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="' + sPts + '"/>' +
        '<polyline fill="none" stroke="#00a99d" stroke-width="2.1" stroke-dasharray="4 3" stroke-linecap="round" stroke-linejoin="round" points="' + jPts + '"/>' +
        dots +
      '</svg>' +
      '<div style="display:flex;gap:14px;margin-top:7px;font-size:0.71rem;font-weight:700;color:#4e5968;">' +
        '<span><i style="display:inline-block;width:10px;height:3px;background:#5344f5;vertical-align:middle;margin-right:4px;"></i>매매(억)</span>' +
        '<span><i style="display:inline-block;width:10px;height:3px;background:#00a99d;vertical-align:middle;margin-right:4px;"></i>전세(억)</span>' +
        '<span style="margin-left:auto;color:#8b95a1;">공개 실거래 참고</span>' +
      '</div>'
    );
  }

  function ensureDetailSheet() {
    var bd = document.getElementById('vhn-sheet-backdrop');
    if (bd) return bd;
    bd = document.createElement('div');
    bd.id = 'vhn-sheet-backdrop';
    bd.className = 'vhn-sheet-backdrop';
    bd.setAttribute('role', 'dialog');
    bd.setAttribute('aria-modal', 'false');
    bd.innerHTML = '<div class="vhn-sheet" id="vhn-sheet"></div>';
    bd.addEventListener('click', function (e) {
      if (e.target === bd) closeAptDetail();
    });
    document.body.appendChild(bd);
    return bd;
  }

  function closeAptDetail() {
    var bd = document.getElementById('vhn-sheet-backdrop');
    if (bd) bd.classList.remove('open');
    state.selectedId = '';
    scheduleRender();
  }

  function renderAptDetail(ap) {
    var bd = ensureDetailSheet();
    var sheet = document.getElementById('vhn-sheet');
    if (!sheet || !ap) return;

    var sc = state.areaScale;
    var pUk = Math.round(ap.price_uk * sc * 10) / 10;
    var jUk = Math.round(ap.jeonse_uk * sc * 10) / 10;
    var gUk = Math.max(0.1, Math.round((pUk - jUk) * 10) / 10);
    var pyLabel = sc === 0.76 ? '25평(59㎡)' : (sc === 1.32 ? '45평(114㎡)' : '34평(84㎡)');
    var age = Math.max(1, 2026 - (ap.year || 2015));
    var isFav = state.favIds.indexOf(ap.id) !== -1;
    var isCmp = state.compareIds.indexOf(ap.id) !== -1;
    var stories = state.stories[ap.id] || [];
    var dtab = state.detailTab || 'price';

    var encName = encodeURIComponent(ap.gu + ' ' + ap.name);
    var kakaoNav = 'https://map.kakao.com/link/to/' + encodeURIComponent(ap.name) + ',' + ap.lat + ',' + ap.lng;
    var kakaoRv = 'https://map.kakao.com/link/roadview/' + ap.lat + ',' + ap.lng;
    var naverDir = 'https://map.naver.com/p/search/' + encName;
    var ytImjang = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(ap.name + ' 아파트 임장');

    var tierTag = ap.tier_badge ? '<span class="vhn-tag tier">' + esc(ap.tier_badge) + '</span>' : '';
    var tagHtml = tierTag + (ap.tags || []).map(function (t) {
      return '<span class="vhn-tag ' + (t === '신고가' ? 'hot' : '') + '">' + esc(t) + '</span>';
    }).join('') + '<span class="vhn-tag">⛰️ ' + esc(ap.slope) + '</span>';

    var bodyHtml = '';
    if (dtab === 'price') {
      var ttype = state.tradeType || 'S';
      var hiUk = Math.round((ap.high_uk || ap.price_uk) * sc * 10) / 10;
      var hiPct = hiUk > 0 ? Math.min(100, Math.round((pUk / hiUk) * 100)) : 100;
      var wDep = Math.round((ap.wolse_dep || Math.max(0.5, ap.jeonse_uk * 0.18)) * sc * 10) / 10;
      var wMan = Math.max(50, Math.round((ap.wolse_man || 180) * sc / 5) * 5);

      // 국토부 실시간 API 매칭 거래(있을 경우 최상단 우선 오버레이) + 단지별 실거래 이력 조합
      var liveMolit = (state.molitMap && state.molitMap[ap.name]) || [];
      var rawList = (Array.isArray(ap.trades) ? ap.trades : []).filter(function (tr) { return tr.t === ttype; });
      var rowsHtml = '';

      if (ttype === 'S' && liveMolit.length) {
        rowsHtml += liveMolit.slice(0, 4).map(function (m) {
          return '<tr class="is-molit">' +
            '<td><span class="vhn-molit-tag">국토부</span> ' + esc(m.deal_date || '') + '</td>' +
            '<td>' + esc(m.floor || '-') + '층</td>' +
            '<td class="p-sale">' + fmtUk(m.price_uk) + '</td>' +
            '<td><span class="vhn-diff flat">공식</span></td>' +
          '</tr>';
        }).join('');
      }

      rowsHtml += rawList.map(function (tr) {
        var valStr = '';
        var pCls = ttype === 'J' ? 'p-jeonse' : (ttype === 'W' ? 'p-wolse' : 'p-sale');
        if (ttype === 'W') {
          var wd = Math.round(tr.p * sc * 10) / 10;
          var wm = Math.max(45, Math.round((tr.w || 150) * sc / 5) * 5);
          valStr = wd.toFixed(1) + '억/' + wm + '만';
        } else {
          var scaledP = Math.round(tr.p * sc * 10) / 10;
          valStr = fmtUk(scaledP);
        }
        var diffVal = Math.round((Number(tr.diff) || 0) * sc * 10) / 10;
        var diffBadge = ttype === 'W'
          ? '<span class="vhn-diff flat">월세</span>'
          : (tr.hi ? '<span class="vhn-diff hi">🔥신고가</span>'
            : (diffVal > 0 ? '<span class="vhn-diff up">+' + diffVal.toFixed(1) + '억 ▲</span>'
              : (diffVal < 0 ? '<span class="vhn-diff dn">' + diffVal.toFixed(1) + '억 ▼</span>'
                : '<span class="vhn-diff flat">보합</span>')));
        return '<tr>' +
          '<td>' + esc(tr.d) + '</td>' +
          '<td>' + esc(tr.f) + '층</td>' +
          '<td class="' + pCls + '">' + esc(valStr) + '</td>' +
          '<td>' + diffBadge + '</td>' +
        '</tr>';
      }).join('');

      bodyHtml =
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>평형 선택 · 최근 실거래</span><span style="color:#f04452;font-size:0.72rem;font-weight:800;">' + (ap.chg_pct >= 0 ? '+' : '') + ap.chg_pct.toFixed(1) + '%</span></div>' +
          '<div class="vhn-area-tabs">' +
            '<button type="button" class="vhn-area-btn ' + (sc === 0.76 ? 'active' : '') + '" data-sc="0.76">59㎡ (25평)</button>' +
            '<button type="button" class="vhn-area-btn ' + (sc === 1.0 ? 'active' : '') + '" data-sc="1.0">84㎡ (34평)</button>' +
            '<button type="button" class="vhn-area-btn ' + (sc === 1.32 ? 'active' : '') + '" data-sc="1.32">114㎡ (45평)</button>' +
          '</div>' +
          '<div class="vhn-price-grid">' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">최근 매매 (' + esc((ap.last_date || '26.11').slice(0, 5)) + ')</div><div class="vhn-pbox-val purple">' + fmtUk(pUk) + '</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">전세 (' + ap.j_ratio + '%)</div><div class="vhn-pbox-val teal">' + fmtUk(jUk) + '</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">전세끼고 갭</div><div class="vhn-pbox-val">' + fmtUk(gUk) + '</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">월세 참고</div><div class="vhn-pbox-val" style="font-size:0.9rem;">' + wDep.toFixed(1) + '억/' + wMan + '만</div></div>' +
          '</div>' +
          '<div class="vhn-high-box">' +
            '<div class="vhn-high-head"><span>역대 최고가 <strong>' + fmtUk(hiUk) + '</strong> 대비</span><strong style="color:' + (hiPct >= 100 ? '#f04452' : '#5344f5') + ';">' + (hiPct >= 100 ? '🔥 100% 신고가' : hiPct + '% 수준') + '</strong></div>' +
            '<div class="vhn-high-track"><div class="vhn-high-fill" style="width:' + hiPct + '%;"></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>📋 실거래가 타임라인 (' + pyLabel + ')</span><span style="font-size:0.69rem;color:#8b95a1;">계약일·층수·등락</span></div>' +
          '<div class="vhn-ttype-tabs" role="tablist">' +
            '<button type="button" class="vhn-ttype-btn ' + (ttype === 'S' ? 'active' : '') + '" data-ttype="S">매매</button>' +
            '<button type="button" class="vhn-ttype-btn ' + (ttype === 'J' ? 'active' : '') + '" data-ttype="J">전세</button>' +
            '<button type="button" class="vhn-ttype-btn ' + (ttype === 'W' ? 'active' : '') + '" data-ttype="W">월세</button>' +
          '</div>' +
          '<table class="vhn-cmp-table vhn-trade-tbl">' +
            '<thead><tr><th>계약일</th><th>층</th><th>실거래가</th><th>직전 대비</th></tr></thead>' +
            '<tbody>' + (rowsHtml || '<tr><td colspan="4" style="text-align:center;color:#8b95a1;">거래 내역 없음</td></tr>') + '</tbody>' +
          '</table>' +
          '<div class="vhn-molit-foot">' +
            '<span>국토부 실거래가 공개시스템 Open API 자동 연동 지원</span>' +
            '<a href="https://rt.molit.go.kr/" target="_blank" rel="noopener noreferrer">🏛️ 국토부 원문 조회 ›</a>' +
          '</div>' +
        '</div>' +
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>📊 5년 매매 · 전세 추이 (' + pyLabel + ')</span></div>' +
          build5YearChartSvg(ap, sc) +
          (window.ValusProptechParity ? window.ValusProptechParity.buildFloorplanAndMaintHtml(ap, sc) : '') +
          (window.ValusProptechParity ? window.ValusProptechParity.buildPriceAlertHtml(ap, pUk) : '') +
        '</div>';
    } else if (dtab === 'budget') {
      // 이 단지 가격 자동 대입: 취득세 · 보유세 · 주담대 월 원리금 원스톱 계산
      var priceMan = Math.round(pUk * 10000);
      var taxRate = priceMan <= 60000 ? 0.011 : (priceMan > 90000 ? 0.033 : ((pUk * 2 / 3 - 3) / 100) * 1.1);
      var acqTaxMan = Math.round(priceMan * taxRate);
      var holdTaxMan = Math.round(priceMan * 0.0022);
      var myCashMan = state.myCashMan || Math.round(priceMan * 0.45);
      var needLoanMan = Math.max(0, priceMan + acqTaxMan - myCashMan);
      var r = 0.042 / 12, n = 360;
      var monthlyPmt = needLoanMan > 0 ? Math.round(needLoanMan * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1)) : 0;
      bodyHtml =
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>💰 이 집 살 때 필요한 돈 · 세금 자동 계산</span><span style="color:#5344f5;font-size:0.72rem;font-weight:800;">' + fmtUk(pUk) + ' 기준</span></div>' +
          '<div class="vhn-price-grid" style="margin-bottom:10px;">' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">추정 취득세 (지방교육세)</div><div class="vhn-pbox-val purple">' + acqTaxMan.toLocaleString('ko-KR') + '만</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">연간 보유세 추정</div><div class="vhn-pbox-val">' + holdTaxMan.toLocaleString('ko-KR') + '만/년</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">필요 주담대</div><div class="vhn-pbox-val">' + fmtUk(needLoanMan / 10000) + '</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">예상 월 원리금 (연 4.2%)</div><div class="vhn-pbox-val teal">' + monthlyPmt.toLocaleString('ko-KR') + '만/월</div></div>' +
          '</div>' +
          '<div style="font-size:0.76rem;font-weight:700;color:#4e5968;display:flex;justify-content:space-between;margin-bottom:4px;"><span>내 투입 현금 조절</span><strong style="color:#5344f5;">' + fmtUk(myCashMan / 10000) + '</strong></div>' +
          '<input type="range" id="vhn-cash-range" min="10000" max="' + Math.max(priceMan, 50000) + '" step="5000" value="' + myCashMan + '" style="width:100%;accent-color:#5344f5;margin-bottom:10px;" />' +
          '<div class="vhn-action-row">' +
            '<button type="button" class="vhn-link-btn primary" id="vhn-go-taxpdf">📄 3대 세금 A4 PDF</button>' +
            '<button type="button" class="vhn-link-btn" id="vhn-go-wiz">⚡ 30초 DSR 한도</button>' +
          '</div>' +
        '</div>';
    } else if (dtab === 'auction') {
      // 이 단지 가격·전세가 자동 대입: 수수료 역경매 절감 + 전세안전 즉시 판정
      var capRate = pUk >= 15 ? 0.007 : (pUk >= 12 ? 0.006 : (pUk >= 9 ? 0.005 : 0.004));
      var capMan = Math.round(pUk * 10000 * capRate);
      var bidMan = Math.round(pUk * 10000 * 0.0028);
      var saveMan = Math.max(0, capMan - bidMan);
      var safeJeonse = ap.j_ratio <= 65;
      bodyHtml =
        (window.ValusProptechParity ? window.ValusProptechParity.buildAskingVsTradeHtml(ap, pUk) : '') +
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>🔨 이 집 수수료 역경매 절감 시뮬레이션</span><span style="color:#027a48;font-size:0.72rem;font-weight:800;">-' + saveMan.toLocaleString('ko-KR') + '만 절감</span></div>' +
          '<div class="vhn-price-grid" style="margin-bottom:10px;">' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">법정 중개 상한 (' + (capRate * 100).toFixed(1) + '%)</div><div class="vhn-pbox-val">' + capMan.toLocaleString('ko-KR') + '만</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">역경매 최저 입찰 (0.28%)</div><div class="vhn-pbox-val purple">' + bidMan.toLocaleString('ko-KR') + '만</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">법무사 등기 대행 최저</div><div class="vhn-pbox-val teal">29만원~</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">전세가율 안전 판정</div><div class="vhn-pbox-val" style="color:' + (safeJeonse ? '#027a48' : '#d97706') + ';">' + (safeJeonse ? '🛡️ 안전 (' + ap.j_ratio + '%)' : '⚠️ 점검 (' + ap.j_ratio + '%)') + '</div></div>' +
          '</div>' +
          '<div class="vhn-action-row">' +
            '<button type="button" class="vhn-link-btn primary" id="vhn-go-auction">🔨 중개사·법무사 입찰 보기</button>' +
            '<button type="button" class="vhn-link-btn" id="vhn-go-jeonse">🛡️ 전세사기 10초 진단</button>' +
          '</div>' +
        '</div>';
    } else if (dtab === 'info') {
      bodyHtml =
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>🏢 단지 핵심 스펙 · 입지</span></div>' +
          '<div class="vhn-spec-grid" style="margin-bottom:10px;">' +
            '<div class="vhn-spec-item">총 세대수<strong>' + ap.units.toLocaleString('ko-KR') + '세대</strong></div>' +
            '<div class="vhn-spec-item">준공·연차<strong>' + ap.year + '년(' + age + '년차)</strong></div>' +
            '<div class="vhn-spec-item">세대당 주차<strong>' + ap.park + '대</strong></div>' +
            '<div class="vhn-spec-item">용적률<strong>' + ap.far + '%</strong></div>' +
            '<div class="vhn-spec-item">지형·경사도<strong>⛰️ ' + esc(ap.slope) + '</strong></div>' +
            '<div class="vhn-spec-item">3.3㎡ 평당가<strong>' + ap.py_man.toLocaleString('ko-KR') + '만</strong></div>' +
          '</div>' +
          '<div class="vhn-pbox" style="margin-bottom:7px;"><div class="vhn-pbox-lbl">배정 초·중학교</div><div class="vhn-pbox-val" style="font-size:0.9rem;">🏫 ' + esc(ap.school) + '</div></div>' +
          '<div class="vhn-pbox"><div class="vhn-pbox-lbl">최단 지하철 · 도보</div><div class="vhn-pbox-val purple" style="font-size:0.9rem;">🚇 ' + esc(ap.station) + ' 도보 약 ' + ap.walk_m + '분</div></div>' +
          (window.ValusProptechParity ? window.ValusProptechParity.buildSunlightHtml(state.sunSeason, state.sunHour) : '') +
          (window.ValusProptechParity ? window.ValusProptechParity.buildCommuteHtml(ap) : '') +
          (window.ValusProptechParity ? window.ValusProptechParity.buildSupply3YrHtml(ap) : '') +
        '</div>' +
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>🧭 임장 · 로드뷰 · 매물 · 유튜브 바로가기</span></div>' +
          '<div class="vhn-action-row">' +
            '<a class="vhn-link-btn primary" href="' + kakaoNav + '" target="_blank" rel="noopener noreferrer">🚗 카카오내비</a>' +
            '<a class="vhn-link-btn" href="' + kakaoRv + '" target="_blank" rel="noopener noreferrer">👁️ 카카오 로드뷰</a>' +
            '<a class="vhn-link-btn" href="' + naverDir + '" target="_blank" rel="noopener noreferrer">🟢 네이버 매물</a>' +
            '<a class="vhn-link-btn" href="' + ytImjang + '" target="_blank" rel="noopener noreferrer">▶️ 유튜브 임장기</a>' +
          '</div>' +
        '</div>';
    } else {
      bodyHtml =
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>💬 단지 이야기 · 임장 노트</span><span style="font-size:0.68rem;color:#8b95a1;">100% 기기 로컬 저장</span></div>' +
          '<div class="vhn-story-form">' +
            '<input type="text" id="vhn-story-input" class="vhn-story-input" maxlength="120" placeholder="주차·채광·동간거리·분위기 현장 메모 남기기" />' +
            '<button type="button" class="vhn-link-btn primary" id="vhn-story-add" style="height:36px;">등록</button>' +
          '</div>' +
          '<div id="vhn-story-list">' +
            (stories.length ? stories.map(function (st) {
              return '<div class="vhn-story-item">' + esc(st.text) + '<div class="vhn-story-meta">' + esc(st.at) + '</div></div>';
            }).join('') : '<div class="vhn-story-item" style="color:#6b7684;">아직 작성한 임장 메모가 없습니다. 방문 후 채광·주차·소음 등을 기록해 보세요.</div>') +
          '</div>' +
        '</div>';
    }

    sheet.innerHTML =
      '<div class="vhn-hero">' +
        '<div class="vhn-hero-nav">' +
          '<button type="button" class="vhn-hero-btn" id="vhn-close-btn">← 목록</button>' +
          '<div style="display:flex;gap:5px;">' +
            '<button type="button" class="vhn-hero-btn" id="vhn-fav-btn">' + (isFav ? '⭐ 관심됨' : '☆ 관심') + '</button>' +
            '<button type="button" class="vhn-hero-btn" id="vhn-cmp-btn">' + (isCmp ? '✓ 비교(' + state.compareIds.length + ')' : '⚖️ 비교') + '</button>' +
            (state.compareIds.length >= 2 ? '<button type="button" class="vhn-hero-btn" id="vhn-open-cmp" style="background:#ffffff;color:#4b3be8;">비교표</button>' : '') +
          '</div>' +
        '</div>' +
        '<h3 class="vhn-sheet-title">' + esc(ap.name) + '</h3>' +
        '<div class="vhn-sheet-loc">' + esc(ap.gu + ' ' + ap.dong) + ' · ' + ap.units.toLocaleString('ko-KR') + '세대 · ' + ap.year + '년(' + age + '년차)</div>' +
        '<div class="vhn-tag-row">' + tagHtml + '</div>' +
        '<div class="vhn-hero-price-row">' +
          '<div><div style="font-size:0.69rem;opacity:0.84;margin-bottom:2px;">' + pyLabel + ' 최근 실거래 참고</div><div class="vhn-hero-main-price">' + fmtUk(pUk) + '</div></div>' +
          '<div class="vhn-hero-sub-price">전세 <strong>' + fmtUk(jUk) + '</strong> (' + ap.j_ratio + '%)<br/>갭 <strong>' + fmtUk(gUk) + '</strong></div>' +
        '</div>' +
      '</div>' +
      '<div class="vhn-dtabs" role="tablist">' +
        '<button type="button" class="vhn-dtab ' + (dtab === 'price' ? 'active' : '') + '" data-dtab="price">시세·차트</button>' +
        '<button type="button" class="vhn-dtab ' + (dtab === 'budget' ? 'active' : '') + '" data-dtab="budget">예산·세금</button>' +
        '<button type="button" class="vhn-dtab ' + (dtab === 'auction' ? 'active' : '') + '" data-dtab="auction">3D·수수료</button>' +
        '<button type="button" class="vhn-dtab ' + (dtab === 'info' ? 'active' : '') + '" data-dtab="info">입지·임장</button>' +
        '<button type="button" class="vhn-dtab ' + (dtab === 'story' ? 'active' : '') + '" data-dtab="story">이야기(' + stories.length + ')</button>' +
      '</div>' +
      '<div class="vhn-sheet-body">' + bodyHtml + '</div>';

    bd.classList.add('open');

    sheet.querySelector('#vhn-close-btn').onclick = closeAptDetail;
    sheet.querySelectorAll('[data-dtab]').forEach(function (b) {
      b.onclick = function () {
        state.detailTab = b.dataset.dtab;
        renderAptDetail(ap);
      };
    });
    sheet.querySelectorAll('[data-sc]').forEach(function (b) {
      b.onclick = function () {
        state.areaScale = Number(b.dataset.sc) || 1.0;
        renderAptDetail(ap);
      };
    });
    sheet.querySelectorAll('[data-ttype]').forEach(function (b) {
      b.onclick = function () {
        state.tradeType = b.dataset.ttype || 'S';
        renderAptDetail(ap);
      };
    });
    sheet.querySelector('#vhn-fav-btn').onclick = function () {
      var idx = state.favIds.indexOf(ap.id);
      if (idx === -1) state.favIds.push(ap.id);
      else state.favIds.splice(idx, 1);
      saveLocal(FAV_KEY, state.favIds);
      renderAptDetail(ap);
    };
    sheet.querySelector('#vhn-cmp-btn').onclick = function () {
      var idx = state.compareIds.indexOf(ap.id);
      if (idx === -1) {
        if (state.compareIds.length >= 3) state.compareIds.shift();
        state.compareIds.push(ap.id);
      } else {
        state.compareIds.splice(idx, 1);
      }
      renderAptDetail(ap);
      refreshCompareBar();
    };
    var openCmp = sheet.querySelector('#vhn-open-cmp');
    if (openCmp) openCmp.onclick = openCompareView;
    if (window.ValusProptechParity && window.ValusProptechParity.bindDetailWidgets) {
      window.ValusProptechParity.bindDetailWidgets(sheet, ap, state);
    }
    refreshCompareBar();

    var cashRng = sheet.querySelector('#vhn-cash-range');
    if (cashRng) {
      cashRng.oninput = function () {
        state.myCashMan = parseInt(cashRng.value, 10) || 30000;
        renderAptDetail(ap);
      };
    }
    var goTax = sheet.querySelector('#vhn-go-taxpdf');
    if (goTax) goTax.onclick = function () { closeAptDetail(); if (typeof window.jumpToCategory === 'function') window.jumpToCategory('calc'); };
    var goWiz = sheet.querySelector('#vhn-go-wiz');
    if (goWiz) goWiz.onclick = function () { if (window.ValusTossUX && window.ValusTossUX.openWizard) window.ValusTossUX.openWizard(); };
    var goAuc = sheet.querySelector('#vhn-go-auction');
    if (goAuc) goAuc.onclick = function () { closeAptDetail(); if (typeof window.jumpToCategory === 'function') window.jumpToCategory('platform'); };
    var goJeon = sheet.querySelector('#vhn-go-jeonse');
    if (goJeon) goJeon.onclick = function () { closeAptDetail(); if (typeof window.jumpToCategory === 'function') window.jumpToCategory('platform'); };

    var storyAdd = sheet.querySelector('#vhn-story-add');
    if (storyAdd) {
      storyAdd.onclick = function () {
        var inp = sheet.querySelector('#vhn-story-input');
        var txt = (inp && inp.value || '').trim().slice(0, 120);
        if (!txt) return;
        if (window.ValusSecurity && window.ValusSecurity.stripPII) {
          txt = window.ValusSecurity.stripPII(txt);
        }
        if (!state.stories[ap.id]) state.stories[ap.id] = [];
        state.stories[ap.id].unshift({ text: txt, at: new Date().toLocaleString('ko-KR') });
        state.stories[ap.id] = state.stories[ap.id].slice(0, 15);
        saveLocal(STORY_KEY, state.stories);
        renderAptDetail(ap);
      };
    }
  }

  function refreshCompareBar() {
    if (!window.ValusProptechParity || !window.ValusProptechParity.syncCompareBar) return;
    window.ValusProptechParity.syncCompareBar(state.apts, state.compareIds, openCompareView, function () {
      state.compareIds = [];
      refreshCompareBar();
      if (state.selectedId) {
        var cur = state.apts.find(function (a) { return a.id === state.selectedId; });
        if (cur) renderAptDetail(cur);
      }
    });
  }

  function openCompareView() {
    var sheet = document.getElementById('vhn-sheet');
    if (!sheet) return;
    var picked = state.compareIds.map(function (id) {
      return state.apts.find(function (a) { return a.id === id; });
    }).filter(Boolean);
    if (picked.length < 2) return;

    var rows = [
      ['매매 (84㎡)', function (a) { return fmtUk(a.price_uk); }],
      ['전세 (전세가율)', function (a) { return fmtUk(a.jeonse_uk) + ' (' + a.j_ratio + '%)'; }],
      ['갭 (전세끼고)', function (a) { return fmtUk(a.gap_uk); }],
      ['평당가', function (a) { return a.py_man.toLocaleString('ko-KR') + '만'; }],
      ['최근 변동', function (a) { return (a.chg_pct >= 0 ? '+' : '') + a.chg_pct.toFixed(1) + '%'; }],
      ['세대수', function (a) { return a.units.toLocaleString('ko-KR') + '세대'; }],
      ['준공연도', function (a) { return a.year + '년'; }],
      ['세대당 주차', function (a) { return a.park + '대'; }],
      ['용적률', function (a) { return a.far + '%'; }],
      ['지형', function (a) { return a.slope; }],
      ['지하철', function (a) { return a.station + ' ' + a.walk_m + '분'; }],
      ['학군', function (a) { return a.school; }]
    ];

    sheet.innerHTML =
      '<div class="vhn-hero">' +
        '<div class="vhn-hero-nav"><button type="button" class="vhn-hero-btn" id="vhn-cmp-close">← 닫기</button></div>' +
        '<h3 class="vhn-sheet-title">⚖️ 1:1 단지 정밀 비교</h3>' +
        '<div class="vhn-sheet-loc">선택한 ' + picked.length + '개 단지 핵심 지표 나란히 비교</div>' +
      '</div>' +
      '<div class="vhn-sheet-body">' +
        '<div class="vhn-card" style="overflow-x:auto;">' +
          '<table class="vhn-cmp-table">' +
            '<thead><tr><th>항목</th>' + picked.map(function (a) { return '<th>' + esc(a.short) + '</th>'; }).join('') + '</tr></thead>' +
            '<tbody>' +
              rows.map(function (r) {
                return '<tr><td>' + r[0] + '</td>' + picked.map(function (a) { return '<td>' + esc(r[1](a)) + '</td>'; }).join('') + '</tr>';
              }).join('') +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    sheet.querySelector('#vhn-cmp-close').onclick = closeAptDetail;
  }

  function openAptDetail(aptId, shouldFly) {
    var ap = state.apts.find(function (a) { return a.id === aptId; });
    if (!ap) return;
    state.selectedId = ap.id;
    state.areaScale = 1.0;
    state.detailTab = 'price';
    if (shouldFly && state.map) {
      state.map.flyTo({ center: [ap.lng, ap.lat], zoom: Math.max(13.4, state.map.getZoom()), duration: 650 });
    }
    renderAptDetail(ap);
    scheduleRender();
  }

  // 좌측 보라 헤더에 호갱노노 실시간 급상승 인기 티커 장착
  function mountSidebarTicker() {
    var topBar = document.querySelector('#slide-map .hgn-sidebar-top');
    if (!topBar || document.getElementById('vhn-live-ticker') || !state.apts.length) return;
    var top5 = state.apts.slice().sort(function (a, b) { return b.chg_pct - a.chg_pct; }).slice(0, 5);
    var el = document.createElement('button');
    el.type = 'button';
    el.id = 'vhn-live-ticker';
    el.className = 'vhn-live-ticker';
    function paint() {
      var cur = top5[state.tickerIdx % top5.length];
      el.dataset.aptId = cur.id;
      el.innerHTML =
        '<span style="display:flex;align-items:center;gap:6px;min-width:0;">' +
          '<span class="vhn-ticker-badge">인기 ' + ((state.tickerIdx % top5.length) + 1) + '위</span>' +
          '<strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(cur.name) + '</strong>' +
        '</span>' +
        '<span style="font-weight:800;flex-shrink:0;">' + fmtUk(cur.price_uk) + '</span>';
    }
    paint();
    el.addEventListener('click', function () {
      if (el.dataset.aptId) openAptDetail(el.dataset.aptId, true);
    });
    topBar.appendChild(el);
    setInterval(function () {
      state.tickerIdx = (state.tickerIdx + 1) % top5.length;
      paint();
    }, 4500);
  }

  function buildMapHud() {
    var stage = document.querySelector('.hgn-map-stage') || (state.map && state.map.getContainer().parentElement);
    if (!stage || document.getElementById('vhn-hud')) return;

    var MODE_LABELS = { sale: '매매', jeonse: '전세', pyeong: '평당가', gap: '갭', chg: '변동률' };
    var PRICE_LABELS = { all: '가격 전체', u10: '10억 이하', '10_20': '10~20억', '20_30': '20~30억', o30: '30억 이상' };
    var REGION_PRESETS = [
      { key: '전국', label: '전국 전체', lng: 127.78, lat: 36.22, zoom: 7.2 },
      { key: '서울', label: '서울', lng: 127.02, lat: 37.515, zoom: 12.1 },
      { key: '경기·인천', label: '경기·인천', lng: 127.01, lat: 37.38, zoom: 10.6 },
      { key: '부산', label: '부산 (지방 1·2급지)', lng: 129.115, lat: 35.165, zoom: 12.0 },
      { key: '대구', label: '대구 (수성·중구)', lng: 128.620, lat: 35.856, zoom: 12.2 },
      { key: '대전', label: '대전 (둔산·유성)', lng: 127.365, lat: 36.352, zoom: 12.2 },
      { key: '세종', label: '세종 (새롬·도담)', lng: 127.262, lat: 36.498, zoom: 12.4 },
      { key: '광주', label: '광주 (봉선·상무)', lng: 126.895, lat: 35.148, zoom: 12.2 },
      { key: '울산', label: '울산 (옥동·신정)', lng: 129.312, lat: 35.538, zoom: 12.4 },
      { key: '창원', label: '창원 (성산·의창)', lng: 128.665, lat: 35.238, zoom: 12.3 },
      { key: '충청·전라', label: '청주·천안·전주', lng: 127.28, lat: 36.42, zoom: 9.2 }
    ];

    var hud = document.createElement('div');
    hud.id = 'vhn-hud';
    hud.className = 'vhn-hud';
    hud.innerHTML =
      '<div class="vhn-hud-row vhn-cond-row" aria-label="호갱노노·네이버부동산 통합 조건 및 전국 광역시 이동">' +
        '<button type="button" class="vhn-cond-btn" id="vhn-dd-region">📍 서울 ▾</button>' +
        '<button type="button" class="vhn-cond-btn is-active" id="vhn-dd-mode">매매 ▾</button>' +
        '<button type="button" class="vhn-cond-btn" id="vhn-dd-price">가격 전체 ▾</button>' +
        '<button type="button" class="vhn-cond-btn" id="vhn-dd-cond">조건 ▾</button>' +
        '<span class="vhn-divider"></span>' +
        '<button type="button" class="vhn-ov-pill" data-ov-layer="cheongyak">청약</button>' +
        '<button type="button" class="vhn-ov-pill" data-ov-layer="school">학군</button>' +
        '<button type="button" class="vhn-ov-pill" data-ov-layer="dev">호재</button>' +
        '<button type="button" class="vhn-cond-reset" id="vhn-cond-reset" hidden>초기화</button>' +
        '<span class="vhn-count-badge" id="vhn-visible-count">304</span>' +
      '</div>' +

      '<div class="vhn-cond-pop" id="vhn-pop-region" hidden>' +
        '<div class="vhn-cond-title">전국 광역시 · 권역 빠른 이동 (지방 급지 포함)</div>' +
        '<div class="vhn-cond-grid">' +
          REGION_PRESETS.map(function (rg) {
            return '<button type="button" class="vhn-cond-item' + (rg.key === state.regionJump ? ' is-on' : '') + '" data-vhn-region="' + esc(rg.key) + '">' + esc(rg.label) + '</button>';
          }).join('') +
        '</div>' +
      '</div>' +

      '<div class="vhn-cond-pop" id="vhn-pop-mode" hidden>' +
        '<div class="vhn-cond-title">거래 · 시세 기준</div>' +
        '<div class="vhn-cond-grid">' +
          '<button type="button" class="vhn-cond-item is-on" data-vhn-mode="sale">매매</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-mode="jeonse">전세</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-mode="pyeong">평당가</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-mode="gap">갭투자</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-mode="chg">변동률</button>' +
        '</div>' +
      '</div>' +

      '<div class="vhn-cond-pop" id="vhn-pop-price" hidden>' +
        '<div class="vhn-cond-title">매매가 구간 (84㎡ 기준)</div>' +
        '<div class="vhn-cond-grid">' +
          '<button type="button" class="vhn-cond-item is-on" data-vhn-price="all">가격 전체</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-price="u10">10억 이하</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-price="10_20">10~20억</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-price="20_30">20~30억</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-price="o30">30억 이상</button>' +
        '</div>' +
      '</div>' +

      '<div class="vhn-cond-pop wide" id="vhn-pop-cond" hidden>' +
        '<div class="vhn-cond-title">단지 특성</div>' +
        '<div class="vhn-cond-grid">' +
          '<button type="button" class="vhn-cond-item is-on" data-vhn-filter="all">전체</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-filter="신고가">🔥 신고가</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-filter="신축">✨ 신축</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-filter="대단지">🏢 대단지</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-filter="역세권">🚇 역세권</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-filter="초품아">🏫 초품아</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-filter="재건축">🏗️ 재건축</button>' +
        '</div>' +
        '<div class="vhn-cond-title" style="margin-top:10px;">세대수 (네이버부동산 조건)</div>' +
        '<div class="vhn-cond-grid">' +
          '<button type="button" class="vhn-cond-item is-on" data-vhn-units="0">전체</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-units="500">500세대+</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-units="1000">1,000세대+</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-units="2000">2,000세대+</button>' +
        '</div>' +
        '<div class="vhn-cond-title" style="margin-top:10px;">준공연식</div>' +
        '<div class="vhn-cond-grid">' +
          '<button type="button" class="vhn-cond-item is-on" data-vhn-age="all">전체</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-age="y5">5년 이내</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-age="y10">10년 이내</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-age="y20p">20년+ (정비)</button>' +
        '</div>' +
        '<div class="vhn-cond-title" style="margin-top:10px;">부가 보기</div>' +
        '<div class="vhn-cond-grid">' +
          '<button type="button" class="vhn-cond-item" id="vhn-btn-acad">🏫 학원가 표시</button>' +
          '<button type="button" class="vhn-cond-item" id="vhn-btn-hot">🔥 인기 TOP 10</button>' +
        '</div>' +
      '</div>';

    var hotPop = document.createElement('div');
    hotPop.id = 'vhn-hot-pop';
    hotPop.className = 'vhn-hot-pop';
    var top10 = state.apts.slice().sort(function (a, b) { return b.chg_pct - a.chg_pct; }).slice(0, 10);
    hotPop.innerHTML =
      '<div class="vhn-hot-head"><span>🔥 실시간 인기 단지 TOP 10</span><button type="button" class="vhn-hero-btn" id="vhn-hot-close" style="height:24px;padding:0 7px;">✕</button></div>' +
      '<div class="vhn-hot-list">' +
        top10.map(function (a, idx) {
          return (
            '<button type="button" class="vhn-hot-item" data-hot-id="' + esc(a.id) + '">' +
              '<span style="display:flex;align-items:center;gap:8px;min-width:0;">' +
                '<span class="vhn-hot-rank">' + (idx + 1) + '</span>' +
                '<span style="min-width:0;"><strong style="display:block;font-size:0.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(a.name) + '</strong><small style="color:#6b7684;font-size:0.7rem;">' + esc(a.gu + ' ' + a.dong) + '</small></span>' +
              '</span>' +
              '<span style="text-align:right;flex-shrink:0;"><strong style="display:block;font-size:0.8rem;color:#5344f5;">' + fmtUk(a.price_uk) + '</strong><small style="color:#f04452;font-weight:800;font-size:0.69rem;">+' + a.chg_pct.toFixed(1) + '%</small></span>' +
            '</button>'
          );
        }).join('') +
      '</div>';

    stage.appendChild(hud);
    stage.appendChild(hotPop);

    var popMap = {
      region: hud.querySelector('#vhn-pop-region'),
      mode: hud.querySelector('#vhn-pop-mode'),
      price: hud.querySelector('#vhn-pop-price'),
      cond: hud.querySelector('#vhn-pop-cond')
    };
    var btnRegion = hud.querySelector('#vhn-dd-region');
    var btnMode = hud.querySelector('#vhn-dd-mode');
    var btnPrice = hud.querySelector('#vhn-dd-price');
    var btnCond = hud.querySelector('#vhn-dd-cond');
    var btnReset = hud.querySelector('#vhn-cond-reset');

    function syncCondBar() {
      if (btnRegion) btnRegion.textContent = '📍 ' + state.regionJump + ' ▾';
      btnMode.textContent = (MODE_LABELS[state.mode] || '매매') + ' ▾';
      btnMode.classList.toggle('is-active', true);

      btnPrice.textContent = (PRICE_LABELS[state.priceRange] || '가격 전체') + ' ▾';
      btnPrice.classList.toggle('is-active', state.priceRange !== 'all');

      var condCnt = (state.filter !== 'all' ? 1 : 0) + (state.minUnits > 0 ? 1 : 0) + (state.ageMode !== 'all' ? 1 : 0) + (state.acadVisible ? 1 : 0);
      var condLabel = condCnt > 0 ? ('조건 (' + condCnt + ')') : '조건';
      btnCond.textContent = condLabel + ' ▾';
      btnCond.classList.toggle('is-active', condCnt > 0);

      var hasCustom = state.mode !== 'sale' || state.priceRange !== 'all' || condCnt > 0;
      btnReset.hidden = !hasCustom;

      Object.keys(popMap).forEach(function (k) {
        if (popMap[k]) popMap[k].hidden = (state.openPop !== k);
      });
    }

    function togglePop(name, ev) {
      if (ev) ev.stopPropagation();
      hotPop.classList.remove('open');
      state.openPop = state.openPop === name ? '' : name;
      syncCondBar();
    }

    if (btnRegion) btnRegion.addEventListener('click', function (ev) { togglePop('region', ev); });
    btnMode.addEventListener('click', function (ev) { togglePop('mode', ev); });
    btnPrice.addEventListener('click', function (ev) { togglePop('price', ev); });
    btnCond.addEventListener('click', function (ev) { togglePop('cond', ev); });

    hud.querySelectorAll('[data-vhn-region]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var key = btn.dataset.vhnRegion;
        var target = REGION_PRESETS.find(function (r) { return r.key === key; });
        if (!target) return;
        state.regionJump = target.key;
        state.openPop = '';
        hud.querySelectorAll('[data-vhn-region]').forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        syncCondBar();
        if (state.map) {
          state.map.flyTo({ center: [target.lng, target.lat], zoom: target.zoom, pitch: 0, bearing: 0, duration: 750 });
        }
      });
    });

    btnReset.addEventListener('click', function (ev) {
      ev.stopPropagation();
      state.mode = 'sale';
      state.priceRange = 'all';
      state.minUnits = 0;
      state.ageMode = 'all';
      state.filter = 'all';
      state.openPop = '';
      if (state.acadVisible) toggleAcademyOverlay(false);
      hud.querySelectorAll('[data-vhn-mode]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.vhnMode === 'sale'); });
      hud.querySelectorAll('[data-vhn-price]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.vhnPrice === 'all'); });
      hud.querySelectorAll('[data-vhn-filter]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.vhnFilter === 'all'); });
      hud.querySelectorAll('[data-vhn-units]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.vhnUnits === '0'); });
      hud.querySelectorAll('[data-vhn-age]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.vhnAge === 'all'); });
      syncCondBar();
      renderViewportMarkers();
    });

    hud.querySelectorAll('[data-vhn-mode]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.mode = btn.dataset.vhnMode;
        state.openPop = '';
        hud.querySelectorAll('[data-vhn-mode]').forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        syncCondBar();
        renderViewportMarkers();
      });
    });

    hud.querySelectorAll('[data-vhn-price]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.priceRange = btn.dataset.vhnPrice;
        state.openPop = '';
        hud.querySelectorAll('[data-vhn-price]').forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        syncCondBar();
        renderViewportMarkers();
      });
    });

    hud.querySelectorAll('[data-vhn-filter]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.filter = btn.dataset.vhnFilter;
        state.openPop = '';
        hud.querySelectorAll('[data-vhn-filter]').forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        syncCondBar();
        renderViewportMarkers();
      });
    });

    hud.querySelectorAll('[data-vhn-units]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.minUnits = parseInt(btn.dataset.vhnUnits, 10) || 0;
        hud.querySelectorAll('[data-vhn-units]').forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        syncCondBar();
        renderViewportMarkers();
      });
    });

    hud.querySelectorAll('[data-vhn-age]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.ageMode = btn.dataset.vhnAge || 'all';
        hud.querySelectorAll('[data-vhn-age]').forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        syncCondBar();
        renderViewportMarkers();
      });
    });

    hud.querySelector('#vhn-btn-acad').addEventListener('click', function (ev) {
      ev.stopPropagation();
      toggleAcademyOverlay();
      hud.querySelector('#vhn-btn-acad').classList.toggle('is-on', state.acadVisible);
      state.openPop = '';
      syncCondBar();
    });

    hud.querySelector('#vhn-btn-hot').addEventListener('click', function (ev) {
      ev.stopPropagation();
      state.openPop = '';
      syncCondBar();
      hotPop.classList.toggle('open');
    });

    hotPop.querySelector('#vhn-hot-close').addEventListener('click', function () {
      hotPop.classList.remove('open');
    });

    hotPop.querySelectorAll('[data-hot-id]').forEach(function (b) {
      b.addEventListener('click', function () {
        hotPop.classList.remove('open');
        openAptDetail(b.dataset.hotId, true);
      });
    });

    hud.querySelectorAll('[data-ov-layer]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var target = btn.dataset.ovLayer;
        var nextLayer = state.activeLayer === target ? 'apt' : target;
        if (typeof window.setValusMapLayer === 'function') {
          window.setValusMapLayer(nextLayer);
        } else {
          syncLayerState(nextLayer);
        }
      });
    });

    document.addEventListener('click', function (ev) {
      if (state.openPop && !hud.contains(ev.target)) {
        state.openPop = '';
        syncCondBar();
      }
    });

    syncCondBar();
  }

  function syncLayerState(layerName) {
    state.activeLayer = layerName || 'apt';
    var hud = document.getElementById('vhn-hud');
    if (hud) {
      hud.querySelectorAll('[data-ov-layer]').forEach(function (b) {
        b.classList.toggle('is-on', b.dataset.ovLayer === state.activeLayer);
      });
    }
    // 학군 탭 선택 시 10대 학원가 오버레이도 함께 자동 ON, 실거래 복귀 시 정리
    if (state.activeLayer === 'school' && !state.acadVisible) {
      toggleAcademyOverlay(true);
    } else if (state.activeLayer === 'apt' && state.acadVisible) {
      toggleAcademyOverlay(false);
    }
    var sideList = document.getElementById('vhn-side-list');
    if (sideList) {
      sideList.style.display = state.activeLayer === 'apt' ? '' : 'none';
    }
    if (state.activeLayer === 'apt') {
      renderViewportMarkers();
      setTimeout(function () {
        if (state.activeLayer === 'apt') renderViewportMarkers();
      }, 80);
    }
  }

  function hookSearchBar() {
    var inp = document.getElementById('map-quick-search');
    if (!inp || inp.dataset.vhnBound === '1') return;
    inp.dataset.vhnBound = '1';
    inp.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var q = (inp.value || '').trim().toLowerCase();
      if (!q || !state.apts.length) return;
      var hit = state.apts.find(function (a) {
        return a.name.toLowerCase().indexOf(q) !== -1 ||
               a.short.toLowerCase().indexOf(q) !== -1 ||
               (a.gu + ' ' + a.dong).toLowerCase().indexOf(q) !== -1;
      });
      if (hit) {
        e.preventDefault();
        if (typeof window.closeHgnMobileDrawer === 'function') window.closeHgnMobileDrawer();
        openAptDetail(hit.id, true);
      }
    });
  }

  function attachToMap(mapInst) {
    if (!mapInst || state.mounted) return;
    state.map = mapInst;
    state.mounted = true;
    state.favIds = loadLocal(FAV_KEY, []);
    state.stories = loadLocal(STORY_KEY, {});

    fetch('./apartments_kr.json?v=620')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !Array.isArray(data.apartments)) return;
        state.apts = data.apartments;
        mountSidebarTicker();
        buildMapHud();
        hookSearchBar();
        renderViewportMarkers();
        state.map.on('moveend', scheduleRender);
        state.map.on('zoomend', scheduleRender);
      })
      .catch(function () {});

    // 국토부 실시간 공식 실거래가(real_trades.json) 자동 병합 (API 키 활성 시 즉시 반영)
    fetch('./real_trades.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || d.mode !== 'live' || !Array.isArray(d.districts)) return;
        var mapObj = {};
        d.districts.forEach(function (dist) {
          (dist.trades || []).forEach(function (t) {
            if (!t || !t.apt_name) return;
            if (!mapObj[t.apt_name]) mapObj[t.apt_name] = [];
            mapObj[t.apt_name].push(t);
          });
        });
        state.molitMap = mapObj;
      })
      .catch(function () {});
  }

  function autoAttach() {
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (window.valusMapInst && typeof window.valusMapInst.getZoom === 'function') {
        clearInterval(timer);
        attachToMap(window.valusMapInst);
      } else if (tries > 200) {
        clearInterval(timer);
      }
    }, 250);
  }

  window.addEventListener('DOMContentLoaded', autoAttach);

  window.ValusHogangnonoAll = {
    attach: attachToMap,
    openApt: openAptDetail,
    closeApt: closeAptDetail,
    syncLayer: syncLayerState,
    setMode: function (m) { state.mode = m; renderViewportMarkers(); },
    toggleAcademy: toggleAcademyOverlay,
    getCount: function () { return state.apts.length; }
  };
})();
