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

  var INFRA_POIS = [
    { kind: 'mart', icon: '🛒', name: '코스트코 양재', lat: 37.4622, lng: 127.0365 },
    { kind: 'mart', icon: '🏬', name: '신세계 강남점', lat: 37.5048, lng: 127.0045 },
    { kind: 'mart', icon: '🏬', name: '롯데월드몰 잠실', lat: 37.5132, lng: 127.1026 },
    { kind: 'mart', icon: '🏬', name: '더현대 서울', lat: 37.5259, lng: 126.9284 },
    { kind: 'mart', icon: '🏬', name: '현대백화점 판교', lat: 37.3927, lng: 127.1120 },
    { kind: 'mart', icon: '🏬', name: '스타필드 하남', lat: 37.5455, lng: 127.2238 },
    { kind: 'mart', icon: '🏬', name: '신세계 센텀시티', lat: 35.1689, lng: 129.1296 },
    { kind: 'mart', icon: '🏬', name: '더현대 대구', lat: 35.8668, lng: 128.5906 },
    { kind: 'mart', icon: '🏬', name: '신세계 대전 Art&Science', lat: 36.3752, lng: 127.3814 },
    { kind: 'mart', icon: '🏬', name: '신세계 광주', lat: 35.1602, lng: 126.8826 },
    { kind: 'hosp', icon: '🏥', name: '서울아산병원', lat: 37.5266, lng: 127.1082 },
    { kind: 'hosp', icon: '🏥', name: '삼성서울병원', lat: 37.4882, lng: 127.0856 },
    { kind: 'hosp', icon: '🏥', name: '서울성모병원', lat: 37.5018, lng: 127.0048 },
    { kind: 'hosp', icon: '🏥', name: '세브란스병원', lat: 37.5622, lng: 126.9410 },
    { kind: 'hosp', icon: '🏥', name: '분당서울대병원', lat: 37.3522, lng: 127.1232 },
    { kind: 'hosp', icon: '🏥', name: '해운대백병원', lat: 35.1736, lng: 129.1820 },
    { kind: 'hosp', icon: '🏥', name: '경북대병원', lat: 35.8662, lng: 128.6042 },
    { kind: 'hosp', icon: '🏥', name: '충남대병원', lat: 36.3168, lng: 127.4152 },
    { kind: 'hosp', icon: '🏥', name: '전남대병원', lat: 35.1418, lng: 126.9222 },
    { kind: 'park', icon: '🌳', name: '반포한강공원', lat: 37.5108, lng: 126.9958 },
    { kind: 'park', icon: '🌳', name: '올림픽공원', lat: 37.5206, lng: 127.1214 },
    { kind: 'park', icon: '🌳', name: '서울숲', lat: 37.5444, lng: 127.0374 },
    { kind: 'park', icon: '🌳', name: '여의도공원', lat: 37.5262, lng: 126.9224 },
    { kind: 'park', icon: '🌳', name: '분당 중앙공원', lat: 37.3768, lng: 127.1244 },
    { kind: 'park', icon: '🌳', name: '광교 호수공원', lat: 37.2824, lng: 127.0658 },
    { kind: 'park', icon: '🌳', name: '송도 센트럴파크', lat: 37.3924, lng: 126.6396 },
    { kind: 'park', icon: '🌳', name: '부산 시민공원', lat: 35.1682, lng: 129.0574 },
    { kind: 'park', icon: '🌳', name: '대구 수성못', lat: 35.8286, lng: 128.6176 },
    { kind: 'park', icon: '🌳', name: '대전 한밭수목원', lat: 36.3688, lng: 127.3882 },
    { kind: 'park', icon: '🌳', name: '세종 호수공원', lat: 36.4988, lng: 127.2708 },
    { kind: 'park', icon: '🌳', name: '광주 상무시민공원', lat: 35.1568, lng: 126.8422 },
    { kind: 'park', icon: '🌳', name: '울산 대공원', lat: 35.5306, lng: 129.2932 }
  ];

  var REDEV_ZONES = [
    { name: '압구정 2~5구역 재건축', stage: '정비계획·신통기획', lat: 37.5295, lng: 127.0285, r: 0.0055 },
    { name: '반포주공1단지 재건축', stage: '착공·공사중', lat: 37.5025, lng: 126.9895, r: 0.0042 },
    { name: '여의도 시범·한양 재건축', stage: '사업시행·정비구역', lat: 37.5222, lng: 126.9332, r: 0.0045 },
    { name: '목동 신시가지 1~14 재건축', stage: '정비구역 지정', lat: 37.5285, lng: 126.8742, r: 0.0085 },
    { name: '잠실 주공5·장미 재건축', stage: '통합심의·사업시행', lat: 37.5168, lng: 127.1002, r: 0.0045 },
    { name: '성수전략정비구역 1~4지구', stage: '정비계획 확정', lat: 37.5378, lng: 127.0495, r: 0.0052 },
    { name: '한남 2·3·4·5 재정비촉진구역', stage: '관리처분·시공사선정', lat: 37.5318, lng: 127.0012, r: 0.0058 },
    { name: '노량진 뉴타운 1~8구역', stage: '관리처분·착공', lat: 37.5096, lng: 126.9445, r: 0.0052 },
    { name: '분당 1기신도시 선도지구', stage: '특별정비구역 지정', lat: 37.3788, lng: 127.1242, r: 0.0072 },
    { name: '부산 북항·촉진 재개발권', stage: '해양복합·사업시행', lat: 35.1255, lng: 129.0545, r: 0.0075 },
    { name: '대구 수성 범어·만촌 정비권', stage: '종상향·재건축추진', lat: 35.8578, lng: 128.6345, r: 0.0068 },
    { name: '대전 둔산 1기신도시 정비권', stage: '노후계획도시 기본계획', lat: 36.3538, lng: 127.3915, r: 0.0065 }
  ];

  var state = {
    map: null,
    apts: [],
    markers: [],
    acadMarkers: [],
    infraMarkers: [],
    zoneMarkers: [],
    rulerMarkers: [],
    rulerPts: [],
    rulerOn: false,
    pinsHidden: false,
    infraOn: false,
    zonesOn: false,
    ptype: 'all', // all | apt | offi | bunyang | villa
    mapAreaScale: 1.0, // 0.76(25평) | 1.0(34평) | 1.32(45평)
    budgetOnly: false,
    budgetMaxUk: (function () {
      try {
        var v = parseFloat(localStorage.getItem('valus_my_budget_uk'));
        return isFinite(v) && v >= 2 ? v : 10.0;
      } catch (e) { return 10.0; }
    })(),
    pickedListingIdx: -1,
    mode: 'sale', // sale | jeonse | pyeong | gap | chg
    sortBy: 'popular', // popular | price | units | gap | listings
    unitMode: 'py', // py | m2
    chartRange: '5y', // 1y | 3y | 5y
    listFilter: 'ALL', // ALL | S | J | W
    listArea: 'ALL', // ALL | 59A | 84 | 114A
    listGroup: true,
    listSort: 'low', // low | high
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
    detailTab: 'price', // listings(모바일) | price | floor | school | budget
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
      if (state.ptype !== 'all') {
        var pt = a.ptype || 'apt';
        if (pt !== state.ptype) return false;
      }
      if (state.filter !== 'all') {
        if (!Array.isArray(a.tags) || a.tags.indexOf(state.filter) === -1) return false;
      }
      var p = (Number(a.price_uk) || 0) * (state.mapAreaScale || 1.0);
      if (state.budgetOnly && state.budgetMaxUk > 0 && p > state.budgetMaxUk) return false;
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
    var lcnt = ap.list_cnt || (Array.isArray(ap.listings) ? ap.listings.length : 6);
    var msc = state.mapAreaScale || 1.0;
    var isM2 = state.unitMode === 'm2';
    var pyTxtLbl = isM2
      ? (msc === 0.76 ? '59㎡ ' : (msc === 1.32 ? '114㎡ ' : '84㎡ '))
      : (msc === 0.76 ? '25평 ' : (msc === 1.32 ? '45평 ' : '34평 '));
    var pScaled = Math.round(ap.price_uk * msc * 10) / 10;
    var jScaled = Math.round(ap.jeonse_uk * msc * 10) / 10;
    var gScaled = Math.max(0.1, Math.round((pScaled - jScaled) * 10) / 10);
    if (mode === 'ask') {
      // 차세대 네이버부동산 fin.land 실측 패턴: 호가(매) vs 실거래(실) 2줄 대비 핀
      var askScaled = Math.round(pScaled * 1.045 * 10) / 10;
      return {
        top: pyTxtLbl + ap.short,
        main: '매 ' + fmtUk(askScaled),
        sub: '실 ' + fmtUk(pScaled) + ' · 전 ' + ap.j_ratio + '%',
        lcnt: lcnt,
        cls: 'mode-sale tier-mid'
      };
    }
    if (mode === 'jeonse') {
      return { top: '전세 ' + ap.j_ratio + '%', main: fmtUk(jScaled), sub: '매 ' + fmtUk(pScaled), lcnt: lcnt, cls: 'mode-jeonse' };
    }
    if (mode === 'pyeong') {
      var pyTxt = ap.py_man >= 10000 ? (ap.py_man / 10000).toFixed(2) + '억' : ap.py_man.toLocaleString('ko-KR') + '만';
      return { top: ap.short, main: pyTxt + '/평', sub: pyTxtLbl + fmtUk(pScaled), lcnt: lcnt, cls: 'mode-pyeong' };
    }
    if (mode === 'gap') {
      return { top: ap.short + ' 갭', main: fmtUk(gScaled), sub: '전세율 ' + ap.j_ratio + '%', lcnt: lcnt, cls: 'mode-gap' };
    }
    if (mode === 'chg') {
      var sign = ap.chg_pct > 0 ? '+' : '';
      var cls = ap.chg_pct >= 2.0 ? 'mode-chg-up' : (ap.chg_pct <= 0.6 ? 'mode-chg-down' : 'mode-chg-flat');
      return { top: ap.short, main: sign + ap.chg_pct.toFixed(1) + '%', sub: fmtUk(pScaled), lcnt: lcnt, cls: cls };
    }
    var tier = ap.price_uk >= 28 ? 'tier-high' : (ap.price_uk >= 14 ? 'tier-mid' : 'tier-low');
    var pCls = ap.ptype === 'bunyang' ? ' ptype-bunyang' : (ap.ptype === 'offi' ? ' ptype-offi' : '');
    var isRecordMode = state.filter === '신고가';
    var fire = (isRecordMode || (ap.tags && ap.tags.indexOf('신고가') !== -1)) ? '🔥' : (ap.ptype === 'bunyang' ? '🏗️' : (ap.ptype === 'offi' ? '🏢' : ''));
    if (isRecordMode) {
      var chgNum = Number(ap.chg_pct || 0);
      var chgSign = chgNum >= 0 ? '+' : '';
      return {
        top: '🔥' + pyTxtLbl + ap.short,
        main: fmtUk(pScaled) + ' (' + chgSign + chgNum.toFixed(1) + '%)',
        sub: '신고가 · 전 ' + fmtUk(jScaled),
        lcnt: lcnt,
        cls: 'mode-sale mode-chg-up ' + tier + pCls
      };
    }
    return {
      top: fire + pyTxtLbl + ap.short,
      main: fmtUk(pScaled),
      sub: '전 ' + fmtUk(jScaled) + ' · 갭 ' + fmtUk(gScaled),
      lcnt: lcnt,
      cls: 'mode-sale ' + tier + pCls
    };
  }

  function clearMarkers() {
    state.markers.forEach(function (m) { m.remove(); });
    state.markers = [];
  }

  // 좌측 호갱노노×네이버부동산 통합 사이드바 목록(정렬 칩 + 매물 건수 + 배정초·역세권)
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
    box.style.display = state.activeLayer === 'apt' ? '' : 'none';
    if (state.activeLayer !== 'apt') return;

    var sorted = inView.slice().sort(function (a, b) {
      if (state.sortBy === 'price') return (b.price_uk || 0) - (a.price_uk || 0);
      if (state.sortBy === 'units') return (b.units || 0) - (a.units || 0);
      if (state.sortBy === 'gap') return (a.gap_uk || 99) - (b.gap_uk || 99);
      if (state.sortBy === 'listings') return (b.list_cnt || 0) - (a.list_cnt || 0);
      return (b.viewers || b.units || 0) - (a.viewers || a.units || 0);
    });
    var slice = sorted.slice(0, 24);
    var sorts = [
      ['popular', '인기순'],
      ['price', '실거래순'],
      ['units', '세대순'],
      ['gap', '갭작은순'],
      ['listings', '매물순']
    ];
    var quickThemes = [
      ['all', '전체'],
      ['신고가', '🔥신고가'],
      ['신축', '✨신축'],
      ['대단지', '🏢대단지'],
      ['역세권', '🚇역세권'],
      ['초품아', '🏫초품아'],
      ['재건축', '🏗️재건축']
    ];
    var qthemeHtml = '<div class="vhn-quick-themes">' + quickThemes.map(function (q) {
      return '<button type="button" class="vhn-qtheme' + (state.filter === q[0] ? ' is-on' : '') + '" data-vhn-qtheme="' + q[0] + '">' + q[1] + '</button>';
    }).join('') + '</div>';
    var sortBarHtml = qthemeHtml + '<div class="vhn-sort-bar">' + sorts.map(function (s) {
      return '<button type="button" class="vhn-sort-chip' + (state.sortBy === s[0] ? ' is-on' : '') + '" data-vhn-sort="' + s[0] + '">' + s[1] + '</button>';
    }).join('') + '</div>';

    if (!slice.length) {
      box.innerHTML = '<div class="vhn-side-head"><span>이 지역 아파트 0건</span><span>지도를 이동해 보세요</span></div>' + sortBarHtml;
      return;
    }
    box.innerHTML =
      '<div class="vhn-side-head">' +
        '<span>💜 현재 지도 아파트 (' + inView.length + '곳)</span>' +
        '<span>84㎡ 실거래 · 매물</span>' +
      '</div>' +
      sortBarHtml +
      slice.map(function (a) {
        var fire = (a.tags && a.tags.indexOf('신고가') !== -1) ? '<span style="color:#f04452;font-size:0.66rem;">🔥신고가</span>' : '';
        var tb = a.tier_badge ? '<span class="vhn-tier-chip' + (a.tier_badge.indexOf('지방') === 0 ? ' local' : '') + '">' + esc(a.tier_badge) + '</span>' : '';
        var lb = '<span class="vhn-list-badge">매물 ' + (a.list_cnt || 8) + '</span>';
        var act = a.id === state.selectedId ? ' is-active' : '';
        return (
          '<button type="button" class="vhn-side-row' + act + '" data-side-apt="' + esc(a.id) + '">' +
            '<div style="min-width:0;">' +
              '<div class="vhn-side-name">' + esc(a.name) + ' ' + lb + ' ' + fire + '</div>' +
              '<div class="vhn-side-meta">' + esc(a.gu + ' ' + a.dong) + ' · ' + a.units.toLocaleString('ko-KR') + '세대 · ' + a.year + '년 ' + tb + '</div>' +
              '<div class="vhn-side-meta" style="color:#8b95a1;">🚇 ' + esc(a.station) + ' ' + a.walk_m + '분 · 🏫 ' + esc((a.school || '').split('·')[0]) + '</div>' +
            '</div>' +
            '<div class="vhn-side-price">' +
              '<strong>' + fmtUk(a.price_uk) + '</strong>' +
              '<small>전세 ' + fmtUk(a.jeonse_uk) + ' (' + a.j_ratio + '%)</small>' +
            '</div>' +
          '</button>'
        );
      }).join('');

    box.querySelectorAll('[data-vhn-qtheme]').forEach(function (qb) {
      qb.addEventListener('click', function () {
        var val = qb.dataset.vhnQtheme || 'all';
        state.filter = (state.filter === val && val !== 'all') ? 'all' : val;
        renderViewportMarkers();
      });
    });
    box.querySelectorAll('[data-vhn-sort]').forEach(function (sb) {
      sb.addEventListener('click', function () {
        state.sortBy = sb.dataset.vhnSort || 'popular';
        renderSidebarAptList(inView);
      });
    });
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
    updateFinLandPill(inView.length ? inView : list, inView.length);

    if (state.pinsHidden) {
      if (countEl) countEl.textContent = '핀 숨김 (' + inView.length + '단지)';
      return;
    }

    // 1. 광역 뷰 (zoom < 10.6: 시·군·구 버블) & 동 단위 뷰 (10.6 <= zoom < 11.9: 법정동 버블)
    if (zoom < 11.9) {
      var isDongLevel = zoom >= 10.6;
      var groups = {};
      (inView.length ? inView : list).forEach(function (a) {
        var key = isDongLevel ? (a.dong || a.gu) : (zoom < 9.2 ? (a.region_group || a.gu) : (a.gu || a.dong));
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
        var hit = placedC.some(function (p) { return Math.abs(pt.x - p.x) < (isDongLevel ? 80 : 92) && Math.abs(pt.y - p.y) < (isDongLevel ? 44 : 48); });
        if (hit) return;
        placedC.push(pt);
        shownC++;

        var root = document.createElement('div');
        root.className = 'vhn-pin-root';
        root.style.zIndex = '16';

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'vhn-cluster' + (isDongLevel ? ' is-dong' : '');
        btn.setAttribute('aria-label', c.name + ' 평균 ' + fmtUk(c.avg));
        btn.innerHTML =
          '<span class="vhn-cluster-name">' + esc(c.name) + '</span>' +
          '<span class="vhn-cluster-price">' + esc(fmtUk(c.avg)) + '</span>' +
          '<span class="vhn-cluster-cnt">' + c.cnt + '단지</span>';
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          state.map.flyTo({ center: [c.lng, c.lat], zoom: isDongLevel ? 13.1 : (zoom < 9.2 ? 11.2 : 12.4), pitch: 0, bearing: 0, duration: 650 });
        });

        root.appendChild(btn);
        var mk = new maplibregl.Marker({ element: root, anchor: 'center' })
          .setLngLat([c.lng, c.lat])
          .addTo(state.map);
        state.markers.push(mk);
      });
      if (countEl) countEl.textContent = shownC + (isDongLevel ? '동 · ' : '권역 · ') + inView.length + '단지';
      return;
    }

    // 2. 단지 뷰 (zoom >= 11.9): 호갱노노 시그니처 3단 아파트 말풍선 핀
    var minDx = zoom >= 13.8 ? 50 : (zoom >= 13.0 ? 68 : 88);
    var minDy = zoom >= 13.8 ? 36 : (zoom >= 13.0 ? 48 : 60);
    var maxPins = zoom >= 13.8 ? 220 : (zoom >= 12.8 ? 95 : 40);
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
        '<span class="vhn-pin-top">' + esc(info.top) + '<span class="vhn-pin-list-cnt">매' + info.lcnt + '</span></span>' +
        '<span class="vhn-pin-main">' + esc(info.main) + '</span>' +
        ((zoom >= 12.6 || state.mode === 'ask') ? '<span class="vhn-pin-sub">' + esc(info.sub) + '</span>' : '');

      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (state.rulerOn) return;
        hideHoverTip();
        openAptDetail(ap.id, true);
      });
      btn.addEventListener('mouseenter', function () {
        if (!state.rulerOn) showHoverTip(ap, btn);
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

  function makeCircleCoords(lng, lat, radiusM) {
    var pts = [];
    var dLat = radiusM / 111320;
    var dLng = radiusM / (111320 * Math.cos(lat * Math.PI / 180));
    for (var i = 0; i <= 28; i++) {
      var ang = (i / 28) * Math.PI * 2;
      pts.push([lng + Math.cos(ang) * dLng, lat + Math.sin(ang) * dLat]);
    }
    return [pts];
  }

  function setCircleOverlay(srcId, fillId, lineId, features, fillColor, lineColor) {
    if (!state.map || !state.map.isStyleLoaded()) return;
    var geo = { type: 'FeatureCollection', features: features || [] };
    if (state.map.getSource(srcId)) {
      state.map.getSource(srcId).setData(geo);
      return;
    }
    state.map.addSource(srcId, { type: 'geojson', data: geo });
    state.map.addLayer({
      id: fillId,
      type: 'fill',
      source: srcId,
      paint: { 'fill-color': fillColor, 'fill-opacity': 0.14 }
    });
    state.map.addLayer({
      id: lineId,
      type: 'line',
      source: srcId,
      paint: { 'line-color': lineColor, 'line-width': 2, 'line-dasharray': [2, 1.5] }
    });
  }

  function syncOverlayAutoPins() {
    var anyOverlay = !!(state.acadVisible || state.zonesOn);
    if (anyOverlay && !state.pinsHidden) {
      state.pinsHidden = true;
      state._autoHidPins = true;
    } else if (!anyOverlay && state._autoHidPins) {
      state.pinsHidden = false;
      state._autoHidPins = false;
    }
    var hideBtn = document.getElementById('vhn-dock-hidepins');
    if (hideBtn) hideBtn.classList.toggle('is-on', !!state.pinsHidden);
    renderViewportMarkers();
  }

  function estimateCommuteHubs(ap) {
    var lat = Number(ap && ap.lat) || 37.5;
    var lng = Number(ap && ap.lng) || 127.0;
    var hubs = [
      { name: '강남역', lat: 37.4979, lng: 127.0276 },
      { name: '여의도', lat: 37.5216, lng: 126.9242 },
      { name: '광화문', lat: 37.5716, lng: 126.9769 }
    ];
    if (lat < 35.5 && lng > 128.8) {
      hubs = [{ name: '센텀시티', lat: 35.1690, lng: 129.1317 }, { name: '서면', lat: 35.1578, lng: 129.0591 }];
    } else if (lat < 36.1 && lng > 128.3 && lng <= 128.8) {
      hubs = [{ name: '범어역', lat: 35.8590, lng: 128.6263 }, { name: '동대구역', lat: 35.8797, lng: 128.6285 }];
    } else if (lat >= 36.1 && lat < 36.6) {
      hubs = [{ name: '둔산청사', lat: 36.3504, lng: 127.3845 }, { name: '대덕테크노', lat: 36.4250, lng: 127.3960 }];
    } else if (lat < 35.4 && lng < 127.3) {
      hubs = [{ name: '상무지구', lat: 35.1532, lng: 126.8514 }, { name: '광주송정역', lat: 35.1375, lng: 126.7911 }];
    }
    return hubs.map(function (h) {
      var dLat = (lat - h.lat) * 111.0;
      var dLng = (lng - h.lng) * 88.8;
      var km = Math.sqrt(dLat * dLat + dLng * dLng);
      var mins = Math.max(8, Math.min(95, Math.round(9 + km * 2.15)));
      return { name: h.name, mins: mins };
    });
  }

  function toggleAcademyOverlay(force) {
    state.acadVisible = typeof force === 'boolean' ? force : !state.acadVisible;
    state.acadMarkers.forEach(function (m) { m.remove(); });
    state.acadMarkers = [];

    var btn = document.getElementById('vhn-btn-acad');
    if (btn) btn.classList.toggle('is-acad-on', state.acadVisible);

    if (!state.acadVisible || !state.map || typeof maplibregl === 'undefined') {
      setCircleOverlay('vhn-acad-src', 'vhn-acad-fill', 'vhn-acad-line', [], '#7c3aed', '#7c3aed');
      syncOverlayAutoPins();
      return;
    }
    var polyFeats = ACADEMY_ZONES.map(function (z) {
      return { type: 'Feature', geometry: { type: 'Polygon', coordinates: makeCircleCoords(z.lng, z.lat, 750) }, properties: { name: z.name } };
    });
    setCircleOverlay('vhn-acad-src', 'vhn-acad-fill', 'vhn-acad-line', polyFeats, '#7c3aed', '#6d28d9');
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
    syncOverlayAutoPins();
  }

  function toggleRedevZonesOverlay(force) {
    state.zonesOn = typeof force === 'boolean' ? force : !state.zonesOn;
    state.zoneMarkers.forEach(function (m) { m.remove(); });
    state.zoneMarkers = [];
    var btn = document.getElementById('vhn-dock-zones');
    if (btn) btn.classList.toggle('is-on', state.zonesOn);
    if (!state.zonesOn || !state.map || typeof maplibregl === 'undefined') {
      setCircleOverlay('vhn-zone-src', 'vhn-zone-fill', 'vhn-zone-line', [], '#ea580c', '#c2410c');
      syncOverlayAutoPins();
      return;
    }
    var feats = REDEV_ZONES.map(function (z) {
      var r = z.r;
      var ring = [
        [z.lng - r, z.lat - r * 0.72],
        [z.lng + r * 0.9, z.lat - r * 0.85],
        [z.lng + r * 1.1, z.lat + r * 0.65],
        [z.lng - r * 0.75, z.lat + r * 0.88],
        [z.lng - r, z.lat - r * 0.72]
      ];
      return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: { name: z.name } };
    });
    setCircleOverlay('vhn-zone-src', 'vhn-zone-fill', 'vhn-zone-line', feats, '#ea580c', '#c2410c');
    REDEV_ZONES.forEach(function (z) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'vhn-zone-pin';
      el.textContent = '🏗️ ' + z.name + ' · ' + z.stage;
      el.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.map.flyTo({ center: [z.lng, z.lat], zoom: 13.5, duration: 650 });
      });
      var mk = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([z.lng, z.lat])
        .addTo(state.map);
      state.zoneMarkers.push(mk);
    });
    syncOverlayAutoPins();
  }

  // 호갱노노 스타일 기간 전환(1년/3년/5년) 매매·전세 2선 + 하단 거래량 막대 복합 SVG 차트
  function build5YearChartSvg(ap, scale) {
    var range = state.chartRange || '5y';
    var fullYears = ['22', '23', '24', '25', '26'];
    var fullSales = (ap.sale_5y || [ap.price_uk]).map(function (v) { return Math.round(v * scale * 10) / 10; });
    var fullJeons = (ap.jeonse_5y || [ap.jeonse_uk]).map(function (v) { return Math.round(v * scale * 10) / 10; });
    var labels = fullYears;
    var sales = fullSales;
    var jeons = fullJeons;
    if (range === '3y' && fullSales.length >= 3) {
      labels = ['24', '25', '26'];
      sales = fullSales.slice(-3);
      jeons = fullJeons.slice(-3);
    } else if (range === '1y') {
      var curS = fullSales[fullSales.length - 1] || Math.round(ap.price_uk * scale * 10) / 10;
      var curJ = fullJeons[fullJeons.length - 1] || Math.round(ap.jeonse_uk * scale * 10) / 10;
      labels = ['26.02', '26.04', '26.06', '26.08', '26.10', '26.11'];
      sales = [0.955, 0.968, 0.976, 0.985, 0.992, 1.0].map(function (m) { return Math.round(curS * m * 10) / 10; });
      jeons = [0.96, 0.97, 0.978, 0.986, 0.994, 1.0].map(function (m) { return Math.round(curJ * m * 10) / 10; });
    }

    var allVals = sales.concat(jeons);
    var minV = Math.min.apply(null, allVals) * 0.88;
    var maxV = Math.max.apply(null, allVals) * 1.09;
    var span = Math.max(0.5, maxV - minV);
    var W = 380, H = 182, padL = 24, padR = 24, padT = 20, padB = 52;

    function ptX(i) { return padL + (i / Math.max(1, labels.length - 1)) * (W - padL - padR); }
    function ptY(v) { return padT + (1 - (v - minV) / span) * (H - padT - padB); }

    var sPts = sales.map(function (v, i) { return ptX(i).toFixed(1) + ',' + ptY(v).toFixed(1); }).join(' ');
    var jPts = jeons.map(function (v, i) { return ptX(i).toFixed(1) + ',' + ptY(v).toFixed(1); }).join(' ');
    var areaPts = ptX(0).toFixed(1) + ',' + (H - padB) + ' ' + sPts + ' ' + ptX(labels.length - 1).toFixed(1) + ',' + (H - padB);

    var dots = sales.map(function (v, i) {
      var x = ptX(i), y = ptY(v), jy = ptY(jeons[i]);
      var lblTxt = labels[i].indexOf('.') !== -1 ? labels[i] : ('20' + labels[i]);
      return (
        '<line x1="' + x.toFixed(1) + '" y1="' + padT + '" x2="' + x.toFixed(1) + '" y2="' + (H - padB) + '" stroke="#e8ecf1" stroke-dasharray="2 2"/>' +
        '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.8" fill="#ffffff" stroke="#5344f5" stroke-width="2.2"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (y - 8).toFixed(1) + '" text-anchor="middle" font-size="9.5" font-weight="800" fill="#4b3be8">' + v.toFixed(1) + '</text>' +
        '<circle cx="' + x.toFixed(1) + '" cy="' + jy.toFixed(1) + '" r="3" fill="#00a99d"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (H - 36) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#64748b">' + lblTxt + '</text>'
      );
    }).join('');

    // 하단 12개월 거래량 막대그래프 (호갱노노·네이버부동산 필수 거래활성도 지표)
    var vols = Array.isArray(ap.vol_12m) && ap.vol_12m.length ? ap.vol_12m : [4, 6, 5, 7, 9, 8, 6, 10, 11, 8, 9, 7];
    var maxVol = Math.max.apply(null, vols.concat([1]));
    var volTop = H - 28;
    var volH = 22;
    var bw = (W - padL - padR) / vols.length;
    var bars = vols.map(function (vv, idx) {
      var bh = Math.max(3, Math.round((vv / maxVol) * volH));
      var bx = padL + idx * bw + 3;
      return '<rect x="' + bx.toFixed(1) + '" y="' + (volTop + volH - bh).toFixed(1) + '" width="' + Math.max(4, bw - 6).toFixed(1) + '" height="' + bh + '" rx="2" fill="' + (idx === vols.length - 1 ? '#5344f5' : '#c7c2ff') + '"><title>' + (idx + 1) + '개월차 거래 ' + vv + '건</title></rect>';
    }).join('');

    return (
      '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block;background:#fafaff;border-radius:11px;border:1px solid #ece9ff;" role="img" aria-label="호갱노노식 매매 전세 시세 및 월별 거래량 복합 차트">' +
        '<defs><linearGradient id="vhnAreaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5344f5" stop-opacity="0.22"/><stop offset="100%" stop-color="#5344f5" stop-opacity="0.01"/></linearGradient></defs>' +
        '<polygon fill="url(#vhnAreaGrad)" points="' + areaPts + '"/>' +
        '<polyline fill="none" stroke="#5344f5" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="' + sPts + '"/>' +
        '<polyline fill="none" stroke="#00a99d" stroke-width="2.1" stroke-dasharray="4 3" stroke-linecap="round" stroke-linejoin="round" points="' + jPts + '"/>' +
        dots +
        '<line x1="' + padL + '" y1="' + (volTop - 2) + '" x2="' + (W - padR) + '" y2="' + (volTop - 2) + '" stroke="#ece9ff"/>' +
        bars +
      '</svg>' +
      '<div style="display:flex;gap:12px;margin-top:7px;font-size:0.7rem;font-weight:700;color:#4e5968;flex-wrap:wrap;">' +
        '<span><i style="display:inline-block;width:10px;height:3px;background:#5344f5;vertical-align:middle;margin-right:4px;"></i>매매(억)</span>' +
        '<span><i style="display:inline-block;width:10px;height:3px;background:#00a99d;vertical-align:middle;margin-right:4px;"></i>전세(억)</span>' +
        '<span><i style="display:inline-block;width:8px;height:8px;background:#c7c2ff;border-radius:2px;vertical-align:middle;margin-right:4px;"></i>12개월 거래량</span>' +
        '<span style="margin-left:auto;color:#8b95a1;">공개 실거래 참고</span>' +
      '</div>'
    );
  }

  function buildNaverListingsHtml(ap) {
    var all = Array.isArray(ap.listings) ? ap.listings.slice() : [];
    var saleList = all.filter(function (x) { return x.t === 'S'; });
    var jeonList = all.filter(function (x) { return x.t === 'J'; });
    var minS = saleList.length ? Math.min.apply(null, saleList.map(function (x) { return x.p; })) : ap.price_uk;
    var maxS = saleList.length ? Math.max.apply(null, saleList.map(function (x) { return x.p; })) : ap.price_uk;
    var minJ = jeonList.length ? Math.min.apply(null, jeonList.map(function (x) { return x.p; })) : ap.jeonse_uk;

    var filtered = all.filter(function (item) {
      if (state.listFilter !== 'ALL' && item.t !== state.listFilter) return false;
      if (state.listArea !== 'ALL' && String(item.a || '').indexOf(state.listArea) !== 0) return false;
      return true;
    });
    filtered.sort(function (a, b) {
      return state.listSort === 'high' ? (b.p - a.p) : (a.p - b.p);
    });

    var cardsHtml = filtered.length ? filtered.map(function (it, idx) {
      var typeLbl = it.t === 'S' ? '매매' : (it.t === 'J' ? '전세' : '월세');
      var priceStr = it.t === 'W' ? (Number(it.p).toFixed(1) + '억 / ' + (it.w || 120) + '만') : fmtUk(it.p);
      var baseRef = Math.round((it.t === 'J' ? ap.jeonse_uk : ap.price_uk) * (it.sc || 1.0) * 10) / 10;
      var diff = Math.round((it.p - baseRef) * 10) / 10;
      var gapBadge = it.t === 'W'
        ? '<span class="vhn-nl-gap normal">월세 매물</span>'
        : (diff < 0
          ? '<span class="vhn-nl-gap bargain">실거래 대비 ' + diff.toFixed(1) + '억 급매</span>'
          : '<span class="vhn-nl-gap normal">실거래 대비 +' + diff.toFixed(1) + '억</span>');
      var pyNum = it.a === '59A' ? '25평' : (it.a === '114A' ? '45평' : '34평');
      var areaDisp = state.unitMode === 'm2' ? (it.a + '㎡') : (pyNum + '(' + it.a + ')');
      var agTxt = state.listGroup && it.ag > 1 ? ('동일매물 중개사 ' + it.ag + '곳 묶음') : '확인매물 · 중개사 1곳';
      var pickedStyle = state.pickedListingIdx === idx ? ' style="border-color:#2563eb;background:#f8fbff;"' : '';
      return (
        '<div class="vhn-nl-card" data-nl-pick="' + idx + '" data-nl-sc="' + (it.sc || 1.0) + '"' + pickedStyle + '>' +
          '<div class="vhn-nl-top">' +
            '<div style="display:flex;align-items:center;gap:6px;">' +
              '<span class="vhn-nl-type t-' + it.t + '">' + typeLbl + '</span>' +
              '<span class="vhn-nl-price">' + esc(priceStr) + '</span>' +
            '</div>' +
            gapBadge +
          '</div>' +
          '<div class="vhn-nl-meta">' + esc(it.d) + ' · ' + esc(it.f) + ' · ' + esc(it.dir) + ' · ' + esc(areaDisp) + '</div>' +
          '<div class="vhn-nl-tag">' + esc(it.tag) + '</div>' +
          '<div class="vhn-nl-foot">' +
            '<span class="vhn-nl-cert">✓ 확인 26.12.06</span>' +
            '<span>' + agTxt + '</span>' +
            '<button type="button" class="vhn-nl-bid-btn" data-nl-bid="1">역경매 비교 ›</button>' +
          '</div>' +
        '</div>'
      );
    }).join('') : '<div class="vhn-nl-card" style="text-align:center;color:#6b7684;font-size:0.78rem;">조건에 맞는 매물이 없습니다. 필터를 초기화해 보세요.</div>';

    return (
      '<div class="vhn-nl-head">' +
        '<div class="vhn-nl-title">' +
          '<span>🟢 확인매물 · 호가</span>' +
          '<span class="vhn-nl-count">총 ' + (ap.list_cnt || all.length) + '건</span>' +
        '</div>' +
        '<div class="vhn-nl-range">매매 ' + fmtUk(minS) + ' ~ ' + fmtUk(maxS) + ' · 전세 ' + fmtUk(minJ) + '~</div>' +
      '</div>' +
      '<div class="vhn-nl-filters">' +
        '<div class="vhn-nl-seg">' +
          '<button type="button" class="' + (state.listFilter === 'ALL' ? 'is-on' : '') + '" data-nl-ft="ALL">전체</button>' +
          '<button type="button" class="' + (state.listFilter === 'S' ? 'is-on' : '') + '" data-nl-ft="S">매매</button>' +
          '<button type="button" class="' + (state.listFilter === 'J' ? 'is-on' : '') + '" data-nl-ft="J">전세</button>' +
          '<button type="button" class="' + (state.listFilter === 'W' ? 'is-on' : '') + '" data-nl-ft="W">월세</button>' +
        '</div>' +
        '<div class="vhn-nl-subrow">' +
          '<div class="vhn-nl-areas">' +
            '<button type="button" class="' + (state.listArea === 'ALL' ? 'is-on' : '') + '" data-nl-ar="ALL">전평형</button>' +
            '<button type="button" class="' + (state.listArea === '59A' ? 'is-on' : '') + '" data-nl-ar="59A">59㎡</button>' +
            '<button type="button" class="' + (state.listArea === '84' ? 'is-on' : '') + '" data-nl-ar="84">84㎡</button>' +
            '<button type="button" class="' + (state.listArea === '114A' ? 'is-on' : '') + '" data-nl-ar="114A">114㎡</button>' +
          '</div>' +
          '<label style="display:inline-flex;align-items:center;gap:3px;cursor:pointer;"><input type="checkbox" id="vhn-nl-grp" ' + (state.listGroup ? 'checked' : '') + ' style="accent-color:#03c75a;"/> 묶기</label>' +
          '<button type="button" id="vhn-nl-sort" style="border:none;background:none;color:#4e5968;font:inherit;cursor:pointer;">' + (state.listSort === 'low' ? '낮은가순 ▾' : '높은가순 ▾') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="vhn-nl-body">' + cardsHtml + '</div>'
    );
  }

  function ensureDetailSheet() {
    var bd = document.getElementById('vhn-sheet-backdrop');
    if (bd) return bd;
    bd = document.createElement('div');
    bd.id = 'vhn-sheet-backdrop';
    bd.className = 'vhn-sheet-backdrop is-dual';
    bd.setAttribute('role', 'dialog');
    bd.setAttribute('aria-modal', 'false');
    bd.innerHTML = '<div class="vhn-sheet is-dual" id="vhn-sheet"></div>';
    bd.addEventListener('click', function (e) {
      if (e.target === bd) closeAptDetail();
    });
    document.body.appendChild(bd);
    return bd;
  }

  function closeAptDetail() {
    var bd = document.getElementById('vhn-sheet-backdrop');
    if (bd) bd.classList.remove('open');
    document.body.classList.remove('vhn-detail-open');
    state.selectedId = '';
    scheduleRender();
  }

  function renderAptDetail(ap) {
    var bd = ensureDetailSheet();
    var sheet = document.getElementById('vhn-sheet');
    if (!sheet || !ap) return;
    bd.classList.add('is-dual');
    sheet.classList.add('is-dual');

    var sc = state.areaScale;
    var pUk = Math.round(ap.price_uk * sc * 10) / 10;
    var jUk = Math.round(ap.jeonse_uk * sc * 10) / 10;
    var gUk = Math.max(0.1, Math.round((pUk - jUk) * 10) / 10);
    var pyLabel = state.unitMode === 'm2'
      ? (sc === 0.76 ? '전용 59㎡' : (sc === 1.32 ? '전용 114㎡' : '전용 84㎡'))
      : (sc === 0.76 ? '25평(59㎡)' : (sc === 1.32 ? '45평(114㎡)' : '34평(84㎡)'));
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
    if (dtab === 'listings') {
      bodyHtml = '<div style="margin:-12px -12px 0;">' + buildNaverListingsHtml(ap) + '</div>';
    } else if (dtab === 'price') {
      var ttype = state.tradeType || 'S';
      var hiUk = Math.round((ap.high_uk || ap.price_uk) * sc * 10) / 10;
      var hiPct = hiUk > 0 ? Math.min(100, Math.round((pUk / hiUk) * 100)) : 100;
      var wDep = Math.round((ap.wolse_dep || Math.max(0.5, ap.jeonse_uk * 0.18)) * sc * 10) / 10;
      var wMan = Math.max(50, Math.round((ap.wolse_man || 180) * sc / 5) * 5);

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

      var saleSamples = (Array.isArray(ap.trades) ? ap.trades : []).filter(function (tr) { return tr.t === 'S' && Number(tr.p) > 0; }).slice(0, 5);
      var avg3mUk = saleSamples.length
        ? Math.round((saleSamples.reduce(function (s, tr) { return s + Number(tr.p) * sc; }, 0) / saleSamples.length) * 10) / 10
        : Math.round(pUk * 0.985 * 10) / 10;
      var vsAvgPct = avg3mUk > 0 ? Math.round(((pUk - avg3mUk) / avg3mUk) * 1000) / 10 : 0;
      var vsAvgTxt = vsAvgPct > 0.3
        ? ('3개월 평균 대비 +' + vsAvgPct.toFixed(1) + '% 높음')
        : (vsAvgPct < -0.3
          ? ('3개월 평균 대비 ' + vsAvgPct.toFixed(1) + '% 저렴')
          : '3개월 평균과 비슷한 수준');
      var vsAvgCls = vsAvgPct > 0.3 ? '#e11d48' : (vsAvgPct < -0.3 ? '#047857' : '#4e5968');
      var commuteHubs = estimateCommuteHubs(ap);

      bodyHtml =
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>평형 선택 · 최근 실거래</span><span style="color:#f04452;font-size:0.72rem;font-weight:800;">' + (ap.chg_pct >= 0 ? '+' : '') + ap.chg_pct.toFixed(1) + '%</span></div>' +
          '<div class="vhn-area-tabs">' +
            '<button type="button" class="vhn-area-btn ' + (sc === 0.76 ? 'active' : '') + '" data-sc="0.76">' + (state.unitMode === 'm2' ? '59㎡' : '25평(59㎡)') + '</button>' +
            '<button type="button" class="vhn-area-btn ' + (sc === 1.0 ? 'active' : '') + '" data-sc="1.0">' + (state.unitMode === 'm2' ? '84㎡' : '34평(84㎡)') + '</button>' +
            '<button type="button" class="vhn-area-btn ' + (sc === 1.32 ? 'active' : '') + '" data-sc="1.32">' + (state.unitMode === 'm2' ? '114㎡' : '45평(114㎡)') + '</button>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0 8px;padding:10px 12px;border-radius:11px;background:#f8fafc;border:1px solid #e2e8f0;font-variant-numeric:tabular-nums;">' +
            '<div><div style="font-size:0.7rem;font-weight:700;color:#6b7684;">최근 매매 실거래 (' + esc(pyLabel) + ')</div><div style="font-size:1.05rem;font-weight:900;color:#191f28;margin-top:2px;">' + esc(fmtUk(pUk)) + '</div></div>' +
            '<div style="border-left:1px solid #e2e8f0;padding-left:10px;"><div style="font-size:0.7rem;font-weight:700;color:#6b7684;">최근 3개월 평균 실거래</div><div style="font-size:1.05rem;font-weight:900;color:#1b64da;margin-top:2px;">' + esc(fmtUk(avg3mUk)) + '</div><div style="font-size:0.68rem;font-weight:800;color:' + vsAvgCls + ';margin-top:1px;">' + esc(vsAvgTxt) + '</div></div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 10px;padding:7px 10px;border-radius:10px;background:#f5f3ff;border:1px solid #e9d5ff;font-size:0.72rem;font-weight:800;color:#4c1d95;font-variant-numeric:tabular-nums;">' +
            '<span>🚇 출퇴근 비교</span>' +
            commuteHubs.map(function (ch) {
              return '<span style="background:#ffffff;padding:2px 8px;border-radius:999px;border:1px solid #ddd6fe;">' + esc(ch.name) + ' <strong>약 ' + ch.mins + '분</strong></span>';
            }).join('') +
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
          '<div class="vhn-card-title">' +
            '<span>📊 시세 · 거래량 추이 (' + pyLabel + ')</span>' +
            '<div class="vhn-chart-range">' +
              '<button type="button" class="' + (state.chartRange === '1y' ? 'is-on' : '') + '" data-crange="1y">1년</button>' +
              '<button type="button" class="' + (state.chartRange === '3y' ? 'is-on' : '') + '" data-crange="3y">3년</button>' +
              '<button type="button" class="' + (state.chartRange === '5y' ? 'is-on' : '') + '" data-crange="5y">5년</button>' +
            '</div>' +
          '</div>' +
          build5YearChartSvg(ap, sc) +
          (function () {
            var kbArr = Array.isArray(ap.kb) && ap.kb.length === 3 ? ap.kb : [ap.price_uk * 0.96, ap.price_uk, ap.price_uk * 1.045];
            return '<div style="margin-top:10px;padding-top:9px;border-top:1px solid #eef1f6;">' +
              '<div style="font-size:0.73rem;font-weight:800;color:#333d4b;">KB · 부동산원 참고 시세 밴드 (' + pyLabel + ')</div>' +
              '<div class="vhn-kb-grid">' +
                '<div class="vhn-kb-box"><div class="vhn-kb-lbl">하한 평균가</div><div class="vhn-kb-val">' + fmtUk(Math.round(kbArr[0] * sc * 10) / 10) + '</div></div>' +
                '<div class="vhn-kb-box mid"><div class="vhn-kb-lbl">일반 평균가</div><div class="vhn-kb-val">' + fmtUk(Math.round(kbArr[1] * sc * 10) / 10) + '</div></div>' +
                '<div class="vhn-kb-box"><div class="vhn-kb-lbl">상한 평균가</div><div class="vhn-kb-val">' + fmtUk(Math.round(kbArr[2] * sc * 10) / 10) + '</div></div>' +
              '</div>' +
            '</div>';
          })() +
        '</div>' +
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>📋 국토부 실거래가 표 (' + pyLabel + ')</span><span style="font-size:0.69rem;color:#8b95a1;">계약일·층수·등락</span></div>' +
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
            '<span>국토부 실거래가 공개시스템 Open API 자동 연동</span>' +
            '<a href="https://rt.molit.go.kr/" target="_blank" rel="noopener noreferrer">🏛️ 국토부 원문 조회 ›</a>' +
          '</div>' +
        '</div>' +
        (function () {
          // 호갱노노 실측 반영 ①: 지역 평당가 비교 가로 막대 (이 아파트 vs 구 평균 vs 권역 평균)
          var myPy = Number(ap.py_man || ap.pyeong_man || Math.round((ap.price_uk * 10000) / 34));
          var sameGu = state.apts.filter(function (x) { return x.gu === ap.gu && x.price_uk > 0; });
          var sameReg = state.apts.filter(function (x) { return x.region === ap.region && x.price_uk > 0; });
          var avgFn = function (arr) {
            if (!arr.length) return myPy;
            var s = 0;
            for (var k = 0; k < arr.length; k++) s += Number(arr[k].py_man || arr[k].pyeong_man || Math.round((arr[k].price_uk * 10000) / 34));
            return Math.round(s / arr.length);
          };
          var guAvg = avgFn(sameGu);
          var regAvg = avgFn(sameReg);
          var maxPy = Math.max(myPy, guAvg, regAvg, 1);
          var guDiffPct = guAvg > 0 ? Math.round(((myPy - guAvg) / guAvg) * 100) : 0;
          var diffNote = guDiffPct >= 10
            ? (esc(ap.gu) + ' 평균보다 +' + guDiffPct + '% 높은 지역 대표 대장권이에요.')
            : (guDiffPct <= -8
              ? (esc(ap.gu) + ' 평균보다 ' + guDiffPct + '% 낮아 가성비·진입 부담이 덜한 구간이에요.')
              : (esc(ap.gu) + ' 평균(' + guAvg.toLocaleString('ko-KR') + '만/평)과 비슷한 핵심 시세권이에요.'));

          // 호갱노노 실측 반영 ②: 함께 볼만한 유사·인근 아파트 5곳 (이탈 없는 단지 순환 루프)
          var peers = state.apts
            .filter(function (x) { return x.id !== ap.id && x.price_uk > 0; })
            .map(function (x) {
              var dist = Math.hypot((x.lat - ap.lat) * 111, (x.lng - ap.lng) * 88);
              var pDiff = Math.abs(x.price_uk - ap.price_uk) / Math.max(1, ap.price_uk);
              var guBonus = x.gu === ap.gu ? -2.0 : 0;
              return { item: x, score: dist * 0.55 + pDiff * 12 + guBonus };
            })
            .sort(function (a, b) { return a.score - b.score; })
            .slice(0, 5);

          return (
            '<div class="vhn-card" style="margin-top:10px;">' +
              '<div class="vhn-card-title"><span>📊 지역 평당가 비교 (3.3㎡ 기준)</span><span style="font-size:0.71rem;color:#5344f5;font-weight:800;">' + (guDiffPct >= 0 ? '+' : '') + guDiffPct + '% vs ' + esc(ap.gu) + '</span></div>' +
              '<div style="display:flex;flex-direction:column;gap:7px;margin-top:6px;">' +
                [
                  { lbl: '이 아파트', val: myPy, clr: '#5344f5' },
                  { lbl: (ap.gu || '같은 구') + ' 평균', val: guAvg, clr: '#64748b' },
                  { lbl: (ap.region || '권역') + ' 평균', val: regAvg, clr: '#94a3b8' }
                ].map(function (row) {
                  var w = Math.max(12, Math.round((row.val / maxPy) * 100));
                  return '<div style="display:flex;align-items:center;gap:8px;font-size:0.76rem;">' +
                    '<span style="width:76px;flex-shrink:0;font-weight:800;color:#333d4b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(row.lbl) + '</span>' +
                    '<div style="flex:1;height:10px;background:#f1f5f9;border-radius:999px;overflow:hidden;"><div style="width:' + w + '%;height:100%;background:' + row.clr + ';border-radius:999px;"></div></div>' +
                    '<strong style="width:62px;text-align:right;font-variant-numeric:tabular-nums;color:#111827;">' + row.val.toLocaleString('ko-KR') + '만</strong>' +
                  '</div>';
                }).join('') +
              '</div>' +
              '<div style="margin-top:8px;font-size:0.73rem;font-weight:700;color:#4e5968;">💡 ' + diffNote + '</div>' +
            '</div>' +
            '<div class="vhn-card" style="margin-top:10px;background:#161b2e;color:#ffffff;border-color:#262e49;">' +
              '<div class="vhn-card-title" style="color:#ffffff;"><span>🏠 함께 볼만한 유사·인근 아파트 5곳</span><span style="font-size:0.7rem;color:#a5b4fc;">1클릭 비교 이동</span></div>' +
              '<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">' +
                peers.map(function (p) {
                  var x = p.item;
                  return '<button type="button" data-vhn-peer="' + esc(x.id) + '" style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:9px 11px;border-radius:11px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.06);color:#ffffff;text-align:left;cursor:pointer;font-family:inherit;">' +
                    '<span style="min-width:0;"><strong style="display:block;font-size:0.81rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(x.name) + '</strong><small style="color:#cbd5e1;font-size:0.7rem;">' + esc(x.gu + ' ' + x.dong) + ' · ' + x.units.toLocaleString('ko-KR') + '세대 · 전세가율 ' + x.j_ratio + '%</small></span>' +
                    '<span style="text-align:right;flex-shrink:0;font-variant-numeric:tabular-nums;"><strong style="display:block;font-size:0.84rem;color:#a5b4fc;">' + fmtUk(x.price_uk) + '</strong><small style="color:#94a3b8;font-size:0.68rem;">바로 보기 ›</small></span>' +
                  '</button>';
                }).join('') +
              '</div>' +
            '</div>'
          );
        })();
    } else if (dtab === 'floor') {
      var gongsiUk = Math.round(pUk * 0.69 * 10) / 10;
      bodyHtml =
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>단지 공식 정보</span><span style="font-size:0.72rem;color:#4b5563;font-weight:700;">' + esc(ap.gu + ' ' + ap.dong) + '</span></div>' +
          '<table class="vhn-naver-tbl">' +
            '<tbody>' +
              '<tr><th>세대수</th><td>' + ap.units.toLocaleString('ko-KR') + '세대 (' + (ap.dong_cnt || 12) + '동)</td><th>최고층</th><td>' + (ap.max_fl || 29) + '층</td></tr>' +
              '<tr><th>사용승인</th><td>' + ap.year + '년 (' + age + '년차)</td><th>주차대수</th><td>세대당 ' + ap.park + '대</td></tr>' +
              '<tr><th>용적률</th><td>' + ap.far + '%</td><th>건폐율</th><td>' + (ap.bcr || 19) + '%</td></tr>' +
              '<tr><th>건설사</th><td>' + esc(ap.builder || '주요 건설사') + '</td><th>난방</th><td>' + esc(ap.heat || '지역난방') + '</td></tr>' +
              '<tr><th>평당가</th><td>' + ap.py_man.toLocaleString('ko-KR') + '만원</td><th>추정 공시가</th><td>' + fmtUk(gongsiUk) + '</td></tr>' +
            '</tbody>' +
          '</table>' +
          '<div class="vhn-kb-grid" style="margin-bottom:10px;">' +
            '<div class="vhn-kb-box"><div class="vhn-kb-lbl">저층 공시가</div><div class="vhn-kb-val">' + fmtUk(Math.round(gongsiUk * 0.94 * 10) / 10) + '</div></div>' +
            '<div class="vhn-kb-box mid"><div class="vhn-kb-lbl">중층 공시가</div><div class="vhn-kb-val">' + fmtUk(gongsiUk) + '</div></div>' +
            '<div class="vhn-kb-box"><div class="vhn-kb-lbl">로열층 공시가</div><div class="vhn-kb-val">' + fmtUk(Math.round(gongsiUk * 1.06 * 10) / 10) + '</div></div>' +
          '</div>' +
          (window.ValusProptechParity ? window.ValusProptechParity.buildFloorplanAndMaintHtml(ap, sc) : '') +
          (window.ValusProptechParity ? window.ValusProptechParity.buildSunlightHtml(state.sunSeason, state.sunHour) : '') +
          (window.ValusProptechParity ? window.ValusProptechParity.buildPriceAlertHtml(ap, pUk) : '') +
        '</div>';
    } else if (dtab === 'school') {
      var schParts = String(ap.school || '인근초·인근중').split('·');
      var elemNm = schParts[0] || '인근초';
      var midNm = schParts[1] || '인근중';
      bodyHtml =
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>🏫 학군 · 배정초 · 학원가</span><span style="font-size:0.71rem;color:#027a48;font-weight:800;">' + ((ap.tags || []).indexOf('초품아') !== -1 ? '✨ 초품아' : '도보 통학권') + '</span></div>' +
          '<div class="vhn-price-grid" style="margin-bottom:10px;">' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">배정 초등학교</div><div class="vhn-pbox-val" style="font-size:0.86rem;">' + esc(elemNm) + ' (' + (ap.elem_walk || 4) + '분 · ' + ((ap.crosswalk === 0) ? '무횡단' : '보행1회') + ')</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">인근 중학교 · 학급당</div><div class="vhn-pbox-val purple" style="font-size:0.86rem;">' + esc(midNm) + ' (' + (ap.mid_rate || 86) + '% · ' + (ap.cls_cnt || 23) + '명)</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">반경 1km 학원가</div><div class="vhn-pbox-val teal">' + (ap.acad_cnt || 48) + '곳+</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">최단 지하철</div><div class="vhn-pbox-val" style="font-size:0.86rem;">' + esc(ap.station) + ' ' + ap.walk_m + '분</div></div>' +
          '</div>' +
          (function () {
            var pa = Array.isArray(ap.pop_age) && ap.pop_age.length === 4 ? ap.pop_age : [14, 36, 34, 16];
            return '<div style="margin:8px 0 10px;padding:9px 10px;background:#f8fafc;border-radius:10px;border:1px solid #eef1f6;">' +
              '<div style="font-size:0.74rem;font-weight:800;color:#191f28;">👥 호갱노노형 입주·관심 연령대 분포</div>' +
              '<div class="vhn-pop-bar">' +
                '<span style="width:' + pa[0] + '%;background:#93c5fd;"></span>' +
                '<span style="width:' + pa[1] + '%;background:#5344f5;"></span>' +
                '<span style="width:' + pa[2] + '%;background:#00a99d;"></span>' +
                '<span style="width:' + pa[3] + '%;background:#94a3b8;"></span>' +
              '</div>' +
              '<div class="vhn-pop-legend"><span>20대 ' + pa[0] + '%</span><span>30대 ' + pa[1] + '%</span><span>40대 ' + pa[2] + '%</span><span>50대+ ' + pa[3] + '%</span></div>' +
            '</div>';
          })() +
          (window.ValusProptechParity ? window.ValusProptechParity.buildCommuteHtml(ap) : '') +
          (window.ValusProptechParity ? window.ValusProptechParity.buildSupply3YrHtml(ap) : '') +
        '</div>' +
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>🧭 로드뷰 · 길찾기 · 임장기</span></div>' +
          '<div class="vhn-action-row">' +
            '<a class="vhn-link-btn primary" href="' + kakaoNav + '" target="_blank" rel="noopener noreferrer">🚗 카카오내비</a>' +
            '<a class="vhn-link-btn" href="' + kakaoRv + '" target="_blank" rel="noopener noreferrer">👁️ 로드뷰</a>' +
            '<a class="vhn-link-btn" href="' + naverDir + '" target="_blank" rel="noopener noreferrer">🟢 네이버 지도</a>' +
            '<a class="vhn-link-btn" href="' + ytImjang + '" target="_blank" rel="noopener noreferrer">▶️ 유튜브 임장</a>' +
          '</div>' +
        '</div>';
    } else {
      var priceMan = Math.round(pUk * 10000);
      var taxRate = priceMan <= 60000 ? 0.011 : (priceMan > 90000 ? 0.033 : ((pUk * 2 / 3 - 3) / 100) * 1.1);
      var acqTaxMan = Math.round(priceMan * taxRate);
      var holdTaxMan = Math.round(priceMan * 0.0022);
      var myCashMan = state.myCashMan || Math.round(priceMan * 0.45);
      var needLoanMan = Math.max(0, priceMan + acqTaxMan - myCashMan);
      var r = 0.042 / 12, n = 360;
      var monthlyPmt = needLoanMan > 0 ? Math.round(needLoanMan * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1)) : 0;
      var capRate = pUk >= 15 ? 0.007 : (pUk >= 12 ? 0.006 : (pUk >= 9 ? 0.005 : 0.004));
      var capMan = Math.round(pUk * 10000 * capRate);
      var bidMan = Math.round(pUk * 10000 * 0.0028);
      var saveMan = Math.max(0, capMan - bidMan);
      var safeJeonse = ap.j_ratio <= 65;
      // v114.0: 호갱노노 2차 실측 — 5년 보유세(2026~2030) 추정 테이블 (시세 69% 공시가 · 연 +3% 변동 · 1주택 12억 공제 기준)
      var tax5Rows = [];
      var tax5Sum = 0;
      var prevHoldTotal = 0;
      for (var ty = 0; ty < 5; ty++) {
        var yr = 2026 + ty;
        var pubUkY = pUk * 0.69 * Math.pow(1.03, ty);
        var propRate = pubUkY <= 6 ? 0.0017 : (pubUkY <= 9 ? 0.0022 : 0.0027);
        var propManY = Math.max(10, Math.round(pubUkY * 10000 * propRate));
        var excessUkY = Math.max(0, pubUkY - 12);
        var compManY = excessUkY > 0 ? Math.round(excessUkY * 10000 * 0.60 * 0.006 * 1.2) : 0;
        var totManY = propManY + compManY;
        var yoyPct = prevHoldTotal > 0 ? Math.round(((totManY - prevHoldTotal) / prevHoldTotal) * 100) : 0;
        prevHoldTotal = totManY;
        tax5Sum += totManY;
        tax5Rows.push({
          yr: yr,
          pubUk: pubUkY,
          propMan: propManY,
          compMan: compManY,
          totMan: totManY,
          yoyPct: yoyPct
        });
      }
      var holdTaxYear1 = tax5Rows[0].totMan;
      var holdTaxMonthlyAvg = Math.round(tax5Sum / 60);
      var tax5Html =
        '<div class="vhn-tax5-wrap">' +
          '<div class="vhn-tax5-hd">' +
            '<span>📅 5년 보유세(재산세+종부세) 추정</span>' +
            '<span class="vhn-tax5-sub">1주택 · 공시가 연 +3% 가정</span>' +
          '</div>' +
          '<table class="vhn-tax5-tbl" aria-label="5년 보유세 추정표">' +
            '<thead><tr><th>연도</th><th>추정 공시가</th><th>재산세</th><th>종부세</th><th>연 합계</th></tr></thead>' +
            '<tbody>' +
              tax5Rows.map(function (row, idx) {
                var yoyBadge = idx === 0
                  ? '<span class="vhn-tax5-tag base">기준</span>'
                  : '<span class="vhn-tax5-tag up">+' + row.yoyPct + '%</span>';
                return '<tr>' +
                  '<td><strong>' + row.yr + '</strong></td>' +
                  '<td>' + row.pubUk.toFixed(1) + '억</td>' +
                  '<td>' + row.propMan.toLocaleString('ko-KR') + '만</td>' +
                  '<td class="' + (row.compMan > 0 ? 'vhn-tax5-comp' : 'vhn-tax5-zero') + '">' + (row.compMan > 0 ? row.compMan.toLocaleString('ko-KR') + '만' : '0원') + '</td>' +
                  '<td><strong>' + row.totMan.toLocaleString('ko-KR') + '만</strong> ' + yoyBadge + '</td>' +
                '</tr>';
              }).join('') +
            '</tbody>' +
          '</table>' +
          '<div class="vhn-tax5-foot">' +
            '<span>5년 누적 추정 <strong>약 ' + tax5Sum.toLocaleString('ko-KR') + '만원</strong> (월 ' + holdTaxMonthlyAvg.toLocaleString('ko-KR') + '만)</span>' +
            '<span class="vhn-tax5-tip">' + (tax5Rows[0].compMan > 0 ? '공동명의(18억 공제) 비교 권장' : '종부세 부담 낮은 구간') + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="vhn-calc-bridge" aria-label="연계 정밀 계산기 바로가기">' +
          '<a class="vhn-bridge-chip" href="./policy-loan-fit.html">🏦 신생아·디딤돌 대출</a>' +
          '<a class="vhn-bridge-chip" href="./moving-cost-checklist.html">🚚 취득·이사 총비용</a>' +
          '<a class="vhn-bridge-chip" href="./property-gift-tax.html">🏛️ 보유세·증여세</a>' +
          '<a class="vhn-bridge-chip" href="./realty-capital-gains.html">📊 양도세·장특 80%</a>' +
          '<a class="vhn-bridge-chip" href="./inheritance-tax-sim.html">📜 상속세 4대 공제</a>' +
          '<a class="vhn-bridge-chip" href="./jeonse-safety.html">🛡️ HUG 126% 전세안전</a>' +
        '</div>';
      bodyHtml =
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>💰 이 집 살 때 필요한 돈 · 세금 자동 계산</span><span style="color:#5344f5;font-size:0.72rem;font-weight:800;">' + fmtUk(pUk) + ' 기준</span></div>' +
          '<div class="vhn-price-grid" style="margin-bottom:10px;">' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">추정 취득세</div><div class="vhn-pbox-val purple">' + acqTaxMan.toLocaleString('ko-KR') + '만</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">2026 보유세</div><div class="vhn-pbox-val">' + holdTaxYear1.toLocaleString('ko-KR') + '만/년</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">필요 주담대</div><div class="vhn-pbox-val">' + fmtUk(needLoanMan / 10000) + '</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">월 원리금 (4.2%)</div><div class="vhn-pbox-val teal">' + monthlyPmt.toLocaleString('ko-KR') + '만/월</div></div>' +
          '</div>' +
          '<div style="font-size:0.76rem;font-weight:700;color:#4e5968;display:flex;justify-content:space-between;margin-bottom:4px;"><span>내 투입 현금 조절</span><strong style="color:#5344f5;">' + fmtUk(myCashMan / 10000) + '</strong></div>' +
          '<input type="range" id="vhn-cash-range" min="10000" max="' + Math.max(priceMan, 50000) + '" step="5000" value="' + myCashMan + '" style="width:100%;accent-color:#5344f5;margin-bottom:10px;" />' +
          '<div class="vhn-action-row">' +
            '<button type="button" class="vhn-link-btn primary" id="vhn-go-taxpdf">📄 3대 세금 A4 PDF</button>' +
            '<button type="button" class="vhn-link-btn" id="vhn-go-wiz">⚡ 30초 DSR 한도</button>' +
          '</div>' +
          tax5Html +
        '</div>' +
        '<div class="vhn-card">' +
          '<div class="vhn-card-title"><span>🔨 중개수수료 역경매 · 전세안전</span><span style="color:#027a48;font-size:0.72rem;font-weight:800;">-' + saveMan.toLocaleString('ko-KR') + '만 절감</span></div>' +
          '<div class="vhn-price-grid" style="margin-bottom:10px;">' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">법정 중개 상한</div><div class="vhn-pbox-val">' + capMan.toLocaleString('ko-KR') + '만</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">역경매 최저 (0.28%)</div><div class="vhn-pbox-val purple">' + bidMan.toLocaleString('ko-KR') + '만</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">법무사 등기 대행</div><div class="vhn-pbox-val teal">29만원~</div></div>' +
            '<div class="vhn-pbox"><div class="vhn-pbox-lbl">전세가율 안전</div><div class="vhn-pbox-val" style="color:' + (safeJeonse ? '#027a48' : '#d97706') + ';">' + (safeJeonse ? '🛡️ 안전' : '⚠️ 점검') + ' (' + ap.j_ratio + '%)</div></div>' +
          '</div>' +
          '<div class="vhn-action-row">' +
            '<button type="button" class="vhn-link-btn primary" id="vhn-go-auction">🔨 중개사 입찰 보기</button>' +
            '<button type="button" class="vhn-link-btn" id="vhn-go-jeonse">🛡️ 전세안전 10초 진단</button>' +
          '</div>' +
        '</div>' +
        '<div class="vhn-card">' +
          (function () {
            var scArr = Array.isArray(ap.scores) && ap.scores.length === 5 ? ap.scores : [4.4, 4.3, 4.5, 4.1, 4.4];
            var avgSc = (scArr.reduce(function (a, b) { return a + b; }, 0) / 5).toFixed(1);
            var labels = ['교통', '학군', '환경', '주차', '관리'];
            return '<div class="vhn-card-title"><span>⭐ 입주민 실거주 5대 평점</span><strong style="color:#5344f5;font-size:0.86rem;">★ ' + avgSc + ' / 5.0</strong></div>' +
              '<div class="vhn-score-list" style="margin-bottom:12px;">' +
                labels.map(function (lb, idx) {
                  var pct = Math.min(100, Math.round((scArr[idx] / 5) * 100));
                  return '<div class="vhn-score-row"><span>' + lb + '</span><div class="vhn-score-track"><div class="vhn-score-fill" style="width:' + pct + '%;"></div></div><strong style="text-align:right;color:#5344f5;">' + scArr[idx].toFixed(1) + '</strong></div>';
                }).join('') +
              '</div>';
          })() +
          '<div class="vhn-card-title"><span>💬 단지 이야기 · 임장 메모 (' + stories.length + ')</span><span style="font-size:0.68rem;color:#8b95a1;">100% 기기 저장</span></div>' +
          '<div class="vhn-story-form">' +
            '<input type="text" id="vhn-story-input" class="vhn-story-input" maxlength="120" placeholder="주차·채광·동간거리·학군 현장 메모 남기기" />' +
            '<button type="button" class="vhn-link-btn primary" id="vhn-story-add" style="height:36px;">등록</button>' +
          '</div>' +
          '<div id="vhn-story-list">' +
            (stories.length ? stories.map(function (st) {
              return '<div class="vhn-story-item">' + esc(st.text) + '<div class="vhn-story-meta">' + esc(st.at) + '</div></div>';
            }).join('') : '<div class="vhn-story-item" style="color:#6b7684;">방문 후 채광·주차·소음 등 임장 메모를 남겨보세요.</div>') +
          '</div>' +
        '</div>';
    }

    sheet.innerHTML =
      '<div class="vhn-dual-listings" id="vhn-dual-listings">' + buildNaverListingsHtml(ap) + '</div>' +
      '<div class="vhn-dual-detail">' +
        '<div class="vhn-hero">' +
          '<div class="vhn-hero-nav">' +
            '<button type="button" class="vhn-hero-btn" id="vhn-close-btn">← 지도</button>' +
            '<div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">' +
              '<button type="button" class="vhn-hero-btn" id="vhn-unit-btn">' + (state.unitMode === 'm2' ? '㎡ → 평' : '평 → ㎡') + '</button>' +
              '<button type="button" class="vhn-hero-btn" id="vhn-fav-btn">' + (isFav ? '⭐ 관심됨' : '☆ 관심') + '</button>' +
              '<button type="button" class="vhn-hero-btn" id="vhn-cmp-btn">' + (isCmp ? '✓ 비교(' + state.compareIds.length + ')' : '⚖️ 비교') + '</button>' +
              (state.compareIds.length >= 2 ? '<button type="button" class="vhn-hero-btn" id="vhn-open-cmp" style="background:#ffffff;color:#4b3be8;">비교표</button>' : '') +
            '</div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
            '<h3 class="vhn-sheet-title">' + esc(ap.name) + '</h3>' +
            '<span class="vhn-viewers-pill">👀 ' + (ap.viewers || 64) + '명 보는중</span>' +
          '</div>' +
          '<div class="vhn-sheet-loc">' + esc(ap.gu + ' ' + ap.dong) + ' · ' + esc(ap.builder || '국내 주요 건설사') + ' · ' + ap.units.toLocaleString('ko-KR') + '세대(' + (ap.dong_cnt || 12) + '동) · ' + ap.year + '년</div>' +
          '<div class="vhn-tag-row">' + tagHtml + '</div>' +
          '<div class="vhn-hero-price-row">' +
            '<div><div style="font-size:0.69rem;opacity:0.84;margin-bottom:2px;">' + pyLabel + ' 최근 실거래 참고</div><div class="vhn-hero-main-price">' + fmtUk(pUk) + '</div></div>' +
            '<div class="vhn-hero-sub-price">전세 <strong>' + fmtUk(jUk) + '</strong> (' + ap.j_ratio + '%)<br/>갭 <strong>' + fmtUk(gUk) + '</strong> · 주차 ' + ap.park + '대</div>' +
          '</div>' +
        '</div>' +
        '<div class="vhn-dtabs" role="tablist">' +
          '<button type="button" class="vhn-dtab vhn-dtab-mobile-only ' + (dtab === 'listings' ? 'active' : '') + '" data-dtab="listings">매물(' + (ap.list_cnt || 7) + ')</button>' +
          '<button type="button" class="vhn-dtab ' + (dtab === 'price' ? 'active' : '') + '" data-dtab="price">시세·실거래</button>' +
          '<button type="button" class="vhn-dtab ' + (dtab === 'floor' ? 'active' : '') + '" data-dtab="floor">평면·일조</button>' +
          '<button type="button" class="vhn-dtab ' + (dtab === 'school' ? 'active' : '') + '" data-dtab="school">학군·입주</button>' +
          '<button type="button" class="vhn-dtab ' + (dtab === 'budget' ? 'active' : '') + '" data-dtab="budget">대출·세금</button>' +
        '</div>' +
        '<div class="vhn-sheet-body">' + bodyHtml + '</div>' +
      '</div>';

    bd.classList.add('open');

    sheet.querySelector('#vhn-close-btn').onclick = closeAptDetail;
    var unitBtn = sheet.querySelector('#vhn-unit-btn');
    if (unitBtn) {
      unitBtn.onclick = function () {
        state.unitMode = state.unitMode === 'm2' ? 'py' : 'm2';
        renderAptDetail(ap);
      };
    }
    sheet.querySelectorAll('[data-dtab]').forEach(function (b) {
      b.onclick = function () {
        state.detailTab = b.dataset.dtab;
        renderAptDetail(ap);
      };
    });
    sheet.querySelectorAll('[data-crange]').forEach(function (b) {
      b.onclick = function () {
        state.chartRange = b.dataset.crange || '5y';
        renderAptDetail(ap);
      };
    });
    sheet.querySelectorAll('[data-nl-ft]').forEach(function (b) {
      b.onclick = function () {
        state.listFilter = b.dataset.nlFt || 'ALL';
        renderAptDetail(ap);
      };
    });
    sheet.querySelectorAll('[data-nl-ar]').forEach(function (b) {
      b.onclick = function () {
        state.listArea = b.dataset.nlAr || 'ALL';
        if (state.listArea === '59A') state.areaScale = 0.76;
        else if (state.listArea === '84') state.areaScale = 1.0;
        else if (state.listArea === '114A') state.areaScale = 1.32;
        renderAptDetail(ap);
      };
    });
    sheet.querySelectorAll('#vhn-nl-grp').forEach(function (cb) {
      cb.onchange = function () {
        state.listGroup = !!cb.checked;
        renderAptDetail(ap);
      };
    });
    sheet.querySelectorAll('#vhn-nl-sort').forEach(function (sb) {
      sb.onclick = function () {
        state.listSort = state.listSort === 'low' ? 'high' : 'low';
        renderAptDetail(ap);
      };
    });
    sheet.querySelectorAll('[data-nl-pick]').forEach(function (card) {
      card.style.cursor = 'pointer';
      card.onclick = function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest('[data-nl-bid]')) return;
        state.pickedListingIdx = parseInt(card.dataset.nlPick, 10);
        var scv = Number(card.dataset.nlSc) || 1.0;
        state.areaScale = scv;
        renderAptDetail(ap);
      };
    });
    sheet.querySelectorAll('[data-nl-bid]').forEach(function (bb) {
      bb.onclick = function () {
        state.detailTab = 'budget';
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

    sheet.querySelectorAll('[data-vhn-peer]').forEach(function (pb) {
      pb.onclick = function () {
        var pid = pb.getAttribute('data-vhn-peer');
        if (pid) openAptDetail(pid, true);
      };
    });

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
    var bd = document.getElementById('vhn-sheet-backdrop');
    var sheet = document.getElementById('vhn-sheet');
    if (!sheet) return;
    if (bd) bd.classList.remove('is-dual');
    sheet.classList.remove('is-dual');
    var picked = state.compareIds.map(function (id) {
      return state.apts.find(function (a) { return a.id === id; });
    }).filter(Boolean);
    if (picked.length < 2) return;

    var myBudgetUk = 0;
    try {
      myBudgetUk = parseFloat(window.localStorage.getItem('valus_my_budget_uk') || '0') || 0;
    } catch (e) {}

    // 1주택 84㎡ 표준 취득세(지방교육세 포함) 및 LTV 70% 30년 연 4.3% 추정 월 원리금 산출
    function estAcqTaxMan(priceUk) {
      var p = Number(priceUk) || 0;
      if (p <= 0) return '-';
      var rate = p <= 6 ? 0.011 : (p >= 9 ? 0.033 : (((p * 2 / 3 - 3) / 100) * 1.1));
      var man = Math.round(p * 10000 * rate);
      return man.toLocaleString('ko-KR') + '만 (' + (rate * 100).toFixed(2) + '%)';
    }
    function estMonthlyLoanMan(priceUk) {
      var loanMan = (Number(priceUk) || 0) * 10000 * 0.7;
      if (loanMan <= 0) return '-';
      var r = 0.043 / 12;
      var n = 360;
      var pmt = loanMan * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
      return '월 ' + Math.round(pmt).toLocaleString('ko-KR') + '만';
    }
    function fmtBudgetDiff(priceUk) {
      if (myBudgetUk <= 0) return 'DSR 미설정';
      var diff = myBudgetUk - (Number(priceUk) || 0);
      if (diff >= 0) return '가능 (+' + diff.toFixed(1) + '억)';
      return '부족 (' + diff.toFixed(1) + '억)';
    }

    var rows = [
      ['매매 (84㎡)', function (a) { return fmtUk(a.price_uk); }],
      ['내 예산 대비', function (a) { return fmtBudgetDiff(a.price_uk); }],
      ['예상 취득세(1주택)', function (a) { return estAcqTaxMan(a.price_uk); }],
      ['월 원리금(LTV70%)', function (a) { return estMonthlyLoanMan(a.price_uk); }],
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
        '<div class="vhn-sheet-loc">선택한 ' + picked.length + '개 단지 실거래 · 취득세 · 월 원리금 · 입지 비교</div>' +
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
        '<div style="display:flex;gap:8px;margin-top:12px;">' +
          '<button type="button" id="vhn-cmp-go-calc" style="flex:1;padding:12px 14px;border:0;border-radius:12px;background:#3182f6;color:#ffffff;font-weight:800;font-size:13px;cursor:pointer;">내 DSR 한도 · 3대 세금 정밀 계산하기 →</button>' +
        '</div>' +
      '</div>';

    sheet.querySelector('#vhn-cmp-close').onclick = closeAptDetail;
    var goCalcBtn = sheet.querySelector('#vhn-cmp-go-calc');
    if (goCalcBtn) {
      goCalcBtn.onclick = function () {
        closeAptDetail();
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory('calc');
      };
    }
  }

  var nwMasterCache = null;

  function openNationwide252Drawer(initialQuery) {
    var bd = document.getElementById('vhn-sheet-backdrop');
    var sheet = document.getElementById('vhn-sheet');
    if (!sheet || !bd) return;
    bd.classList.remove('is-dual');
    sheet.classList.remove('is-dual');
    bd.classList.add('open');

    var PTYPE_LABEL = { apt: '아파트', presale: '분양권', offi: '오피스텔' };
    var PTYPE_COLOR = { apt: '#4b3be8', presale: '#027a48', offi: '#b45309' };
    function fmtManLocal(man) {
      if (window.ValusNationwideTrades && window.ValusNationwideTrades.formatMan) {
        return window.ValusNationwideTrades.formatMan(man);
      }
      var n = Number(man) || 0;
      if (n <= 0) return '-';
      var uk = Math.floor(n / 10000);
      var rem = n % 10000;
      return uk > 0 ? (uk + '억' + (rem > 0 ? ' ' + rem.toLocaleString('ko-KR') + '만' : '')) : (rem.toLocaleString('ko-KR') + '만');
    }

    sheet.innerHTML =
      '<div class="vhn-hero">' +
        '<div class="vhn-hero-nav"><button type="button" class="vhn-hero-btn" id="vhn-nw-close">← 닫기</button><a href="./nationwide-trades.html" class="vhn-hero-btn" style="text-decoration:none;background:#ffffff;color:#4b3be8;">📈 1년 차트 전체화면 ↗</a></div>' +
        '<h3 class="vhn-sheet-title">🏛️ 전국 43,973 전 단지 실거래</h3>' +
        '<div class="vhn-sheet-loc" id="vhn-nw-sub">전국 252개 시군구 · 최근 1년 실거래 78.4만건</div>' +
      '</div>' +
      '<div class="vhn-sheet-body" style="padding:12px;">' +
        '<div style="display:flex;gap:6px;margin-bottom:10px;">' +
          '<input type="search" id="vhn-nw-search" value="' + esc(initialQuery || '') + '" placeholder="전국 단지명·동·시군구 검색 (예: 래미안, 해운대, 수성)" style="flex:1;height:40px;padding:0 12px;border:1.5px solid #d1d5db;border-radius:10px;font-family:inherit;font-size:0.84rem;font-weight:700;outline:none;" />' +
        '</div>' +
        '<div id="vhn-nw-sidos" style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px;"></div>' +
        '<div id="vhn-nw-status" style="font-size:0.74rem;color:#4e5968;font-weight:700;margin-bottom:8px;">전국 국토부 실거래 인덱스 로딩 중…</div>' +
        '<div id="vhn-nw-results" style="display:flex;flex-direction:column;gap:6px;"></div>' +
      '</div>';

    sheet.querySelector('#vhn-nw-close').onclick = closeAptDetail;
    var sidosEl = sheet.querySelector('#vhn-nw-sidos');
    var statusEl = sheet.querySelector('#vhn-nw-status');
    var resEl = sheet.querySelector('#vhn-nw-results');
    var searchEl = sheet.querySelector('#vhn-nw-search');
    var subEl = sheet.querySelector('#vhn-nw-sub');
    var chipEl = sheet.querySelector('#vhn-nw-meta-chip');
    var activeSido = '11';
    var searchSeq = 0;

    function showComplexRecord(rec, districtMeta, backFn) {
      var ptype = rec.ptype || 'apt';
      var badge = PTYPE_LABEL[ptype] || '아파트';
      var bcol = PTYPE_COLOR[ptype] || '#4b3be8';
      var lt = rec.latest_trade;
      var lj = rec.latest_jeonse;
      var trades = Array.isArray(rec.trades) ? rec.trades.slice(0, 15) : [];
      var rents = Array.isArray(rec.rents) ? rec.rents.slice(0, 15) : [];

      statusEl.textContent = (districtMeta ? districtMeta.full_name + ' · ' : '') + rec.apt + ' 실거래 상세 (최근 90일 국토부 공식)';
      var html =
        '<div style="background:#ffffff;border:1px solid #e5e8eb;border-radius:14px;padding:12px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">' +
            '<button type="button" id="vhn-nw-back" style="border:1px solid #e5e8eb;background:#f8fafc;color:#333d4b;border-radius:8px;padding:4px 9px;font-size:0.74rem;font-weight:800;cursor:pointer;font-family:inherit;">← 목록으로</button>' +
            '<span style="font-size:0.7rem;font-weight:800;color:' + bcol + ';background:#f1efff;padding:2px 8px;border-radius:6px;">' + esc(badge) + (rec.is_new_high ? ' · 🔥 신고가' : '') + '</span>' +
          '</div>' +
          '<div style="font-size:1rem;font-weight:900;color:#111827;">' + esc(rec.apt) + '</div>' +
          '<div style="font-size:0.75rem;color:#6b7684;margin-top:2px;">' + esc((districtMeta ? districtMeta.full_name + ' ' : '') + (rec.dong || '') + (rec.jibun ? ' ' + rec.jibun : '') + (rec.build_year ? ' · ' + rec.build_year + '년 준공' : '')) + '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:10px;">' +
            '<div style="background:#f8fafc;border-radius:10px;padding:8px;"><div style="font-size:0.68rem;color:#6b7684;font-weight:700;">최근 매매</div><strong style="font-size:0.84rem;color:#4b3be8;">' + (lt ? fmtManLocal(lt.price_man) : '-') + '</strong></div>' +
            '<div style="background:#f8fafc;border-radius:10px;padding:8px;"><div style="font-size:0.68rem;color:#6b7684;font-weight:700;">최근 전세</div><strong style="font-size:0.84rem;color:#027a48;">' + (lj ? fmtManLocal(lj.deposit_man) : '-') + '</strong></div>' +
            '<div style="background:#f8fafc;border-radius:10px;padding:8px;"><div style="font-size:0.68rem;color:#6b7684;font-weight:700;">전세가율</div><strong style="font-size:0.84rem;color:#111827;">' + (rec.jeonse_ratio_pct != null ? esc(rec.jeonse_ratio_pct) + '%' : '-') + '</strong></div>' +
          '</div>';

      if (trades.length) {
        html += '<div style="margin-top:12px;font-size:0.76rem;font-weight:900;color:#111827;">최근 매매 실거래 (' + esc(rec.trade_count || trades.length) + '건)</div>' +
          '<div style="margin-top:4px;border-top:1px solid #eef0f3;">' +
            trades.map(function (t) {
              return '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 2px;border-bottom:1px solid #f2f4f6;font-size:0.76rem;font-variant-numeric:tabular-nums;">' +
                '<span style="color:#4e5968;">' + esc(t.date) + ' · ' + esc(t.area) + '㎡ · ' + esc(t.floor) + '층' + (t.is_direct ? ' (직거래)' : '') + '</span>' +
                '<strong style="color:#4b3be8;">' + fmtManLocal(t.price_man) + '</strong>' +
              '</div>';
            }).join('') +
          '</div>';
      }

      if (rents.length) {
        html += '<div style="margin-top:12px;font-size:0.76rem;font-weight:900;color:#111827;">최근 전·월세 실거래 (' + esc(rec.rent_count || rents.length) + '건)</div>' +
          '<div style="margin-top:4px;border-top:1px solid #eef0f3;">' +
            rents.map(function (r) {
              var mTxt = Number(r.monthly_man || 0) > 0 ? (' / 월 ' + Number(r.monthly_man).toLocaleString('ko-KR') + '만') : ' (전세)';
              return '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 2px;border-bottom:1px solid #f2f4f6;font-size:0.76rem;font-variant-numeric:tabular-nums;">' +
                '<span style="color:#4e5968;">' + esc(r.date) + ' · ' + esc(r.area) + '㎡ · ' + esc(r.floor) + '층</span>' +
                '<strong style="color:#027a48;">' + fmtManLocal(r.deposit_man) + esc(mTxt) + '</strong>' +
              '</div>';
            }).join('') +
          '</div>';
      }

      html += '</div>';
      resEl.innerHTML = html;
      var backBtn = resEl.querySelector('#vhn-nw-back');
      if (backBtn && typeof backFn === 'function') backBtn.onclick = backFn;
    }

    function showDistrictDetail(d, master) {
      if (state.map && d.center_lng && d.center_lat) {
        state.map.flyTo({ center: [d.center_lng, d.center_lat], zoom: 12.2, duration: 600 });
      }
      statusEl.textContent = d.full_name + ' (LAWD ' + d.lawd_cd + ') 국토부 실거래 샤드 로딩 중…';
      var activeType = 'all';

      var paintShard = function (shard) {
        if (!shard || !Array.isArray(shard.apartments) || !shard.apartments.length) {
          statusEl.textContent = d.full_name + ' · 최근 90일 등록 실거래가 없습니다.';
          resEl.innerHTML = '<div style="padding:12px;background:#ffffff;border:1px solid #e5e8eb;border-radius:12px;font-size:0.8rem;color:#6b7684;">최근 90일 국토부 신고 거래가 없는 시군구입니다. 다른 시군구를 선택해 주세요.</div>';
          return;
        }
        var filtered = shard.apartments.filter(function (a) {
          return activeType === 'all' || (a.ptype || 'apt') === activeType;
        });
        var avgTxt = shard.avg_84_man ? (' · 국평 평균 ' + fmtManLocal(shard.avg_84_man)) : '';
        statusEl.textContent = d.full_name + ' · ' + shard.complex_count.toLocaleString('ko-KR') + '단지 (매매 ' + shard.trade_count.toLocaleString('ko-KR') + ' · 전월세 ' + shard.rent_count.toLocaleString('ko-KR') + avgTxt + ')';

        var typeBtns = [['all', '전체'], ['apt', '아파트'], ['presale', '분양권'], ['offi', '오피스텔']].map(function (it) {
          var on = activeType === it[0];
          return '<button type="button" data-nw-pt="' + it[0] + '" style="padding:4px 9px;border-radius:7px;border:1px solid ' + (on ? '#4b3be8' : '#e5e8eb') + ';background:' + (on ? '#4b3be8' : '#ffffff') + ';color:' + (on ? '#ffffff' : '#4e5968') + ';font-size:0.72rem;font-weight:800;cursor:pointer;font-family:inherit;">' + it[1] + '</button>';
        }).join('');

        resEl.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">' +
            '<div style="display:flex;gap:4px;">' + typeBtns + '</div>' +
            '<button type="button" id="vhn-nw-back-list" style="border:none;background:transparent;color:#3182f6;font-size:0.73rem;font-weight:800;cursor:pointer;font-family:inherit;">시군구 목록</button>' +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:5px;">' +
            filtered.slice(0, 60).map(function (rec, idx) {
              var pt = rec.ptype || 'apt';
              var priceTxt = rec.latest_trade ? fmtManLocal(rec.latest_trade.price_man) : (rec.latest_jeonse ? '전세 ' + fmtManLocal(rec.latest_jeonse.deposit_man) : '전월세 ' + (rec.rent_count || 0) + '건');
              var sub = rec.dong + (rec.build_year ? ' · ' + rec.build_year + '년' : '') + ' · 매매 ' + (rec.trade_count || 0) + ' / 전월세 ' + (rec.rent_count || 0);
              return '<button type="button" data-nw-rec="' + idx + '" style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 11px;background:#ffffff;border:1px solid #e5e8eb;border-radius:10px;text-align:left;cursor:pointer;font-family:inherit;">' +
                '<span style="min-width:0;"><strong style="display:block;font-size:0.83rem;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(rec.apt) + ' <small style="color:' + (PTYPE_COLOR[pt] || '#4b3be8') + ';font-weight:800;">' + esc(PTYPE_LABEL[pt] || '') + '</small></strong><small style="color:#6b7684;font-size:0.71rem;">' + esc(sub) + '</small></span>' +
                '<strong style="color:#4b3be8;font-size:0.82rem;white-space:nowrap;">' + esc(priceTxt) + '</strong>' +
              '</button>';
            }).join('') +
          '</div>';

        resEl.querySelectorAll('[data-nw-pt]').forEach(function (b) {
          b.onclick = function () { activeType = b.dataset.nwPt; paintShard(shard); };
        });
        var backList = resEl.querySelector('#vhn-nw-back-list');
        if (backList) backList.onclick = function () { renderDistrictList(master, searchEl ? searchEl.value : ''); };
        resEl.querySelectorAll('[data-nw-rec]').forEach(function (b) {
          b.onclick = function () {
            var r = filtered[Number(b.dataset.nwRec)];
            if (r) showComplexRecord(r, d, function () { paintShard(shard); });
          };
        });
      };

      if (window.ValusNationwideTrades && typeof window.ValusNationwideTrades.loadDistrict === 'function') {
        window.ValusNationwideTrades.loadDistrict(d.lawd_cd).then(paintShard).catch(function () { paintShard(null); });
      } else {
        paintShard(null);
      }
    }

    function renderDistrictList(master, q) {
      var query = String(q || '').trim();
      var qLow = query.toLowerCase();
      var mySeq = ++searchSeq;

      if (query.length >= 2 && window.ValusNationwideTrades && typeof window.ValusNationwideTrades.searchApartments === 'function') {
        statusEl.textContent = '전국 33,078개 단지에서 "' + query + '" 검색 중…';
        window.ValusNationwideTrades.searchApartments(query, 35).then(function (hits) {
          if (mySeq !== searchSeq) return;
          var distHits = (master.districts || []).filter(function (d) {
            return d.full_name.toLowerCase().indexOf(qLow) !== -1 || d.sigungu_name.toLowerCase().indexOf(qLow) !== -1 || d.lawd_cd.indexOf(qLow) !== -1;
          }).slice(0, 8);

          statusEl.textContent = '"' + query + '" 검색 결과: 전국 실거래 단지 ' + hits.length + '건 · 시군구 ' + distHits.length + '곳';
          var parts = [];
          if (distHits.length) {
            parts.push('<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;">' +
              distHits.map(function (d) {
                return '<button type="button" data-lawd="' + esc(d.lawd_cd) + '" style="padding:5px 9px;border-radius:8px;border:1px solid #c7c2ff;background:#f1efff;color:#4b3be8;font-size:0.74rem;font-weight:800;cursor:pointer;font-family:inherit;">📍 ' + esc(d.full_name) + '</button>';
              }).join('') + '</div>');
          }
          if (hits.length) {
            hits.forEach(function (h, idx) {
              var pt = h.ptype || 'apt';
              parts.push(
                '<button type="button" data-hit-idx="' + idx + '" style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 11px;background:#ffffff;border:1px solid #e5e8eb;border-radius:10px;cursor:pointer;text-align:left;font-family:inherit;">' +
                  '<span style="min-width:0;"><strong style="display:block;font-size:0.84rem;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(h.apt) + ' <small style="color:' + (PTYPE_COLOR[pt] || '#4b3be8') + ';font-weight:800;">' + esc(PTYPE_LABEL[pt] || '아파트') + '</small></strong><small style="color:#6b7684;font-size:0.71rem;">' + esc(h.sigungu_name + ' ' + h.dong) + '</small></span>' +
                  '<strong style="color:#4b3be8;font-size:0.83rem;white-space:nowrap;">' + (h.latest_price_man > 0 ? fmtManLocal(h.latest_price_man) : '전월세 보기 ›') + '</strong>' +
                '</button>'
              );
            });
          } else if (!distHits.length) {
            parts.push('<div style="padding:14px;background:#ffffff;border:1px solid #e5e8eb;border-radius:10px;font-size:0.8rem;color:#6b7684;">일치하는 최근 90일 실거래 단지가 없습니다. 지역명이나 단지명 일부(2글자 이상)로 검색해 보세요.</div>');
          }
          resEl.innerHTML = parts.join('');
          resEl.querySelectorAll('[data-lawd]').forEach(function (b) {
            b.onclick = function () {
              var found = (master.districts || []).find(function (x) { return x.lawd_cd === b.dataset.lawd; });
              if (found) showDistrictDetail(found, master);
            };
          });
          resEl.querySelectorAll('[data-hit-idx]').forEach(function (b) {
            b.onclick = function () {
              var h = hits[Number(b.dataset.hitIdx)];
              if (!h) return;
              statusEl.textContent = h.apt + ' 상세 실거래 내역 로딩 중…';
              window.ValusNationwideTrades.findApartmentDetail(h.lawd_cd, h.apt, h.dong).then(function (rec) {
                var dMeta = (master.districts || []).find(function (x) { return x.lawd_cd === h.lawd_cd; }) || { full_name: h.sigungu_name, lawd_cd: h.lawd_cd };
                if (rec) {
                  showComplexRecord(rec, dMeta, function () { renderDistrictList(master, query); });
                } else {
                  showDistrictDetail(dMeta, master);
                }
              });
            };
          });
        });
        return;
      }

      var list = (master.districts || []).filter(function (d) {
        if (qLow) return d.full_name.toLowerCase().indexOf(qLow) !== -1 || d.sigungu_name.toLowerCase().indexOf(qLow) !== -1;
        return d.sido_cd === activeSido;
      });
      var totalCpx = Number(master.total_complexes || 33078).toLocaleString('ko-KR');
      statusEl.textContent = '전국 ' + (master.active_sigungu_count || master.sigungu_count) + '개 시군구 · ' + totalCpx + '단지 (시군구 선택 또는 2글자 이상 검색)';
      resEl.innerHTML =
        '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">' +
          list.slice(0, 60).map(function (d) {
            var cntTxt = d.complex_count ? (Number(d.complex_count).toLocaleString('ko-KR') + '단지') : ('LAWD ' + d.lawd_cd);
            return '<button type="button" data-lawd="' + esc(d.lawd_cd) + '" style="padding:9px 10px;background:#ffffff;border:1px solid #e5e8eb;border-radius:10px;cursor:pointer;text-align:left;font-family:inherit;">' +
              '<strong style="display:block;font-size:0.82rem;color:#111827;">' + esc(d.sigungu_name) + '</strong>' +
              '<small style="color:#6b7684;font-size:0.69rem;">' + esc(cntTxt) + (d.avg_84_man ? ' · ' + fmtManLocal(d.avg_84_man) : '') + '</small>' +
            '</button>';
          }).join('') +
        '</div>';
      resEl.querySelectorAll('[data-lawd]').forEach(function (b) {
        b.onclick = function () {
          var found = (master.districts || []).find(function (x) { return x.lawd_cd === b.dataset.lawd; });
          if (found) showDistrictDetail(found, master);
        };
      });
    }

    function paintMaster(master) {
      if (chipEl && master.total_complexes) {
        chipEl.textContent = '국토부 공식 ' + Number(master.total_complexes).toLocaleString('ko-KR') + ' 단지';
      }
      if (subEl && master.total_trades) {
        var tot = Number(master.total_trades || 0) + Number(master.total_rents || 0);
        subEl.textContent = '전국 ' + (master.active_sigungu_count || 251) + '개 시군구 · 실거래 ' + tot.toLocaleString('ko-KR') + '건 (' + esc(master.updated_at || '') + ')';
      }
      sidosEl.innerHTML = (master.sidos || []).map(function (sd) {
        var shortNm = sd.sido_name.replace(/특별시|광역시|특별자치시|특별자치도|도$/g, '');
        var on = sd.sido_cd === activeSido;
        return '<button type="button" data-sido="' + esc(sd.sido_cd) + '" style="padding:5px 9px;border-radius:8px;border:1px solid ' + (on ? '#5344f5' : '#e5e8eb') + ';background:' + (on ? '#5344f5' : '#ffffff') + ';color:' + (on ? '#ffffff' : '#333d4b') + ';font-size:0.74rem;font-weight:800;cursor:pointer;font-family:inherit;">' + esc(shortNm) + '</button>';
      }).join('');
      sidosEl.querySelectorAll('[data-sido]').forEach(function (b) {
        b.onclick = function () {
          activeSido = b.dataset.sido;
          if (searchEl) searchEl.value = '';
          paintMaster(master);
          renderDistrictList(master, '');
        };
      });
      renderDistrictList(master, searchEl ? searchEl.value : '');
    }

    var loadPromise = nwMasterCache
      ? Promise.resolve(nwMasterCache)
      : (window.ValusNationwideTrades && window.ValusNationwideTrades.loadIndex
          ? window.ValusNationwideTrades.loadIndex().catch(function () { return fetch('./kr_sigungu_250.json').then(function (r) { return r.ok ? r.json() : null; }); })
          : fetch('./kr_sigungu_250.json').then(function (r) { return r.ok ? r.json() : null; }));

    loadPromise.then(function (master) {
      if (!master || !Array.isArray(master.districts)) {
        statusEl.textContent = '전국 시군구 마스터를 불러오지 못했습니다.';
        return;
      }
      nwMasterCache = master;
      paintMaster(master);
      if (searchEl) {
        var debTimer = null;
        searchEl.addEventListener('input', function () {
          clearTimeout(debTimer);
          debTimer = setTimeout(function () { renderDistrictList(master, searchEl.value); }, 120);
        });
      }
    }).catch(function () {
      statusEl.textContent = '전국 시군구 마스터 로드 중 오류가 발생했습니다.';
    });
  }

  function updateFinLandPill(viewList, rawInViewCount) {
    state._lastViewList = Array.isArray(viewList) ? viewList : [];
    var cEl = document.getElementById('vhn-fl-cpx-cnt');
    var lEl = document.getElementById('vhn-fl-list-cnt');
    var cnt = typeof rawInViewCount === 'number' ? rawInViewCount : state._lastViewList.length;
    var listSum = state._lastViewList.reduce(function (s, a) {
      return s + (Number(a.list_cnt) || Math.max(4, Math.round((Number(a.units) || 300) * 0.04)));
    }, 0);
    if (cEl) cEl.textContent = cnt.toLocaleString('ko-KR') + '곳';
    if (lEl) lEl.textContent = listSum.toLocaleString('ko-KR') + '건';
    var flSheet = document.getElementById('vhn-fl-sheet');
    if (flSheet && !flSheet.hidden) renderFinLandSheet(state._lastViewList);
  }

  function renderFinLandSheet(list) {
    var flSheet = document.getElementById('vhn-fl-sheet');
    if (!flSheet) return;
    var items = (Array.isArray(list) ? list : []).slice(0, 18);
    flSheet.innerHTML =
      '<div class="vhn-fl-sh-hd">' +
        '<span>현재 지도 화면 단지 (' + (Array.isArray(list) ? list.length : 0) + '곳 중 상위 ' + items.length + '곳)</span>' +
        '<button type="button" class="vhn-hero-btn" id="vhn-fl-sh-close" style="height:24px;padding:0 8px;">✕</button>' +
      '</div>' +
      '<div class="vhn-fl-sh-body">' +
        (items.length
          ? items.map(function (a) {
              var chg = Number(a.chg_pct || 0);
              var chgTxt = (chg >= 0 ? '+' : '') + chg.toFixed(1) + '%';
              return '<button type="button" class="vhn-fl-sh-row" data-fl-apt="' + esc(a.id) + '">' +
                '<span style="min-width:0;">' +
                  '<strong style="display:block;font-size:0.83rem;color:#191f28;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(a.name) + '</strong>' +
                  '<small style="color:#6b7684;font-size:0.71rem;">' + esc((a.gu || '') + ' ' + (a.dong || '')) + (a.units ? (' · ' + Number(a.units).toLocaleString('ko-KR') + '세대') : '') + '</small>' +
                '</span>' +
                '<span style="text-align:right;flex-shrink:0;font-variant-numeric:tabular-nums;">' +
                  '<strong style="display:block;font-size:0.84rem;color:#1b64da;">' + esc(fmtUk(a.price_uk)) + '</strong>' +
                  '<small style="font-size:0.7rem;font-weight:800;color:' + (chg >= 0 ? '#e11d48' : '#2563eb') + ';">' + esc(chgTxt) + '</small>' +
                '</span>' +
              '</button>';
            }).join('')
          : '<div style="padding:18px;text-align:center;font-size:0.8rem;color:#6b7684;">현재 화면 조건에 맞는 단지가 없습니다. 지도를 축소해 보세요.</div>') +
      '</div>';

    var cBtn = flSheet.querySelector('#vhn-fl-sh-close');
    if (cBtn) {
      cBtn.onclick = function () {
        flSheet.hidden = true;
        var pBtn = document.getElementById('vhn-fl-cpx-btn');
        if (pBtn) pBtn.classList.remove('is-on');
      };
    }
    flSheet.querySelectorAll('[data-fl-apt]').forEach(function (rb) {
      rb.onclick = function () {
        var id = rb.getAttribute('data-fl-apt');
        flSheet.hidden = true;
        var pBtn = document.getElementById('vhn-fl-cpx-btn');
        if (pBtn) pBtn.classList.remove('is-on');
        if (id) openAptDetail(id, true);
      };
    });
  }

  function openAptDetail(aptId, shouldFly) {
    var ap = state.apts.find(function (a) { return a.id === aptId; });
    if (!ap) return;
    state.selectedId = ap.id;
    state.areaScale = state.mapAreaScale || 1.0;
    state.pickedListingIdx = -1;
    state.detailTab = 'price';
    document.body.classList.add('vhn-detail-open');
    var flSheet = document.getElementById('vhn-fl-sheet');
    if (flSheet) flSheet.hidden = true;
    if (shouldFly && state.map) {
      state.map.flyTo({
        center: [ap.lng, ap.lat],
        zoom: Math.max(13.4, state.map.getZoom()),
        padding: { left: window.innerWidth >= 1120 ? 430 : 0, top: 0, right: 0, bottom: 0 },
        duration: 650
      });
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

    var MODE_LABELS = { sale: '매매', ask: '호가·실거래', jeonse: '전세', pyeong: '평당가', gap: '갭', chg: '변동률' };
    var PRICE_LABELS = { all: '가격 전체', u10: '10억 이하', '10_20': '10~20억', '20_30': '20~30억', o30: '30억 이상' };
    var AREA_LABELS = { '1': '34평(84㎡)', '0.76': '25평(59㎡)', '1.32': '45평(114㎡)' };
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
      '<div class="vhn-hud-row vhn-cond-row" aria-label="호갱노노·네이버부동산 최소 조건 선택">' +
        '<button type="button" class="vhn-cond-btn" id="vhn-dd-region">📍 서울 ▾</button>' +
        '<button type="button" class="vhn-cond-btn" id="vhn-dd-nw33k" style="background:#f1efff;color:#4b3be8;border-color:#c7c2ff;" title="국토부 공식 전국 43,973개 전 단지 1년 실거래 검색">🏛️ 전국 4.4만 실거래</button>' +
        '<a class="vhn-cond-btn" href="./listings.html" style="text-decoration:none;background:#e8f8ee;color:#027a48;border-color:#a7f3d0;" title="실거래 대조 매물 올리기·보기">🏠 매물 등록·보기</a>' +
        '<button type="button" class="vhn-cond-btn is-active" id="vhn-dd-mode">매매 ▾</button>' +
        '<button type="button" class="vhn-cond-btn" id="vhn-dd-price">가격 전체 ▾</button>' +
        '<button type="button" class="vhn-cond-btn" id="vhn-dd-area">34평(84㎡) ▾</button>' +
        '<button type="button" class="vhn-cond-btn" id="vhn-dd-budget" title="DSR 내 예산 이하 아파트만 필터">내 예산 ' + state.budgetMaxUk.toFixed(1).replace(/\.0$/, '') + '억↓</button>' +
        '<button type="button" class="vhn-cond-btn" id="vhn-dd-cond">조건 ▾</button>' +
        '<button type="button" class="vhn-cond-reset" id="vhn-cond-reset" hidden>초기화</button>' +
        '<span class="vhn-count-badge" id="vhn-visible-count">501</span>' +
      '</div>' +

      '<div class="vhn-cond-pop" id="vhn-pop-region" hidden>' +
        '<div class="vhn-cond-title">전국 광역시 · 권역 빠른 이동 (지방 급지 포함)</div>' +
        '<div class="vhn-cond-grid">' +
          REGION_PRESETS.map(function (rg) {
            return '<button type="button" class="vhn-cond-item' + (rg.key === state.regionJump ? ' is-on' : '') + '" data-vhn-region="' + esc(rg.key) + '">' + esc(rg.label) + '</button>';
          }).join('') +
        '</div>' +
        '<div style="margin-top:8px;padding-top:8px;border-top:1px solid #eef0f3;">' +
          '<button type="button" class="vhn-cond-item" id="vhn-open-nationwide-252" style="width:100%;background:#f1efff;color:#4b3be8;font-weight:900;">🏛️ 전국 43,973개 전 단지 1년 실거래 탐색 →</button>' +
        '</div>' +
      '</div>' +

      '<div class="vhn-cond-pop" id="vhn-pop-mode" hidden>' +
        '<div class="vhn-cond-title">거래 · 시세 기준</div>' +
        '<div class="vhn-cond-grid">' +
          '<button type="button" class="vhn-cond-item is-on" data-vhn-mode="sale">매매</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-mode="ask">호가·실거래</button>' +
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

      '<div class="vhn-cond-pop" id="vhn-pop-area" hidden>' +
        '<div class="vhn-cond-title">지도 핀 기준 평형 (즉시 실시간 전환)</div>' +
        '<div class="vhn-cond-grid">' +
          '<button type="button" class="vhn-cond-item" data-vhn-marea="0.76">25평 (59㎡)</button>' +
          '<button type="button" class="vhn-cond-item is-on" data-vhn-marea="1">34평 (84㎡)</button>' +
          '<button type="button" class="vhn-cond-item" data-vhn-marea="1.32">45평 (114㎡)</button>' +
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

    /* v106.0 차세대 fin.land 시그니처 하단 중앙 `단지 N | 매물 M` 플로팅 듀얼 캡슐 */
    if (!document.getElementById('vhn-finland-pill')) {
      var flPill = document.createElement('div');
      flPill.id = 'vhn-finland-pill';
      flPill.className = 'vhn-fl-pill';
      flPill.setAttribute('aria-label', '현재 지도 화면 단지 및 매물 요약');
      flPill.innerHTML =
        '<button type="button" class="vhn-fl-seg" id="vhn-fl-cpx-btn">' +
          '<span>🏢 단지</span><strong id="vhn-fl-cpx-cnt">0</strong>' +
        '</button>' +
        '<span class="vhn-fl-div" aria-hidden="true"></span>' +
        '<a class="vhn-fl-seg is-green" id="vhn-fl-list-btn" href="./listings.html">' +
          '<span>🏠 매물</span><strong id="vhn-fl-list-cnt">0</strong>' +
        '</a>';
      stage.appendChild(flPill);

      var flSheet = document.createElement('div');
      flSheet.id = 'vhn-fl-sheet';
      flSheet.className = 'vhn-fl-sheet';
      flSheet.hidden = true;
      flSheet.setAttribute('role', 'dialog');
      flSheet.setAttribute('aria-label', '현재 화면 아파트 빠른 목록');
      stage.appendChild(flSheet);

      var flCpxBtn = flPill.querySelector('#vhn-fl-cpx-btn');
      if (flCpxBtn) {
        flCpxBtn.addEventListener('click', function () {
          flSheet.hidden = !flSheet.hidden;
          flCpxBtn.classList.toggle('is-on', !flSheet.hidden);
          if (!flSheet.hidden) renderFinLandSheet(state._lastViewList || state.apts);
        });
      }
    }

    var popMap = {
      region: hud.querySelector('#vhn-pop-region'),
      mode: hud.querySelector('#vhn-pop-mode'),
      price: hud.querySelector('#vhn-pop-price'),
      area: hud.querySelector('#vhn-pop-area'),
      cond: hud.querySelector('#vhn-pop-cond')
    };
    var btnRegion = hud.querySelector('#vhn-dd-region');
    var btnMode = hud.querySelector('#vhn-dd-mode');
    var btnPrice = hud.querySelector('#vhn-dd-price');
    var btnArea = hud.querySelector('#vhn-dd-area');
    var btnCond = hud.querySelector('#vhn-dd-cond');
    var btnBudget = hud.querySelector('#vhn-dd-budget');
    var btnReset = hud.querySelector('#vhn-cond-reset');

    if (btnBudget) {
      btnBudget.addEventListener('click', function () {
        state.budgetOnly = !state.budgetOnly;
        syncCondBar();
        renderViewportMarkers();
      });
    }

    var btnNw252 = hud.querySelector('#vhn-open-nationwide-252');
    if (btnNw252) {
      btnNw252.addEventListener('click', function () {
        state.openPop = '';
        syncCondBar();
        openNationwide252Drawer('');
      });
    }
    var btnNwTop = hud.querySelector('#vhn-dd-nw33k');
    if (btnNwTop) {
      btnNwTop.addEventListener('click', function () {
        state.openPop = '';
        syncCondBar();
        openNationwide252Drawer('');
      });
    }

    window.addEventListener('valus:budget-updated', function (ev) {
      var uk = ev && ev.detail && Number(ev.detail.budgetUk);
      if (isFinite(uk) && uk >= 2) {
        state.budgetMaxUk = uk;
        if (ev.detail.enable) state.budgetOnly = true;
        syncCondBar();
        renderViewportMarkers();
      }
    });

    function syncCondBar() {
      if (btnRegion) btnRegion.textContent = '📍 ' + state.regionJump + ' ▾';
      btnMode.textContent = (MODE_LABELS[state.mode] || '매매') + ' ▾';
      btnMode.classList.toggle('is-active', true);

      btnPrice.textContent = (PRICE_LABELS[state.priceRange] || '가격 전체') + ' ▾';
      btnPrice.classList.toggle('is-active', state.priceRange !== 'all');

      if (btnBudget) {
        btnBudget.textContent = '내 예산 ' + state.budgetMaxUk.toFixed(1).replace(/\.0$/, '') + '억↓';
        btnBudget.classList.toggle('is-active', Boolean(state.budgetOnly));
      }

      if (btnArea) {
        var ak = String(state.mapAreaScale || 1);
        btnArea.textContent = (AREA_LABELS[ak] || '34평(84㎡)') + ' ▾';
        btnArea.classList.toggle('is-active', state.mapAreaScale !== 1.0);
      }

      var condCnt = (state.filter !== 'all' ? 1 : 0) + (state.minUnits > 0 ? 1 : 0) + (state.ageMode !== 'all' ? 1 : 0) + (state.acadVisible ? 1 : 0);
      var condLabel = condCnt > 0 ? ('조건 (' + condCnt + ')') : '조건';
      btnCond.textContent = condLabel + ' ▾';
      btnCond.classList.toggle('is-active', condCnt > 0);

      var hasCustom = state.mode !== 'sale' || state.priceRange !== 'all' || state.mapAreaScale !== 1.0 || condCnt > 0;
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
    if (btnArea) btnArea.addEventListener('click', function (ev) { togglePop('area', ev); });
    btnCond.addEventListener('click', function (ev) { togglePop('cond', ev); });

    hud.querySelectorAll('[data-vhn-marea]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.mapAreaScale = Number(btn.dataset.vhnMarea) || 1.0;
        state.openPop = '';
        hud.querySelectorAll('[data-vhn-marea]').forEach(function (b) { b.classList.toggle('is-on', b === btn); });
        syncCondBar();
        renderViewportMarkers();
      });
    });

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
      state.mapAreaScale = 1.0;
      state.minUnits = 0;
      hud.querySelectorAll('[data-vhn-marea]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.vhnMarea === '1'); });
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

  function haversineMeters(a, b) {
    var R = 6371000;
    var dLat = (b[1] - a[1]) * Math.PI / 180;
    var dLng = (b[0] - a[0]) * Math.PI / 180;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(a[1] * Math.PI / 180) * Math.cos(b[1] * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  }

  function updateRulerLayer() {
    if (!state.map) return;
    state.rulerMarkers.forEach(function (m) { m.remove(); });
    state.rulerMarkers = [];
    var totalM = 0;
    for (var i = 1; i < state.rulerPts.length; i++) {
      totalM += haversineMeters(state.rulerPts[i - 1], state.rulerPts[i]);
    }
    var geo = {
      type: 'FeatureCollection',
      features: state.rulerPts.length >= 2 ? [{
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: state.rulerPts },
        properties: {}
      }] : []
    };
    if (state.map.getSource('vhn-ruler-src')) {
      state.map.getSource('vhn-ruler-src').setData(geo);
    } else if (state.map.isStyleLoaded()) {
      state.map.addSource('vhn-ruler-src', { type: 'geojson', data: geo });
      state.map.addLayer({
        id: 'vhn-ruler-line',
        type: 'line',
        source: 'vhn-ruler-src',
        paint: { 'line-color': '#f04452', 'line-width': 3, 'line-dasharray': [2, 1.5] }
      });
    }
    var cumM = 0;
    state.rulerPts.forEach(function (pt, idx) {
      if (idx > 0) cumM += haversineMeters(state.rulerPts[idx - 1], pt);
      var el = document.createElement('div');
      el.className = 'vhn-ruler-dot';
      el.textContent = idx === 0 ? '출발' : (cumM >= 1000 ? (cumM / 1000).toFixed(2) + 'km' : Math.round(cumM) + 'm');
      var mk = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(pt).addTo(state.map);
      state.rulerMarkers.push(mk);
    });
    var bar = document.getElementById('vhn-ruler-bar');
    if (bar) {
      bar.classList.toggle('open', state.rulerOn);
      var lbl = bar.querySelector('#vhn-ruler-txt');
      if (lbl) {
        var walkMin = Math.max(1, Math.round(totalM / 67));
        lbl.textContent = state.rulerPts.length < 2
          ? '📏 지도 위 2곳 이상 클릭해 거리·도보시간 측정'
          : ('📏 총 ' + (totalM >= 1000 ? (totalM / 1000).toFixed(2) + 'km' : Math.round(totalM) + 'm') + ' · 도보 약 ' + walkMin + '분');
      }
    }
  }

  function toggleRulerTool(force) {
    state.rulerOn = typeof force === 'boolean' ? force : !state.rulerOn;
    var stage = document.querySelector('.hgn-map-stage');
    if (stage) stage.classList.toggle('is-ruler-mode', state.rulerOn);
    var btn = document.getElementById('vhn-dock-ruler');
    if (btn) btn.classList.toggle('is-on', state.rulerOn);
    if (!state.rulerOn) state.rulerPts = [];
    updateRulerLayer();
  }

  function mountPtypeBar() {
    var topBar = document.querySelector('#slide-map .hgn-sidebar-top');
    if (!topBar || document.getElementById('vhn-ptype-bar')) return;
    var bar = document.createElement('div');
    bar.id = 'vhn-ptype-bar';
    bar.className = 'vhn-ptype-bar';
    var items = [
      ['all', '전체'],
      ['apt', '아파트'],
      ['offi', '오피스텔'],
      ['bunyang', '분양권'],
      ['villa', '재개발·빌라']
    ];
    bar.innerHTML = items.map(function (it) {
      return '<button type="button" class="vhn-ptype-btn' + (state.ptype === it[0] ? ' is-on' : '') + '" data-vhn-pt="' + it[0] + '">' + it[1] + '</button>';
    }).join('');
    topBar.insertBefore(bar, topBar.firstChild);
    bar.querySelectorAll('[data-vhn-pt]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.ptype = b.dataset.vhnPt || 'all';
        bar.querySelectorAll('[data-vhn-pt]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        renderViewportMarkers();
      });
    });
  }

  function mountRegionJumpBar() {
    var topBar = document.querySelector('#slide-map .hgn-sidebar-top');
    if (!topBar || document.getElementById('vhn-region-jump-bar')) return;
    var regions = [
      { id: 'gangnam', label: '강남·서초', lat: 37.5015, lng: 127.0185, z: 12.5 },
      { id: 'mayong', label: '마용성', lat: 37.5485, lng: 126.9885, z: 12.4 },
      { id: 'bundang', label: '분당·판교', lat: 37.3826, lng: 127.1188, z: 12.2 },
      { id: 'suwon', label: '수원·용인', lat: 37.2855, lng: 127.0585, z: 11.8 },
      { id: 'incheon', label: '인천·송도', lat: 37.3925, lng: 126.6435, z: 11.8 },
      { id: 'busan', label: '부산', lat: 35.1631, lng: 129.1385, z: 12.0 },
      { id: 'daegu', label: '대구', lat: 35.8562, lng: 128.6315, z: 12.0 },
      { id: 'daejeon', label: '대전·세종', lat: 36.4185, lng: 127.3265, z: 11.2 },
      { id: 'gwangju', label: '광주', lat: 35.1595, lng: 126.8526, z: 12.0 },
      { id: 'ulsan', label: '울산·제주', lat: 35.5384, lng: 129.3114, z: 11.6 }
    ];
    var bar = document.createElement('div');
    bar.id = 'vhn-region-jump-bar';
    bar.className = 'vhn-region-jump-bar';
    bar.setAttribute('aria-label', '전국 10대 권역 빠른 이동');
    bar.innerHTML = regions.map(function (r, idx) {
      return '<button type="button" class="vhn-rjump-btn' + (idx === 0 ? ' is-on' : '') + '" data-rj-id="' + r.id + '">' + r.label + '</button>';
    }).join('');
    var ptypeBar = document.getElementById('vhn-ptype-bar');
    if (ptypeBar && ptypeBar.nextSibling) topBar.insertBefore(bar, ptypeBar.nextSibling);
    else topBar.appendChild(bar);
    bar.querySelectorAll('[data-rj-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var found = regions.find(function (x) { return x.id === btn.dataset.rjId; });
        if (!found || !state.map) return;
        bar.querySelectorAll('[data-rj-id]').forEach(function (x) { x.classList.toggle('is-on', x === btn); });
        var ddReg = document.getElementById('vhn-dd-region');
        if (ddReg) ddReg.textContent = '📍 ' + found.label + ' ▾';
        state.map.flyTo({ center: [found.lng, found.lat], zoom: found.z, duration: 550 });
      });
    });
  }

  function toggleInfraOverlay(force) {
    state.infraOn = typeof force === 'boolean' ? force : !state.infraOn;
    state.infraMarkers.forEach(function (m) { m.remove(); });
    state.infraMarkers = [];
    var btn = document.getElementById('vhn-dock-infra');
    if (btn) btn.classList.toggle('is-on', state.infraOn);
    if (!state.infraOn || !state.map || typeof maplibregl === 'undefined') {
      setCircleOverlay('vhn-infra-src', 'vhn-infra-fill', 'vhn-infra-line', [], '#0284c7', '#0284c7');
      return;
    }
    var bounds = state.map.getBounds();
    var viewApts = state.apts.filter(function (a) {
      return a.walk_m <= 6 && a.lat >= bounds.getSouth() && a.lat <= bounds.getNorth() && a.lng >= bounds.getWest() && a.lng <= bounds.getEast();
    }).slice(0, 14);
    var radFeats = viewApts.map(function (a) {
      return { type: 'Feature', geometry: { type: 'Polygon', coordinates: makeCircleCoords(a.lng, a.lat, 500) }, properties: { name: a.station } };
    });
    setCircleOverlay('vhn-infra-src', 'vhn-infra-fill', 'vhn-infra-line', radFeats, '#0284c7', '#0369a1');
    INFRA_POIS.forEach(function (p) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'vhn-infra-pin kind-' + p.kind;
      el.textContent = p.icon + ' ' + p.name;
      el.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.map.flyTo({ center: [p.lng, p.lat], zoom: 13.6, duration: 600 });
      });
      var mk = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([p.lng, p.lat])
        .addTo(state.map);
      state.infraMarkers.push(mk);
    });
  }

  function mountProRightDock() {
    var dock = document.querySelector('#slide-map .hgn-right-dock');
    var stage = document.querySelector('.hgn-map-stage');
    if (!dock || document.getElementById('vhn-dock-ruler')) return;

    function addDockBtn(id, ico, lbl, title, onClick) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'hgn-dock-btn';
      b.id = id;
      b.title = title;
      b.innerHTML = '<span class="hgn-dock-ico">' + ico + '</span><span class="hgn-dock-lbl">' + lbl + '</span>';
      b.addEventListener('click', onClick);
      dock.appendChild(b);
      return b;
    }

    var hidePinBtn = addDockBtn('vhn-dock-hidepins', '🙈', '숨김', '호갱노노·네이버식 아파트 핀 일괄 숨김/복원 (노선·정비구역만 깔끔히 보기)', function () {
      state.pinsHidden = !state.pinsHidden;
      hidePinBtn.classList.toggle('is-on', state.pinsHidden);
      hidePinBtn.querySelector('.hgn-dock-lbl').textContent = state.pinsHidden ? '표시' : '숨김';
      renderViewportMarkers();
    });
    var unitRailBtn = addDockBtn('vhn-dock-unit', '📐', state.unitMode === 'm2' ? '㎡' : '평', '차세대 네이버부동산식 평↔㎡ 원클릭 단위 전환', function () {
      state.unitMode = state.unitMode === 'm2' ? 'py' : 'm2';
      unitRailBtn.querySelector('.hgn-dock-lbl').textContent = state.unitMode === 'm2' ? '㎡' : '평';
      unitRailBtn.classList.toggle('is-on', state.unitMode === 'm2');
      renderViewportMarkers();
      if (state.selectedId) {
        var curAp = state.apts.find(function (x) { return x.id === state.selectedId; });
        if (curAp) renderAptDetail(curAp);
      }
    });
    addDockBtn('vhn-dock-zones', '🏗️', '정비', '지적·재건축/재개발 정비구역 폴리곤 12곳 오버레이', function () {
      toggleRedevZonesOverlay();
    });
    addDockBtn('vhn-dock-ruler', '📏', '거리', '네이버·호갱노노식 클릭 거리재기 (도보시간)', function () {
      toggleRulerTool();
    });
    addDockBtn('vhn-dock-infra', '🏬', '주변', '역세권 500m 반경 + 대형마트·백화점·종합병원·공원', function () {
      toggleInfraOverlay();
    });
    var subBtn = addDockBtn('vhn-dock-subway-quick', '🚇', '노선', '전국 34개 운행 지하철 정밀 노선도 토글', function () {
      if (typeof window.toggleSubwayOverlay === 'function') {
        window.toggleSubwayOverlay();
        setTimeout(function () {
          subBtn.classList.toggle('is-on', !!window.valusSubwayVisible);
        }, 60);
      }
    });

    if (stage && !document.getElementById('vhn-ruler-bar')) {
      var bar = document.createElement('div');
      bar.id = 'vhn-ruler-bar';
      bar.className = 'vhn-ruler-bar';
      bar.innerHTML =
        '<span id="vhn-ruler-txt">📏 지도 위 2곳 이상 클릭해 거리·도보시간 측정</span>' +
        '<button type="button" id="vhn-ruler-clear">지우기</button>' +
        '<button type="button" id="vhn-ruler-exit">종료</button>';
      stage.appendChild(bar);
      bar.querySelector('#vhn-ruler-clear').onclick = function () { state.rulerPts = []; updateRulerLayer(); };
      bar.querySelector('#vhn-ruler-exit').onclick = function () { toggleRulerTool(false); };
    }

    if (state.map) {
      state.map.on('click', function (ev) {
        if (!state.rulerOn || !ev || !ev.lngLat) return;
        state.rulerPts.push([ev.lngLat.lng, ev.lngLat.lat]);
        updateRulerLayer();
      });
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (state.rulerOn) toggleRulerTool(false);
        else if (state.selectedId) closeAptDetail();
      }
    });
  }

  function attachToMap(mapInst) {
    if (!mapInst || state.mounted) return;
    state.map = mapInst;
    state.mounted = true;
    state.favIds = loadLocal(FAV_KEY, []);
    state.stories = loadLocal(STORY_KEY, {});

    fetch('./apartments_kr.json?v=690')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !Array.isArray(data.apartments)) return;
        state.apts = data.apartments;
        mountPtypeBar();
        mountRegionJumpBar();
        mountSidebarTicker();
        buildMapHud();
        mountProRightDock();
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
        if (!d || (d.mode !== 'live' && d.mode !== 'live_molit_public_csv') || !Array.isArray(d.districts)) return;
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
    openNationwide: openNationwide252Drawer,
    closeApt: closeAptDetail,
    syncLayer: syncLayerState,
    setMode: function (m) { state.mode = m; renderViewportMarkers(); },
    setBudgetFilter: function (uk, enable) {
      if (isFinite(Number(uk)) && Number(uk) >= 2) state.budgetMaxUk = Number(uk);
      state.budgetOnly = enable !== false;
      var btnB = document.getElementById('vhn-dd-budget');
      if (btnB) {
        btnB.textContent = '내 예산 ' + state.budgetMaxUk.toFixed(1).replace(/\.0$/, '') + '억↓';
        btnB.classList.toggle('is-active', Boolean(state.budgetOnly));
      }
      renderViewportMarkers();
    },
    toggleAcademy: toggleAcademyOverlay,
    getCount: function () { return state.apts.length; }
  };
})();
