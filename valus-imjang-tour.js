/**
 * VALUS LAB v40.0 — 실전 부동산 임장 네비게이션 · 자동차/도보 임장루트 플래너 · 3D 가상주행 · 일조량 · 음성 임장노트
 * - 100% 합법 · 추가 비용 0원 · 타사 로드뷰 무단 크롤링 0%
 * 1) 도보 임장 버전(역→정문→통학로/상권) vs 자동차 임장 버전(내 임장 바구니 또는 인근 대장 단지 3~4곳 TSP 최단동선 자동 최적화)
 * 2) 무료 공개 OSRM 실제 도로/보행 경로선 렌더링(실패 시 즉시 직선 폴백)
 * 3) 원클릭 실제 네비게이션 실행: 다중 경유지 구글 네비(자동차/도보 턴바이턴) + 카카오내비/지도 + 네이버 길찾기 + GPS 내 위치 출발
 * 4) 60fps MapLibre 3D 비행 카메라 + 공식 로드뷰 1클릭 + 실시간 3D 태양·일조량 + 무료 Web Speech API 음성 임장노트
 */
(function () {
  'use strict';

  if (window.ValusImjangTour) return;

  var NOTES_KEY = 'valus_imjang_notes_v1';
  var BASKET_KEY = 'valus_imjang_basket_v1';
  var CHECK_ITEMS = [
    { id: 'ev', label: '지하주차장 E/V 직결' },
    { id: 'flat', label: '평지·유모차 접근 양호' },
    { id: 'sun', label: '동간거리·채광 우수' },
    { id: 'ext', label: '외관·조경 관리 양호' },
    { id: 'sch', label: '초품아·통학로 안전' },
    { id: 'sub', label: '역 도보 체감 10분 내' },
    { id: 'mart', label: '상권·병원·마트 인접' },
    { id: 'quiet', label: '도로 소음·악취 적음' }
  ];

  var state = {
    open: false,
    tab: 'tour', // 'tour' | 'sun' | 'note'
    routeMode: 'walk', // 'walk' | 'car'
    playing: false,
    playTimer: null,
    activeIdx: 0,
    customPickMode: false,
    customPickBound: false,
    waypoints: [],
    routeCoords: null, // OSRM 실제 도로 좌표 배열 (없으면 직선 폴백)
    osrmMetrics: null, // { meters, seconds }
    gpsOrigin: null, // { lat, lng }
    targetName: '반포 래미안 원베일리 일대',
    targetId: 'apt_onebailey',
    sunSeason: 'equinox',
    sunHour: 13.0,
    recording: false,
    recognition: null
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getMap() {
    return typeof window.valusMapInst !== 'undefined' ? window.valusMapInst : null;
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

  function bearingDeg(lat1, lng1, lat2, lng2) {
    var y = Math.sin((lng2 - lng1) * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180);
    var x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
            Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos((lng2 - lng1) * Math.PI / 180);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }

  function loadBasket() {
    try {
      var raw = window.localStorage.getItem(BASKET_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveBasket(arr) {
    try { window.localStorage.setItem(BASKET_KEY, JSON.stringify(arr.slice(0, 6))); } catch (e) {}
  }

  function isInBasket(idOrName) {
    var k = String(idOrName || '');
    return loadBasket().some(function (x) { return x.id === k || x.name === k; });
  }

  function toggleBasketItem(item) {
    if (!item || !item.lat || !item.lng) return;
    var list = loadBasket();
    var id = String(item.id || item.name);
    var idx = list.findIndex(function (x) { return x.id === id; });
    if (idx >= 0) {
      list.splice(idx, 1);
      saveBasket(list);
      if (typeof window.showValusToast === 'function') window.showValusToast('임장 코스 바구니에서 제외했습니다 (' + list.length + '곳).');
    } else {
      if (list.length >= 6) {
        if (typeof window.showValusToast === 'function') window.showValusToast('임장 바구니는 최대 6개 단지까지 담을 수 있어요.');
        return;
      }
      list.push({
        id: id,
        name: item.name || '선택 단지',
        region: item.region || '',
        priceUk: Number(item.price_uk || 0),
        lat: Number(item.lat),
        lng: Number(item.lng)
      });
      saveBasket(list);
      if (typeof window.showValusToast === 'function') {
        window.showValusToast('🚗 ' + (item.name || '단지') + '을(를) 임장 코스에 담았습니다 (' + list.length + '곳) · 우측 🚶 임장에서 자동차 루트 생성!');
      }
    }
    if (state.open && state.routeMode === 'car') {
      buildWaypointsForCurrentMode();
      fetchOsrmAndRender();
    }
  }

  function loadAllNotes() {
    try {
      var raw = window.localStorage.getItem(NOTES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function saveNoteForTarget(id, data) {
    var all = loadAllNotes();
    all[id] = data;
    try { window.localStorage.setItem(NOTES_KEY, JSON.stringify(all)); } catch (e) {}
  }

  function getCurrentTargetNote() {
    var all = loadAllNotes();
    return all[state.targetId] || { checks: [], memo: '', updatedAt: '' };
  }

  // =========================================================================
  // 1. 도보 임장 코스 vs 자동차 임장 코스 (TSP 최단동선 최적화) 자동 생성
  // =========================================================================
  function resolveBaseTarget(explicitItem) {
    var map = getMap();
    var cLng = 127.0012;
    var cLat = 37.5056;
    var name = '반포 래미안 원베일리';
    var tid = 'apt_onebailey';

    if (explicitItem && explicitItem.lat && explicitItem.lng) {
      cLng = Number(explicitItem.lng);
      cLat = Number(explicitItem.lat);
      name = explicitItem.name || name;
      tid = String(explicitItem.id || name);
    } else if (typeof window.valusSelectedAptId !== 'undefined' && window.valusSelectedAptId && Array.isArray(window.valusLandmarkApts)) {
      var found = window.valusLandmarkApts.find(function (a) { return a.id === window.valusSelectedAptId; });
      if (found && found.lng && found.lat) {
        cLng = Number(found.lng);
        cLat = Number(found.lat);
        name = found.name;
        tid = found.id;
      }
    } else if (map && typeof map.getCenter === 'function') {
      var c = map.getCenter();
      cLng = c.lng;
      cLat = c.lat;
      var mdName = document.getElementById('md-name');
      if (mdName && mdName.textContent && mdName.textContent.indexOf('선택해 주세요') === -1) {
        name = mdName.textContent.trim();
        tid = name.replace(/\s+/g, '_').slice(0, 36);
      } else {
        name = '현재 지도 중심 임장 코스';
        tid = 'center_' + cLat.toFixed(3) + '_' + cLng.toFixed(3);
      }
    }
    state.targetName = name;
    state.targetId = tid;
    return { lng: cLng, lat: cLat, name: name, id: tid };
  }

  // Nearest-Neighbor 최단 주행 순서 정렬 (TSP 근사)
  function optimizeOrderTsp(points, startOrigin) {
    if (points.length <= 2) return points.slice();
    var remaining = points.slice();
    var ordered = [];
    var curLat = startOrigin ? startOrigin.lat : remaining[0].lat;
    var curLng = startOrigin ? startOrigin.lng : remaining[0].lng;
    if (!startOrigin) ordered.push(remaining.shift());

    while (remaining.length) {
      var bestIdx = 0;
      var bestD = Infinity;
      for (var i = 0; i < remaining.length; i++) {
        var d = haversineKm(curLat, curLng, remaining[i].lat, remaining[i].lng);
        if (d < bestD) { bestD = d; bestIdx = i; }
      }
      var next = remaining.splice(bestIdx, 1)[0];
      ordered.push(next);
      curLat = next.lat;
      curLng = next.lng;
    }
    return ordered;
  }

  function buildWaypointsForCurrentMode(explicitItem) {
    var base = resolveBaseTarget(explicitItem);
    state.routeCoords = null;
    state.osrmMetrics = null;

    if (state.routeMode === 'car') {
      var basket = loadBasket();
      var carStops = [];
      if (basket.length >= 2) {
        carStops = basket.map(function (b) {
          return {
            title: b.name,
            tip: (b.region ? b.region + ' · ' : '') + (b.priceUk ? ('대표 ' + b.priceUk.toFixed(1) + '억 · ') : '') + '지하주차장 진출입로·동간거리·주변 도로 혼잡도 확인',
            lng: b.lng,
            lat: b.lat
          };
        });
      } else {
        // 바구니에 2개 미만이면 현재 단지 + 가장 가까운 비교 대장 단지 2곳을 자동 묶어 3단지 자동차 비교 임장 코스 생성!
        carStops.push({
          title: base.name + ' (1순위 기준)',
          tip: '기준 단지 진입 도로·주차 여건·정문 상권 및 학군 동선을 먼저 확인하세요.',
          lng: base.lng,
          lat: base.lat
        });
        if (Array.isArray(window.valusLandmarkApts)) {
          var peers = window.valusLandmarkApts
            .filter(function (a) { return a.id !== base.id && a.lat && a.lng; })
            .map(function (a) {
              return { apt: a, km: haversineKm(base.lat, base.lng, Number(a.lat), Number(a.lng)) };
            })
            .sort(function (a, b) { return a.km - b.km; })
            .slice(0, 2);
          peers.forEach(function (p, i) {
            carStops.push({
              title: p.apt.name + ' (비교 ' + (i + 2) + '코스)',
              tip: p.apt.region + ' · 대표 ' + Number(p.apt.price_uk || 0).toFixed(1) + '억 · 기준 단지와 생활권·급지 체감을 직접 비교하세요.',
              lng: Number(p.apt.lng),
              lat: Number(p.apt.lat)
            });
          });
        }
      }
      var optimized = optimizeOrderTsp(carStops, state.gpsOrigin);
      if (state.gpsOrigin) {
        optimized.unshift({
          title: '내 현재 위치 (GPS 출발)',
          tip: '브라우저 GPS 기준 출발지입니다. 아래 네비게이션 버튼으로 즉시 안내를 시작하세요.',
          lng: state.gpsOrigin.lng,
          lat: state.gpsOrigin.lat,
          isGps: true
        });
      }
      state.waypoints = optimized;
      state.activeIdx = 0;
      return;
    }

    // 도보 임장 버전: 최단 지하철역 출구 → 단지 정문 → 통학로/상권 → 보조역
    var nearStations = [];
    if (typeof window.valusSubwayData !== 'undefined' && window.valusSubwayData && window.valusSubwayData.stations_geojson) {
      var feats = window.valusSubwayData.stations_geojson.features || [];
      feats.forEach(function (f) {
        if (!f.geometry || !Array.isArray(f.geometry.coordinates)) return;
        var sLng = Number(f.geometry.coordinates[0]);
        var sLat = Number(f.geometry.coordinates[1]);
        var km = haversineKm(base.lat, base.lng, sLat, sLng);
        if (km <= 4.5) {
          nearStations.push({
            name: (f.properties && f.properties.name ? f.properties.name : '인근') + '역 출구',
            lines: (f.properties && f.properties.lines) || '지하철',
            lng: sLng,
            lat: sLat,
            km: km
          });
        }
      });
      nearStations.sort(function (a, b) { return a.km - b.km; });
    }

    var wps = [];
    if (state.gpsOrigin) {
      wps.push({
        title: '내 현재 위치 (GPS 출발)',
        tip: '현재 위치에서 도보 임장 코스로 바로 연결됩니다.',
        lng: state.gpsOrigin.lng,
        lat: state.gpsOrigin.lat,
        isGps: true
      });
    }
    if (nearStations.length) {
      var st1 = nearStations[0];
      wps.push({
        title: st1.name + ' (도보 출발)',
        tip: st1.lines + ' 출구에서 단지 방향 보행로 폭·횡단보도·경사를 체감하세요.',
        lng: st1.lng,
        lat: st1.lat
      });
    } else {
      wps.push({
        title: '진입 도로 · 상권 초입',
        tip: '버스 정류장·초입 상권 유동인구와 보행로 경사를 먼저 체크하세요.',
        lng: base.lng - 0.0045,
        lat: base.lat - 0.0025
      });
    }

    wps.push({
      title: base.name + ' 정문·단지 중심',
      tip: '동간거리·지하주차장 진입구·커뮤니티·외관 관리 상태를 확인하세요.',
      lng: base.lng,
      lat: base.lat
    });

    wps.push({
      title: '인근 통학로 · 생활 상권',
      tip: '초등학교 통학 동선·학원가·마트·공원 접근성과 도로 소음을 점검하세요.',
      lng: base.lng + 0.0038,
      lat: base.lat + 0.0026
    });

    if (nearStations.length >= 2 && nearStations[1].km <= 2.5 && !state.gpsOrigin) {
      var st2 = nearStations[1];
      wps.push({
        title: st2.name + ' (보조 환승권)',
        tip: '더블역세권 도보 이동 동선과 야간 조도를 함께 확인하세요.',
        lng: st2.lng,
        lat: st2.lat
      });
    }

    state.waypoints = wps;
    state.activeIdx = 0;
  }

  // 무료 공개 OSRM 라우팅 엔진으로 실제 자동차/도보 도로 경로 가져오기 (0원, 실패 시 즉시 직선 폴백)
  function fetchOsrmAndRender() {
    renderRouteOnMap();
    renderPanel();
    if (state.waypoints.length < 2 || typeof fetch !== 'function') return;

    var profile = state.routeMode === 'car' ? 'driving' : 'foot';
    var coordStr = state.waypoints.map(function (w) { return w.lng.toFixed(5) + ',' + w.lat.toFixed(5); }).join(';');
    var url = 'https://router.project-osrm.org/route/v1/' + profile + '/' + coordStr + '?overview=full&geometries=geojson';

    fetch(url)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.routes && data.routes[0] && data.routes[0].geometry && Array.isArray(data.routes[0].geometry.coordinates)) {
          state.routeCoords = data.routes[0].geometry.coordinates;
          state.osrmMetrics = {
            meters: Math.round(Number(data.routes[0].distance) || 0),
            seconds: Math.round(Number(data.routes[0].duration) || 0)
          };
          renderRouteOnMap();
          renderPanel();
        }
      })
      .catch(function () {});
  }

  function renderRouteOnMap() {
    var map = getMap();
    if (!map || !map.isStyleLoaded()) return;

    var coords = (Array.isArray(state.routeCoords) && state.routeCoords.length >= 2)
      ? state.routeCoords
      : state.waypoints.map(function (w) { return [w.lng, w.lat]; });

    var lineFc = {
      type: 'FeatureCollection',
      features: coords.length >= 2 ? [{
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: coords }
      }] : []
    };
    var ptsFc = {
      type: 'FeatureCollection',
      features: state.waypoints.map(function (w, idx) {
        return {
          type: 'Feature',
          properties: { num: String(idx + 1), active: idx === state.activeIdx ? 1 : 0 },
          geometry: { type: 'Point', coordinates: [w.lng, w.lat] }
        };
      })
    };

    var coreColor = state.routeMode === 'car' ? '#2563eb' : '#059669';
    if (!map.getSource('vit-route-line')) {
      map.addSource('vit-route-line', { type: 'geojson', data: lineFc });
      map.addLayer({
        id: 'vit-route-casing',
        type: 'line',
        source: 'vit-route-line',
        paint: { 'line-color': '#ffffff', 'line-width': 8.5, 'line-opacity': 0.94 }
      });
      map.addLayer({
        id: 'vit-route-core',
        type: 'line',
        source: 'vit-route-line',
        paint: { 'line-color': coreColor, 'line-width': 4.8, 'line-opacity': 0.96 }
      });
    } else {
      map.getSource('vit-route-line').setData(lineFc);
      if (map.getLayer('vit-route-core')) {
        map.setPaintProperty('vit-route-core', 'line-color', coreColor);
        map.setPaintProperty('vit-route-core', 'line-dasharray', state.routeMode === 'walk' ? [2.0, 1.3] : [1, 0]);
      }
    }

    if (!map.getSource('vit-route-pts')) {
      map.addSource('vit-route-pts', { type: 'geojson', data: ptsFc });
      map.addLayer({
        id: 'vit-route-dots',
        type: 'circle',
        source: 'vit-route-pts',
        paint: {
          'circle-radius': ['case', ['==', ['get', 'active'], 1], 11.5, 9],
          'circle-color': ['case', ['==', ['get', 'active'], 1], '#e11d48', '#191f28'],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2.5
        }
      });
      map.addLayer({
        id: 'vit-route-nums',
        type: 'symbol',
        source: 'vit-route-pts',
        layout: {
          'text-field': ['get', 'num'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 11,
          'text-allow-overlap': true
        },
        paint: { 'text-color': '#ffffff' }
      });
    } else {
      map.getSource('vit-route-pts').setData(ptsFc);
    }

    var vis = state.open ? 'visible' : 'none';
    ['vit-route-casing', 'vit-route-core', 'vit-route-dots', 'vit-route-nums'].forEach(function (id) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
    });
  }

  function fitRouteBounds() {
    var map = getMap();
    if (!map || state.waypoints.length < 2) return;
    var minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
    state.waypoints.forEach(function (w) {
      if (w.lng < minLng) minLng = w.lng;
      if (w.lng > maxLng) maxLng = w.lng;
      if (w.lat < minLat) minLat = w.lat;
      if (w.lat > maxLat) maxLat = w.lat;
    });
    try {
      map.fitBounds([[minLng, minLat], [maxLng, maxLat]], { padding: { top: 80, bottom: 90, left: 390, right: 80 }, duration: 900, pitch: 0, bearing: 0 });
    } catch (e) {}
  }

  function flyToWaypoint(idx) {
    var map = getMap();
    if (!map || !state.waypoints[idx]) return;
    state.activeIdx = idx;
    var cur = state.waypoints[idx];
    var next = state.waypoints[idx + 1] || state.waypoints[idx - 1] || cur;
    var brg = (cur !== next) ? bearingDeg(cur.lat, cur.lng, next.lat, next.lng) : -15;

    if (typeof window.mount3DBuildingsLayer === 'function') window.mount3DBuildingsLayer();
    if (map.getLayer('valus-3d-buildings')) {
      map.setLayoutProperty('valus-3d-buildings', 'visibility', 'visible');
    }

    map.easeTo({
      center: [cur.lng, cur.lat],
      zoom: state.routeMode === 'car' ? 14.8 : 16.0,
      pitch: 60,
      bearing: brg,
      duration: 1500
    });
    renderRouteOnMap();
    renderPanel();
  }

  function stopAutoTour() {
    state.playing = false;
    if (state.playTimer) {
      clearTimeout(state.playTimer);
      state.playTimer = null;
    }
    renderPanel();
  }

  function startAutoTour() {
    if (!state.waypoints.length) return;
    state.playing = true;
    if (typeof window.toggleSatelliteOverlay === 'function' && typeof window.valusSatelliteVisible !== 'undefined' && !window.valusSatelliteVisible) {
      window.toggleSatelliteOverlay(true);
    }
    function step(i) {
      if (!state.playing) return;
      flyToWaypoint(i);
      if (i + 1 < state.waypoints.length) {
        state.playTimer = setTimeout(function () { step(i + 1); }, 3200);
      } else {
        state.playTimer = setTimeout(function () {
          state.playing = false;
          renderPanel();
          if (typeof window.showValusToast === 'function') {
            window.showValusToast('🏁 3D 가상 임장 주행을 완료했습니다! 아래 네비게이션 버튼으로 현장 길안내를 시작하세요.');
          }
        }, 2800);
      }
    }
    step(0);
  }

  function calcTotalRouteStats() {
    if (state.osrmMetrics && state.osrmMetrics.meters > 0) {
      var mO = state.osrmMetrics.meters;
      var moveMin = state.routeMode === 'car'
        ? Math.max(5, Math.round((state.osrmMetrics.seconds / 60) * 1.25)) // 도심 신호 대기 1.25배 보정
        : Math.max(3, Math.round(mO / 67));
      return { meters: mO, moveMin: moveMin, steps: Math.round(mO / 0.72), isRealRoad: true };
    }
    var km = 0;
    for (var i = 1; i < state.waypoints.length; i++) {
      km += haversineKm(state.waypoints[i - 1].lat, state.waypoints[i - 1].lng, state.waypoints[i].lat, state.waypoints[i].lng);
    }
    var roadFactor = state.routeMode === 'car' ? 1.32 : 1.25;
    var m = Math.round(km * 1000 * roadFactor);
    var moveMinEst = state.routeMode === 'car'
      ? Math.max(6, Math.round((m / 1000) / 26 * 60)) // 시내 평균 26km/h
      : Math.max(2, Math.round(m / 67));
    return { meters: m, moveMin: moveMinEst, steps: Math.round(m / 0.72), isRealRoad: false };
  }

  // 다중 경유지 구글맵 턴바이턴 네비 URL 생성 (자동차/도보 100% 지원)
  function buildMultiStopGoogleNavUrl() {
    if (!state.waypoints.length) return 'https://www.google.com/maps';
    var wps = state.waypoints;
    var mode = state.routeMode === 'car' ? 'driving' : 'walking';
    var dest = wps[wps.length - 1];
    var url = 'https://www.google.com/maps/dir/?api=1&travelmode=' + mode + '&destination=' + dest.lat.toFixed(6) + ',' + dest.lng.toFixed(6);
    if (wps.length >= 2) {
      url += '&origin=' + wps[0].lat.toFixed(6) + ',' + wps[0].lng.toFixed(6);
    }
    if (wps.length >= 3) {
      var mids = wps.slice(1, wps.length - 1).map(function (w) { return w.lat.toFixed(6) + ',' + w.lng.toFixed(6); }).join('|');
      url += '&waypoints=' + encodeURIComponent(mids);
    }
    return url;
  }

  function requestGpsOrigin() {
    if (!navigator.geolocation) {
      if (typeof window.showValusToast === 'function') window.showValusToast('이 브라우저는 GPS 위치 조회를 지원하지 않습니다.');
      return;
    }
    if (typeof window.showValusToast === 'function') window.showValusToast('📡 현재 내 위치(GPS)를 확인하고 있습니다...');
    navigator.geolocation.getCurrentPosition(function (pos) {
      state.gpsOrigin = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      buildWaypointsForCurrentMode();
      fetchOsrmAndRender();
      fitRouteBounds();
      if (typeof window.showValusToast === 'function') window.showValusToast('📍 현재 내 위치 출발로 임장 코스를 최적화했습니다!');
    }, function () {
      if (typeof window.showValusToast === 'function') window.showValusToast('위치 권한이 거부되어 기본 출발지로 경로를 안내합니다.');
    }, { enableHighAccuracy: false, timeout: 6000 });
  }

  // =========================================================================
  // 2. 실시간 3D 태양·일조량 시뮬레이터 (위도 37.5° 천문 근사)
  // =========================================================================
  function calcSunPosition(hour, season) {
    var dec = season === 'summer' ? 23.4 : (season === 'winter' ? -23.4 : 0);
    var lat = 37.5 * Math.PI / 180;
    var decR = dec * Math.PI / 180;
    var ha = (hour - 12.5) * 15 * Math.PI / 180;
    var sinAlt = Math.sin(lat) * Math.sin(decR) + Math.cos(lat) * Math.cos(decR) * Math.cos(ha);
    var altDeg = Math.max(0, Math.round(Math.asin(Math.max(-1, Math.min(1, sinAlt))) * 180 / Math.PI));
    var azDeg = Math.round(180 + (hour - 12.5) * 14.5);
    var polarDeg = Math.max(5, 90 - altDeg);
    return { altDeg: altDeg, azDeg: (azDeg + 360) % 360, polarDeg: polarDeg };
  }

  function applySunLightToMap() {
    var map = getMap();
    if (!map || typeof map.setLight !== 'function' || !map.isStyleLoaded()) return;
    var sun = calcSunPosition(state.sunHour, state.sunSeason);
    var color = '#ffffff';
    if (state.sunHour < 9.0 || state.sunHour > 17.0) color = '#fdba74';
    else if (state.sunHour < 10.5 || state.sunHour > 15.5) color = '#fef08a';
    var intensity = sun.altDeg <= 4 ? 0.12 : Math.min(0.85, 0.25 + (sun.altDeg / 90) * 0.65);
    try {
      map.setLight({ anchor: 'map', color: color, intensity: intensity, position: [1.5, sun.azDeg, sun.polarDeg] });
    } catch (e) {}
  }

  function formatHour(h) {
    var hh = Math.floor(h);
    var mm = Math.round((h - hh) * 60);
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }

  // =========================================================================
  // 3. 음성 메모 (Web Speech API · 0원 · 한국어 ko-KR)
  // =========================================================================
  function toggleVoiceMemo() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      if (typeof window.showValusToast === 'function') {
        window.showValusToast('현재 브라우저는 음성 인식을 지원하지 않아 아래 메모창에 직접 입력해 주세요.');
      }
      return;
    }
    if (state.recording && state.recognition) {
      state.recognition.stop();
      state.recording = false;
      renderPanel();
      return;
    }
    var rec = new SR();
    rec.lang = 'ko-KR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    state.recognition = rec;
    state.recording = true;
    renderPanel();

    rec.onresult = function (ev) {
      var transcript = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
      if (transcript) {
        var note = getCurrentTargetNote();
        note.memo = (note.memo ? note.memo + '\n' : '') + '• ' + transcript;
        note.updatedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
        saveNoteForTarget(state.targetId, note);
        if (typeof window.showValusToast === 'function') window.showValusToast('🎙️ 음성 임장 메모가 자동 저장되었습니다.');
      }
    };
    rec.onend = function () { state.recording = false; renderPanel(); };
    rec.onerror = function () { state.recording = false; renderPanel(); };
    try { rec.start(); } catch (e) { state.recording = false; renderPanel(); }
  }

  // =========================================================================
  // 4. 패널 DOM 생성 & 렌더링
  // =========================================================================
  function ensurePanel() {
    var panel = document.getElementById('vit-panel');
    if (panel) return panel;
    var shell = document.querySelector('#slide-map .map-canvas-shell');
    if (!shell) return null;
    panel = document.createElement('section');
    panel.id = 'vit-panel';
    panel.className = 'vit-panel';
    panel.hidden = true;
    panel.setAttribute('aria-label', '자동차·도보 임장 루트 네비게이션 스튜디오');
    shell.appendChild(panel);
    return panel;
  }

  function renderTourTab() {
    var stats = calcTotalRouteStats();
    var distLbl = stats.meters >= 1000 ? ((stats.meters / 1000).toFixed(2) + 'km') : (stats.meters + 'm');
    var basket = loadBasket();
    var isCar = state.routeMode === 'car';
    var stayMin = isCar ? (state.waypoints.filter(function (w) { return !w.isGps; }).length * 25) : 0;
    var totalCarMin = stats.moveMin + stayMin;

    var firstDest = state.waypoints[isCar && state.waypoints[0] && state.waypoints[0].isGps && state.waypoints[1] ? 1 : (state.waypoints.length > 1 ? 1 : 0)] || state.waypoints[0];
    var kakaoNavUrl = firstDest
      ? 'https://map.kakao.com/link/to/' + encodeURIComponent(firstDest.title) + ',' + firstDest.lat.toFixed(6) + ',' + firstDest.lng.toFixed(6)
      : 'https://map.kakao.com/';
    var naverMode = isCar ? 'car' : 'walk';
    var naverNavUrl = firstDest
      ? 'https://map.naver.com/v5/directions/-/' + firstDest.lng.toFixed(6) + ',' + firstDest.lat.toFixed(6) + ',' + encodeURIComponent(firstDest.title) + '/-/' + naverMode
      : 'https://map.naver.com/';
    var googleMultiUrl = buildMultiStopGoogleNavUrl();

    var basketHtml = basket.length
      ? '<div class="vit-basket-bar"><span>🧺 내 임장 바구니 <strong>' + basket.length + '개 단지</strong> 저장됨</span><button type="button" class="vit-basket-clear" id="vit-clear-basket-btn">비우기</button></div>'
      : '';

    var wpHtml = state.waypoints.map(function (w, idx) {
      var act = idx === state.activeIdx ? ' active' : '';
      var kakaoRv = 'https://map.kakao.com/link/roadview/' + w.lat.toFixed(6) + ',' + w.lng.toFixed(6);
      var kakaoTo = 'https://map.kakao.com/link/to/' + encodeURIComponent(w.title) + ',' + w.lat.toFixed(6) + ',' + w.lng.toFixed(6);
      var naverDir = 'https://map.naver.com/v5/directions/-/' + w.lng.toFixed(6) + ',' + w.lat.toFixed(6) + ',' + encodeURIComponent(w.title) + '/-/' + naverMode;
      var googleSv = 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=' + w.lat.toFixed(6) + ',' + w.lng.toFixed(6);

      return '<div class="vit-wp-card' + act + '">' +
        '<div class="vit-wp-top">' +
          '<div class="vit-wp-left">' +
            '<span class="vit-wp-num">' + (idx + 1) + '</span>' +
            '<span class="vit-wp-name">' + esc(w.title) + '</span>' +
          '</div>' +
          '<button type="button" class="vit-rv-link" data-vit-fly="' + idx + '">3D 보기</button>' +
        '</div>' +
        '<p class="vit-wp-tip">' + esc(w.tip) + '</p>' +
        '<div class="vit-wp-links">' +
          '<a class="vit-rv-link kakao" href="' + kakaoTo + '" target="_blank" rel="noopener noreferrer">🧭 카카오 길찾기</a>' +
          '<a class="vit-rv-link naver" href="' + naverDir + '" target="_blank" rel="noopener noreferrer">🟢 네이버 길찾기</a>' +
          '<a class="vit-rv-link" href="' + kakaoRv + '" target="_blank" rel="noopener noreferrer">👁️ 로드뷰</a>' +
          '<a class="vit-rv-link google" href="' + googleSv + '" target="_blank" rel="noopener noreferrer">🌐 360°</a>' +
        '</div>' +
      '</div>';
    }).join('');

    return (
      '<div class="vit-mode-seg" role="tablist" aria-label="임장 이동 수단 선택">' +
        '<button type="button" class="vit-mode-btn is-walk' + (!isCar ? ' active' : '') + '" id="vit-mode-walk">🚶 도보 임장 버전</button>' +
        '<button type="button" class="vit-mode-btn is-car' + (isCar ? ' active' : '') + '" id="vit-mode-car">🚗 자동차 임장 버전</button>' +
      '</div>' +
      basketHtml +
      '<div class="vit-summary-bar">' +
        '<span>' + (isCar ? '🚗 ' : '🚶 ') + '코스 <strong>' + state.waypoints.length + '곳</strong> · <strong>' + distLbl + '</strong>' + (stats.isRealRoad ? ' (실도로)' : '') + '</span>' +
        '<span>' + (isCar ? ('주행 ' + stats.moveMin + '분 · 총 ' + totalCarMin + '분') : ('도보 ' + stats.moveMin + '분 · ' + stats.steps.toLocaleString('ko-KR') + '보')) + '</span>' +
      '</div>' +
      '<div class="vit-navi-launch">' +
        '<a class="vit-navi-go is-google" href="' + googleMultiUrl + '" target="_blank" rel="noopener noreferrer">🧭 전체 ' + state.waypoints.length + '곳 다중 경유지 ' + (isCar ? '자동차' : '도보') + ' 네비 바로 켜기 →</a>' +
        '<a class="vit-navi-go is-kakao" href="' + kakaoNavUrl + '" target="_blank" rel="noopener noreferrer">🚗 카카오내비 바로가기</a>' +
        '<a class="vit-navi-go is-naver" href="' + naverNavUrl + '" target="_blank" rel="noopener noreferrer">🟢 네이버 ' + (isCar ? '자동차' : '도보') + ' 길찾기</a>' +
      '</div>' +
      '<div class="vit-tour-cta">' +
        '<button type="button" class="vit-btn-play' + (state.playing ? ' is-playing' : '') + '" id="vit-play-btn">' +
          (state.playing ? '⏹️ 3D 주행 중지' : '🚁 3D 가상 주행') +
        '</button>' +
        '<button type="button" class="vit-btn-sub" id="vit-gps-btn" title="현재 GPS 위치에서 출발">' + (state.gpsOrigin ? '📍 GPS 적용됨' : '📡 내 위치 출발') + '</button>' +
        '<button type="button" class="vit-btn-sub' + (state.customPickMode ? ' active' : '') + '" id="vit-addwp-btn">' +
          (state.customPickMode ? '📍 찍는 중' : '+ 경유지') +
        '</button>' +
      '</div>' +
      '<div class="vit-wp-list">' + wpHtml + '</div>' +
      '<div class="vit-legal-mini">※ 무료 공개 OSRM 도로 경로 + 카카오내비·네이버지도·구글맵 공식 딥링크(추가 비용 0원)로 안전하게 연결됩니다.</div>'
    );
  }

  function renderSunTab() {
    var sun = calcSunPosition(state.sunHour, state.sunSeason);
    var seasonName = state.sunSeason === 'summer' ? '하지(6월)' : (state.sunSeason === 'winter' ? '동지(12월)' : '춘추분(3·9월)');
    var southHrs = state.sunSeason === 'summer' ? '8.5시간' : (state.sunSeason === 'winter' ? '5.5시간' : '7.2시간');
    var seHrs = state.sunSeason === 'summer' ? '7.2시간' : (state.sunSeason === 'winter' ? '4.4시간' : '6.0시간');
    var swHrs = state.sunSeason === 'summer' ? '7.5시간' : (state.sunSeason === 'winter' ? '4.6시간' : '6.2시간');

    return (
      '<div class="vit-sun-hero">' +
        '<div>' +
          '<div class="vit-sun-time">' + formatHour(state.sunHour) + ' · ' + seasonName + '</div>' +
          '<div class="vit-sun-meta">태양 고도 ' + sun.altDeg + '° · 방위각 ' + sun.azDeg + '° (3D 조명 실시간 연동)</div>' +
        '</div>' +
        '<div class="vit-sun-compass" aria-hidden="true">☀️ ' + sun.altDeg + '°</div>' +
      '</div>' +
      '<div class="vit-season-row">' +
        '<button type="button" class="vit-season-btn' + (state.sunSeason === 'summer' ? ' active' : '') + '" data-vit-season="summer">☀️ 하지(6월)</button>' +
        '<button type="button" class="vit-season-btn' + (state.sunSeason === 'equinox' ? ' active' : '') + '" data-vit-season="equinox">🌤️ 춘추분</button>' +
        '<button type="button" class="vit-season-btn' + (state.sunSeason === 'winter' ? ' active' : '') + '" data-vit-season="winter">❄️ 동지(12월)</button>' +
      '</div>' +
      '<div>' +
        '<div style="display:flex;justify-content:space-between;font-size:0.72rem;font-weight:800;color:#4e5968;margin-bottom:4px;"><span>시간대 이동 (07:00 ~ 19:00)</span><strong style="color:#d97706;">' + formatHour(state.sunHour) + '</strong></div>' +
        '<input type="range" id="vit-sun-range" min="7" max="19" step="0.5" value="' + state.sunHour + '" style="width:100%;accent-color:#f59e0b;" />' +
      '</div>' +
      '<div class="vit-facing-grid">' +
        '<div class="vit-facing-cell"><span>정남향 예상 일조</span><strong>' + southHrs + '</strong></div>' +
        '<div class="vit-facing-cell"><span>남동향(오전채광)</span><strong>' + seHrs + '</strong></div>' +
        '<div class="vit-facing-cell"><span>남서향(오후채광)</span><strong>' + swHrs + '</strong></div>' +
      '</div>' +
      '<button type="button" class="vit-btn-sub" id="vit-sun-3d-btn" style="width:100%;">🏙️ 3D 건물 45° 켜고 채광 방향 보기</button>'
    );
  }

  function renderNoteTab() {
    var note = getCurrentTargetNote();
    var score = Math.round((note.checks.length / CHECK_ITEMS.length) * 100);
    var checksHtml = CHECK_ITEMS.map(function (c) {
      var on = note.checks.indexOf(c.id) !== -1;
      return '<button type="button" class="vit-check-btn' + (on ? ' checked' : '') + '" data-vit-chk="' + c.id + '">' + (on ? '✓ ' : '○ ') + esc(c.label) + '</button>';
    }).join('');

    return (
      '<div class="vit-summary-bar">' +
        '<span>임장 체크 점수 <strong>' + score + '점</strong> (' + note.checks.length + '/' + CHECK_ITEMS.length + ')</span>' +
        '<span>로컬 자동 저장</span>' +
      '</div>' +
      '<div class="vit-check-grid">' + checksHtml + '</div>' +
      '<textarea class="vit-memo-area" id="vit-memo-input" placeholder="현장 느낌·경사·소음·주차·중개사 코멘트를 적거나 아래 음성 메모를 눌러 말씀하세요.">' + esc(note.memo || '') + '</textarea>' +
      '<div class="vit-tour-cta">' +
        '<button type="button" class="vit-btn-play' + (state.recording ? ' is-playing' : '') + '" id="vit-voice-btn">' +
          (state.recording ? '🔴 듣는 중... (탭해 중지)' : '🎙️ 음성 임장 메모 (0원)') +
        '</button>' +
        '<button type="button" class="vit-btn-sub" id="vit-copy-note-btn">📋 리포트 복사</button>' +
      '</div>'
    );
  }

  function renderPanel() {
    var panel = ensurePanel();
    if (!panel) return;
    panel.hidden = !state.open;
    if (!state.open) return;

    var bodyHtml = state.tab === 'sun' ? renderSunTab() : (state.tab === 'note' ? renderNoteTab() : renderTourTab());

    panel.innerHTML =
      '<div class="vit-head">' +
        '<div class="vit-title-wrap">' +
          '<span class="vit-kicker">VALUS IMJANG NAVI · 자동차·도보 임장 루트</span>' +
          '<h3 class="vit-title">🧭 ' + esc(state.targetName) + '</h3>' +
        '</div>' +
        '<button type="button" class="vit-close" id="vit-close-btn" aria-label="임장 스튜디오 닫기">✕</button>' +
      '</div>' +
      '<div class="vit-tabs" role="tablist">' +
        '<button type="button" class="vit-tab' + (state.tab === 'tour' ? ' active' : '') + '" data-vit-tab="tour">🧭 루트·네비</button>' +
        '<button type="button" class="vit-tab' + (state.tab === 'sun' ? ' active' : '') + '" data-vit-tab="sun">☀️ 일조량</button>' +
        '<button type="button" class="vit-tab' + (state.tab === 'note' ? ' active' : '') + '" data-vit-tab="note">🎙️ 임장노트</button>' +
      '</div>' +
      '<div class="vit-body">' + bodyHtml + '</div>';

    document.getElementById('vit-close-btn').onclick = function () { toggleImjangStudio(false); };
    panel.querySelectorAll('[data-vit-tab]').forEach(function (b) {
      b.onclick = function () {
        state.tab = b.getAttribute('data-vit-tab');
        if (state.tab === 'sun') applySunLightToMap();
        renderPanel();
      };
    });

    if (state.tab === 'tour') {
      var mw = document.getElementById('vit-mode-walk');
      var mc = document.getElementById('vit-mode-car');
      if (mw) mw.onclick = function () {
        if (state.routeMode === 'walk') return;
        stopAutoTour();
        state.routeMode = 'walk';
        buildWaypointsForCurrentMode();
        fetchOsrmAndRender();
        fitRouteBounds();
      };
      if (mc) mc.onclick = function () {
        if (state.routeMode === 'car') return;
        stopAutoTour();
        state.routeMode = 'car';
        buildWaypointsForCurrentMode();
        fetchOsrmAndRender();
        fitRouteBounds();
      };
      var clrB = document.getElementById('vit-clear-basket-btn');
      if (clrB) clrB.onclick = function () {
        saveBasket([]);
        buildWaypointsForCurrentMode();
        fetchOsrmAndRender();
        if (typeof window.showValusToast === 'function') window.showValusToast('임장 바구니를 비웠습니다.');
      };
      var gpsBtn = document.getElementById('vit-gps-btn');
      if (gpsBtn) gpsBtn.onclick = requestGpsOrigin;

      var playBtn = document.getElementById('vit-play-btn');
      if (playBtn) playBtn.onclick = function () { if (state.playing) stopAutoTour(); else startAutoTour(); };
      var addBtn = document.getElementById('vit-addwp-btn');
      if (addBtn) {
        addBtn.onclick = function () {
          state.customPickMode = !state.customPickMode;
          bindCustomPick();
          if (state.customPickMode && typeof window.showValusToast === 'function') {
            window.showValusToast('📍 지도를 클릭하면 나만의 임장 경유지가 추가됩니다.');
          }
          renderPanel();
        };
      }
      panel.querySelectorAll('[data-vit-fly]').forEach(function (b) {
        b.onclick = function () {
          stopAutoTour();
          flyToWaypoint(Number(b.getAttribute('data-vit-fly')));
        };
      });
    } else if (state.tab === 'sun') {
      panel.querySelectorAll('[data-vit-season]').forEach(function (b) {
        b.onclick = function () {
          state.sunSeason = b.getAttribute('data-vit-season');
          applySunLightToMap();
          renderPanel();
        };
      });
      var rng = document.getElementById('vit-sun-range');
      if (rng) {
        rng.oninput = function () {
          state.sunHour = Number(rng.value) || 12;
          applySunLightToMap();
          renderPanel();
        };
      }
      var b3d = document.getElementById('vit-sun-3d-btn');
      if (b3d) {
        b3d.onclick = function () {
          if (typeof window.toggleMap3D === 'function' && !window.valusMap3DEnabled) window.toggleMap3D();
          applySunLightToMap();
        };
      }
    } else if (state.tab === 'note') {
      panel.querySelectorAll('[data-vit-chk]').forEach(function (b) {
        b.onclick = function () {
          var cid = b.getAttribute('data-vit-chk');
          var note = getCurrentTargetNote();
          var i = note.checks.indexOf(cid);
          if (i >= 0) note.checks.splice(i, 1);
          else note.checks.push(cid);
          note.updatedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
          saveNoteForTarget(state.targetId, note);
          renderPanel();
        };
      });
      var memoEl = document.getElementById('vit-memo-input');
      if (memoEl) {
        memoEl.oninput = function () {
          var note = getCurrentTargetNote();
          note.memo = memoEl.value;
          note.updatedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
          saveNoteForTarget(state.targetId, note);
        };
      }
      var vBtn = document.getElementById('vit-voice-btn');
      if (vBtn) vBtn.onclick = toggleVoiceMemo;
      var cBtn = document.getElementById('vit-copy-note-btn');
      if (cBtn) {
        cBtn.onclick = function () {
          var note = getCurrentTargetNote();
          var score = Math.round((note.checks.length / CHECK_ITEMS.length) * 100);
          var checkedNames = CHECK_ITEMS.filter(function (c) { return note.checks.indexOf(c.id) !== -1; }).map(function (c) { return '✓ ' + c.label; });
          var txt = '[VALUS 현장 임장 리포트 — ' + state.targetName + ']\n• 임장 체크 점수: ' + score + '점 (' + note.checks.length + '/' + CHECK_ITEMS.length + ')\n' + (checkedNames.length ? checkedNames.join(', ') + '\n' : '') + '• 현장 메모:\n' + (note.memo || '(미작성)');
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
              if (typeof window.showValusToast === 'function') window.showValusToast('📋 현장 임장 리포트를 복사했습니다.');
            });
          } else {
            window.prompt('임장 리포트를 복사해 주세요:', txt);
          }
        };
      }
    }
  }

  function bindCustomPick() {
    var map = getMap();
    if (!map || state.customPickBound) return;
    state.customPickBound = true;
    map.on('click', function (ev) {
      if (!state.open || !state.customPickMode) return;
      state.waypoints.push({
        title: '내 경유지 #' + (state.waypoints.length + 1),
        tip: '사용자 직접 지정 임장 포인트 · 길찾기/로드뷰 버튼으로 즉시 이동하세요.',
        lng: ev.lngLat.lng,
        lat: ev.lngLat.lat
      });
      state.customPickMode = false;
      fetchOsrmAndRender();
      if (typeof window.showValusToast === 'function') window.showValusToast('📍 새 임장 경유지가 코스에 추가되었습니다.');
    });
  }

  function toggleImjangStudio(forceVal, explicitItem) {
    state.open = typeof forceVal === 'boolean' ? forceVal : !state.open;
    var dockBtn = document.getElementById('hgn-dock-imjang');
    if (dockBtn) dockBtn.classList.toggle('is-on', state.open);

    if (state.open) {
      state.tab = 'tour';
      buildWaypointsForCurrentMode(explicitItem);
      fetchOsrmAndRender();
      bindCustomPick();
      if (state.waypoints.length >= 2) fitRouteBounds();
    } else {
      stopAutoTour();
      state.customPickMode = false;
      renderRouteOnMap();
      renderPanel();
      var map = getMap();
      if (map) map.easeTo({ pitch: 0, bearing: 0, duration: 480 });
    }
  }

  window.ValusImjangTour = {
    toggle: toggleImjangStudio,
    openForItem: function (item) {
      if (typeof window.closeHgnMobileDrawer === 'function') window.closeHgnMobileDrawer();
      toggleImjangStudio(true, item);
    },
    toggleBasketItem: toggleBasketItem,
    isInBasket: isInBasket,
    startAutoTour: startAutoTour,
    stopAutoTour: stopAutoTour,
    refreshForSelected: function () {
      if (state.open) {
        buildWaypointsForCurrentMode();
        fetchOsrmAndRender();
      }
    }
  };
  window.toggleImjangStudio = toggleImjangStudio;
})();
