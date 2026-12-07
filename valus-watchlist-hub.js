/**
 * Valus Lab v38.0 — 토스증권·호갱노노 올인원 통합 워치리스트 & 5대 자산 월 현금흐름 허브
 *
 * - 외부 라이브러리 0% · 100% 브라우저 로컬 저장(서버 전송 0%)
 * - 공개 API:
 *   - window.ValusWatchlistHub.mount(containerEl, { onJump, macroUrl })
 *   - window.ValusWatchlistHub.loadMacro(url?)
 *   - window.ValusWatchlistHub.setMacroData(data)
 *   - window.ValusWatchlistHub.computeCashflow(input)
 * - localStorage 연동: valus_fav_items_v1 / valus_favs_v1 / valus_compare_items_v1 / valus_user_finance_profile_v1
 */
(function (global) {
  'use strict';

  var DEFAULT_MACRO_URL = './macro_pulse.json';
  var LS_WATCHLIST = 'valus_vwh_watchlist_v1';
  var LS_CASHFLOW = 'valus_vwh_cashflow_v1';
  var cachedMacro = null;
  var inflightMacro = null;

  var DEFAULT_IDS = [
    're_banpo',
    'kr_kospi',
    'kr_samsung',
    'us_sp500',
    'us_nvda',
    'btc_krw',
    'fx_usdkrw',
    'fx_jpy100',
  ];

  var MARKET_EVENTS = [
    { date: '2026-12-08', title: '세종 엘 수자인 1순위', cat: 'map' },
    { date: '2026-12-09', title: '계양 무순위·용인 1순위', cat: 'map' },
    { date: '2026-12-10', title: '미 11월 CPI 물가 발표', cat: 'us' },
    { date: '2026-12-18', title: '미 FOMC 기준금리 결정', cat: 'macro' },
  ];

  /** HTML 특수문자 이스케이프 */
  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** 천단위 콤마 숫자 포맷 */
  function fmtNum(n, digits) {
    var num = Number(n);
    if (!isFinite(num)) return '0';
    var d = typeof digits === 'number' ? digits : 0;
    return num.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  /** 안전한 localStorage JSON 읽기 */
  function readLS(key, fallback) {
    try {
      if (typeof localStorage === 'undefined') return fallback;
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  /** 안전한 localStorage JSON 쓰기 */
  function writeLS(key, val) {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  /** macro_pulse.json 비동기 1회 로드 */
  function loadMacro(url) {
    if (cachedMacro) return Promise.resolve(cachedMacro);
    if (inflightMacro) return inflightMacro;

    var target = url || DEFAULT_MACRO_URL;
    inflightMacro = fetch(target, { cache: 'default' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (json) {
        cachedMacro = json || {};
        return cachedMacro;
      })
      .catch(function () {
        inflightMacro = null;
        return {};
      });

    return inflightMacro;
  }

  /** 테스트·프리로드용 거시 데이터 주입 */
  function setMacroData(data) {
    if (data && typeof data === 'object') {
      cachedMacro = data;
    }
  }

  /** localStorage에 저장된 찜한 부동산 단지 읽기 (다중 키 호환) */
  function readSavedRealEstateFavs() {
    var keys = ['valus_fav_items_v1', 'valus_favs_v1', 'valus_compare_items_v1'];
    var out = [];
    var seen = {};
    for (var i = 0; i < keys.length; i++) {
      var arr = readLS(keys[i], []);
      if (!Array.isArray(arr)) continue;
      for (var j = 0; j < arr.length; j++) {
        var it = arr[j];
        if (!it) continue;
        var name = typeof it === 'string' ? it : (it.name || it.title || it.short_name || '');
        if (!name || seen[name]) continue;
        seen[name] = true;
        var priceUk = typeof it === 'object' ? (it.price_uk || it.benchmark_uk || it.sale_uk || null) : null;
        var region = typeof it === 'object' ? (it.region || it.sub || '내 관심 단지') : '내 관심 단지';
        out.push({
          id: 'fav_' + name,
          cat: 're',
          badge: '찜단지',
          badgeCls: 'vwh-cat-re',
          name: name,
          sub: region,
          priceText: priceUk ? (Number(priceUk).toFixed(1) + '억') : '지도 보기',
          deltaText: '관심',
          deltaDir: 'flat',
          jumpCat: 'map',
          isUserFav: true,
        });
      }
    }
    return out;
  }

  /** macro_pulse.json 스냅샷과 결합된 전체 선택 가능 워치리스트 카탈로그 생성 */
  function buildCatalog(macro) {
    var snap = (macro && macro.snapshots) ? macro.snapshots : {};
    var usdKrw = Number(snap.usd_krw) || 1317.6;
    var jpy100 = Number(snap.jpy100_krw) || 819.8;
    var btcKrw = Number(snap.btc_krw) || 62412655;
    var btcChg = Number(snap.btc_change_24h);
    if (!isFinite(btcChg)) btcChg = 0;
    var us10y = Number(snap.us_10y) || 5.08;
    var m2Tril = Number(snap.us_m2_trillion) || 23.53;
    var m2Yoy = Number(snap.us_m2_yoy_pct) || 5.89;

    return [
      {
        id: 're_banpo', cat: 're', badge: '부동산', badgeCls: 'vwh-cat-re',
        name: '서초·반포 대장 기준', sub: '래미안 원베일리 · 84㎡',
        priceText: '38.5억', deltaText: '+9.1% (1Y)', deltaDir: 'up', jumpCat: 'map',
      },
      {
        id: 're_jamsil', cat: 're', badge: '부동산', badgeCls: 'vwh-cat-re',
        name: '송파·잠실 대장 기준', sub: '잠실 엘스 · 84㎡',
        priceText: '27.4억', deltaText: '+7.7% (1Y)', deltaDir: 'up', jumpCat: 'map',
      },
      {
        id: 're_bundang', cat: 're', badge: '부동산', badgeCls: 'vwh-cat-re',
        name: '분당·판교 선도권', sub: '판교 푸르지오그랑블 · 84㎡',
        priceText: '20.5억', deltaText: '+7.5% (1Y)', deltaDir: 'up', jumpCat: 'map',
      },
      {
        id: 'kr_kospi', cat: 'kr', badge: '국내', badgeCls: 'vwh-cat-kr',
        name: '코스피(KOSPI) 참고', sub: '국내 대형주 기준 지수',
        priceText: '2,480pt', deltaText: '+0.6%', deltaDir: 'up', jumpCat: 'kr',
      },
      {
        id: 'kr_samsung', cat: 'kr', badge: '국내', badgeCls: 'vwh-cat-kr',
        name: '삼성전자 (참고 지표)', sub: '국내 시총 1위 · 반도체',
        priceText: '58,400원', deltaText: '-0.8%', deltaDir: 'down', jumpCat: 'kr',
      },
      {
        id: 'kr_div', cat: 'kr', badge: '국내', badgeCls: 'vwh-cat-kr',
        name: '국내 고배당 ETF 구간', sub: 'ISA 절세 배당 트랙 참고',
        priceText: '연 4.8%', deltaText: '배당수익률', deltaDir: 'flat', jumpCat: 'kr',
      },
      {
        id: 'us_sp500', cat: 'us', badge: '미국', badgeCls: 'vwh-cat-us',
        name: 'S&P 500 지수 참고', sub: '미 대형 500종목 · 달러 자산',
        priceText: '6,040pt', deltaText: '+0.4%', deltaDir: 'up', jumpCat: 'us',
      },
      {
        id: 'us_nasdaq', cat: 'us', badge: '미국', badgeCls: 'vwh-cat-us',
        name: '나스닥 100 참고', sub: '미 빅테크·성장주 중심',
        priceText: '21,320pt', deltaText: '+0.9%', deltaDir: 'up', jumpCat: 'us',
      },
      {
        id: 'us_nvda', cat: 'us', badge: '미국', badgeCls: 'vwh-cat-us',
        name: 'NVDA (참고 지표)', sub: 'AI 인프라 대표주',
        priceText: '$142.5', deltaText: '+1.6%', deltaDir: 'up', jumpCat: 'us',
      },
      {
        id: 'btc_krw', cat: 'btc', badge: 'BTC', badgeCls: 'vwh-cat-btc',
        name: '비트코인 (KRW)', sub: 'CoinGecko 공개 · 공포탐욕 ' + (snap.btc_fng != null ? snap.btc_fng : 6),
        priceText: fmtNum(Math.round(btcKrw / 10000)) + '만',
        deltaText: (btcChg > 0 ? '+' : '') + btcChg.toFixed(1) + '%',
        deltaDir: btcChg > 0 ? 'up' : (btcChg < 0 ? 'down' : 'flat'),
        jumpCat: 'btc',
      },
      {
        id: 'fx_usdkrw', cat: 'fx', badge: '환율', badgeCls: 'vwh-cat-fx',
        name: '미국 달러 USD/KRW', sub: snap.fx_source || '공개 환율 기준',
        priceText: fmtNum(usdKrw, 1) + '원',
        deltaText: usdKrw >= 1380 ? '고환율 구간' : '중립 구간',
        deltaDir: usdKrw >= 1380 ? 'up' : 'flat',
        jumpCat: 'fx',
      },
      {
        id: 'fx_jpy100', cat: 'fx', badge: '환율', badgeCls: 'vwh-cat-fx',
        name: '일본 엔화 JPY 100', sub: '100엔당 원화 기준',
        priceText: fmtNum(jpy100, 1) + '원',
        deltaText: jpy100 <= 900 ? '저평가 구간' : '중립 구간',
        deltaDir: jpy100 <= 900 ? 'down' : 'flat',
        jumpCat: 'fx',
      },
      {
        id: 'macro_us10y', cat: 'fx', badge: '금리', badgeCls: 'vwh-cat-fx',
        name: '미국 10년물 국채금리', sub: 'FRED 공식 · M2 $' + m2Tril.toFixed(1) + 'T (+' + m2Yoy.toFixed(1) + '%)',
        priceText: us10y.toFixed(2) + '%',
        deltaText: us10y >= 4.5 ? '고금리 경계' : '안정 구간',
        deltaDir: us10y >= 4.5 ? 'up' : 'down',
        jumpCat: 'macro',
      },
    ];
  }

  /** 5대 자산 통합 월 현금흐름 산출 (원리금균등 30년 기준 vs 배당/예금 참고 수익률) */
  function computeCashflow(input) {
    var cfg = input || {};
    var loanUk = Math.max(0, Number(cfg.loanUk) || 0);
    var loanRate = Math.max(0.1, Number(cfg.loanRate) || 4.2);
    var equityUk = Math.max(0, Number(cfg.equityUk) || 0);
    var cashUk = Math.max(0, Number(cfg.cashUk) || 0);

    // 30년(360개월) 원리금균등 월 상환액(만원)
    var principalMan = loanUk * 10000;
    var r = (loanRate / 100) / 12;
    var n = 360;
    var monthlyLoanMan = 0;
    if (principalMan > 0) {
      var pow = Math.pow(1 + r, n);
      monthlyLoanMan = (principalMan * r * pow) / (pow - 1);
    }

    // 참고 세후 월 현금유입 추정(배당·ETF 연 3.8% · 예금 연 2.8% 세후 기준, 단순 산술 참고)
    var monthlyEquityMan = (equityUk * 10000 * 0.038) / 12;
    var monthlyCashMan = (cashUk * 10000 * 0.028) / 12;
    var totalInMan = monthlyEquityMan + monthlyCashMan;
    var netMan = totalInMan - monthlyLoanMan;

    return {
      monthlyInMan: Math.round(totalInMan),
      monthlyOutMan: Math.round(monthlyLoanMan),
      monthlyNetMan: Math.round(netMan),
      inRatio: (totalInMan + monthlyLoanMan) > 0 ? totalInMan / (totalInMan + monthlyLoanMan) : 0.5,
    };
  }

  /** 초기 현금흐름 설정 로드 (사용자 프로필 자동 연동) */
  function loadInitialCashflow() {
    var saved = readLS(LS_CASHFLOW, null);
    if (saved && typeof saved === 'object') return saved;

    var prof = readLS('valus_user_finance_profile_v1', null);
    var defaultCashUk = (prof && prof.cashMan) ? Math.max(0.2, Number(prof.cashMan) / 10000) : 1.0;
    return {
      loanUk: 3.0,
      loanRate: 4.3,
      equityUk: 1.5,
      cashUk: Number(defaultCashUk.toFixed(1)),
    };
  }

  /** D-Day 계산 (KST 기준) */
  function calcDday(dateStr) {
    try {
      var now = new Date();
      var target = new Date(dateStr + 'T00:00:00+09:00');
      var diff = Math.ceil((target.getTime() - now.getTime()) / 86400000);
      if (diff <= 0) return 'D-Day';
      return 'D-' + diff;
    } catch (e) {
      return '예정';
    }
  }

  /** 워치리스트 허브 마운트 */
  function mount(containerEl, opts) {
    if (!containerEl) return Promise.resolve(null);
    var options = opts || {};
    var savedIds = readLS(LS_WATCHLIST, null);
    var state = {
      filter: 'all',
      pickerOpen: false,
      cfEditOpen: false,
      ids: Array.isArray(savedIds) ? savedIds : DEFAULT_IDS.slice(),
      cf: loadInitialCashflow(),
    };
    var macroRef = {};

    function getAllItems() {
      var catalog = buildCatalog(macroRef);
      var favs = readSavedRealEstateFavs();
      var byId = {};
      for (var i = 0; i < catalog.length; i++) byId[catalog[i].id] = catalog[i];

      var selected = [];
      for (var f = 0; f < favs.length; f++) selected.push(favs[f]);
      for (var k = 0; k < state.ids.length; k++) {
        if (byId[state.ids[k]]) selected.push(byId[state.ids[k]]);
      }
      return { catalog: catalog, selected: selected };
    }

    function render() {
      var pack = getAllItems();
      var catalog = pack.catalog;
      var selected = pack.selected;

      var filtered = selected.filter(function (item) {
        if (state.filter === 'all') return true;
        if (state.filter === 'fx_btc') return item.cat === 'btc' || item.cat === 'fx';
        return item.cat === state.filter;
      });

      var tabs = [
        { id: 'all', label: '전체 (' + selected.length + ')' },
        { id: 're', label: '부동산' },
        { id: 'kr', label: '국내주식' },
        { id: 'us', label: '미국주식' },
        { id: 'fx_btc', label: '코인·환율' },
      ];

      var tabsHtml = tabs.map(function (t) {
        var cls = t.id === state.filter ? 'vwh-tab-btn is-active' : 'vwh-tab-btn';
        return '<button type="button" class="' + cls + '" data-vwh-filter="' + esc(t.id) + '" aria-pressed="' + (t.id === state.filter ? 'true' : 'false') + '">' + esc(t.label) + '</button>';
      }).join('');

      var pickerHtml = '';
      if (state.pickerOpen) {
        var chips = catalog.map(function (c) {
          var added = state.ids.indexOf(c.id) !== -1;
          var cls = added ? 'vwh-pick-chip is-added' : 'vwh-pick-chip';
          return '<button type="button" class="' + cls + '" data-vwh-toggle-id="' + esc(c.id) + '">' + (added ? '✓ ' : '+ ') + esc(c.name) + '</button>';
        }).join('');
        pickerHtml =
          '<div class="vwh-picker">' +
            '<p class="vwh-picker-title">관심 지표 원클릭 추가·해제 (브라우저 자동 저장)</p>' +
            '<div class="vwh-picker-grid">' + chips + '</div>' +
          '</div>';
      }

      var rowsHtml = '';
      if (!filtered.length) {
        rowsHtml = '<div class="vwh-empty">선택한 카테고리에 등록된 관심 자산이 없습니다. 상단 "+ 자산 추가"로 담아 보세요.</div>';
      } else {
        rowsHtml = filtered.map(function (it) {
          var deltaCls = it.deltaDir === 'up' ? 'vwh-delta-up' : (it.deltaDir === 'down' ? 'vwh-delta-down' : 'vwh-delta-flat');
          var delBtn = it.isUserFav
            ? '<span class="vwh-del-btn" aria-hidden="true" title="지도에서 찜 해제 가능">★</span>'
            : '<button type="button" class="vwh-del-btn" data-vwh-remove="' + esc(it.id) + '" aria-label="' + esc(it.name + ' 워치리스트에서 제거') + '">×</button>';
          return (
            '<div class="vwh-row" data-vwh-item="' + esc(it.id) + '">' +
              '<span class="vwh-cat-badge ' + esc(it.badgeCls) + '">' + esc(it.badge) + '</span>' +
              '<button type="button" class="vwh-row-main" data-vwh-jump="' + esc(it.id) + '" data-vwh-cat="' + esc(it.jumpCat) + '">' +
                '<span class="vwh-name">' + esc(it.name) + '</span>' +
                '<span class="vwh-meta">' + esc(it.sub) + '</span>' +
              '</button>' +
              '<div class="vwh-price-col">' +
                '<span class="vwh-price">' + esc(it.priceText) + '</span>' +
                '<span class="vwh-delta ' + deltaCls + '">' + esc(it.deltaText) + '</span>' +
              '</div>' +
              delBtn +
            '</div>'
          );
        }).join('');
      }

      var cfRes = computeCashflow(state.cf);
      var inBarW = Math.max(8, Math.min(272, Math.round(cfRes.inRatio * 280)));
      var netCls = cfRes.monthlyNetMan >= 0 ? 'is-pos' : 'is-neg';
      var netSign = cfRes.monthlyNetMan > 0 ? '+' : '';

      var cfEditorHtml = '';
      if (state.cfEditOpen) {
        cfEditorHtml =
          '<div class="vwh-cf-editor">' +
            '<div class="vwh-field"><label for="vwh-loan-uk">주담대 잔액 (억원)</label><input id="vwh-loan-uk" type="number" step="0.5" min="0" max="50" data-vwh-cf="loanUk" value="' + esc(state.cf.loanUk) + '" /></div>' +
            '<div class="vwh-field"><label for="vwh-loan-rate">대출 금리 (연 %)</label><input id="vwh-loan-rate" type="number" step="0.1" min="0.5" max="15" data-vwh-cf="loanRate" value="' + esc(state.cf.loanRate) + '" /></div>' +
            '<div class="vwh-field"><label for="vwh-eq-uk">배당·주식 자산 (억원)</label><input id="vwh-eq-uk" type="number" step="0.5" min="0" max="100" data-vwh-cf="equityUk" value="' + esc(state.cf.equityUk) + '" /></div>' +
            '<div class="vwh-field"><label for="vwh-cash-uk">예금·현금성 (억원)</label><input id="vwh-cash-uk" type="number" step="0.5" min="0" max="100" data-vwh-cf="cashUk" value="' + esc(state.cf.cashUk) + '" /></div>' +
          '</div>';
      }

      var ddayHtml = MARKET_EVENTS.map(function (ev) {
        return (
          '<button type="button" class="vwh-dday-btn" data-vwh-event-cat="' + esc(ev.cat) + '" data-vwh-event-title="' + esc(ev.title) + '">' +
            '<span class="vwh-dday-top">' +
              '<span class="vwh-dday-tag">' + esc(calcDday(ev.date)) + '</span>' +
              '<span class="vwh-dday-date">' + esc(ev.date.slice(5)) + '</span>' +
            '</span>' +
            '<span class="vwh-dday-label">' + esc(ev.title) + '</span>' +
          '</button>'
        );
      }).join('');

      containerEl.innerHTML =
        '<section class="vwh-shell" aria-label="통합 관심자산 워치리스트 및 5대 자산 월 현금흐름 허브">' +
          '<div class="vwh-head">' +
            '<div class="vwh-title-box">' +
              '<h3 class="vwh-title">내 통합 관심자산 · 현금흐름 허브</h3>' +
              '<p class="vwh-sub">부동산·한미 주식·코인·환율 한 화면 추적 (100% 브라우저 로컬 저장)</p>' +
            '</div>' +
            '<div class="vwh-head-actions">' +
              '<button type="button" class="vwh-action-pill' + (state.pickerOpen ? ' is-primary' : '') + '" data-vwh-open-picker>' +
                (state.pickerOpen ? '완료' : '+ 자산 추가') +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="vwh-tabs" role="group" aria-label="관심자산 분류 필터">' + tabsHtml + '</div>' +
          pickerHtml +
          '<div class="vwh-list">' + rowsHtml + '</div>' +
          '<div class="vwh-cashflow" aria-label="5대 자산 월 현금흐름 간이 요약">' +
            '<div class="vwh-cf-head">' +
              '<h4 class="vwh-cf-title">내 5대 자산 월 현금흐름 요약</h4>' +
              '<button type="button" class="vwh-cf-toggle" data-vwh-cf-toggle>' + (state.cfEditOpen ? '접기' : '금액 조정') + '</button>' +
            '</div>' +
            '<div class="vwh-cf-grid">' +
              '<div class="vwh-cf-cell"><span class="vwh-cf-label">월 배당·이자 유입</span><span class="vwh-cf-val is-in">+' + esc(fmtNum(cfRes.monthlyInMan)) + '만</span></div>' +
              '<div class="vwh-cf-cell"><span class="vwh-cf-label">월 주담대 상환</span><span class="vwh-cf-val is-out">-' + esc(fmtNum(cfRes.monthlyOutMan)) + '만</span></div>' +
              '<div class="vwh-cf-cell"><span class="vwh-cf-label">월 순현금흐름</span><span class="vwh-cf-val ' + netCls + '">' + esc(netSign + fmtNum(cfRes.monthlyNetMan)) + '만</span></div>' +
            '</div>' +
            '<svg class="vwh-cf-bar" viewBox="0 0 280 8" role="img" aria-label="월 유입 대비 월 상환 비율 막대">' +
              '<rect x="0" y="0" width="280" height="8" rx="4" fill="#ffeeef" />' +
              '<rect x="0" y="0" width="' + inBarW + '" height="8" rx="4" fill="#03c75a" />' +
            '</svg>' +
            cfEditorHtml +
          '</div>' +
          '<div class="vwh-dday-sec">' +
            '<h4 class="vwh-dday-head">다가오는 청약 · 거시 경제 캘린더</h4>' +
            '<div class="vwh-dday-grid">' + ddayHtml + '</div>' +
          '</div>' +
          '<div class="vwh-footer">모든 관심 목록과 현금흐름 수치는 사용자 기기 브라우저에만 저장되며 서버로 전송되지 않습니다. 공개 통계 기반 참고 계산이며 투자·매수 권유가 아닙니다.</div>' +
        '</section>';
    }

    function onClick(ev) {
      var t = ev.target;
      if (!t || !t.closest) return;

      if (t.closest('[data-vwh-open-picker]')) {
        state.pickerOpen = !state.pickerOpen;
        render();
        return;
      }

      if (t.closest('[data-vwh-cf-toggle]')) {
        state.cfEditOpen = !state.cfEditOpen;
        render();
        return;
      }

      var fltBtn = t.closest('[data-vwh-filter]');
      if (fltBtn) {
        state.filter = fltBtn.getAttribute('data-vwh-filter') || 'all';
        render();
        return;
      }

      var togBtn = t.closest('[data-vwh-toggle-id]');
      if (togBtn) {
        var tid = togBtn.getAttribute('data-vwh-toggle-id');
        var idx = state.ids.indexOf(tid);
        if (idx === -1) state.ids.push(tid);
        else state.ids.splice(idx, 1);
        writeLS(LS_WATCHLIST, state.ids);
        render();
        return;
      }

      var remBtn = t.closest('[data-vwh-remove]');
      if (remBtn) {
        var rid = remBtn.getAttribute('data-vwh-remove');
        state.ids = state.ids.filter(function (x) { return x !== rid; });
        writeLS(LS_WATCHLIST, state.ids);
        render();
        return;
      }

      var jumpBtn = t.closest('[data-vwh-jump]');
      if (jumpBtn) {
        var jid = jumpBtn.getAttribute('data-vwh-jump');
        var jcat = jumpBtn.getAttribute('data-vwh-cat') || 'home';
        var item = getAllItems().selected.find(function (x) { return x.id === jid; });
        if (typeof options.onJump === 'function') {
          options.onJump({ cat: jcat, id: jid, name: item ? item.name : jid, kind: item ? item.cat : jcat });
        }
        return;
      }

      var evBtn = t.closest('[data-vwh-event-cat]');
      if (evBtn && typeof options.onJump === 'function') {
        options.onJump({
          cat: evBtn.getAttribute('data-vwh-event-cat') || 'macro',
          id: 'event',
          name: evBtn.getAttribute('data-vwh-event-title') || '',
          kind: 'calendar',
        });
      }
    }

    function onInput(ev) {
      var t = ev.target;
      if (!t || !t.getAttribute) return;
      var key = t.getAttribute('data-vwh-cf');
      if (!key) return;
      var val = parseFloat(t.value);
      if (!isFinite(val) || val < 0) return;
      state.cf[key] = val;
      writeLS(LS_CASHFLOW, state.cf);

      // 포커스 유지하며 현금흐름 KPI와 막대만 즉시 갱신
      var cfRes = computeCashflow(state.cf);
      var inEl = containerEl.querySelector('.vwh-cf-val.is-in');
      var outEl = containerEl.querySelector('.vwh-cf-val.is-out');
      var netEl = containerEl.querySelector('.vwh-cf-val.is-pos, .vwh-cf-val.is-neg');
      var barRects = containerEl.querySelectorAll('.vwh-cf-bar rect');
      if (inEl) inEl.textContent = '+' + fmtNum(cfRes.monthlyInMan) + '만';
      if (outEl) outEl.textContent = '-' + fmtNum(cfRes.monthlyOutMan) + '만';
      if (netEl) {
        netEl.className = 'vwh-cf-val ' + (cfRes.monthlyNetMan >= 0 ? 'is-pos' : 'is-neg');
        netEl.textContent = (cfRes.monthlyNetMan > 0 ? '+' : '') + fmtNum(cfRes.monthlyNetMan) + '만';
      }
      if (barRects && barRects.length >= 2) {
        barRects[1].setAttribute('width', String(Math.max(8, Math.min(272, Math.round(cfRes.inRatio * 280)))));
      }
    }

    containerEl.removeEventListener('click', containerEl.__vwhClick);
    containerEl.removeEventListener('input', containerEl.__vwhInput);
    containerEl.__vwhClick = onClick;
    containerEl.__vwhInput = onInput;
    containerEl.addEventListener('click', onClick);
    containerEl.addEventListener('input', onInput);

    return loadMacro(options.macroUrl).then(function (data) {
      macroRef = data || {};
      render();
      return {
        refresh: render,
        getWatchlist: function () { return getAllItems().selected; },
        destroy: function () {
          containerEl.removeEventListener('click', onClick);
          containerEl.removeEventListener('input', onInput);
          containerEl.innerHTML = '';
        },
      };
    });
  }

  global.ValusWatchlistHub = {
    version: '38.0',
    loadMacro: loadMacro,
    setMacroData: setMacroData,
    computeCashflow: computeCashflow,
    mount: mount,
  };
})(typeof window !== 'undefined' ? window : globalThis);
