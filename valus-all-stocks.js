/**
 * VALUS LAB v164.0 — 국내·미국 16,537 전종목 초고속 탐색기 (valus-all-stocks.js)
 * - 100% 공식 공개 거래소·Open-API 마스터(stocks_all/*.json) 기반 · 0원 · 클라이언트 즉시 필터링
 * - 어느 종목이든 클릭 즉시 ValusStockSimulator에 세팅해 예상 수익·평가금액 시뮬레이션 연동
 * - 법무 준수: 특정 종목 매수·매도 권유 및 수익 보장 표현 0%
 */
(function () {
  'use strict';

  if (window.ValusAllStocks) return;

  var CHO_LIST = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  function toChoseong(str) {
    if (!str) return '';
    if (window.valusHangul && typeof window.valusHangul.getChoseong === 'function') {
      try { return window.valusHangul.getChoseong(str); } catch (e) {}
    }
    var out = '';
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i) - 0xAC00;
      if (code >= 0 && code <= 11171) {
        out += CHO_LIST[Math.floor(code / 588)];
      } else {
        out += str[i];
      }
    }
    return out;
  }

  var WATCH_KEY = 'valus_saved_stocks_v1';
  var RECENT_KEY = 'valus_recent_stocks_v1';
  var PORTFOLIO_KEY = 'valus_networth_portfolio_v1';

  var THEMES = [
    { key: 'all', label: '전체 보기' },
    { key: 'ai_semi', label: '🔥 반도체·AI', rx: /삼성전자|하이닉스|한미반도체|리노공업|이수페타시스|nvda|엔비디아|tsm|asml|avgo|amd|msft|마이크로소프트|arm|pltr|soxx|smh|반도체|ai/i },
    { key: 'dividend', label: '💰 배당·월배당', rx: /배당|schd|jepi|jepq|리얼티|realty|kb금융|신한지주|하나금융|우리금융|kt&g|맥쿼리|커버드콜|인컴|고배당|월배당/i },
    { key: 'us_idx', label: '🇺🇸 S&P·나스닥', rx: /s&p500|s&p 500|나스닥100|나스닥 100|^voo$|^spy$|^ivv$|^qqq$|^qqqm$|^vti$|^vt$/i },
    { key: 'bond_park', label: '🏦 채권·파킹', rx: /국채|채권|cd금리|kofr|머니마켓|파킹|단기채|장기채|^sgov$|^bil$|^tlt$|^ief$|^shy$/i },
    { key: 'bio_ev', label: '⚡ 2차전지·바이오', rx: /에코프로|엘앤에프|에너지솔루션|삼성sdi|포스코퓨처엠|알테오젠|삼성바이오|셀트리온|유한양행|hlb|리가켐|tsla|테슬라|lly|일라이/i },
    { key: 'saved', label: '★ 내 관심 종목' }
  ];

  function readWatchSet() {
    try {
      var raw = localStorage.getItem(WATCH_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function isStarred(code) {
    return readWatchSet().indexOf(code) !== -1;
  }
  function toggleStar(code) {
    var arr = readWatchSet();
    var idx = arr.indexOf(code);
    if (idx >= 0) arr.splice(idx, 1);
    else { arr.unshift(code); if (arr.length > 60) arr = arr.slice(0, 60); }
    try { localStorage.setItem(WATCH_KEY, JSON.stringify(arr)); } catch (e) {}
    return idx < 0;
  }
  function readRecentStocks() {
    try {
      var raw = localStorage.getItem(RECENT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(function (x) { return x && x.code && x.name; }).slice(0, 5) : [];
    } catch (e) { return []; }
  }
  function recordRecentStock(item) {
    if (!item || !item.code || !item.name) return;
    var arr = readRecentStocks().filter(function (x) { return x.code !== item.code; });
    arr.unshift({ code: item.code, name: item.name, isUs: !!item.isUs });
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(arr.slice(0, 5))); } catch (e) {}
  }
  function clearRecentStocks() {
    try { localStorage.removeItem(RECENT_KEY); } catch (e) {}
  }
  function addStockToPortfolio(item) {
    try {
      var raw = localStorage.getItem(PORTFOLIO_KEY);
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) list = [];
      var fx = Number(state.usdKrw || 0) || 1342;
      var unitKrw = item.isUs ? Math.round(item.price * fx) : Math.round(item.price);
      var qty = unitKrw > 0 ? Math.max(1, Math.round(1000000 / unitKrw)) : 1;
      var valMan = Math.max(1, Math.round((qty * unitKrw) / 10000));
      list.unshift({
        id: 'vnp_stk_' + Date.now().toString(36),
        cat: 'stock',
        name: item.name + ' (' + item.code + ')',
        sub: item.mkt + ' · ' + qty.toLocaleString('ko-KR') + '주 (1클릭 연결)',
        asset_key: '',
        qty: qty,
        value_man: valMan,
        cost_man: valMan,
        rate_pct: 0
      });
      localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(list));
      return true;
    } catch (e) { return false; }
  }

  var STRATEGY_PRESETS = [
    { key: 'none', label: '전체 조건', desc: '' },
    { key: 'cashcow', label: '💎 돈 잘 버는 기업 (영업이익률 12%+)', desc: '연매출 500억+ · 영업이익률 12% 이상' },
    { key: 'mega', label: '🏢 시총 1조+ 대형 기업', desc: '국내 시가총액 1조 원 이상' },
    { key: 'up', label: '📈 오늘 상승 흐름', desc: '당일 등락률 0% 초과' },
    { key: 'dip', label: '📉 2% 이상 내린 편', desc: '당일 등락률 -2% 이하' },
    { key: 'active', label: '🔥 거래 활발 상위', desc: '전일 거래량 많은 순 정렬' }
  ];

  var state = {
    meta: null,
    krRows: null,
    usRows: null,
    loadingKr: false,
    loadingUs: false,
    tab: 'all_kr', // all_kr | kospi | kosdaq | kr_etf | kr_reit | us_all | us_stock | us_etf
    theme: 'all',
    preset: 'none', // v110.0 토스증권 /screener 자연어 전략 프리셋
    chgBand: 'all', // v192.0 등락률 4구간 히스토그램 필터 ('all'|'dn2'|'dn0'|'up0'|'up2')
    query: '',
    sort: 'cap', // cap | vol | price | name
    page: 1,
    pageSize: 40,
    selectedItem: null,
    targetPct: 10, // v205.0 목표가 시나리오 (-10 | 10 | 30 | 50)
    targetAmtMan: 1000, // v205.0 가정 투자금(만원: 100 | 500 | 1000)
    compareList: [],
    usdKrw: 1342,
    mountEl: null
  };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function fmtCapEok(eok) {
    var n = Number(eok) || 0;
    if (n <= 0) return '-';
    if (n >= 10000) {
      return (n / 10000).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '조';
    }
    return Math.round(n).toLocaleString('ko-KR') + '억';
  }

  function fmtVol(v) {
    var n = Number(v) || 0;
    if (n <= 0) return '-';
    if (n >= 10000) return (n / 10000).toFixed(1) + '만주';
    return n.toLocaleString('ko-KR') + '주';
  }

  function normalizeKr(r) {
    // [code, name, mkt, grp, price, capEok, vol, salesEok, opEok, chgPct]
    var name = r[1] || '';
    return {
      isUs: false,
      code: r[0],
      name: name,
      enName: '',
      mkt: r[2],
      grp: r[3],
      price: Number(r[4]) || 0,
      capEok: Number(r[5]) || 0,
      vol: Number(r[6]) || 0,
      salesEok: Number(r[7]) || 0,
      opEok: Number(r[8]) || 0,
      chgPct: r[9] != null ? Number(r[9]) : null,
      _q: (r[0] + ' ' + name).toLowerCase(),
      _cho: toChoseong(name)
    };
  }

  function normalizeUs(r) {
    // [sym, koName, enName, exch, isEtf, priceUsd, chgPct]
    var ko = r[1] || r[2] || r[0];
    var en = r[2] || '';
    return {
      isUs: true,
      code: r[0],
      name: ko,
      enName: en,
      mkt: r[4] === 1 ? 'US ETF' : r[3],
      exch: r[3],
      isEtf: r[4] === 1,
      price: Number(r[5]) || 0,
      capEok: 0,
      vol: 0,
      salesEok: 0,
      opEok: 0,
      chgPct: r[6] != null ? Number(r[6]) : null,
      _q: (r[0] + ' ' + ko + ' ' + en).toLowerCase(),
      _cho: toChoseong(ko)
    };
  }

  function ensureMeta() {
    if (state.meta) return Promise.resolve(state.meta);
    return fetch('./stocks_all/index.json?v=840')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d) state.meta = d;
        return state.meta;
      })
      .catch(function () { return null; });
  }

  function ensureKr() {
    if (state.krRows) return Promise.resolve(state.krRows);
    if (state.loadingKr) return Promise.resolve([]);
    state.loadingKr = true;
    return fetch('./stocks_all/kr_all.json?v=840')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        state.loadingKr = false;
        state.krRows = (d && Array.isArray(d.rows)) ? d.rows.map(normalizeKr) : [];
        return state.krRows;
      })
      .catch(function () {
        state.loadingKr = false;
        state.krRows = [];
        return [];
      });
  }

  function ensureUs() {
    if (state.usRows) return Promise.resolve(state.usRows);
    if (state.loadingUs) return Promise.resolve([]);
    state.loadingUs = true;
    if (state.mountEl) renderTableOnly();
    return fetch('./stocks_all/us_all.json?v=840')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        state.loadingUs = false;
        state.usRows = (d && Array.isArray(d.rows)) ? d.rows.map(normalizeUs) : [];
        if (state.mountEl) renderTableOnly();
        return state.usRows;
      })
      .catch(function () {
        state.loadingUs = false;
        state.usRows = [];
        if (state.mountEl) renderTableOnly();
        return [];
      });
  }

  function getFiltered() {
    var tab = state.tab;
    var q = (state.query || '').trim().toLowerCase();
    var isUsTab = (tab === 'us_all' || tab === 'us_stock' || tab === 'us_etf');
    var list = [];

    if (state.theme === 'saved') {
      var savedSet = readWatchSet();
      var allComb = (state.krRows || []).concat(state.usRows || []);
      list = allComb.filter(function (x) { return savedSet.indexOf(x.code) !== -1; });
      if (q) {
        var isCho0 = /^[ㄱ-ㅎ]+$/.test(q);
        list = list.filter(function (x) { return isCho0 ? x._cho.indexOf(q) !== -1 : x._q.indexOf(q) !== -1; });
      }
    } else if (state.theme && state.theme !== 'all') {
      var thObj = THEMES.find(function (t) { return t.key === state.theme; });
      var pool = (tab.indexOf('us_') === 0) ? (state.usRows || []) : (state.krRows || []).concat(state.usRows || []);
      list = thObj && thObj.rx ? pool.filter(function (x) { return thObj.rx.test(x.name) || thObj.rx.test(x.code) || (x.enName && thObj.rx.test(x.enName)); }) : pool;
      if (q) {
        var isCho1 = /^[ㄱ-ㅎ]+$/.test(q);
        list = list.filter(function (x) { return isCho1 ? x._cho.indexOf(q) !== -1 : x._q.indexOf(q) !== -1; });
      }
    } else if (q) {
      // 검색어가 있으면 국내+미국 전체 통합 검색
      var kr = state.krRows || [];
      var us = state.usRows || [];
      var base = isUsTab ? us : (tab === 'all_kr' ? kr.concat(us) : kr);
      if (tab === 'kospi') base = kr.filter(function (x) { return x.mkt === 'KOSPI'; });
      else if (tab === 'kosdaq') base = kr.filter(function (x) { return x.mkt === 'KOSDAQ'; });
      else if (tab === 'kr_etf') base = kr.filter(function (x) { return x.mkt === 'ETF'; });
      else if (tab === 'kr_reit') base = kr.filter(function (x) { return x.mkt === 'REIT' || x.mkt === 'ETN'; });
      else if (tab === 'us_stock') base = us.filter(function (x) { return !x.isEtf; });
      else if (tab === 'us_etf') base = us.filter(function (x) { return x.isEtf; });

      var isChoseongOnly = /^[ㄱ-ㅎ]+$/.test(q);
      list = base.filter(function (x) {
        if (isChoseongOnly) return x._cho.indexOf(q) !== -1;
        return x._q.indexOf(q) !== -1;
      });
    } else {
      if (tab === 'all_kr') list = (state.krRows || []).slice();
      else if (tab === 'kospi') list = (state.krRows || []).filter(function (x) { return x.mkt === 'KOSPI'; });
      else if (tab === 'kosdaq') list = (state.krRows || []).filter(function (x) { return x.mkt === 'KOSDAQ'; });
      else if (tab === 'kr_etf') list = (state.krRows || []).filter(function (x) { return x.mkt === 'ETF'; });
      else if (tab === 'kr_reit') list = (state.krRows || []).filter(function (x) { return x.mkt === 'REIT' || x.mkt === 'ETN'; });
      else if (tab === 'us_all') list = (state.usRows || []).slice();
      else if (tab === 'us_stock') list = (state.usRows || []).filter(function (x) { return !x.isEtf; });
      else if (tab === 'us_etf') list = (state.usRows || []).filter(function (x) { return x.isEtf; });
    }

    if (state.preset && state.preset !== 'none') {
      if (state.preset === 'cashcow') {
        list = list.filter(function (x) { return !x.isUs && x.salesEok >= 500 && x.opEok >= 200 && (x.opEok / x.salesEok) >= 0.12; });
      } else if (state.preset === 'mega') {
        list = list.filter(function (x) { return !x.isUs && x.capEok >= 10000; });
      } else if (state.preset === 'up') {
        list = list.filter(function (x) { return x.chgPct != null && x.chgPct > 0; });
      } else if (state.preset === 'dip') {
        list = list.filter(function (x) { return x.chgPct != null && x.chgPct <= -2; });
      } else if (state.preset === 'active') {
        list = list.filter(function (x) { return x.vol > 0; });
      }
    }

    if (state.chgBand && state.chgBand !== 'all') {
      list = list.filter(function (x) {
        if (state.chgBand === 'cap10t') return !x.isUs && (x.capEok || 0) >= 100000;
        if (state.chgBand === 'cap1t') return !x.isUs && (x.capEok || 0) >= 10000 && (x.capEok || 0) < 100000;
        if (state.chgBand === 'cap100b') return !x.isUs && (x.capEok || 0) >= 1000 && (x.capEok || 0) < 10000;
        if (state.chgBand === 'capSub') return !x.isUs && (x.capEok || 0) > 0 && (x.capEok || 0) < 1000;
        if (state.chgBand === 'us_nas') return x.isUs && !x.isEtf && x.exch === 'NASDAQ';
        if (state.chgBand === 'us_nyse') return x.isUs && !x.isEtf && x.exch === 'NYSE';
        if (state.chgBand === 'us_etf') return x.isUs && !!x.isEtf;
        if (state.chgBand === 'us_oth') return x.isUs && !x.isEtf && x.exch !== 'NASDAQ' && x.exch !== 'NYSE';
        if (x.chgPct == null || !isFinite(x.chgPct)) return false;
        if (state.chgBand === 'dn2') return x.chgPct <= -2;
        if (state.chgBand === 'dn0') return x.chgPct > -2 && x.chgPct < 0;
        if (state.chgBand === 'up0') return x.chgPct >= 0 && x.chgPct < 2;
        if (state.chgBand === 'up2') return x.chgPct >= 2;
        return true;
      });
    }

    if (state.preset === 'active' || state.sort === 'vol') {
      list.sort(function (a, b) { return (b.vol - a.vol) || (b.capEok - a.capEok); });
    } else if (state.preset === 'cashcow') {
      list.sort(function (a, b) { return ((b.opEok / Math.max(1, b.salesEok)) - (a.opEok / Math.max(1, a.salesEok))); });
    } else if (state.preset === 'up' || state.sort === 'chg_desc') {
      list.sort(function (a, b) {
        var av = a.chgPct != null ? a.chgPct : -9999;
        var bv = b.chgPct != null ? b.chgPct : -9999;
        return bv - av;
      });
    } else if (state.preset === 'dip' || state.sort === 'chg_asc') {
      list.sort(function (a, b) {
        var av = a.chgPct != null ? a.chgPct : 9999;
        var bv = b.chgPct != null ? b.chgPct : 9999;
        return av - bv;
      });
    } else if (state.sort === 'price') {
      list.sort(function (a, b) { return b.price - a.price; });
    } else if (state.sort === 'name') {
      list.sort(function (a, b) { return a.name.localeCompare(b.name, 'ko-KR'); });
    } else if (!isUsTab) {
      // 국내 기본은 시가총액 내림차순, 미국은 인기 대표주 우선 순서 유지
      list.sort(function (a, b) { return (b.capEok - a.capEok) || (b.vol - a.vol); });
    }
    return list;
  }

  function badgeClass(item) {
    if (item.isUs) return 'us';
    if (item.mkt === 'KOSDAQ') return 'kosdaq';
    if (item.mkt === 'ETF') return 'etf';
    if (item.mkt === 'REIT' || item.mkt === 'ETN') return 'reit';
    return '';
  }

  function sendToSimulator(item) {
    if (window.ValusStockSimulator && typeof window.ValusStockSimulator.loadCustomStock === 'function') {
      var isEtf = item.mkt === 'ETF' || item.isEtf;
      window.ValusStockSimulator.loadCustomStock({
        name: item.name,
        ticker: item.code,
        market: item.isUs ? 'US' : 'KR',
        price: item.price,
        chgPct: item.chgPct,
        tag: item.mkt,
        divPct: isEtf ? 2.0 : (item.isUs ? 0.8 : 1.8),
        baseCagr: isEtf ? 8.5 : (item.isUs ? 10.0 : 8.0),
        note: (item.isUs ? (item.exch + ' 상장 · ' + (item.enName || item.code)) : (item.mkt + ' 상장 · 시가총액 ' + fmtCapEok(item.capEok)))
      });
    }
  }

  function renderDetailHtml() {
    var it = state.selectedItem;
    if (!it) return '';
    var priceTxt = it.isUs
      ? ('$' + Number(it.price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
      : (Math.round(it.price).toLocaleString('ko-KR') + '원');
    var dartUrl = it.isUs
      ? ('https://finance.yahoo.com/quote/' + encodeURIComponent(it.code))
      : ('https://dart.fss.or.kr/dsab007/main.do?option=corp');
    var krxUrl = it.isUs
      ? ('https://www.google.com/finance/quote/' + encodeURIComponent(it.code) + ':' + encodeURIComponent(it.exch === 'NASDAQ' ? 'NASDAQ' : 'NYSE'))
      : ('https://finance.yahoo.com/quote/' + encodeURIComponent(it.code + (it.mkt === 'KOSDAQ' ? '.KQ' : '.KS')));

    var naverUrl = !it.isUs
      ? ('https://finance.naver.com/item/main.naver?code=' + encodeURIComponent(it.code))
      : '';

    // v119.0: 초보자 10초 쉬운 기업·종목 해석 + 100만 원이면 몇 주 자동 환산
    var fxRate = 1340.7;
    try {
      if (window.ValusLiveFeed && typeof window.ValusLiveFeed.getSnapshot === 'function') {
        var snap = window.ValusLiveFeed.getSnapshot();
        if (snap && snap.fx && Number(snap.fx.usdKrw) > 500) fxRate = Number(snap.fx.usdKrw);
      }
    } catch (e) {}
    var unitKrw = it.isUs ? Math.round(Number(it.price || 0) * fxRate) : Math.round(Number(it.price || 0));
    var shares100Txt = '';
    if (unitKrw > 0) {
      var rawSh = 1000000 / unitKrw;
      var shStr = rawSh >= 10 ? (Math.floor(rawSh).toLocaleString('ko-KR') + '주') : (rawSh.toFixed(1) + '주');
      shares100Txt = '💵 100만 원이면 약 ' + shStr + ' (1주 약 ' + unitKrw.toLocaleString('ko-KR') + '원)';
    }
    var easySummary = '';
    if (it.isUs) {
      easySummary = '미국 ' + esc(it.exch) + ' 상장 ' + (it.isEtf ? 'ETF 상품' : '개별 종목') + '으로, 원화 환산 1주 약 ' + unitKrw.toLocaleString('ko-KR') + '원 수준이에요. 환율 변동도 함께 체크하세요.';
    } else if (it.mkt === 'ETF' || it.mkt === 'REIT' || it.mkt === 'ETN') {
      easySummary = '국내 상장 ' + esc(it.mkt) + ' 종목(시총 ' + esc(fmtCapEok(it.capEok)) + ')이에요. 개별 기업보다 분산 성격이 있어 총보수·배당 주기를 함께 비교해 보세요.';
    } else {
      var tierTxt = it.capEok >= 100000 ? '시총 10조 이상 초대형' : (it.capEok >= 10000 ? '시총 1조 이상 대형' : (it.capEok >= 2000 ? '중견·중형' : '소형'));
      if (it.salesEok > 0) {
        var opm = (it.opEok / it.salesEok) * 100;
        var opmTxt = opm >= 12 ? ('영업이익률 ' + opm.toFixed(1) + '%로 수익성이 탄탄한 편이에요.')
          : (opm > 0 ? ('영업이익률 ' + opm.toFixed(1) + '%의 흑자 흐름이에요.')
            : ('최근 영업이익이 적자(' + opm.toFixed(1) + '%) 구간이라 실적 전환 여부를 꼭 확인하세요.'));
        easySummary = esc(it.mkt) + ' 상장 ' + tierTxt + ' 기업으로, ' + opmTxt;
      } else {
        easySummary = esc(it.mkt) + ' 상장 ' + tierTxt + ' 종목(시총 ' + esc(fmtCapEok(it.capEok)) + ')이에요. 공시와 시뮬레이터로 5~10년 시나리오를 비교해 보세요.';
      }
    }

    var rankPillTxt = '';
    if (!it.isUs && it.capEok > 0 && Array.isArray(state.krRows) && state.krRows.length > 10) {
      var sameMkt = state.krRows.filter(function (x) { return x && x.mkt === it.mkt && (x.capEok || 0) > 0; });
      if (sameMkt.length >= 5) {
        var higher = 0, sumCap = 0;
        for (var ri = 0; ri < sameMkt.length; ri++) {
          var cVal = sameMkt[ri].capEok || 0;
          sumCap += cVal;
          if (cVal > it.capEok) higher++;
        }
        var rankNum = higher + 1;
        var topPct = Math.max(0.1, (rankNum / sameMkt.length) * 100);
        var avgCap = sumCap / sameMkt.length;
        var ratio = avgCap > 0 ? (it.capEok / avgCap) : 1;
        var ratioTxt = ratio >= 2 ? ('평균의 ' + ratio.toFixed(1) + '배') : ('평균 대비 ' + (ratio >= 1 ? '+' : '') + Math.round((ratio - 1) * 100) + '%');
        rankPillTxt = '🏆 ' + it.mkt + ' 시총 ' + rankNum.toLocaleString('ko-KR') + '위 (상위 ' + (topPct < 10 ? topPct.toFixed(1) : Math.round(topPct)) + '% · ' + ratioTxt + ')';
      }
    } else if (it.isUs && it.price > 0 && Array.isArray(state.usRows) && state.usRows.length > 10) {
      var sameUs = state.usRows.filter(function (x) { return x && (!!x.isEtf === !!it.isEtf) && x.exch === it.exch && (x.price || 0) > 0; });
      if (sameUs.length >= 5) {
        var higherU = 0, sumP = 0;
        for (var ui = 0; ui < sameUs.length; ui++) {
          var pVal = sameUs[ui].price || 0;
          sumP += pVal;
          if (pVal > it.price) higherU++;
        }
        var uPct = Math.max(0.1, ((higherU + 1) / sameUs.length) * 100);
        var avgP = sumP / sameUs.length;
        rankPillTxt = '📊 ' + it.exch + ' ' + (it.isEtf ? 'ETF' : '주식') + ' 주가 상위 ' + (uPct < 10 ? uPct.toFixed(1) : Math.round(uPct)) + '% (동시장 평균 $' + avgP.toFixed(0) + ')';
      }
    }

    var extraInsightHtml = '';
    if (it.isUs && Number(it.price) > 0) {
      var fxDn = Math.max(500, fxRate - 50);
      var fxUp = fxRate + 50;
      var pDn = Math.round(Number(it.price) * fxDn);
      var pCur = Math.round(Number(it.price) * fxRate);
      var pUp = Math.round(Number(it.price) * fxUp);
      var fxPct = ((50 / fxRate) * 100).toFixed(1);
      extraInsightHtml =
        '<div class="vas-extra-bar" aria-label="미국주식 환율 ±50원 1주 원화 체감">' +
          '<span class="vas-ex-lbl">💱 환율 ±50원 1주 원화 체감 (±' + fxPct + '%)</span>' +
          '<div class="vas-ex-cells">' +
            '<span class="vas-ex-cell is-cool">환율 ' + Math.round(fxDn).toLocaleString('ko-KR') + '원 <strong>' + pDn.toLocaleString('ko-KR') + '원</strong></span>' +
            '<span class="vas-ex-cell is-mid">현재 ' + Math.round(fxRate).toLocaleString('ko-KR') + '원 <strong>' + pCur.toLocaleString('ko-KR') + '원</strong></span>' +
            '<span class="vas-ex-cell is-warm">환율 ' + Math.round(fxUp).toLocaleString('ko-KR') + '원 <strong>' + pUp.toLocaleString('ko-KR') + '원</strong></span>' +
          '</div>' +
        '</div>';
    } else if (!it.isUs && it.salesEok > 0) {
      var opmVal = (it.opEok / it.salesEok) * 100;
      var opmW = Math.max(4, Math.min(100, Math.round(Math.abs(opmVal) * 2)));
      var opmCls = opmVal >= 15 ? 'is-strong' : (opmVal >= 5 ? 'is-ok' : (opmVal > 0 ? 'is-thin' : 'is-loss'));
      var opmTag = opmVal >= 15 ? '고수익 우량 구간' : (opmVal >= 5 ? '안정 흑자 구간' : (opmVal > 0 ? '저마진 흑자' : '영업 적자 주의'));
      extraInsightHtml =
        '<div class="vas-extra-bar" aria-label="매출 대비 영업이익률 체감 게이지">' +
          '<span class="vas-ex-lbl">📊 매출 100원당 영업이익 체감</span>' +
          '<div class="vas-opm-row">' +
            '<strong class="vas-opm-num ' + opmCls + '">' + (opmVal >= 0 ? '+' : '') + opmVal.toFixed(1) + '%</strong>' +
            '<span class="vas-opm-tag ' + opmCls + '">' + opmTag + '</span>' +
            '<span class="vas-opm-track"><i class="' + opmCls + '" style="width:' + opmW + '%"></i></span>' +
            '<small>매출 ' + esc(fmtCapEok(it.salesEok)) + ' · 영업이익 ' + esc(fmtCapEok(it.opEok)) + '</small>' +
          '</div>' +
        '</div>';
    }

    var targetGapHtml = '';
    if (Number(it.price) > 0) {
      var tPct = Number(state.targetPct) || 10;
      var tAmt = Number(state.targetAmtMan) || 1000;
      var tMult = 1 + (tPct / 100);
      var tUnit = Number(it.price) * tMult;
      var tUnitStr = it.isUs
        ? ('$' + tUnit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' (약 ' + Math.round(tUnit * fxRate).toLocaleString('ko-KR') + '원)')
        : (Math.round(tUnit).toLocaleString('ko-KR') + '원');
      var estValMan = Math.round(tAmt * tMult);
      var diffMan = estValMan - tAmt;
      var diffCls = diffMan >= 0 ? 'is-up' : 'is-dn';
      var pctChips = [-10, 10, 30, 50].map(function (p) {
        return '<button type="button" class="vas-tg-btn' + (tPct === p ? ' is-on' : '') + '" data-vas-tpct="' + p + '">' + (p > 0 ? '+' : '') + p + '%</button>';
      }).join('');
      var amtChips = [100, 500, 1000].map(function (a) {
        var lbl = a >= 1000 ? '1천만' : (a + '만');
        return '<button type="button" class="vas-tg-btn' + (tAmt === a ? ' is-on' : '') + '" data-vas-tamt="' + a + '">' + lbl + '</button>';
      }).join('');
      targetGapHtml =
        '<div class="vas-tg-bar" id="vas-target-gap" aria-label="목표가 시나리오 예상 금액 참고">' +
          '<div class="vas-tg-head">' +
            '<span class="vas-ex-lbl">🎯 목표가 시나리오 예상 금액 참고</span>' +
            '<div class="vas-tg-ctrls">' +
              '<span class="vas-tg-grp">' + pctChips + '</span>' +
              '<span class="vas-tg-grp">' + amtChips + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="vas-tg-res">' +
            '<span>목표 단가 <strong>' + esc(tUnitStr) + '</strong></span>' +
            '<span>' + tAmt.toLocaleString('ko-KR') + '만 가정 시 <strong class="' + diffCls + '">' + estValMan.toLocaleString('ko-KR') + '만 원 (' + (diffMan >= 0 ? '+' : '') + diffMan.toLocaleString('ko-KR') + '만)</strong></span>' +
            '<small>단순 시나리오 수치 참고용 · 수익 보장 아님</small>' +
          '</div>' +
        '</div>';
    }

    var peerHtml = '';
    var peerPool = it.isUs
      ? (state.usRows || []).filter(function (x) { return x && x.code !== it.code && (!!x.isEtf === !!it.isEtf) && x.exch === it.exch && (x.price || 0) > 0; })
      : (state.krRows || []).filter(function (x) { return x && x.code !== it.code && x.mkt === it.mkt && (x.capEok || 0) > 0; });
    if (peerPool.length >= 2) {
      var targetMetric = it.isUs ? (it.price || 0) : (it.capEok || 0);
      var peers = peerPool.slice().sort(function (a, b) {
        var am = it.isUs ? (a.price || 0) : (a.capEok || 0);
        var bm = it.isUs ? (b.price || 0) : (b.capEok || 0);
        return Math.abs(am - targetMetric) - Math.abs(bm - targetMetric);
      }).slice(0, 3);
      peerHtml =
        '<div class="vas-peer-strip" id="vas-peer-strip" aria-label="비슷한 규모 동시장 종목 바로 비교">' +
          '<span class="vas-ex-lbl">⚡ 비슷한 규모 동시장 종목 바로 비교</span>' +
          '<div class="vas-peer-chips">' +
            peers.map(function (p) {
              var pMeta = it.isUs ? ('$' + Number(p.price).toFixed(1)) : fmtCapEok(p.capEok);
              return '<span class="vas-peer-item">' +
                '<button type="button" class="vas-peer-go" data-vas-peer-go="' + esc(p.code) + '">' + esc(p.name.slice(0, 12)) + ' <small>' + esc(pMeta) + '</small></button>' +
                '<button type="button" class="vas-peer-cmp" data-vas-peer-cmp="' + esc(p.code) + '" title="현재 종목과 1:1 바로 비교">⚖️ 비교</button>' +
              '</span>';
            }).join('') +
          '</div>' +
        '</div>';
    }

    return '<div class="vas-detail-box" id="vas-detail-box">' +
      '<div class="vas-detail-top">' +
        '<div>' +
          '<span class="vas-mkt-badge ' + badgeClass(it) + '">' + esc(it.mkt) + '</span> ' +
          '<span class="vas-detail-title">' + esc(it.name) + ' (' + esc(it.code) + ')</span>' +
          (it.enName ? '<div style="font-size:0.74rem;color:#6b7684;margin-top:2px;">' + esc(it.enName) + '</div>' : '') +
        '</div>' +
        '<div class="vas-acts">' +
          '<button type="button" class="vas-btn-sim" id="vas-detail-sim">예상수익 시뮬레이터 →</button>' +
          '<button type="button" class="vas-btn-info' + (isInCompare(it.code) ? ' is-cmp-on' : '') + '" id="vas-detail-cmp">' + (isInCompare(it.code) ? '⚖️ 비교 담김' : '⚖️ 비교') + '</button>' +
          '<button type="button" class="vas-btn-port" id="vas-detail-port">💼 순자산 담기</button>' +
          '<button type="button" class="vas-btn-info" id="vas-detail-share">🔗 링크</button>' +
          '<button type="button" class="vas-btn-info" id="vas-detail-copy">📋 3줄 복사</button>' +
          '<button type="button" class="vas-btn-info" id="vas-detail-close">닫기</button>' +
        '</div>' +
      '</div>' +
      '<div class="vas-easy-banner">' +
        '<span class="vas-easy-txt">✨ <strong>10초 쉬운 해석:</strong> ' + easySummary + '</span>' +
        (rankPillTxt ? '<span class="vas-shares-pill" style="background:#eef4ff;border-color:#bfdbfe;color:#1d4ed8;">' + esc(rankPillTxt) + '</span>' : '') +
        (shares100Txt ? '<span class="vas-shares-pill">' + esc(shares100Txt) + '</span>' : '') +
      '</div>' +
      '<div class="vas-detail-grid">' +
        '<div class="vas-detail-kpi"><span>기준가 / 현재가</span><strong>' + esc(priceTxt) + '</strong></div>' +
        '<div class="vas-detail-kpi"><span>' + (it.isUs ? '상장 거래소' : '시가총액') + '</span><strong>' + esc(it.isUs ? it.exch : fmtCapEok(it.capEok)) + '</strong></div>' +
        '<div class="vas-detail-kpi"><span>' + (it.isUs ? '유형' : '전일 거래량') + '</span><strong>' + esc(it.isUs ? (it.isEtf ? '미국 ETF' : '미국 주식') : fmtVol(it.vol)) + '</strong></div>' +
        '<div class="vas-detail-kpi"><span>' + (it.isUs ? '통화' : '연간 매출 / 영업이익') + '</span><strong>' + esc(it.isUs ? 'USD ($)' : (it.salesEok > 0 ? (fmtCapEok(it.salesEok) + ' / ' + fmtCapEok(it.opEok)) : 'ETF·금융')) + '</strong></div>' +
      '</div>' +
      extraInsightHtml +
      targetGapHtml +
      peerHtml +
      '<div class="vas-detail-links">' +
        (naverUrl ? '<a class="vas-ext-link is-naver" href="' + naverUrl + '" target="_blank" rel="noopener noreferrer">🟢 네이버 증권 시세 ↗</a>' : '') +
        '<a class="vas-ext-link" href="' + dartUrl + '" target="_blank" rel="noopener noreferrer">' + (it.isUs ? 'Yahoo Finance 시세 ↗' : '금융감독원 DART 전자공시 ↗') + '</a>' +
        '<a class="vas-ext-link" href="' + krxUrl + '" target="_blank" rel="noopener noreferrer">' + (it.isUs ? 'Google Finance 차트 ↗' : 'Yahoo Finance 글로벌 차트 ↗') + '</a>' +
      '</div>' +
    '</div>';
  }

  function isInCompare(code) {
    return state.compareList.some(function (x) { return x && x.code === code; });
  }

  function toggleCompareStock(item) {
    if (!item || !item.code) return;
    var idx = state.compareList.findIndex(function (x) { return x && x.code === item.code; });
    if (idx >= 0) {
      state.compareList.splice(idx, 1);
    } else {
      if (state.compareList.length >= 2) state.compareList.shift();
      state.compareList.push(item);
    }
  }

  function fmtStockPriceKrw(it) {
    var fx = Number(state.usdKrw || 1342);
    return it.isUs ? Math.round(Number(it.price || 0) * fx) : Math.round(Number(it.price || 0));
  }

  function fmtStockPriceDisplay(it) {
    if (it.isUs) {
      return '$' + Number(it.price || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
        ' (약 ' + fmtStockPriceKrw(it).toLocaleString('ko-KR') + '원)';
    }
    return Math.round(Number(it.price || 0)).toLocaleString('ko-KR') + '원';
  }

  function renderCompareHtml() {
    var list = state.compareList || [];
    if (!list.length) return '';
    if (list.length === 1) {
      var a0 = list[0];
      return '<div class="vas-cmp-dock" id="vas-cmp-dock">' +
        '<div class="vas-cmp-head">' +
          '<strong>⚖️ 1:1 종목 비교 준비 중 — ' + esc(a0.name) + ' (' + esc(a0.code) + ') 선택됨</strong>' +
          '<button type="button" class="vas-btn-info" id="vas-cmp-clear">초기화</button>' +
        '</div>' +
        '<div class="vas-cmp-hint">표에서 비교할 두 번째 종목의 <strong>⚖️ 비교</strong> 버튼을 눌러 주세요. (국내↔미국 교차 비교 가능)</div>' +
      '</div>';
    }
    var a = list[0], b = list[1];
    var pA = fmtStockPriceDisplay(a), pB = fmtStockPriceDisplay(b);
    var uA = fmtStockPriceKrw(a), uB = fmtStockPriceKrw(b);
    var shA = uA > 0 ? (1000000 / uA >= 10 ? Math.floor(1000000 / uA).toLocaleString('ko-KR') + '주' : (1000000 / uA).toFixed(1) + '주') : '-';
    var shB = uB > 0 ? (1000000 / uB >= 10 ? Math.floor(1000000 / uB).toLocaleString('ko-KR') + '주' : (1000000 / uB).toFixed(1) + '주') : '-';
    var chA = a.chgPct != null ? ((a.chgPct >= 0 ? '+' : '') + a.chgPct.toFixed(2) + '%') : '-';
    var chB = b.chgPct != null ? ((b.chgPct >= 0 ? '+' : '') + b.chgPct.toFixed(2) + '%') : '-';
    var chWinA = a.chgPct != null && b.chgPct != null && a.chgPct > b.chgPct;
    var chWinB = a.chgPct != null && b.chgPct != null && b.chgPct > a.chgPct;
    var capA = a.isUs ? (a.exch + ' · ' + (a.isEtf ? 'US ETF' : 'US 주식')) : (a.mkt + ' · ' + fmtCapEok(a.capEok));
    var capB = b.isUs ? (b.exch + ' · ' + (b.isEtf ? 'US ETF' : 'US 주식')) : (b.mkt + ' · ' + fmtCapEok(b.capEok));
    var opmA = (!a.isUs && a.salesEok > 0) ? ((a.opEok / a.salesEok) * 100).toFixed(1) + '%' : (a.isEtf || a.mkt === 'ETF' ? 'ETF 분산' : '-');
    var opmB = (!b.isUs && b.salesEok > 0) ? ((b.opEok / b.salesEok) * 100).toFixed(1) + '%' : (b.isEtf || b.mkt === 'ETF' ? 'ETF 분산' : '-');

    return '<div class="vas-cmp-dock" id="vas-cmp-dock">' +
      '<div class="vas-cmp-head">' +
        '<strong>⚖️ 1:1 종목 비교: ' + esc(a.name) + ' vs ' + esc(b.name) + '</strong>' +
        '<div class="vas-acts">' +
          '<button type="button" class="vas-btn-info" id="vas-cmp-swap">↔ 순서</button>' +
          '<button type="button" class="vas-btn-info" id="vas-cmp-share">🔗 공유</button>' +
          '<button type="button" class="vas-btn-sim" id="vas-cmp-copy">📋 비교 3줄 복사</button>' +
          '<button type="button" class="vas-btn-info" id="vas-cmp-clear">닫기</button>' +
        '</div>' +
      '</div>' +
      '<div class="vas-cmp-grid">' +
        '<div class="vas-cmp-row is-hd"><span>항목</span><span>' + esc(a.name) + ' (' + esc(a.code) + ')</span><span>' + esc(b.name) + ' (' + esc(b.code) + ')</span></div>' +
        '<div class="vas-cmp-row"><span>현재가(환산)</span><strong>' + esc(pA) + '</strong><strong>' + esc(pB) + '</strong></div>' +
        '<div class="vas-cmp-row"><span>당일 등락</span><strong class="' + (chWinA ? 'is-win' : '') + '">' + esc(chA) + '</strong><strong class="' + (chWinB ? 'is-win' : '') + '">' + esc(chB) + '</strong></div>' +
        '<div class="vas-cmp-row"><span>시장 · 시총</span><span>' + esc(capA) + '</span><span>' + esc(capB) + '</span></div>' +
        '<div class="vas-cmp-row"><span>100만 원 매수</span><span>약 ' + esc(shA) + '</span><span>약 ' + esc(shB) + '</span></div>' +
        '<div class="vas-cmp-row"><span>영업이익률/유형</span><span>' + esc(opmA) + '</span><span>' + esc(opmB) + '</span></div>' +
      '</div>' +
    '</div>';
  }

  function renderTableOnly() {
    var root = state.mountEl;
    if (!root) return;
    var tbody = root.querySelector('#vas-tbody');
    var matchEl = root.querySelector('#vas-match-pill');
    var pgInfo = root.querySelector('#vas-pg-info');
    var prevBtn = root.querySelector('#vas-pg-prev');
    var nextBtn = root.querySelector('#vas-pg-next');
    var detailMount = root.querySelector('#vas-detail-mount');
    if (!tbody) return;

    var isUsTab = (state.tab === 'us_all' || state.tab === 'us_stock' || state.tab === 'us_etf');
    if ((isUsTab && state.loadingUs) || (!isUsTab && state.loadingKr)) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:28px;color:#6b7684;font-weight:700;">공식 전종목 마스터 데이터를 불러오는 중입니다...</td></tr>';
      return;
    }

    var filtered = getFiltered();
    var total = filtered.length;
    var totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    var start = (state.page - 1) * state.pageSize;
    var slice = filtered.slice(start, start + state.pageSize);

    if (matchEl) matchEl.textContent = '검색 결과 ' + total.toLocaleString('ko-KR') + '종목';
    var resetBtn = root.querySelector('#vas-reset-btn');
    if (resetBtn) {
      var actCnt = (state.theme !== 'all' ? 1 : 0) + (state.preset !== 'none' ? 1 : 0) + (state.chgBand !== 'all' ? 1 : 0) + (state.query.trim() ? 1 : 0) + (state.sort !== 'cap' ? 1 : 0);
      if (actCnt > 0) {
        resetBtn.hidden = false;
        resetBtn.textContent = '↺ 초기화 (' + actCnt + ')';
      } else {
        resetBtn.hidden = true;
      }
    }
    if (pgInfo) pgInfo.textContent = state.page + ' / ' + totalPages.toLocaleString('ko-KR') + ' 페이지 (총 ' + total.toLocaleString('ko-KR') + '건)';
    if (prevBtn) prevBtn.disabled = state.page <= 1;
    if (nextBtn) nextBtn.disabled = state.page >= totalPages;

    if (!slice.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:28px;color:#6b7684;font-weight:700;">일치하는 종목이 없습니다. 종목명·초성·티커(예: 삼성, 에코프로, 알테오젠, NVDA, VOO)로 검색해보세요.</td></tr>';
    } else {
      tbody.innerHTML = slice.map(function (it, idx) {
        var priceTxt = it.isUs
          ? ('$' + Number(it.price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
          : (Math.round(it.price).toLocaleString('ko-KR') + '원');
        var chgHtml = it.chgPct != null
          ? ('<span class="vas-chg ' + (it.chgPct >= 0 ? 'up' : 'dn') + '">' + (it.chgPct >= 0 ? '+' : '') + it.chgPct.toFixed(2) + '%</span>')
          : '<span class="vas-chg na">기준가</span>';
        var capCol = it.isUs ? esc(it.exch) : esc(fmtCapEok(it.capEok));
        var volCol = it.isUs ? (it.isEtf ? 'ETF' : '주식') : esc(fmtVol(it.vol));
        return '<tr>' +
          '<td>' +
            '<div class="vas-nm-cell">' +
              '<span class="vas-nm-main">' + esc(it.name) + '</span>' +
              '<span class="vas-nm-sub"><span class="vas-mkt-badge ' + badgeClass(it) + '">' + esc(it.mkt) + '</span><span>' + esc(it.code) + '</span>' + (it.enName ? '<span>· ' + esc(it.enName.slice(0, 26)) + '</span>' : '') + '</span>' +
            '</div>' +
          '</td>' +
          '<td class="r"><span class="vas-pr">' + esc(priceTxt) + '</span>' + chgHtml + '</td>' +
          '<td class="r vas-hide-sm" style="font-weight:700;color:#333d4b;">' + capCol + '</td>' +
          '<td class="r vas-hide-sm" style="color:#6b7684;">' + volCol + '</td>' +
          '<td class="r">' +
            '<div class="vas-acts">' +
              '<button type="button" class="vas-star-btn' + (isStarred(it.code) ? ' is-on' : '') + '" data-vas-star="' + esc(it.code) + '" title="관심 종목 저장">' + (isStarred(it.code) ? '★' : '☆') + '</button>' +
              '<button type="button" class="vas-btn-info' + (isInCompare(it.code) ? ' is-cmp-on' : '') + '" data-vas-cmp="' + idx + '" title="1:1 비교 담기">⚖️</button>' +
              '<button type="button" class="vas-btn-sim" data-vas-sim="' + idx + '">예상수익</button>' +
              '<button type="button" class="vas-btn-info" data-vas-info="' + idx + '">상세</button>' +
            '</div>' +
          '</td>' +
        '</tr>';
      }).join('');

      tbody.querySelectorAll('[data-vas-star]').forEach(function (btn) {
        btn.onclick = function () {
          toggleStar(btn.dataset.vasStar);
          var savedChip = root.querySelector('[data-vas-theme="saved"]');
          if (savedChip) savedChip.textContent = '★ 내 관심 종목 (' + readWatchSet().length + ')';
          renderTableOnly();
        };
      });
      tbody.querySelectorAll('[data-vas-cmp]').forEach(function (btn) {
        btn.onclick = function () {
          var item = slice[Number(btn.dataset.vasCmp)];
          if (item) {
            toggleCompareStock(item);
            renderTableOnly();
            var cd = root.querySelector('#vas-cmp-dock');
            if (cd && state.compareList.length === 2) cd.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        };
      });
      tbody.querySelectorAll('[data-vas-sim]').forEach(function (btn) {
        btn.onclick = function () {
          var item = slice[Number(btn.dataset.vasSim)];
          if (item) {
            recordRecentStock(item);
            sendToSimulator(item);
            renderTableOnly();
          }
        };
      });
      tbody.querySelectorAll('[data-vas-info]').forEach(function (btn) {
        btn.onclick = function () {
          var item = slice[Number(btn.dataset.vasInfo)];
          if (item) {
            recordRecentStock(item);
            state.selectedItem = item;
            renderTableOnly();
            var db = root.querySelector('#vas-detail-box');
            if (db) db.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        };
      });
    }

    var pulseEl = root.querySelector('#vas-pulse-bar');
    if (pulseEl) {
      var pool = (state.tab.indexOf('us_') === 0) ? (state.usRows || []) : (state.krRows || []);
      var upCnt = 0, dnCnt = 0, withChg = 0, topGain = null;
      for (var pi = 0; pi < pool.length; pi++) {
        var px = pool[pi];
        if (px && px.chgPct != null && isFinite(px.chgPct)) {
          withChg++;
          if (px.chgPct > 0) upCnt++;
          else if (px.chgPct < 0) dnCnt++;
          if (!topGain || px.chgPct > topGain.chgPct) topGain = px;
        }
      }
      var upPct = withChg ? Math.round((upCnt / withChg) * 100) : 0;
      var cntAll = (state.meta && state.meta.counts && state.meta.counts.grand_total)
        ? Number(state.meta.counts.grand_total).toLocaleString('ko-KR')
        : '16,537';
      var mktLbl = state.tab.indexOf('us_') === 0 ? '미국장' : '국내장';
      pulseEl.innerHTML =
        '<div class="vas-kpi"><span class="vas-kpi-l">전종목 수록</span><strong>' + esc(cntAll) + '종</strong><small>한·미 공식 마스터</small></div>' +
        '<div class="vas-kpi"><span class="vas-kpi-l">' + mktLbl + ' 상승 비율</span><strong class="' + (upPct >= 50 ? 'is-up' : 'is-dn') + '">' + (withChg ? (upPct + '%') : '-') + '</strong><small>상승 ' + upCnt.toLocaleString('ko-KR') + ' · 하락 ' + dnCnt.toLocaleString('ko-KR') + '</small></div>' +
        '<button type="button" class="vas-kpi vas-kpi-btn" id="vas-pulse-top">' +
          '<span class="vas-kpi-l">' + mktLbl + ' 상승 TOP</span>' +
          '<strong class="is-up">' + esc(topGain ? (topGain.name.slice(0, 11) + ' +' + topGain.chgPct.toFixed(1) + '%') : '-') + '</strong>' +
          '<small>' + (topGain ? '클릭 시 상세·비교 바로 열기' : '시세 불러오는 중') + '</small>' +
        '</button>' +
        '<div class="vas-kpi"><span class="vas-kpi-l">적용 환율 (USD/KRW)</span><strong>' + Math.round(state.usdKrw || 1335).toLocaleString('ko-KR') + '원</strong><small>미국주 원화 환산 기준</small></div>';
      var topBtn = pulseEl.querySelector('#vas-pulse-top');
      if (topBtn && topGain) {
        topBtn.onclick = function () {
          recordRecentStock(topGain);
          state.selectedItem = topGain;
          renderTableOnly();
          var db = root.querySelector('#vas-detail-box');
          if (db) db.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        };
      }
    }

    var hmEl = root.querySelector('#vas-theme-heatmap');
    if (hmEl) {
      var hmPool = (state.krRows || []).concat(state.usRows || []);
      var hmThemes = THEMES.filter(function (th) { return th.rx; });
      if (hmPool.length) {
        hmEl.innerHTML = hmThemes.map(function (th) {
          var matched = [];
          var sumChg = 0, chgCnt = 0, upC = 0, leader = null;
          for (var hi = 0; hi < hmPool.length; hi++) {
            var r = hmPool[hi];
            if (th.rx.test(r.name) || th.rx.test(r.code) || (r.enName && th.rx.test(r.enName))) {
              matched.push(r);
              if (r.chgPct != null && isFinite(r.chgPct)) {
                sumChg += r.chgPct;
                chgCnt++;
                if (r.chgPct > 0) upC++;
              }
              if (!leader || (r.capEok || 0) > (leader.capEok || 0)) leader = r;
            }
          }
          var avg = chgCnt ? (sumChg / chgCnt) : 0;
          var cls = avg >= 1.2 ? 'is-hot' : (avg > 0 ? 'is-up' : (avg <= -1.2 ? 'is-cold' : (avg < 0 ? 'is-dn' : 'is-flat')));
          var isOn = state.theme === th.key;
          var avgTxt = chgCnt ? ((avg >= 0 ? '+' : '') + avg.toFixed(2) + '%') : '-';
          return '<button type="button" class="vas-hm-tile ' + cls + (isOn ? ' is-on' : '') + '" data-vas-hm="' + esc(th.key) + '">' +
            '<span class="vas-hm-top"><span>' + esc(th.label) + '</span><strong>' + esc(avgTxt) + '</strong></span>' +
            '<span class="vas-hm-sub">' + esc(leader ? leader.name.slice(0, 10) : '-') + ' · ' + matched.length + '종</span>' +
          '</button>';
        }).join('');
        hmEl.querySelectorAll('[data-vas-hm]').forEach(function (btn) {
          btn.onclick = function () {
            var nextT = btn.getAttribute('data-vas-hm');
            state.theme = (state.theme === nextT) ? 'all' : nextT;
            state.page = 1;
            root.querySelectorAll('[data-vas-theme]').forEach(function (x) {
              x.classList.toggle('is-on', x.dataset.vasTheme === state.theme);
            });
            if (state.theme !== 'all' && !state.usRows && !state.loadingUs) {
              ensureUs().then(renderTableOnly);
            } else {
              renderTableOnly();
            }
          };
        });
      }
    }

    var volLeaderEl = root.querySelector('#vas-vol-leader');
    if (volLeaderEl) {
      var vlPool = (state.tab.indexOf('us_') === 0) ? (state.usRows || []) : (state.krRows || []);
      if (vlPool.length) {
        var vlSorted = vlPool.slice();
        if (state.tab.indexOf('us_') !== 0) {
          vlSorted.sort(function (a, b) { return (b.vol - a.vol) || (b.capEok - a.capEok); });
        }
        var top5 = vlSorted.slice(0, 5);
        var vlTitle = state.tab.indexOf('us_') === 0 ? '🔥 미국 대표 TOP 5' : '🔥 거래량 TOP 5';
        volLeaderEl.hidden = false;
        volLeaderEl.innerHTML =
          '<span class="vas-vl-lbl">' + vlTitle + '</span>' +
          top5.map(function (it, idx) {
            var chTxt = it.chgPct != null ? ((it.chgPct >= 0 ? '+' : '') + it.chgPct.toFixed(1) + '%') : '';
            var chCls = it.chgPct != null ? (it.chgPct >= 0 ? 'is-up' : 'is-dn') : '';
            return '<button type="button" class="vas-vl-chip" data-vas-vl="' + esc(it.code) + '">' +
              '<span class="vas-vl-rank">' + (idx + 1) + '</span>' +
              '<span>' + esc(it.name.slice(0, 10)) + '</span>' +
              (chTxt ? '<strong class="' + chCls + '">' + chTxt + '</strong>' : '') +
            '</button>';
          }).join('');
        volLeaderEl.querySelectorAll('[data-vas-vl]').forEach(function (vb) {
          vb.onclick = function () {
            focusStock(vb.getAttribute('data-vas-vl'));
            var db = root.querySelector('#vas-detail-box');
            if (db) db.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          };
        });
      } else {
        volLeaderEl.hidden = true;
      }
    }

    var moverEl = root.querySelector('#vas-mover-strip');
    if (moverEl) {
      var mvPool = ((state.tab.indexOf('us_') === 0) ? (state.usRows || []) : (state.krRows || [])).filter(function (x) {
        return x && x.chgPct != null && isFinite(x.chgPct) && Math.abs(x.chgPct) >= 0.1 && Math.abs(x.chgPct) <= 35;
      });
      if (mvPool.length >= 3) {
        var gainers = mvPool.slice().sort(function (a, b) { return b.chgPct - a.chgPct; }).slice(0, 3);
        var losers = mvPool.slice().sort(function (a, b) { return a.chgPct - b.chgPct; }).slice(0, 3);
        moverEl.hidden = false;
        moverEl.innerHTML =
          '<div class="vas-mv-group">' +
            '<span class="vas-mv-lbl is-up">🚀 급등 TOP 3</span>' +
            gainers.map(function (it) {
              return '<button type="button" class="vas-mv-chip is-up" data-vas-mv="' + esc(it.code) + '">' + esc(it.name.slice(0, 9)) + ' <strong>+' + it.chgPct.toFixed(1) + '%</strong></button>';
            }).join('') +
          '</div>' +
          '<div class="vas-mv-group">' +
            '<span class="vas-mv-lbl is-dn">🌊 급락 TOP 3</span>' +
            losers.map(function (it) {
              return '<button type="button" class="vas-mv-chip is-dn" data-vas-mv="' + esc(it.code) + '">' + esc(it.name.slice(0, 9)) + ' <strong>' + it.chgPct.toFixed(1) + '%</strong></button>';
            }).join('') +
          '</div>';
        moverEl.querySelectorAll('[data-vas-mv]').forEach(function (mb) {
          mb.onclick = function () {
            focusStock(mb.getAttribute('data-vas-mv'));
            var db = root.querySelector('#vas-detail-box');
            if (db) db.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          };
        });
      } else {
        moverEl.hidden = true;
      }
    }

    var distEl = root.querySelector('#vas-chg-dist');
    if (distEl) {
      var isUsDist = state.tab.indexOf('us_') === 0;
      var rawPool = isUsDist ? (state.usRows || []) : (state.krRows || []);
      var chgPool = rawPool.filter(function (x) { return x && x.chgPct != null && isFinite(x.chgPct); });
      var distLbl = '';
      var bands = null;
      var dTot = 0;

      if (chgPool.length >= 100) {
        var bCnt = { dn2: 0, dn0: 0, up0: 0, up2: 0 };
        chgPool.forEach(function (x) {
          if (x.chgPct <= -2) bCnt.dn2++;
          else if (x.chgPct < 0) bCnt.dn0++;
          else if (x.chgPct < 2) bCnt.up0++;
          else bCnt.up2++;
        });
        dTot = chgPool.length;
        distLbl = '📊 등락 분포';
        bands = [
          { key: 'dn2', label: '급락 -2%↓', cls: 'is-dn2', cnt: bCnt.dn2 },
          { key: 'dn0', label: '하락 -2~0%', cls: 'is-dn0', cnt: bCnt.dn0 },
          { key: 'up0', label: '보합·상승 0~2%', cls: 'is-up0', cnt: bCnt.up0 },
          { key: 'up2', label: '급등 +2%↑', cls: 'is-up2', cnt: bCnt.up2 }
        ];
      } else if (!isUsDist && rawPool.length >= 10) {
        var cCnt = { cap10t: 0, cap1t: 0, cap100b: 0, capSub: 0 };
        rawPool.forEach(function (x) {
          var cap = x.capEok || 0;
          if (cap >= 100000) cCnt.cap10t++;
          else if (cap >= 10000) cCnt.cap1t++;
          else if (cap >= 1000) cCnt.cap100b++;
          else if (cap > 0) cCnt.capSub++;
        });
        dTot = cCnt.cap10t + cCnt.cap1t + cCnt.cap100b + cCnt.capSub;
        distLbl = '📊 시총 분포';
        bands = [
          { key: 'cap10t', label: '10조↑ 초대형', cls: 'is-up2', cnt: cCnt.cap10t },
          { key: 'cap1t', label: '1~10조 대형', cls: 'is-up0', cnt: cCnt.cap1t },
          { key: 'cap100b', label: '1천억~1조', cls: 'is-dn0', cnt: cCnt.cap100b },
          { key: 'capSub', label: '1천억↓ 소형', cls: 'is-dn2', cnt: cCnt.capSub }
        ];
      } else if (isUsDist && rawPool.length >= 10) {
        var uCnt = { us_nas: 0, us_nyse: 0, us_etf: 0, us_oth: 0 };
        rawPool.forEach(function (x) {
          if (x.isEtf) uCnt.us_etf++;
          else if (x.exch === 'NASDAQ') uCnt.us_nas++;
          else if (x.exch === 'NYSE') uCnt.us_nyse++;
          else uCnt.us_oth++;
        });
        dTot = rawPool.length;
        distLbl = '📊 미국 시장';
        bands = [
          { key: 'us_nas', label: 'NASDAQ 주식', cls: 'is-up2', cnt: uCnt.us_nas },
          { key: 'us_nyse', label: 'NYSE 주식', cls: 'is-up0', cnt: uCnt.us_nyse },
          { key: 'us_etf', label: '미국 ETF', cls: 'is-dn0', cnt: uCnt.us_etf },
          { key: 'us_oth', label: 'AMEX·기타', cls: 'is-dn2', cnt: uCnt.us_oth }
        ];
      }

      if (bands && dTot > 0) {
        distEl.hidden = false;
        distEl.innerHTML =
          '<span class="vas-dist-lbl">' + distLbl + '</span>' +
          '<div class="vas-dist-grid">' +
            bands.map(function (b) {
              var pct = Math.round((b.cnt / dTot) * 100);
              var on = state.chgBand === b.key;
              return '<button type="button" class="vas-dist-btn ' + b.cls + (on ? ' is-on' : '') + '" data-vas-band="' + b.key + '">' +
                '<span class="vas-dist-top"><span>' + b.label + '</span><strong>' + pct + '%</strong></span>' +
                '<span class="vas-dist-bar"><i style="width:' + Math.max(4, pct) + '%"></i></span>' +
                '<small>' + b.cnt.toLocaleString('ko-KR') + '종</small>' +
              '</button>';
            }).join('') +
          '</div>';
        distEl.querySelectorAll('[data-vas-band]').forEach(function (bb) {
          bb.onclick = function () {
            var k = bb.getAttribute('data-vas-band');
            state.chgBand = (state.chgBand === k) ? 'all' : k;
            state.page = 1;
            renderTableOnly();
          };
        });
      } else {
        distEl.hidden = true;
      }
    }

    var recentEl = root.querySelector('#vas-recent-bar');
    if (recentEl) {
      var recList = readRecentStocks();
      if (recList.length) {
        recentEl.hidden = false;
        recentEl.innerHTML =
          '<span class="vas-recent-lbl">🕘 최근 본 종목</span>' +
          recList.map(function (r) {
            var inCmp = isInCompare(r.code);
            return '<span class="vas-recent-pill">' +
              '<button type="button" class="vas-recent-chip" data-vas-recent="' + esc(r.code) + '">' + esc(r.name.slice(0, 12)) + ' <small>' + esc(r.code) + '</small></button>' +
              '<button type="button" class="vas-recent-cmp' + (inCmp ? ' is-on' : '') + '" data-vas-rcmp="' + esc(r.code) + '" title="1:1 비교 담기">⚖️</button>' +
            '</span>';
          }).join('') +
          '<button type="button" class="vas-recent-clr" id="vas-recent-clear" title="최근 기록 지우기">지우기</button>';
        recentEl.querySelectorAll('[data-vas-recent]').forEach(function (rb) {
          rb.onclick = function () {
            focusStock(rb.getAttribute('data-vas-recent'));
          };
        });
        recentEl.querySelectorAll('[data-vas-rcmp]').forEach(function (cb) {
          cb.onclick = function () {
            var code = cb.getAttribute('data-vas-rcmp');
            Promise.all([ensureKr(), ensureUs()]).then(function () {
              var all = (state.krRows || []).concat(state.usRows || []);
              var hit = all.find(function (x) { return x.code === code; });
              if (hit) {
                toggleCompareStock(hit);
                renderTableOnly();
                var cd = root.querySelector('#vas-cmp-dock');
                if (cd && state.compareList.length === 2) cd.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }
            });
          };
        });
        var rcBtn = recentEl.querySelector('#vas-recent-clear');
        if (rcBtn) rcBtn.onclick = function () { clearRecentStocks(); renderTableOnly(); };
      } else {
        recentEl.hidden = true;
        recentEl.innerHTML = '';
      }
    }

    var cmpMount = root.querySelector('#vas-compare-mount');
    var watchBarEl = root.querySelector('#vas-watch-bar');
    if (watchBarEl) {
      if (state.theme === 'saved') {
        var wSaved = readWatchSet();
        var wAll = (state.krRows || []).concat(state.usRows || []);
        var wRows = wAll.filter(function (x) { return wSaved.indexOf(x.code) !== -1; });
        var wChgSum = 0, wChgCnt = 0, wUp = 0;
        wRows.forEach(function (r) {
          if (r.chgPct != null && isFinite(r.chgPct)) {
            wChgSum += r.chgPct;
            wChgCnt++;
            if (r.chgPct > 0) wUp++;
          }
        });
        var wAvg = wChgCnt ? (wChgSum / wChgCnt) : 0;
        watchBarEl.hidden = false;
        watchBarEl.innerHTML =
          '<div class="vas-watch-bar">' +
            '<div class="vas-watch-stats">' +
              '<strong>★ 내 관심 종목 ' + wRows.length + '종</strong>' +
              '<span>평균 등락 <strong class="' + (wAvg >= 0 ? 'is-up' : 'is-dn') + '">' + (wChgCnt ? ((wAvg >= 0 ? '+' : '') + wAvg.toFixed(2) + '%') : '-') + '</strong></span>' +
              '<span>상승 ' + wUp + ' / 전체 ' + wRows.length + '</span>' +
            '</div>' +
            '<div class="vas-acts">' +
              (wRows.length >= 2 ? '<button type="button" class="vas-btn-info" id="vas-watch-cmp2">⚖️ 상위2 비교</button>' : '') +
              '<button type="button" class="vas-btn-info" id="vas-watch-copy">📋 관심 3줄 복사</button>' +
              '<button type="button" class="vas-btn-sim" id="vas-watch-csv">📥 CSV 내보내기</button>' +
            '</div>' +
          '</div>';
        var wCmp2Btn = watchBarEl.querySelector('#vas-watch-cmp2');
        if (wCmp2Btn && wRows.length >= 2) {
          wCmp2Btn.onclick = function () {
            state.compareList = [wRows[0], wRows[1]];
            renderTableOnly();
            var cd = root.querySelector('#vas-cmp-dock');
            if (cd) cd.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          };
        }
        var wCopyBtn = watchBarEl.querySelector('#vas-watch-copy');
        if (wCopyBtn) {
          wCopyBtn.onclick = function () {
            var topLines = wRows.slice(0, 6).map(function (r) {
              var ch = r.chgPct != null ? (' (' + (r.chgPct >= 0 ? '+' : '') + r.chgPct.toFixed(2) + '%)') : '';
              return '· ' + r.name + '(' + r.code + '): ' + fmtStockPriceDisplay(r) + ch;
            }).join('\n');
            var txt = '[VALUS 내 관심 종목 ' + wRows.length + '종 요약]\n' + (topLines || '· 저장된 관심 종목이 없습니다.');
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).catch(function () {});
            wCopyBtn.textContent = '✓ 복사됨';
            setTimeout(function () { if (wCopyBtn) wCopyBtn.textContent = '📋 관심 3줄 복사'; }, 1800);
          };
        }
        var wCsvBtn = watchBarEl.querySelector('#vas-watch-csv');
        if (wCsvBtn) {
          wCsvBtn.onclick = function () {
            var lines = ['코드,종목명,시장,현재가,등락률(%)'];
            wRows.forEach(function (r) {
              lines.push([r.code, '"' + String(r.name || '').replace(/"/g, '""') + '"', r.mkt, r.price, r.chgPct != null ? r.chgPct.toFixed(2) : ''].join(','));
            });
            var blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = 'valus-watchlist-stocks.csv';
            a.click();
            URL.revokeObjectURL(url);
          };
        }
      } else {
        watchBarEl.hidden = true;
        watchBarEl.innerHTML = '';
      }
    }
    if (cmpMount) {
      cmpMount.innerHTML = renderCompareHtml();
      var cSwap = cmpMount.querySelector('#vas-cmp-swap');
      if (cSwap) cSwap.onclick = function () { if (state.compareList.length === 2) { state.compareList.reverse(); renderTableOnly(); } };
      var cShare = cmpMount.querySelector('#vas-cmp-share');
      if (cShare) {
        cShare.onclick = function () {
          if (state.compareList.length < 2) return;
          var a = state.compareList[0], b = state.compareList[1];
          var url = new URL(window.location.href);
          url.searchParams.set('cat', 'kr');
          url.searchParams.set('scmp', a.code + '~' + b.code);
          var shareUrl = url.toString();
          try { window.history.replaceState(null, '', url.pathname + url.search); } catch (e) {}
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(shareUrl).catch(function () {});
          }
          cShare.textContent = '✓ 링크 복사됨';
          setTimeout(function () { if (cShare) cShare.textContent = '🔗 공유'; }, 1800);
        };
      }
      var cClear = cmpMount.querySelector('#vas-cmp-clear');
      if (cClear) cClear.onclick = function () { state.compareList = []; renderTableOnly(); };
      var cCopy = cmpMount.querySelector('#vas-cmp-copy');
      if (cCopy) {
        cCopy.onclick = function () {
          if (state.compareList.length < 2) return;
          var a = state.compareList[0], b = state.compareList[1];
          var txt = '[VALUS 1:1 종목 비교: ' + a.name + '(' + a.code + ') vs ' + b.name + '(' + b.code + ')]\n' +
            '· ' + a.name + ': ' + fmtStockPriceDisplay(a) + (a.chgPct != null ? (' (' + (a.chgPct >= 0 ? '+' : '') + a.chgPct.toFixed(2) + '%)') : '') + '\n' +
            '· ' + b.name + ': ' + fmtStockPriceDisplay(b) + (b.chgPct != null ? (' (' + (b.chgPct >= 0 ? '+' : '') + b.chgPct.toFixed(2) + '%)') : '') + '\n' +
            '(공개 거래소 시세 참고용 · 특정 종목 매수/매도 권유 아님)';
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).catch(function () {});
          cCopy.textContent = '✓ 복사됨';
          setTimeout(function () { if (cCopy) cCopy.textContent = '📋 비교 3줄 복사'; }, 1800);
        };
      }
    }

    if (detailMount) {
      detailMount.innerHTML = renderDetailHtml();
      var dSim = detailMount.querySelector('#vas-detail-sim');
      if (dSim) dSim.onclick = function () { if (state.selectedItem) sendToSimulator(state.selectedItem); };
      var dCmp = detailMount.querySelector('#vas-detail-cmp');
      if (dCmp) {
        dCmp.onclick = function () {
          if (state.selectedItem) {
            toggleCompareStock(state.selectedItem);
            renderTableOnly();
          }
        };
      }
      var dPort = detailMount.querySelector('#vas-detail-port');
      if (dPort) {
        dPort.onclick = function () {
          if (state.selectedItem && addStockToPortfolio(state.selectedItem)) {
            dPort.textContent = '✓ 순자산 저장됨 · 보러가기 →';
            dPort.onclick = function () { window.location.href = './portfolio.html'; };
          }
        };
      }
      var dShare = detailMount.querySelector('#vas-detail-share');
      if (dShare) {
        dShare.onclick = function () {
          var it = state.selectedItem;
          if (!it) return;
          var url = new URL(window.location.href);
          url.searchParams.set('cat', 'kr');
          url.searchParams.delete('scmp');
          url.searchParams.set('stock', it.code);
          var shareUrl = url.toString();
          try { window.history.replaceState(null, '', url.pathname + url.search); } catch (e) {}
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(shareUrl).catch(function () {});
          }
          dShare.textContent = '✓ 링크 복사됨';
          setTimeout(function () { if (dShare) dShare.textContent = '🔗 링크'; }, 1800);
        };
      }
      var dCopy = detailMount.querySelector('#vas-detail-copy');
      if (dCopy) {
        dCopy.onclick = function () {
          var it = state.selectedItem;
          if (!it) return;
          var pStr = it.isUs
            ? ('$' + Number(it.price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' (약 ' + Math.round(Number(it.price) * (state.usdKrw || 1342)).toLocaleString('ko-KR') + '원)')
            : (Math.round(it.price).toLocaleString('ko-KR') + '원');
          var chStr = it.chgPct != null ? ((it.chgPct >= 0 ? '+' : '') + it.chgPct.toFixed(2) + '%') : '기준가';
          var metaStr = it.isUs ? (it.exch + ' · ' + (it.isEtf ? 'US ETF' : 'US 주식')) : (it.mkt + ' · 시총 ' + fmtCapEok(it.capEok));
          var txt = '[' + it.name + ' (' + it.code + ')]\n' +
            '· 현재가/기준가: ' + pStr + ' (' + chStr + ')\n' +
            '· 구분: ' + metaStr + '\n' +
            '(공개 거래소 시세 참고용 · 특정 종목 매수/매도 권유 아님)';
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).catch(function () {});
          }
          dCopy.textContent = '✓ 복사됨';
          setTimeout(function () { if (dCopy) dCopy.textContent = '📋 3줄 복사'; }, 1800);
        };
      }
      var dClose = detailMount.querySelector('#vas-detail-close');
      if (dClose) dClose.onclick = function () { state.selectedItem = null; renderTableOnly(); };
      detailMount.querySelectorAll('[data-vas-tpct]').forEach(function (tb) {
        tb.onclick = function () {
          state.targetPct = Number(tb.getAttribute('data-vas-tpct')) || 10;
          renderTableOnly();
        };
      });
      detailMount.querySelectorAll('[data-vas-tamt]').forEach(function (ab) {
        ab.onclick = function () {
          state.targetAmtMan = Number(ab.getAttribute('data-vas-tamt')) || 1000;
          renderTableOnly();
        };
      });
      detailMount.querySelectorAll('[data-vas-peer-go]').forEach(function (pb) {
        pb.onclick = function () {
          focusStock(pb.getAttribute('data-vas-peer-go'));
          var db = root.querySelector('#vas-detail-box');
          if (db) db.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        };
      });
      detailMount.querySelectorAll('[data-vas-peer-cmp]').forEach(function (cb) {
        cb.onclick = function () {
          var code = cb.getAttribute('data-vas-peer-cmp');
          var allP = (state.krRows || []).concat(state.usRows || []);
          var peer = allP.find(function (x) { return x && x.code === code; });
          if (state.selectedItem && peer) {
            state.compareList = [state.selectedItem, peer];
            renderTableOnly();
            var cd = root.querySelector('#vas-cmp-dock');
            if (cd) cd.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        };
      });
    }
  }

  function renderShell() {
    var root = state.mountEl;
    if (!root) return;
    var c = (state.meta && state.meta.counts) || {};
    var grand = c.grand_total ? Number(c.grand_total).toLocaleString('ko-KR') : '16,400+';
    var upd = (state.meta && state.meta.updated_at) || '실시간 동기화';

    var tabs = [
      { key: 'all_kr', label: '국내 전체', cnt: c.kr_total },
      { key: 'kospi', label: '코스피', cnt: c.kospi },
      { key: 'kosdaq', label: '코스닥', cnt: c.kosdaq },
      { key: 'kr_etf', label: '국내 ETF', cnt: c.kr_etf },
      { key: 'kr_reit', label: '리츠·ETN', cnt: c.kr_reit_etn },
      { key: 'us_all', label: '미국 전체', cnt: c.us_total },
      { key: 'us_stock', label: '미국 주식', cnt: c.us_stock },
      { key: 'us_etf', label: '미국 ETF', cnt: c.us_etf }
    ];

    root.innerHTML =
      '<section class="vas-wrap" aria-label="국내·미국 전종목 탐색 보드">' +
        '<div class="vas-head">' +
          '<div>' +
            '<span class="vas-kicker">공식 거래소 마스터 전수 수록 · ' + esc(grand) + '종목</span>' +
            '<h3 class="vas-title">국내·미국 전체 상장 종목 · ETF 통합 탐색</h3>' +
            '<p class="vas-sub">코스피·코스닥·국내ETF·나스닥·뉴욕·아멕스 전종목을 0.01초 만에 검색하고, 클릭 1번으로 위 예상수익 시뮬레이터에 바로 계산할 수 있습니다.</p>' +
          '</div>' +
          '<div class="vas-updated">기준: ' + esc(upd) + '</div>' +
        '</div>' +

        '<div class="vas-pulse-grid" id="vas-pulse-bar" aria-label="전종목 시장 요약"></div>' +
        '<div class="vas-hm-strip" id="vas-theme-heatmap" aria-label="5대 주식 테마 실시간 등락 히트맵"></div>' +
        '<div class="vas-vl-bar" id="vas-vol-leader" hidden aria-label="실시간 거래량 TOP 5 리더보드"></div>' +
        '<div class="vas-mv-strip" id="vas-mover-strip" hidden aria-label="오늘 급등·급락 TOP 3 스캐너"></div>' +
        '<div class="vas-dist-wrap" id="vas-chg-dist" hidden aria-label="등락률 4구간 분포 히스토그램"></div>' +

        '<div class="vas-toolbar">' +
          '<div class="vas-tabs" role="tablist">' +
            tabs.map(function (t) {
              var cntTxt = t.cnt ? '<span class="vas-tab-cnt">' + Number(t.cnt).toLocaleString('ko-KR') + '</span>' : '';
              return '<button type="button" class="vas-tab' + (state.tab === t.key ? ' is-on' : '') + '" data-vas-tab="' + t.key + '">' + esc(t.label) + cntTxt + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +

        '<div class="vas-themes" aria-label="테마별 1클릭 필터">' +
          THEMES.map(function (th) {
            var lbl = th.key === 'saved' ? ('★ 내 관심 종목 (' + readWatchSet().length + ')') : th.label;
            return '<button type="button" class="vas-th-btn' + (state.theme === th.key ? ' is-on' : '') + '" data-vas-theme="' + th.key + '">' + esc(lbl) + '</button>';
          }).join('') +
        '</div>' +

        '<div class="vas-preset-bar" role="radiogroup" aria-label="토스증권식 쉬운 자연어 종목 스크리너">' +
          '<span class="vas-preset-lbl">쉬운 조건</span>' +
          STRATEGY_PRESETS.map(function (pr) {
            var on = state.preset === pr.key;
            return '<button type="button" class="vas-pr-btn' + (on ? ' is-on' : '') + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-vas-preset="' + pr.key + '">' + esc(pr.label) + '</button>';
          }).join('') +
        '</div>' +

        '<div class="vas-search-row">' +
          '<div class="vas-search-box">' +
            '<input type="search" id="vas-search-inp" class="vas-search-inp" placeholder="종목명 · 초성 · 코드 · 티커 검색 (예: 삼성, 에코프로, 알테오젠, 005930, NVDA, 테슬라, VOO)" value="' + esc(state.query) + '" autocomplete="off" />' +
            '<button type="button" class="vas-search-clear" id="vas-search-clear" aria-label="검색어 지우기" style="display:' + (state.query ? 'inline-flex' : 'none') + '">×</button>' +
          '</div>' +
          '<select id="vas-sort-sel" class="vas-sort" aria-label="정렬 기준">' +
            '<option value="cap"' + (state.sort === 'cap' ? ' selected' : '') + '>시가총액 · 대표순</option>' +
            '<option value="chg_desc"' + (state.sort === 'chg_desc' ? ' selected' : '') + '>오늘 급등순 (↑)</option>' +
            '<option value="chg_asc"' + (state.sort === 'chg_asc' ? ' selected' : '') + '>오늘 하락순 (↓)</option>' +
            '<option value="vol"' + (state.sort === 'vol' ? ' selected' : '') + '>거래량 많은순</option>' +
            '<option value="price"' + (state.sort === 'price' ? ' selected' : '') + '>주가 높은순</option>' +
            '<option value="name"' + (state.sort === 'name' ? ' selected' : '') + '>종목명 가나다순</option>' +
          '</select>' +
          '<div class="vas-match-pill" id="vas-match-pill">불러오는 중...</div>' +
          '<button type="button" class="vas-btn-info" id="vas-top20-csv" title="현재 조건 상위 20종목 CSV 저장">📥 상위20 CSV</button>' +
          '<button type="button" class="vas-reset-btn" id="vas-reset-btn" hidden>↺ 초기화</button>' +
        '</div>' +

        '<div class="vas-recent-bar" id="vas-recent-bar" hidden></div>' +
        '<div id="vas-watch-bar" hidden></div>' +
        '<div id="vas-compare-mount"></div>' +
        '<div id="vas-detail-mount"></div>' +

        '<div class="vas-table-wrap">' +
          '<table class="vas-table">' +
            '<thead><tr>' +
              '<th>종목명 · 코드</th>' +
              '<th class="r">기준가 / 현재가</th>' +
              '<th class="r vas-hide-sm">시가총액 · 거래소</th>' +
              '<th class="r vas-hide-sm">거래량 · 유형</th>' +
              '<th class="r">시뮬레이터 · 상세</th>' +
            '</tr></thead>' +
            '<tbody id="vas-tbody"></tbody>' +
          '</table>' +
        '</div>' +

        '<div class="vas-pager">' +
          '<div class="vas-pg-info" id="vas-pg-info"></div>' +
          '<div class="vas-pg-btns">' +
            '<button type="button" class="vas-pg-btn" id="vas-pg-prev">← 이전</button>' +
            '<button type="button" class="vas-pg-btn" id="vas-pg-next">다음 →</button>' +
          '</div>' +
        '</div>' +

        '<div class="vas-disc">※ 본 전종목 보드는 공식 거래소·Open-API 공개 마스터(KOSPI·KOSDAQ·NASDAQ·NYSE·AMEX) 기준가 및 공개 시세를 정리한 참고 정보이며, 특정 종목의 매수·매도 권유나 수익 보장이 아닙니다.</div>' +
      '</section>';

    root.querySelectorAll('[data-vas-tab]').forEach(function (b) {
      b.onclick = function () {
        state.tab = b.dataset.vasTab;
        state.theme = 'all';
        state.chgBand = 'all';
        state.page = 1;
        root.querySelectorAll('[data-vas-tab]').forEach(function (x) {
          x.classList.toggle('is-on', x.dataset.vasTab === state.tab);
        });
        root.querySelectorAll('[data-vas-theme]').forEach(function (x) {
          x.classList.toggle('is-on', x.dataset.vasTheme === 'all');
        });
        if (state.tab.indexOf('us_') === 0) {
          ensureUs().then(renderTableOnly);
        } else {
          ensureKr().then(renderTableOnly);
        }
      };
    });

    root.querySelectorAll('[data-vas-theme]').forEach(function (b) {
      b.onclick = function () {
        state.theme = b.dataset.vasTheme || 'all';
        state.page = 1;
        root.querySelectorAll('[data-vas-theme]').forEach(function (x) {
          x.classList.toggle('is-on', x.dataset.vasTheme === state.theme);
        });
        if (state.theme !== 'all' && !state.usRows && !state.loadingUs) {
          ensureUs().then(renderTableOnly);
        } else {
          renderTableOnly();
        }
      };
    });

    root.querySelectorAll('[data-vas-preset]').forEach(function (pb) {
      pb.onclick = function () {
        state.preset = pb.dataset.vasPreset || 'none';
        state.page = 1;
        root.querySelectorAll('[data-vas-preset]').forEach(function (x) {
          var on = x.dataset.vasPreset === state.preset;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        if ((state.preset === 'cashcow' || state.preset === 'mega' || state.preset === 'active') && state.tab.indexOf('us_') === 0) {
          state.tab = 'all_kr';
          root.querySelectorAll('[data-vas-tab]').forEach(function (x) {
            x.classList.toggle('is-on', x.dataset.vasTab === 'all_kr');
          });
          ensureKr().then(renderTableOnly);
        } else {
          renderTableOnly();
        }
      };
    });

    var inp = root.querySelector('#vas-search-inp');
    var clr = root.querySelector('#vas-search-clear');
    var debounceTimer = null;
    if (inp) {
      inp.oninput = function () {
        state.query = inp.value || '';
        state.page = 1;
        if (clr) clr.style.display = state.query ? 'inline-flex' : 'none';
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(function () {
          // 영문 또는 국내 전체 검색 시 미국 종목도 함께 로드해 한·미 통합 검색 지원
          if (state.query.trim().length >= 2 && !state.usRows && !state.loadingUs) {
            ensureUs();
          }
          renderTableOnly();
        }, 120);
      };
    }
    if (clr) {
      clr.onclick = function () {
        state.query = '';
        state.page = 1;
        if (inp) inp.value = '';
        clr.style.display = 'none';
        renderTableOnly();
      };
    }

    var sortSel = root.querySelector('#vas-sort-sel');
    if (sortSel) {
      sortSel.onchange = function () {
        state.sort = sortSel.value || 'cap';
        state.page = 1;
        renderTableOnly();
      };
    }
    var top20CsvBtn = root.querySelector('#vas-top20-csv');
    if (top20CsvBtn) {
      top20CsvBtn.onclick = function () {
        var rows = getFiltered().slice(0, 20);
        if (!rows.length) return;
        var lines = ['순위,코드,종목명,시장,현재가,등락률(%),시가총액(억),거래량'];
        rows.forEach(function (r, idx) {
          lines.push([
            idx + 1,
            r.code,
            '"' + String(r.name || '').replace(/"/g, '""') + '"',
            r.mkt,
            r.price,
            r.chgPct != null ? r.chgPct.toFixed(2) : '',
            r.capEok || '',
            r.vol || ''
          ].join(','));
        });
        var dt = new Date();
        var stamp = dt.getFullYear() + String(dt.getMonth() + 1).padStart(2, '0') + String(dt.getDate()).padStart(2, '0');
        var blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'valus_filtered_stocks_' + stamp + '.csv';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        top20CsvBtn.textContent = '✓ CSV 저장됨';
        setTimeout(function () { if (top20CsvBtn) top20CsvBtn.textContent = '📥 상위20 CSV'; }, 1800);
      };
    }
    var rstBtn = root.querySelector('#vas-reset-btn');
    if (rstBtn) {
      rstBtn.onclick = function () {
        state.theme = 'all';
        state.preset = 'none';
        state.chgBand = 'all';
        state.query = '';
        state.sort = 'cap';
        state.page = 1;
        if (inp) inp.value = '';
        if (clr) clr.style.display = 'none';
        if (sortSel) sortSel.value = 'cap';
        root.querySelectorAll('[data-vas-theme]').forEach(function (x) {
          x.classList.toggle('is-on', x.dataset.vasTheme === 'all');
        });
        root.querySelectorAll('[data-vas-preset]').forEach(function (x) {
          var on = x.dataset.vasPreset === 'none';
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        renderTableOnly();
      };
    }
    var prevBtn = root.querySelector('#vas-pg-prev');
    if (prevBtn) {
      prevBtn.onclick = function () {
        if (state.page > 1) { state.page--; renderTableOnly(); }
      };
    }
    var nextBtn = root.querySelector('#vas-pg-next');
    if (nextBtn) {
      nextBtn.onclick = function () {
        state.page++;
        renderTableOnly();
      };
    }

    renderTableOnly();
  }

  function setMarketTab(tabKey) {
    state.tab = tabKey || 'all_kr';
    state.page = 1;
    if (state.mountEl) {
      state.mountEl.querySelectorAll('[data-vas-tab]').forEach(function (x) {
        x.classList.toggle('is-on', x.dataset.vasTab === state.tab);
      });
    }
    if (state.tab.indexOf('us_') === 0) {
      ensureUs().then(renderTableOnly);
    } else {
      ensureKr().then(renderTableOnly);
    }
  }

  function focusStock(symOrName) {
    var q = String(symOrName || '').trim().toLowerCase();
    if (!q) return Promise.resolve(false);
    return Promise.all([ensureKr(), ensureUs()]).then(function () {
      var all = (state.krRows || []).concat(state.usRows || []);
      var hit = all.find(function (x) { return x.code.toLowerCase() === q; })
        || all.find(function (x) { return x.name.toLowerCase() === q; })
        || all.find(function (x) { return x._q.indexOf(q) !== -1; });
      if (!hit) return false;
      recordRecentStock(hit);
      state.tab = hit.isUs ? 'us_all' : 'all_kr';
      state.query = hit.code;
      state.page = 1;
      state.selectedItem = hit;
      if (state.mountEl) {
        var inp = state.mountEl.querySelector('#vas-search-inp');
        if (inp) inp.value = hit.code;
        state.mountEl.querySelectorAll('[data-vas-tab]').forEach(function (x) {
          x.classList.toggle('is-on', x.dataset.vasTab === state.tab);
        });
      }
      renderTableOnly();
      return true;
    });
  }

  function compareStocks(codeA, codeB) {
    var qa = String(codeA || '').trim().toLowerCase();
    var qb = String(codeB || '').trim().toLowerCase();
    if (!qa || !qb) return Promise.resolve(false);
    return Promise.all([ensureKr(), ensureUs()]).then(function () {
      var all = (state.krRows || []).concat(state.usRows || []);
      var findOne = function (q) {
        return all.find(function (x) { return x.code.toLowerCase() === q; })
          || all.find(function (x) { return x.name.toLowerCase() === q; });
      };
      var itA = findOne(qa), itB = findOne(qb);
      if (!itA || !itB) return false;
      state.compareList = [itA, itB];
      renderTableOnly();
      if (typeof window.jumpToCategory === 'function') window.jumpToCategory('kr');
      if (typeof window.setStockWorkspaceTab === 'function') window.setStockWorkspaceTab('allstocks');
      setTimeout(function () {
        var dk = state.mountEl && state.mountEl.querySelector('#vas-cmp-dock');
        if (dk) dk.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 220);
      return true;
    });
  }

  function mount(target) {
    var el = typeof target === 'string' ? document.getElementById(target) : target;
    if (!el) return;
    state.mountEl = el;
    fetch('./macro_pulse.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
      var fx = Number(m && m.snapshots && m.snapshots.usd_krw);
      if (fx > 900 && fx < 2500) {
        state.usdKrw = fx;
        renderTableOnly();
      }
    }).catch(function () {});
    ensureMeta().then(function () {
      renderShell();
      ensureKr().then(function () {
        renderTableOnly();
        try {
          var sp = new URLSearchParams(window.location.search || '');
          var qScmp = sp.get('scmp');
          if (qScmp && qScmp.indexOf('~') !== -1) {
            var parts = qScmp.split('~');
            if (parts.length >= 2) compareStocks(parts[0], parts[1]);
          } else {
            var qStock = sp.get('stock');
            if (qStock) focusStock(qStock);
          }
        } catch (e) {}
      });
    });
  }

  window.ValusAllStocks = {
    mount: mount,
    setMarketTab: setMarketTab,
    focusStock: focusStock,
    compareStocks: compareStocks,
    search: function (q) {
      state.query = String(q || '');
      state.page = 1;
      if (state.mountEl) {
        var inp = state.mountEl.querySelector('#vas-search-inp');
        if (inp) inp.value = state.query;
      }
      Promise.all([ensureKr(), ensureUs()]).then(renderTableOnly);
    }
  };

  window.addEventListener('DOMContentLoaded', function () {
    var autoEl = document.getElementById('valus-all-stocks-mount');
    if (autoEl) mount(autoEl);
  });
})();
