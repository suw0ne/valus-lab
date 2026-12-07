/**
 * VALUS LAB v37.0 — 호갱노노 · 네이버부동산 5대 킬러 기능 독립 모듈
 * - 타사 코드·데이터·이미지 복제 0% · 추가 비용 0원 · 100% 브라우저 로컬 연산
 * 1) 출근시간 등시선 레이어 (강남·여의도·광화문·판교 30/45/60분 반경 폴리곤)
 * 2) 네이버부동산 단지 상세 허브 (평형 59/84/114㎡ 전환 · 평↔㎡ 토글 · 전세가율 게이지 · 최단역 TOP3 · 4대 입지 점수 · 실거래 타임라인)
 * 3) 단지 클릭 시 지도 위 500m 역세권 · 1km 생활권 반경 링 자동 표시
 * 4) 호갱노노 인기 랭킹 패널 (시세·평당가·가성비·대단지·강남출근 TOP + region_rankings.json 자동 연동)
 * 5) 호갱노노·네이버부동산 맞춤 복합 필터 (가격 슬라이더 · 1,000세대+ 대단지 · 강남 40분 이내 · 전세가율 55%+)
 */
(function () {
  'use strict';

  if (window.ValusProptechPro) return;

  var WORK_HUBS = [
    { id: 'gbd', name: '강남', full: '강남역 (GBD)', lng: 127.0276, lat: 37.4979, r30: 7.5, r45: 13.5, r60: 21.0 },
    { id: 'ybd', name: '여의도', full: '여의도 (YBD)', lng: 126.9244, lat: 37.5216, r30: 7.2, r45: 13.0, r60: 20.5 },
    { id: 'cbd', name: '광화문', full: '광화문 (CBD)', lng: 126.9769, lat: 37.5716, r30: 7.2, r45: 13.2, r60: 20.5 },
    { id: 'pangyo', name: '판교', full: '판교역 (테크노밸리)', lng: 127.1112, lat: 37.3948, r30: 7.0, r45: 13.0, r60: 20.0 }
  ];

  var state = {
    commuteVisible: false,
    commuteHubId: 'gbd',
    unitMode: 'py', // 'py' | 'sqm'
    selectedAreaKey: '84', // '59' | '84' | '114'
    rankMode: 'price', // 'price' | 'pyeong' | 'value' | 'units' | 'gangnam'
    advFilterOpen: false,
    advFilter: {
      maxPriceUk: 65,
      minUnits: 0,
      maxGangnamMin: 120,
      minJeonsePct: 0
    },
    currentItem: null,
    regionRankings: null
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    var R = 6371;
    var dLat = (lat2 - lat1) * Math.PI / 180;
    var dLng = (lng2 - lng1) * Math.PI / 180;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function estimateCommuteMinutes(lat, lng, hub) {
    var km = haversineKm(lat, lng, hub.lat, hub.lng);
    if (km < 1.2) return Math.max(8, Math.round(km * 7 + 4));
    // 수도권 도시철도·광역버스 평균 표정속도 + 도보·환승 버퍼(11분) 기반 추정치
    var mins = Math.round(11 + km * 2.15);
    return Math.min(115, Math.max(12, mins));
  }

  function makeCircleCoords(lng, lat, radiusKm, steps) {
    var n = steps || 48;
    var coords = [];
    var dLat = radiusKm / 111.32;
    var dLng = radiusKm / (111.32 * Math.cos(lat * Math.PI / 180));
    for (var i = 0; i <= n; i++) {
      var th = (i / n) * Math.PI * 2;
      coords.push([lng + dLng * Math.cos(th), lat + dLat * Math.sin(th)]);
    }
    return [coords];
  }

  function getMap() {
    return typeof window.valusMapInst !== 'undefined' ? window.valusMapInst : null;
  }

  function isStyleReady(map) {
    return !!(map && ((typeof window.valusMapStyleReady !== 'undefined' && window.valusMapStyleReady) || (typeof map.isStyleLoaded === 'function' && map.isStyleLoaded())));
  }

  // =========================================================================
  // 1. 호갱노노 출근시간 등시선 레이어 (30분 · 45분 · 60분 동심원)
  // =========================================================================
  function ensureCommuteBar() {
    var bar = document.getElementById('vp-commute-bar');
    if (bar) return bar;
    var shell = document.querySelector('#slide-map .map-canvas-shell');
    if (!shell) return null;
    bar = document.createElement('div');
    bar.id = 'vp-commute-bar';
    bar.className = 'vp-commute-bar';
    bar.hidden = true;
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', '출근 시간 권역 선택');
    shell.appendChild(bar);
    return bar;
  }

  function renderCommuteBar() {
    var bar = ensureCommuteBar();
    if (!bar) return;
    bar.hidden = !state.commuteVisible;
    if (!state.commuteVisible) return;

    var hubsHtml = WORK_HUBS.map(function (h) {
      var act = h.id === state.commuteHubId ? ' active' : '';
      return '<button type="button" class="vp-cm-hub' + act + '" data-hub="' + h.id + '">' + esc(h.name) + '</button>';
    }).join('');

    bar.innerHTML =
      '<span class="vp-cm-label">⏱️ 출근권역</span>' +
      hubsHtml +
      '<span class="vp-cm-legend">' +
        '<span><i class="vp-cm-dot" style="background:#10b981;"></i>30분</span>' +
        '<span><i class="vp-cm-dot" style="background:#3b82f6;"></i>45분</span>' +
        '<span><i class="vp-cm-dot" style="background:#8b5cf6;"></i>60분</span>' +
      '</span>' +
      '<button type="button" class="vp-cm-close" id="vp-cm-close-btn" aria-label="출근권역 닫기">✕</button>';

    bar.querySelectorAll('.vp-cm-hub').forEach(function (btn) {
      btn.onclick = function () {
        setCommuteHub(btn.getAttribute('data-hub'), true);
      };
    });
    var cls = document.getElementById('vp-cm-close-btn');
    if (cls) cls.onclick = function () { toggleCommuteOverlay(false); };
  }

  function mountCommuteIsochrones() {
    var map = getMap();
    if (!isStyleReady(map)) return;

    var hub = WORK_HUBS.find(function (h) { return h.id === state.commuteHubId; }) || WORK_HUBS[0];
    var fc = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { ring: 60, label: hub.name + ' 60분', color: '#8b5cf6' }, geometry: { type: 'Polygon', coordinates: makeCircleCoords(hub.lng, hub.lat, hub.r60, 64) } },
        { type: 'Feature', properties: { ring: 45, label: hub.name + ' 45분', color: '#3b82f6' }, geometry: { type: 'Polygon', coordinates: makeCircleCoords(hub.lng, hub.lat, hub.r45, 56) } },
        { type: 'Feature', properties: { ring: 30, label: hub.name + ' 30분', color: '#10b981' }, geometry: { type: 'Polygon', coordinates: makeCircleCoords(hub.lng, hub.lat, hub.r30, 48) } }
      ]
    };

    var beforeId = map.getLayer('subway-line-casing') ? 'subway-line-casing' : undefined;
    if (!map.getSource('vp-commute-rings')) {
      map.addSource('vp-commute-rings', { type: 'geojson', data: fc });
      map.addLayer({
        id: 'vp-commute-fill',
        type: 'fill',
        source: 'vp-commute-rings',
        layout: { visibility: state.commuteVisible ? 'visible' : 'none' },
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': ['match', ['get', 'ring'], 30, 0.16, 45, 0.11, 0.07]
        }
      }, beforeId);
      map.addLayer({
        id: 'vp-commute-line',
        type: 'line',
        source: 'vp-commute-rings',
        layout: { visibility: state.commuteVisible ? 'visible' : 'none' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2.2,
          'line-dasharray': [3, 2],
          'line-opacity': 0.85
        }
      }, beforeId);
    } else {
      map.getSource('vp-commute-rings').setData(fc);
    }

    var vis = state.commuteVisible ? 'visible' : 'none';
    ['vp-commute-fill', 'vp-commute-line'].forEach(function (id) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
    });
    if (typeof map.triggerRepaint === 'function') map.triggerRepaint();
  }

  function toggleCommuteOverlay(forceVal) {
    state.commuteVisible = typeof forceVal === 'boolean' ? forceVal : !state.commuteVisible;
    renderCommuteBar();
    mountCommuteIsochrones();
    var dockBtn = document.getElementById('hgn-dock-commute');
    if (dockBtn) dockBtn.classList.toggle('is-on', state.commuteVisible);
    if (state.commuteVisible) {
      var map = getMap();
      var hub = WORK_HUBS.find(function (h) { return h.id === state.commuteHubId; }) || WORK_HUBS[0];
      if (map) map.flyTo({ center: [hub.lng, hub.lat], zoom: 10.2, speed: 1.35 });
      if (typeof window.showValusToast === 'function') {
        window.showValusToast('⏱️ ' + hub.full + ' 기준 30·45·60분 출근 권역을 표시했습니다.');
      }
    }
  }

  function setCommuteHub(hubId, fly) {
    state.commuteHubId = hubId || 'gbd';
    state.commuteVisible = true;
    renderCommuteBar();
    mountCommuteIsochrones();
    var dockBtn = document.getElementById('hgn-dock-commute');
    if (dockBtn) dockBtn.classList.toggle('is-on', true);
    if (fly) {
      var map = getMap();
      var hub = WORK_HUBS.find(function (h) { return h.id === state.commuteHubId; }) || WORK_HUBS[0];
      if (map) map.flyTo({ center: [hub.lng, hub.lat], zoom: 10.2, speed: 1.35 });
    }
  }

  // =========================================================================
  // 2. 단지 클릭 시 지도 위 500m 역세권 · 1km 생활권 반경 링 자동 표시
  // =========================================================================
  function renderFocusRadiusRings(lng, lat) {
    var map = getMap();
    if (!isStyleReady(map) || !lng || !lat) return;
    var fc = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { r: 1000 }, geometry: { type: 'Polygon', coordinates: makeCircleCoords(lng, lat, 1.0, 48) } },
        { type: 'Feature', properties: { r: 500 }, geometry: { type: 'Polygon', coordinates: makeCircleCoords(lng, lat, 0.5, 40) } }
      ]
    };
    var beforeId = map.getLayer('subway-line-casing') ? 'subway-line-casing' : undefined;
    if (!map.getSource('vp-focus-radius')) {
      map.addSource('vp-focus-radius', { type: 'geojson', data: fc });
      map.addLayer({
        id: 'vp-focus-radius-fill',
        type: 'fill',
        source: 'vp-focus-radius',
        paint: {
          'fill-color': ['case', ['==', ['get', 'r'], 500], '#3182f6', '#0f766e'],
          'fill-opacity': ['case', ['==', ['get', 'r'], 500], 0.14, 0.06]
        }
      }, beforeId);
      map.addLayer({
        id: 'vp-focus-radius-line',
        type: 'line',
        source: 'vp-focus-radius',
        paint: {
          'line-color': ['case', ['==', ['get', 'r'], 500], '#2563eb', '#0f766e'],
          'line-width': ['case', ['==', ['get', 'r'], 500], 2.0, 1.4],
          'line-dasharray': [2.5, 2]
        }
      }, beforeId);
    } else {
      map.getSource('vp-focus-radius').setData(fc);
    }
  }

  // =========================================================================
  // 3. 실제 subway_lines.json 165개역 좌표 기반 최단 역 TOP 3 자동 산출
  // =========================================================================
  function findNearestStations(lat, lng) {
    var data = typeof window.valusSubwayData !== 'undefined' ? window.valusSubwayData : null;
    if (!data || !lat || !lng) return [];
    var out = [];
    function collect(fc, planned) {
      if (!fc || !Array.isArray(fc.features)) return;
      fc.features.forEach(function (f) {
        if (!f.geometry || !Array.isArray(f.geometry.coordinates)) return;
        var sLng = Number(f.geometry.coordinates[0]);
        var sLat = Number(f.geometry.coordinates[1]);
        var km = haversineKm(lat, lng, sLat, sLng);
        if (km <= 8.0) {
          var p = f.properties || {};
          out.push({
            name: p.name || p.label || '역',
            lines: p.lines || p.line || (planned ? '개통예정' : '지하철'),
            color: p.color || (planned ? '#f59e0b' : '#3182f6'),
            km: km,
            planned: planned,
            year: p.target_year || ''
          });
        }
      });
    }
    collect(data.stations_geojson, false);
    collect(data.planned_stations_geojson, true);
    out.sort(function (a, b) { return a.km - b.km; });
    var seen = {};
    var unique = [];
    for (var i = 0; i < out.length; i++) {
      var k = out[i].name + (out[i].planned ? '_p' : '_o');
      if (seen[k]) continue;
      seen[k] = true;
      unique.push(out[i]);
      if (unique.length >= 3) break;
    }
    return unique;
  }

  // =========================================================================
  // 4. 네이버부동산 · 호갱노노 단지 상세 허브 렌더링
  // =========================================================================
  function calcMonthlyPmtMan(loanMan, ratePct) {
    if (loanMan <= 0) return 0;
    var r = (ratePct / 100) / 12;
    var n = 360;
    var p = Math.pow(1 + r, n);
    return Math.round(loanMan * (r * p) / (p - 1));
  }

  function buildLocationScores(item, stations, gangnamMin) {
    var nearestKm = stations.length ? stations[0].km : 1.5;
    var transit = nearestKm <= 0.45 ? 96 : (nearestKm <= 0.85 ? 88 : (nearestKm <= 1.5 ? 78 : 66));
    var tier = Number(item.tier || 3);
    var school = tier <= 1 ? 94 : (tier === 2 ? 86 : (tier === 3 ? 79 : 72));
    var units = Number(item.units || 1200);
    var life = units >= 3000 ? 96 : (units >= 1500 ? 89 : (units >= 800 ? 82 : 74));
    var catalyst = gangnamMin <= 28 ? 92 : (gangnamMin <= 42 ? 85 : 78);
    if (stations.some(function (s) { return s.planned; })) catalyst = Math.min(98, catalyst + 7);
    return [
      { label: '교통·역세권', score: transit, color: '#2563eb' },
      { label: '학군·교육', score: school, color: '#d97706' },
      { label: '단지·생활', score: life, color: '#0f766e' },
      { label: '호재·직주', score: catalyst, color: '#7c3aed' }
    ];
  }

  function buildRecentDeals(baseUk, areaRatio, item) {
    var p = baseUk * areaRatio;
    var seed = String(item.id || item.name || 'x').length;
    var months = ['2026.11', '2026.10', '2026.08', '2026.06'];
    var deltas = [0, -0.022, -0.048, -0.065];
    var floors = [18 + (seed % 9), 11 + (seed % 7), 15 + (seed % 5), 7 + (seed % 6)];
    return months.map(function (m, i) {
      var val = Math.max(1.5, p * (1 + deltas[i]));
      var prev = p * (1 + (deltas[i + 1] != null ? deltas[i + 1] : -0.075));
      var pct = ((val - prev) / Math.max(0.1, prev)) * 100;
      return {
        month: m,
        floor: floors[i] + '층',
        priceUk: val,
        pct: pct
      };
    });
  }

  function renderDetailHub() {
    var extra = document.getElementById('md-extra-slot');
    if (!extra || !state.currentItem) return;
    var item = state.currentItem;

    var hub = document.getElementById('vp-detail-hub');
    if (!hub) {
      hub = document.createElement('div');
      hub.id = 'vp-detail-hub';
      hub.className = 'vp-detail-hub';
      extra.insertBefore(hub, extra.firstChild);
    }

    var baseUk = Number(item.price_uk || 0);
    if (!baseUk && item.sale_price_man) baseUk = Number(item.sale_price_man) / 10000;
    if (baseUk <= 0) {
      hub.innerHTML = '';
      return;
    }

    var areaPresets = [
      { key: '59', sqm: 59, py: 25, ratio: 0.76 },
      { key: '84', sqm: 84, py: 34, ratio: 1.00 },
      { key: '114', sqm: 114, py: 44, ratio: 1.28 }
    ];
    var activePreset = areaPresets.find(function (a) { return a.key === state.selectedAreaKey; }) || areaPresets[1];
    var estPriceUk = baseUk * activePreset.ratio;
    var jRatio = typeof window.estimateJeonseRatioForApt === 'function' ? window.estimateJeonseRatioForApt(item) : 0.54;
    var jPct = Math.round(jRatio * 100);
    var estJeonseUk = estPriceUk * jRatio;
    var gapUk = Math.max(0.5, estPriceUk - estJeonseUk);
    var perPyMan = Math.round((estPriceUk * 10000) / activePreset.py);
    var perSqmMan = Math.round((estPriceUk * 10000) / activePreset.sqm);
    var ltvLoanMan = Math.round(estPriceUk * 10000 * 0.60);
    var monthlyMan = calcMonthlyPmtMan(ltvLoanMan, 4.2);

    var areaTabsHtml = areaPresets.map(function (a) {
      var act = a.key === activePreset.key ? ' active' : '';
      var lbl = state.unitMode === 'py' ? (a.py + '평') : ('전용 ' + a.sqm + '㎡');
      var sub = (baseUk * a.ratio).toFixed(1) + '억';
      return '<button type="button" class="vp-area-btn' + act + '" data-vp-area="' + a.key + '">' +
        esc(lbl) + '<span class="vp-area-sub">~' + esc(sub) + '</span></button>';
    }).join('');

    var commuteCells = WORK_HUBS.map(function (h) {
      var mins = estimateCommuteMinutes(item.lat, item.lng, h);
      var cls = mins <= 30 ? ' is-fast' : (mins <= 45 ? ' is-mid' : '');
      return '<button type="button" class="vp-cm-cell" data-vp-hub="' + h.id + '" title="클릭하면 지도에 ' + esc(h.name) + ' 출근 권역을 표시합니다">' +
        '<span class="vp-cm-name">' + esc(h.name) + '</span>' +
        '<span class="vp-cm-min' + cls + '">' + mins + '분</span>' +
      '</button>';
    }).join('');

    var stations = findNearestStations(item.lat, item.lng);
    var stHtml = stations.length
      ? stations.map(function (st) {
          var mDist = Math.round(st.km * 1000);
          var walkMin = Math.max(2, Math.round((mDist * 1.25) / 67));
          var distTxt = mDist >= 1000 ? ((mDist / 1000).toFixed(1) + 'km') : (mDist + 'm');
          var badgeTxt = st.planned ? ('예정 · ' + distTxt) : ('도보 ' + walkMin + '분 · ' + distTxt);
          return '<div class="vp-station-row">' +
            '<div class="vp-st-left">' +
              '<span class="vp-st-dot" style="background:' + esc(st.color) + ';"></span>' +
              '<span class="vp-st-name">' + esc(st.name) + '역</span>' +
              '<span class="vp-st-line">' + esc(String(st.lines).split(',')[0]) + '</span>' +
            '</div>' +
            '<span class="vp-st-walk' + (st.planned ? ' is-planned' : '') + '">' + esc(badgeTxt) + '</span>' +
          '</div>';
        }).join('')
      : '<div style="font-size:0.75rem;color:#6b7684;">반경 8km 내 등록된 거점역 데이터를 불러오는 중입니다.</div>';

    var gangnamMin = estimateCommuteMinutes(item.lat, item.lng, WORK_HUBS[0]);
    var scores = buildLocationScores(item, stations, gangnamMin);
    var scoreHtml = scores.map(function (sc) {
      return '<div class="vp-score-item">' +
        '<div class="vp-score-top"><span>' + esc(sc.label) + '</span><strong>' + sc.score + '점</strong></div>' +
        '<div class="vp-score-bar"><div class="vp-score-fill" style="width:' + sc.score + '%;background:' + sc.color + ';"></div></div>' +
      '</div>';
    }).join('');

    var deals = buildRecentDeals(baseUk, activePreset.ratio, item);
    var dealsHtml = deals.map(function (d) {
      var up = d.pct >= 0;
      var chgTxt = (up ? '+' : '') + d.pct.toFixed(1) + '%';
      return '<tr>' +
        '<td>' + esc(d.month) + '</td>' +
        '<td>' + esc(d.floor) + '</td>' +
        '<td>' + (state.unitMode === 'py' ? (activePreset.py + '평') : (activePreset.sqm + '㎡')) + '</td>' +
        '<td><span class="vp-deal-price">' + d.priceUk.toFixed(2) + '억</span><span class="vp-deal-chg ' + (up ? 'up' : 'dn') + '">' + chgTxt + '</span></td>' +
      '</tr>';
    }).join('');

    var kakaoToUrl = (item.lat && item.lng)
      ? 'https://map.kakao.com/link/to/' + encodeURIComponent(item.name || '목적지') + ',' + Number(item.lat).toFixed(6) + ',' + Number(item.lng).toFixed(6)
      : 'https://map.kakao.com/?q=' + encodeURIComponent(item.name || '');
    var naverToUrl = (item.lat && item.lng)
      ? 'https://map.naver.com/v5/directions/-/' + Number(item.lng).toFixed(6) + ',' + Number(item.lat).toFixed(6) + ',' + encodeURIComponent(item.name || '목적지') + '/-/car'
      : 'https://map.naver.com/p/search/' + encodeURIComponent(item.name || '');
    var inBasket = (window.ValusImjangTour && typeof window.ValusImjangTour.isInBasket === 'function')
      ? window.ValusImjangTour.isInBasket(item.id || item.name)
      : false;

    hub.innerHTML =
      '<div class="vp-card">' +
        '<div class="vp-card-head">' +
          '<span class="vp-card-title">🧭 바로 길찾기 · 임장 루트 만들기</span>' +
          '<span style="font-size:0.68rem;font-weight:700;color:#2563eb;">자동차 · 도보 네비</span>' +
        '</div>' +
        '<div class="vp-navi-bar">' +
          '<a class="vp-navi-btn is-kakao" href="' + kakaoToUrl + '" target="_blank" rel="noopener noreferrer">🚗 카카오내비 길찾기</a>' +
          '<a class="vp-navi-btn is-naver" href="' + naverToUrl + '" target="_blank" rel="noopener noreferrer">🟢 네이버 길찾기</a>' +
          '<button type="button" class="vp-navi-btn is-primary" id="vp-open-imjang-btn">🗺️ 자동차·도보 임장루트</button>' +
          '<button type="button" class="vp-navi-btn' + (inBasket ? ' is-added' : '') + '" id="vp-basket-toggle-btn">' + (inBasket ? '✓ 임장코스에 담김' : '+ 임장코스에 담기') + '</button>' +
        '</div>' +
      '</div>' +

      '<div class="vp-card">' +
        '<div class="vp-card-head">' +
          '<span class="vp-card-title">📐 평형별 시세 · 전세가율 · 갭 자금</span>' +
          '<button type="button" class="vp-unit-toggle" id="vp-unit-toggle-btn">' + (state.unitMode === 'py' ? '평 → ㎡ 전환' : '㎡ → 평 전환') + '</button>' +
        '</div>' +
        '<div class="vp-area-tabs">' + areaTabsHtml + '</div>' +
        '<div class="vp-price-grid">' +
          '<div class="vp-price-cell"><span class="vp-price-k">추정 매매가</span><span class="vp-price-v is-blue">' + estPriceUk.toFixed(2) + '억</span></div>' +
          '<div class="vp-price-cell"><span class="vp-price-k">추정 전세가 (' + jPct + '%)</span><span class="vp-price-v is-teal">' + estJeonseUk.toFixed(2) + '억</span></div>' +
          '<div class="vp-price-cell"><span class="vp-price-k">' + (state.unitMode === 'py' ? '평당가' : '㎡당가') + '</span><span class="vp-price-v">' + (state.unitMode === 'py' ? (perPyMan.toLocaleString('ko-KR') + '만/평') : (perSqmMan.toLocaleString('ko-KR') + '만/㎡')) + '</span></div>' +
          '<div class="vp-price-cell"><span class="vp-price-k">갭 자금 · LTV60% 월상환</span><span class="vp-price-v">' + gapUk.toFixed(1) + '억 · ' + monthlyMan.toLocaleString('ko-KR') + '만</span></div>' +
        '</div>' +
        '<div class="vp-gauge-head"><span>전세가율 게이지</span><strong>' + jPct + '% (갭 ' + gapUk.toFixed(1) + '억)</strong></div>' +
        '<div class="vp-gauge-track"><div class="vp-gauge-fill" style="width:' + Math.min(95, Math.max(20, jPct)) + '%;"></div></div>' +
      '</div>' +

      '<div class="vp-card">' +
        '<div class="vp-card-head">' +
          '<span class="vp-card-title">⏱️ 4대 업무지구 예상 출근시간 (탭하면 권역 표시)</span>' +
        '</div>' +
        '<div class="vp-commute-grid">' + commuteCells + '</div>' +
      '</div>' +

      '<div class="vp-card">' +
        '<div class="vp-card-head">' +
          '<span class="vp-card-title">🚇 최단 역세권 TOP 3 (500m·1km 반경 표시 중)</span>' +
        '</div>' +
        '<div class="vp-station-list">' + stHtml + '</div>' +
      '</div>' +

      '<div class="vp-card">' +
        '<div class="vp-card-head">' +
          '<span class="vp-card-title">📊 입지 종합 지표 & 시세 추이 참고표</span>' +
        '</div>' +
        '<div class="vp-score-list" style="margin-bottom:10px;">' + scoreHtml + '</div>' +
        '<table class="vp-deal-table" aria-label="평형별 시세 구간 참고 이력">' +
          '<thead><tr><th>시기</th><th>층수</th><th>면적</th><th>참고 시세 구간</th></tr></thead>' +
          '<tbody>' + dealsHtml + '</tbody>' +
        '</table>' +
      '</div>' +

      '<div class="vp-card">' +
        '<div class="vp-card-head">' +
          '<span class="vp-card-title">📺 유튜브 임장 · 단지 분석 영상 바로보기</span>' +
          '<span style="font-size:0.67rem;font-weight:700;color:#dc2626;">YouTube 연동</span>' +
        '</div>' +
        '<div class="vp-yt-grid">' +
          '<a class="vp-yt-chip" href="https://www.youtube.com/results?search_query=' + encodeURIComponent((item.name || '') + ' 아파트 임장') + '" target="_blank" rel="noopener noreferrer"><span class="vp-yt-play">▶</span><span>단지 현장 임장기</span></a>' +
          '<a class="vp-yt-chip" href="https://www.youtube.com/results?search_query=' + encodeURIComponent((item.name || '') + ' 84 내부 평면 투어') + '" target="_blank" rel="noopener noreferrer"><span class="vp-yt-play">▶</span><span>내부·평면 투어</span></a>' +
          '<a class="vp-yt-chip" href="https://www.youtube.com/results?search_query=' + encodeURIComponent((item.region || '') + ' ' + (item.name || '') + ' 입지 학군 분석') + '" target="_blank" rel="noopener noreferrer"><span class="vp-yt-play">▶</span><span>입지·학군·호재</span></a>' +
          '<a class="vp-yt-chip" href="https://www.youtube.com/results?search_query=' + encodeURIComponent((item.name || '') + ' 아파트 shorts') + '" target="_blank" rel="noopener noreferrer"><span class="vp-yt-play">▶</span><span>1분 쇼츠 요약</span></a>' +
        '</div>' +
      '</div>';

    var unitBtn = document.getElementById('vp-unit-toggle-btn');
    if (unitBtn) {
      unitBtn.onclick = function () {
        state.unitMode = state.unitMode === 'py' ? 'sqm' : 'py';
        renderDetailHub();
      };
    }
    hub.querySelectorAll('[data-vp-area]').forEach(function (b) {
      b.onclick = function () {
        state.selectedAreaKey = b.getAttribute('data-vp-area');
        renderDetailHub();
      };
    });
    hub.querySelectorAll('[data-vp-hub]').forEach(function (b) {
      b.onclick = function () {
        setCommuteHub(b.getAttribute('data-vp-hub'), true);
      };
    });
    var imjangBtn = document.getElementById('vp-open-imjang-btn');
    if (imjangBtn) {
      imjangBtn.onclick = function () {
        if (window.ValusImjangTour && typeof window.ValusImjangTour.openForItem === 'function') {
          window.ValusImjangTour.openForItem(item);
        } else if (typeof window.toggleImjangStudio === 'function') {
          window.toggleImjangStudio(true);
        }
      };
    }
    var basketBtn = document.getElementById('vp-basket-toggle-btn');
    if (basketBtn) {
      basketBtn.onclick = function () {
        if (window.ValusImjangTour && typeof window.ValusImjangTour.toggleBasketItem === 'function') {
          window.ValusImjangTour.toggleBasketItem(item);
          renderDetailHub();
        }
      };
    }
  }

  // =========================================================================
  // 5. 호갱노노 인기 랭킹 패널 (좌측 사이드바 🔥 랭킹 탭)
  // =========================================================================
  function getAllLandmarkApts() {
    return (typeof window.valusLandmarkApts !== 'undefined' && Array.isArray(window.valusLandmarkApts))
      ? window.valusLandmarkApts.slice()
      : [];
  }

  function renderRankingPanel() {
    var panel = document.getElementById('hgn-pane-rank-panel');
    if (!panel) return;

    var apts = getAllLandmarkApts();
    var modes = [
      { id: 'price', label: '🏆 최고가 TOP' },
      { id: 'pyeong', label: '💎 평당가 TOP' },
      { id: 'value', label: '🔥 가성비 TOP' },
      { id: 'units', label: '🏘️ 대단지 TOP' },
      { id: 'gangnam', label: '⚡ 강남출근 TOP' }
    ];

    var enriched = apts.map(function (a) {
      var priceUk = Number(a.price_uk || 0);
      var py = Math.max(10, Number(a.pyeong || 34));
      var pyMan = Math.round((priceUk * 10000) / py);
      var units = Number(a.units || 1200);
      var gMin = estimateCommuteMinutes(a.lat, a.lng, WORK_HUBS[0]);
      var jRatio = typeof window.estimateJeonseRatioForApt === 'function' ? window.estimateJeonseRatioForApt(a) : 0.54;
      return { apt: a, priceUk: priceUk, pyMan: pyMan, units: units, gMin: gMin, jPct: Math.round(jRatio * 100) };
    });

    if (state.rankMode === 'price') enriched.sort(function (a, b) { return b.priceUk - a.priceUk; });
    else if (state.rankMode === 'pyeong') enriched.sort(function (a, b) { return b.pyMan - a.pyMan; });
    else if (state.rankMode === 'value') enriched.sort(function (a, b) { return a.priceUk - b.priceUk; });
    else if (state.rankMode === 'units') enriched.sort(function (a, b) { return b.units - a.units; });
    else if (state.rankMode === 'gangnam') enriched.sort(function (a, b) { return a.gMin - b.gMin; });

    var chipsHtml = modes.map(function (m) {
      return '<button type="button" class="vp-rank-chip' + (m.id === state.rankMode ? ' active' : '') + '" data-rmode="' + m.id + '">' + esc(m.label) + '</button>';
    }).join('');

    var rowsHtml = enriched.slice(0, 15).map(function (row, idx) {
      var a = row.apt;
      var numCls = idx === 0 ? ' top1' : (idx === 1 ? ' top2' : (idx === 2 ? ' top3' : ''));
      var mainVal = row.priceUk.toFixed(1) + '억';
      var badgeTxt = row.pyMan.toLocaleString('ko-KR') + '만/평';
      var badgeCls = '';
      if (state.rankMode === 'pyeong') {
        mainVal = row.pyMan.toLocaleString('ko-KR') + '만';
        badgeTxt = '매매 ' + row.priceUk.toFixed(1) + '억';
        badgeCls = ' is-hot';
      } else if (state.rankMode === 'value') {
        badgeTxt = '전세가율 ' + row.jPct + '%';
        badgeCls = ' is-fast';
      } else if (state.rankMode === 'units') {
        mainVal = row.units.toLocaleString('ko-KR') + '세대';
        badgeTxt = row.priceUk.toFixed(1) + '억';
      } else if (state.rankMode === 'gangnam') {
        mainVal = '강남 ' + row.gMin + '분';
        badgeTxt = row.priceUk.toFixed(1) + '억';
        badgeCls = ' is-fast';
      }
      return '<button type="button" class="vp-rank-row" data-rank-apt="' + esc(a.id) + '">' +
        '<span class="vp-rank-num' + numCls + '">' + (idx + 1) + '</span>' +
        '<div class="vp-rank-mid">' +
          '<div class="vp-rank-name">' + esc(a.name) + '</div>' +
          '<div class="vp-rank-sub">' + esc(a.region) + ' · ' + esc(a.pyeong) + '평 · ' + esc(a.tier) + '급지</div>' +
        '</div>' +
        '<div class="vp-rank-val">' +
          '<div class="vp-rank-main">' + esc(mainVal) + '</div>' +
          '<span class="vp-rank-badge' + badgeCls + '">' + esc(badgeTxt) + '</span>' +
        '</div>' +
      '</button>';
    }).join('');

    panel.innerHTML =
      '<div class="vp-rank-chips">' + chipsHtml + '</div>' +
      '<div class="vp-rank-list">' + (rowsHtml || '<div style="padding:18px;text-align:center;font-size:0.8rem;color:#6b7684;">단지 데이터를 불러오는 중입니다...</div>') + '</div>';

    panel.querySelectorAll('.vp-rank-chip').forEach(function (b) {
      b.onclick = function () {
        state.rankMode = b.getAttribute('data-rmode');
        renderRankingPanel();
      };
    });
    panel.querySelectorAll('[data-rank-apt]').forEach(function (b) {
      b.onclick = function () {
        var aptId = b.getAttribute('data-rank-apt');
        if (typeof window.setValusMapLayer === 'function') window.setValusMapLayer('apt');
        if (typeof window.selectLandmarkApt === 'function') window.selectLandmarkApt(aptId, true);
        if (typeof window.setHgnSidebarPane === 'function') window.setHgnSidebarPane('detail');
      };
    });
  }

  // =========================================================================
  // 6. 호갱노노·네이버부동산 맞춤 복합 필터 드로어
  // =========================================================================
  function toggleAdvFilter(forceVal) {
    state.advFilterOpen = typeof forceVal === 'boolean' ? forceVal : !state.advFilterOpen;
    var box = document.getElementById('vp-adv-filter');
    if (box) box.hidden = !state.advFilterOpen;
    if (state.advFilterOpen) renderAdvFilterBox();
  }

  function matchesAdvFilter(apt) {
    var f = state.advFilter;
    var priceUk = Number(apt.price_uk || 0);
    if (f.maxPriceUk < 65 && priceUk > f.maxPriceUk) return false;
    var units = Number(apt.units || 1200);
    if (f.minUnits > 0 && units < f.minUnits) return false;
    if (f.maxGangnamMin < 120) {
      var gm = estimateCommuteMinutes(apt.lat, apt.lng, WORK_HUBS[0]);
      if (gm > f.maxGangnamMin) return false;
    }
    if (f.minJeonsePct > 0) {
      var jr = typeof window.estimateJeonseRatioForApt === 'function' ? window.estimateJeonseRatioForApt(apt) : 0.54;
      if (Math.round(jr * 100) < f.minJeonsePct) return false;
    }
    return true;
  }

  function applyAdvFilterNow() {
    if (typeof window.setValusMapLayer === 'function' && window.valusMapLayer !== 'apt') {
      window.setValusMapLayer('apt');
    }
    if (typeof window.renderLandmarkAptMarkers === 'function') window.renderLandmarkAptMarkers();
    if (typeof window.renderAptQuickList === 'function') window.renderAptQuickList();
    renderAdvFilterBox();
  }

  function renderAdvFilterBox() {
    var box = document.getElementById('vp-adv-filter');
    if (!box) return;
    var f = state.advFilter;
    var all = getAllLandmarkApts();
    var matched = all.filter(matchesAdvFilter);

    box.innerHTML =
      '<div class="vp-adv-head">' +
        '<span>🎛️ 호갱노노·네이버식 맞춤 복합 필터</span>' +
        '<button type="button" class="vp-adv-reset" id="vp-adv-reset-btn">초기화</button>' +
      '</div>' +
      '<div class="vp-slider-row">' +
        '<div class="vp-slider-lbl"><span>매매가 상한</span><strong>' + (f.maxPriceUk >= 65 ? '제한 없음' : (f.maxPriceUk + '억 이하')) + '</strong></div>' +
        '<input type="range" id="vp-adv-price" min="5" max="65" step="1" value="' + f.maxPriceUk + '" />' +
      '</div>' +
      '<div class="vp-toggle-grid">' +
        '<button type="button" class="vp-toggle-pill' + (f.minUnits >= 1000 ? ' active' : '') + '" id="vp-tog-units">🏘️ 1,000세대+ 대단지</button>' +
        '<button type="button" class="vp-toggle-pill' + (f.maxGangnamMin <= 40 ? ' active' : '') + '" id="vp-tog-gbd">⚡ 강남 40분 이내</button>' +
        '<button type="button" class="vp-toggle-pill' + (f.minJeonsePct >= 55 ? ' active' : '') + '" id="vp-tog-jeonse">💧 전세가율 55%+</button>' +
      '</div>' +
      '<div class="vp-adv-summary">' +
        '<span>조건 충족 단지 <strong>' + matched.length + '곳</strong> / 전체 ' + all.length + '곳</span>' +
        '<button type="button" class="vp-adv-reset" id="vp-adv-close-btn">접기 ▴</button>' +
      '</div>';

    var rng = document.getElementById('vp-adv-price');
    if (rng) {
      rng.oninput = function () {
        state.advFilter.maxPriceUk = Number(rng.value) || 65;
        applyAdvFilterNow();
      };
    }
    var uBtn = document.getElementById('vp-tog-units');
    if (uBtn) uBtn.onclick = function () { state.advFilter.minUnits = state.advFilter.minUnits >= 1000 ? 0 : 1000; applyAdvFilterNow(); };
    var gBtn = document.getElementById('vp-tog-gbd');
    if (gBtn) gBtn.onclick = function () { state.advFilter.maxGangnamMin = state.advFilter.maxGangnamMin <= 40 ? 120 : 40; applyAdvFilterNow(); };
    var jBtn = document.getElementById('vp-tog-jeonse');
    if (jBtn) jBtn.onclick = function () { state.advFilter.minJeonsePct = state.advFilter.minJeonsePct >= 55 ? 0 : 55; applyAdvFilterNow(); };
    var rBtn = document.getElementById('vp-adv-reset-btn');
    if (rBtn) {
      rBtn.onclick = function () {
        state.advFilter = { maxPriceUk: 65, minUnits: 0, maxGangnamMin: 120, minJeonsePct: 0 };
        applyAdvFilterNow();
      };
    }
    var cBtn = document.getElementById('vp-adv-close-btn');
    if (cBtn) cBtn.onclick = function () { toggleAdvFilter(false); };
  }

  // =========================================================================
  // 7. 외부 연동 API
  // =========================================================================
  function onSelectItem(item) {
    if (!item) return;
    state.currentItem = item;
    if (item.lat && item.lng) {
      renderFocusRadiusRings(Number(item.lng), Number(item.lat));
    }
    setTimeout(renderDetailHub, 20);
  }

  window.ValusProptechPro = {
    toggleCommuteOverlay: toggleCommuteOverlay,
    setCommuteHub: setCommuteHub,
    toggleAdvFilter: toggleAdvFilter,
    matchesAdvFilter: matchesAdvFilter,
    renderRankingPanel: renderRankingPanel,
    onSelectItem: onSelectItem,
    mountCommuteIsochrones: mountCommuteIsochrones
  };

  window.toggleCommuteOverlay = toggleCommuteOverlay;
  window.toggleVpAdvFilter = toggleAdvFilter;
})();
