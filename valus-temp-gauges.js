/**
 * VALUS LAB v162.0 — 4대 경제(부동산 · 주식 · 환율/금리 · 코인) 실시간 과열/저평가 온도계 (valus-temp-gauges.js)
 * - 0원 · 100% 공개 실데이터 연동:
 *   ① 부동산: apartments_kr.json(전국 501개 핵심 단지 전고점 회복률·전세가율·변동률)
 *   ② 주식: market_quotes.json(코스피·코스닥·S&P500·나스닥 52주 레인지 위치)
 *   ③ 환율·금리: macro_pulse.json + ValusLiveFeed(실시간 원/달러 환율 + 미 10년 국채금리)
 *   ④ 코인: macro_pulse.json + coins_master.json(744종 상승비율) + ValusLiveFeed(공포·탐욕 + 김치프리미엄)
 * - 법무 준수: 단순 공개 지표 온도계이며 매수·매도 권유나 저점/고점 보장이 아님을 명시
 */
(function () {
  'use strict';

  if (window.ValusTempGauges) return;

  var cache = {
    apts: null,
    quotes: null,
    macro: null,
    coins: null,
    live: null,
    showMethod: false,
    mixId: 'balanced',
    fxKrwAmt: 1000000,
    copied: false
  };

  var MIX_PRESETS = [
    { id: 'safe', label: '🛡️ 안정형 (현금50·부동산40·주식10)', wRe: 0.4, wSt: 0.1, wBt: 0.0, wCash: 0.5 },
    { id: 'balanced', label: '⚖️ 균형형 (부동산50·주식40·코인10)', wRe: 0.5, wSt: 0.4, wBt: 0.1, wCash: 0.0 },
    { id: 'growth', label: '🚀 공격형 (주식60·코인30·현금10)', wRe: 0.0, wSt: 0.6, wBt: 0.3, wCash: 0.1 }
  ];

  function readMyPortfolioMix() {
    try {
      var sRe = 0, sSt = 0, sBt = 0, sCash = 0;
      var raw = localStorage.getItem('valus_networth_portfolio_v1');
      var arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr) && arr.length) {
        arr.forEach(function (it) {
          if (!it || it.isDebt) return;
          var v = Math.max(0, Number(it.valueMan || it.amountMan || 0));
          if (!v) return;
          var cat = String(it.category || it.type || '').toLowerCase();
          if (/real|apt|estate|부동|아파|주택|전세/.test(cat)) sRe += v;
          else if (/coin|crypto|btc|코인|가상/.test(cat)) sBt += v;
          else if (/stock|etf|주식|채권|연금|isa/.test(cat)) sSt += v;
          else sCash += v;
        });
      }
      var tot = sRe + sSt + sBt + sCash;
      if (tot <= 0) {
        var raw2 = localStorage.getItem('valus_vsl_networth_v1');
        var obj2 = raw2 ? JSON.parse(raw2) : null;
        var items2 = (obj2 && Array.isArray(obj2.items)) ? obj2.items : [];
        items2.forEach(function (it) {
          if (!it || it.cat === 'debt') return;
          var v = Math.max(0, Number(it.amt || 0));
          if (!v) return;
          if (it.cat === 'estate') sRe += v;
          else if (it.cat === 'crypto') sBt += v;
          else if (it.cat === 'stock') sSt += v;
          else sCash += v;
        });
        tot = sRe + sSt + sBt + sCash;
      }
      if (tot <= 0) return null;
      return {
        id: 'mine',
        label: '💼 내 실제 비중 (부' + Math.round((sRe / tot) * 100) + '·주' + Math.round((sSt / tot) * 100) + '·코' + Math.round((sBt / tot) * 100) + ')',
        wRe: sRe / tot,
        wSt: sSt / tot,
        wBt: sBt / tot,
        wCash: sCash / tot
      };
    } catch (e) { return null; }
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function thermalTier(score) {
    var s = Math.round(clamp(Number(score) || 0, 0, 100));
    if (s <= 20) return { cls: 'ice', label: '많이 싸진 편' };
    if (s <= 40) return { cls: 'cool', label: '비교적 싼 편' };
    if (s <= 60) return { cls: 'mid', label: '적당한 보통' };
    if (s <= 80) return { cls: 'warm', label: '조금 비싼 편' };
    return { cls: 'hot', label: '과열 · 비쌈' };
  }

  function calcRealEstateTemp() {
    var list = (cache.apts && Array.isArray(cache.apts.apartments)) ? cache.apts.apartments : [];
    if (!list.length) {
      return { score: 65, chips: ['데이터 동기화 중'], action: 'map', cta: '전국 실거래 지도 보기 ›' };
    }
    var sumHp = 0, cntHp = 0, sumJr = 0, cntJr = 0, sumCg = 0, cntCg = 0;
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (a.high_pct != null && isFinite(Number(a.high_pct))) { sumHp += Number(a.high_pct); cntHp++; }
      if (a.j_ratio != null && isFinite(Number(a.j_ratio))) { sumJr += Number(a.j_ratio); cntJr++; }
      if (a.chg_pct != null && isFinite(Number(a.chg_pct))) { sumCg += Number(a.chg_pct); cntCg++; }
    }
    var avgHp = cntHp ? (sumHp / cntHp) : 88;
    var avgJr = cntJr ? (sumJr / cntJr) : 55;
    var avgCg = cntCg ? (sumCg / cntCg) : 0;

    // 1) 전고점 회복률(65%~100% -> 0~100점), 2) 전세가율(높을수록 저평가·안전마진), 3) 최근 변동률
    var hpScore = clamp(((avgHp - 65) / 35) * 100, 0, 100);
    var jrScore = clamp(((75 - avgJr) / 35) * 100, 0, 100);
    var cgScore = clamp(50 + avgCg * 8, 0, 100);
    var score = Math.round(clamp(hpScore * 0.50 + jrScore * 0.30 + cgScore * 0.20, 0, 100));

    var easyRe = score >= 65
      ? '집값이 옛날 최고가 근처예요. 무리한 대출은 조심하세요.'
      : (score <= 40 ? '고점보다 많이 내려온 편이에요. 내 예산으로 골라보기 좋아요.' : '과열도 침체도 아닌 보통 흐름이에요. 급매 위주로 비교하세요.');

    return {
      score: score,
      easy: easyRe,
      chips: [
        '최고가 대비 ' + avgHp.toFixed(0) + '%',
        '집값 중 전세 ' + avgJr.toFixed(0) + '%'
      ],
      action: 'map',
      cta: '전국 43,973 실거래 지도 ↑'
    };
  }

  function indexRangePos(idxObj) {
    if (!idxObj || !(idxObj.high52 > idxObj.low52)) return null;
    return clamp(((idxObj.price - idxObj.low52) / (idxObj.high52 - idxObj.low52)) * 100, 0, 100);
  }

  function calcStockTemp() {
    var idx = (cache.quotes && cache.quotes.indices) ? cache.quotes.indices : {};
    var ks = indexRangePos(idx.idx_kospi);
    var kq = indexRangePos(idx.idx_kosdaq);
    var sp = indexRangePos(idx.idx_sp500);
    var nq = indexRangePos(idx.idx_nasdaq);

    var krVals = [ks, kq].filter(function (v) { return v != null; });
    var usVals = [sp, nq].filter(function (v) { return v != null; });
    var krAvg = krVals.length ? (krVals.reduce(function (a, b) { return a + b; }, 0) / krVals.length) : 45;
    var usAvg = usVals.length ? (usVals.reduce(function (a, b) { return a + b; }, 0) / usVals.length) : 50;
    var score = Math.round(clamp((krAvg + usAvg) / 2, 0, 100));

    var easySt = (krAvg < 35 && usAvg >= 40)
      ? '한국 주식은 많이 내려 싸고, 미국은 보통 수준이에요.'
      : (score <= 40 ? '1년 가격 중 아래쪽이라 비교적 싸진 편이에요.' : (score >= 70 ? '최근 많이 올라 추격 매수는 신중해야 해요.' : '1년 가격 중 중간쯤이라 무난한 흐름이에요.'));

    return {
      score: score,
      easy: easySt,
      chips: [
        '한국 증시 ' + Math.round(krAvg) + '°',
        '미국 증시 ' + Math.round(usAvg) + '°'
      ],
      action: 'kr',
      cta: '한·미 16,537 전종목 · 수익 계산 ›'
    };
  }

  function calcFxRateTemp() {
    var lv = cache.live || (window.ValusLiveFeed && window.ValusLiveFeed.getSnapshot ? window.ValusLiveFeed.getSnapshot() : null);
    var snap = (cache.macro && cache.macro.snapshots) ? cache.macro.snapshots : {};
    var fx = (lv && lv.fx && lv.fx.usdKrw > 500) ? Number(lv.fx.usdKrw) : (snap.usd_krw ? Number(snap.usd_krw) : 1335);
    var us10 = snap.us_10y != null ? Number(snap.us_10y) : 4.8;
    // 원/달러 1,220원(0°) ~ 1,480원(100°) · 미10년 3.0%(0°) ~ 5.5%(100°)
    var fxScore = clamp(((fx - 1220) / 260) * 100, 0, 100);
    var rateScore = clamp(((us10 - 3.0) / 2.5) * 100, 0, 100);
    var score = Math.round(clamp(fxScore * 0.60 + rateScore * 0.40, 0, 100));

    var easyFx = (fx < 1350 && us10 >= 4.7)
      ? '환율은 부담이 덜하지만 금리가 아직 높아 대출은 보수적으로 보세요.'
      : (score >= 70
        ? '고환율·고금리 부담이 큰 구간이에요. 환전·대출 모두 분할 접근이 안전해요.'
        : (score <= 35 ? '환율과 금리 부담이 비교적 완화돼 자금 조달이 수월한 편이에요.' : '환율과 금리가 평균 구간에서 숨 고르는 흐름이에요.'));

    return {
      score: score,
      easy: easyFx,
      chips: [
        '달러 ' + Math.round(fx).toLocaleString('ko-KR') + '원',
        '미 10년 ' + us10.toFixed(2) + '%'
      ],
      action: 'fx',
      cta: '환율 · 금리 · 거시 분석 ›'
    };
  }

  function calcBitcoinTemp() {
    var lv = cache.live || (window.ValusLiveFeed && window.ValusLiveFeed.getSnapshot ? window.ValusLiveFeed.getSnapshot() : null);
    var snap = (cache.macro && cache.macro.snapshots) ? cache.macro.snapshots : {};
    var fng = (lv && lv.fng && lv.fng.value != null)
      ? Number(lv.fng.value)
      : (snap.btc_fng != null ? Number(snap.btc_fng) : 50);
    var kimp = (lv && lv.crypto && lv.crypto.BTC && lv.crypto.BTC.kimpPct != null && isFinite(Number(lv.crypto.BTC.kimpPct)))
      ? Number(lv.crypto.BTC.kimpPct)
      : null;
    var coinList = (cache.coins && Array.isArray(cache.coins.items)) ? cache.coins.items : [];
    var coinTotal = coinList.length;
    if (kimp == null && coinList.length) {
      var kpArr = coinList.filter(function (c) { return c && c.kp != null && isFinite(Number(c.kp)) && Math.abs(Number(c.kp)) < 30; });
      if (kpArr.length) {
        kimp = kpArr.reduce(function (acc, c) { return acc + Number(c.kp); }, 0) / kpArr.length;
      }
    }

    // 김프 -4% -> 10점, 0% -> 45점, +5% -> 85점, +8% -> 100점
    var kimpScore = kimp != null ? clamp(45 + kimp * 8, 0, 100) : fng;
    var score = Math.round(clamp(fng * 0.80 + kimpScore * 0.20, 0, 100));

    var chips = ['심리 ' + Math.round(fng) + '점'];
    if (kimp != null) {
      chips.push(kimp >= 0 ? ('김프 +' + kimp.toFixed(1) + '%') : ('역프 ' + kimp.toFixed(1) + '%'));
    } else if (snap.btc_change_24h != null) {
      var c24 = Number(snap.btc_change_24h);
      chips.push('하루 ' + (c24 >= 0 ? '+' : '') + c24.toFixed(1) + '%');
    }
    if (coinTotal > 0) {
      var upCnt = coinList.filter(function (c) { return Number(c.ch) > 0; }).length;
      chips.push('상승 ' + Math.round((upCnt / coinTotal) * 100) + '%');
    }
    var easyBt = score <= 25
      ? '투자 심리가 꽁꽁 얼어 가격이 크게 식어 있어요.'
      : (score >= 75 ? '단기 열기가 뜨거워 변동성에 주의가 필요해요.' : '과열과 공포 사이에서 방향을 찾는 중이에요.');
    return {
      score: score,
      easy: easyBt,
      chips: chips,
      action: 'btc',
      cta: '코인 ' + (coinTotal || 698) + ' 전종목 · 김프 ›'
    };
  }

  function buildGaugeSvg(uid, score) {
    var s = clamp(Math.round(Number(score) || 0), 0, 100);
    // 0 -> -90deg (left), 50 -> 0deg (top), 100 -> +90deg (right)
    var deg = -90 + (s / 100) * 180;
    return '<svg class="vtg-svg" viewBox="0 0 220 132" role="img" aria-label="온도 ' + s + '도">' +
      '<defs>' +
        '<linearGradient id="vtg-grad-' + uid + '" x1="0%" y1="0%" x2="100%" y2="0%">' +
          '<stop offset="0%" stop-color="#2563eb"/>' +
          '<stop offset="28%" stop-color="#06b6d4"/>' +
          '<stop offset="50%" stop-color="#10b981"/>' +
          '<stop offset="74%" stop-color="#f59e0b"/>' +
          '<stop offset="100%" stop-color="#dc2626"/>' +
        '</linearGradient>' +
      '</defs>' +
      // 트랙 배경 아크
      '<path d="M 24 112 A 86 86 0 0 1 196 112" fill="none" stroke="#e5e8eb" stroke-width="15" stroke-linecap="round"/>' +
      // 온도 그라데이션 아크
      '<path d="M 24 112 A 86 86 0 0 1 196 112" fill="none" stroke="url(#vtg-grad-' + uid + ')" stroke-width="15" stroke-linecap="round"/>' +
      // 구간 구분선(20/40/60/80)
      '<g stroke="#ffffff" stroke-width="2" opacity="0.85">' +
        '<line x1="40" y1="61" x2="50" y2="68"/>' +
        '<line x1="83" y1="30" x2="87" y2="41"/>' +
        '<line x1="137" y1="30" x2="133" y2="41"/>' +
        '<line x1="180" y1="61" x2="170" y2="68"/>' +
      '</g>' +
      // 양끝·중앙 라벨 (아크와 겹침 0px · 쉬운 한국어)
      '<text x="16" y="130" font-size="9.5" font-weight="800" fill="#2563eb" text-anchor="start">싼 편</text>' +
      '<text x="110" y="11" font-size="9" font-weight="700" fill="#6b7684" text-anchor="middle">보통 50°</text>' +
      '<text x="204" y="130" font-size="9.5" font-weight="800" fill="#dc2626" text-anchor="end">비싼 편</text>' +
      // 바늘 (0도=-90deg, 100도=+90deg)
      '<g class="vtg-needle" style="transform:rotate(' + deg.toFixed(1) + 'deg);">' +
        '<polygon points="107,112 113,112 110.8,42 109.2,42" fill="#111827"/>' +
        '<circle cx="110" cy="112" r="7.5" fill="#111827"/>' +
        '<circle cx="110" cy="112" r="3" fill="#ffffff"/>' +
      '</g>' +
    '</svg>';
  }

  function buildMacroEasyHtml() {
    var lv = cache.live || (window.ValusLiveFeed && window.ValusLiveFeed.getSnapshot ? window.ValusLiveFeed.getSnapshot() : null);
    var snap = (cache.macro && cache.macro.snapshots) ? cache.macro.snapshots : null;
    if (!snap && !lv) return '';
    snap = snap || {};

    var usd = (lv && lv.fx && lv.fx.usdKrw > 500) ? Number(lv.fx.usdKrw) : Number(snap.usd_krw || 0);
    var jpy100 = Number(snap.jpy100_krw || 0);
    var eur = Number(snap.eur_krw || 0);
    var btcKrw = (lv && lv.crypto && lv.crypto.BTC && lv.crypto.BTC.krw > 1000000) ? Number(lv.crypto.BTC.krw) : Number(snap.btc_krw || 0);
    var us10 = snap.us_10y != null ? Number(snap.us_10y) : null;
    var spread = snap.us_spread_10y2y != null ? Number(snap.us_spread_10y2y) : null;
    var cpi = snap.us_cpi_yoy_pct != null ? Number(snap.us_cpi_yoy_pct) : null;
    var m2 = snap.us_m2_yoy_pct != null ? Number(snap.us_m2_yoy_pct) : null;

    var items = [];
    if (usd > 0) {
      items.push({
        name: '원/달러 환율',
        val: Math.round(usd).toLocaleString('ko-KR') + '원',
        tone: usd >= 1420 ? 'hot' : (usd >= 1360 ? 'warm' : (usd <= 1300 ? 'cool' : 'mid')),
        tag: usd >= 1420 ? '고환율 부담' : (usd >= 1360 ? '다소 높음' : (usd <= 1300 ? '환율 여유' : '안정 구간')),
        desc: usd >= 1420 ? '해외주식·유학·여행 환전 비용이 비싼 편이에요.' : (usd <= 1350 ? '과거 고점보다 안정돼 해외주식·환전 부담이 덜해요.' : '평균 범위에서 등락하며 방향을 보는 구간이에요.')
      });
    }
    if (jpy100 > 0) {
      items.push({
        name: '일본 100엔',
        val: Math.round(jpy100).toLocaleString('ko-KR') + '원',
        tone: jpy100 <= 880 ? 'cool' : (jpy100 >= 980 ? 'warm' : 'mid'),
        tag: jpy100 <= 880 ? '엔저 구간' : (jpy100 >= 980 ? '엔화 강세' : '보통 구간'),
        desc: jpy100 <= 880 ? '100엔 900원 아래라 일본 여행·엔화 환전이 유리해요.' : '예년 평균 수준으로 엔화 변동성을 지켜보는 구간이에요.'
      });
    }
    if (us10 != null && isFinite(us10)) {
      items.push({
        name: '미국 10년 국채',
        val: us10.toFixed(2) + '%',
        tone: us10 >= 4.7 ? 'hot' : (us10 >= 4.2 ? 'warm' : (us10 <= 3.7 ? 'cool' : 'mid')),
        tag: us10 >= 4.7 ? '고금리 압박' : (us10 >= 4.2 ? '금리 높음' : '금리 완화'),
        desc: us10 >= 4.7 ? '전 세계 대출·성장주 금리 기준이 높아 보수적 접근이 좋아요.' : '시중 대출·채권 금리 부담이 점차 낮아지는 흐름이에요.'
      });
    }
    if (spread != null && isFinite(spread)) {
      items.push({
        name: '장단기 금리차',
        val: (spread >= 0 ? '+' : '') + spread.toFixed(2) + '%p',
        tone: spread < 0 ? 'hot' : (spread < 0.25 ? 'mid' : 'cool'),
        tag: spread < 0 ? '역전 경보' : '역전 해소',
        desc: spread < 0 ? '단기 금리가 더 높아 경기 둔화 신호로 읽히는 구간이에요.' : '장기 금리가 더 높은 정상 구조로 침체 경보가 완화됐어요.'
      });
    }
    if (cpi != null && isFinite(cpi)) {
      items.push({
        name: '미국 물가(CPI)',
        val: cpi.toFixed(2) + '%',
        tone: cpi >= 3.5 ? 'hot' : (cpi >= 2.7 ? 'warm' : 'mid'),
        tag: cpi >= 3.5 ? '물가 높음' : (cpi >= 2.7 ? '목표 상회' : '물가 안정'),
        desc: cpi >= 3.0 ? '연준 목표(2%)보다 높아 금리 인하 속도가 신중할 수 있어요.' : '물가 압력이 진정되며 금리 완화 여력이 커지는 흐름이에요.'
      });
    }
    if (m2 != null && isFinite(m2)) {
      items.push({
        name: '글로벌 돈풀기(M2)',
        val: (m2 >= 0 ? '+' : '') + m2.toFixed(2) + '%',
        tone: m2 >= 4 ? 'mid' : (m2 < 0 ? 'cool' : 'warm'),
        tag: m2 >= 4 ? '유동성 증가' : (m2 < 0 ? '유동성 축소' : '완만 증가'),
        desc: m2 >= 4 ? '시중에 도는 돈이 늘어나 자산 가격 하단을 받쳐주는 편이에요.' : '시중 자금 증가가 둔화돼 현금 흐름 관리가 중요해요.'
      });
    }
    if (!items.length) return '';

    var amt = Number(cache.fxKrwAmt) || 1000000;
    var presets = [
      { v: 1000000, lbl: '100만원' },
      { v: 10000000, lbl: '1천만원' },
      { v: 50000000, lbl: '5천만원' },
      { v: 100000000, lbl: '1억원' }
    ];
    var vooUsd = (cache.quotes && cache.quotes.assets && cache.quotes.assets.us_voo && Number(cache.quotes.assets.us_voo.price)) || 0;
    var eqChips = [];
    if (usd > 0) eqChips.push('<span class="vtg-fx-eq">🇺🇸 <strong>$' + Math.round(amt / usd).toLocaleString('ko-KR') + '</strong></span>');
    if (jpy100 > 0) eqChips.push('<span class="vtg-fx-eq">🇯🇵 <strong>¥' + Math.round((amt / jpy100) * 100).toLocaleString('ko-KR') + '</strong></span>');
    if (eur > 0) eqChips.push('<span class="vtg-fx-eq">🇪🇺 <strong>€' + Math.round(amt / eur).toLocaleString('ko-KR') + '</strong></span>');
    if (usd > 0 && vooUsd > 0) {
      var vooSh = amt / (vooUsd * usd);
      eqChips.push('<span class="vtg-fx-eq">📈 S&amp;P500(VOO) <strong>' + (vooSh >= 10 ? Math.floor(vooSh).toLocaleString('ko-KR') : vooSh.toFixed(1)) + '주</strong></span>');
    }
    if (btcKrw > 0) eqChips.push('<span class="vtg-fx-eq">₿ <strong>' + (amt / btcKrw).toFixed(4) + ' BTC</strong></span>');

    return '<div class="vtg-macro-box" aria-label="어려운 거시·환율 지표 쉬운 1줄 번역">' +
      '<div class="vtg-macro-top">' +
        '<span class="vtg-macro-ttl">🚦 어려운 경제 지표, 쉬운 말 1줄 번역</span>' +
        '<span class="vtg-macro-sub">미 연준(FRED)·공식 환율 실시간 반영</span>' +
      '</div>' +
      '<div class="vtg-macro-grid">' +
        items.map(function (it) {
          return '<div class="vtg-mc-card">' +
            '<div class="vtg-mc-row">' +
              '<span class="vtg-mc-name">' + esc(it.name) + '</span>' +
              '<span class="vtg-badge ' + it.tone + '">' + esc(it.tag) + '</span>' +
            '</div>' +
            '<div class="vtg-mc-val">' + esc(it.val) + '</div>' +
            '<div class="vtg-mc-desc">' + esc(it.desc) + '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
      (eqChips.length
        ? ('<div class="vtg-fx-strip">' +
            '<div class="vtg-fx-l">' +
              '<span class="vtg-fx-lbl">💱 지금 내 원화로 얼마?</span>' +
              '<div class="vtg-fx-tabs">' +
                presets.map(function (p) {
                  return '<button type="button" class="vtg-fx-tab' + (amt === p.v ? ' is-on' : '') + '" data-vtg-fxamt="' + p.v + '">' + p.lbl + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div class="vtg-fx-eqs">' + eqChips.join('') + '</div>' +
          '</div>')
        : '') +
    '</div>';
  }

  function renderInto(host) {
    if (!host) return;
    var re = calcRealEstateTemp();
    var st = calcStockTemp();
    var fx = calcFxRateTemp();
    var bt = calcBitcoinTemp();

    var cards = [
      { id: 're', title: '🏠 부동산', data: re },
      { id: 'st', title: '📈 주식', data: st },
      { id: 'fx', title: '💱 환율·금리', data: fx },
      { id: 'bt', title: '₿ 코인', data: bt }
    ];

    host.innerHTML =
      '<section class="vtg-wrap" aria-label="4대 경제 실시간 과열 및 저평가 온도계">' +
        '<div class="vtg-head">' +
          '<div class="vtg-head-l">' +
            '<h2 class="vtg-title">🌡️ 지금 비쌀까, 쌀까? 4대 경제 온도계</h2>' +
            '<span class="vtg-sub">부동산·주식·환율/금리·코인 과열/저평가를 3초 만에 확인하세요 (파랑=싼 편 ↔ 빨강=비싼 편)</span>' +
          '</div>' +
          '<div class="vtg-head-r">' +
            '<span class="vtg-legend"><span>싼 편</span><span class="vtg-lg-bar" aria-hidden="true"></span><span>비싼 편</span></span>' +
            '<button type="button" class="vtg-info-btn" id="vtg-copy-btn">' + (cache.copied ? '✓ 복사됨' : '📋 온도 복사') + '</button>' +
            '<a href="./decision-board.html" class="vtg-info-btn" id="vtg-decision-link" style="text-decoration:none;background:#eef4ff;border-color:#bfdbfe;color:#1d4ed8;">🚦 쉬운 지표 신호등 ›</a>' +
            '<button type="button" class="vtg-info-btn" id="vtg-method-btn">' + (cache.showMethod ? '기준 닫기' : '어떻게 계산?') + '</button>' +
          '</div>' +
        '</div>' +

        '<div class="vtg-grid">' +
          cards.map(function (c) {
            var t = thermalTier(c.data.score);
            return '<button type="button" class="vtg-card" data-vtg-act="' + c.data.action + '">' +
              '<div class="vtg-card-top">' +
                '<span class="vtg-asset">' + c.title + '</span>' +
                '<span class="vtg-badge ' + t.cls + '">' + esc(t.label) + '</span>' +
              '</div>' +
              '<div class="vtg-svg-box">' + buildGaugeSvg(c.id, c.data.score) + '</div>' +
              '<div class="vtg-score-row"><span class="vtg-score ' + t.cls + '">' + c.data.score + '</span><span class="vtg-unit">°C</span></div>' +
              (c.data.easy ? '<p class="vtg-easy">' + esc(c.data.easy) + '</p>' : '') +
              '<div class="vtg-metrics">' +
                c.data.chips.map(function (ch) { return '<span class="vtg-chip">' + esc(ch) + '</span>'; }).join('') +
              '</div>' +
              '<span class="vtg-go">' + esc(c.data.cta) + '</span>' +
            '</button>';
          }).join('') +
        '</div>' +

        (function () {
          // v189.0: 내 실제 순자산 비중(로컬) + 3대 프리셋 오늘 체감 온도 1초 계산 바
          var myMix = readMyPortfolioMix();
          var allMix = myMix ? [myMix].concat(MIX_PRESETS) : MIX_PRESETS;
          var curMix = allMix.find(function (m) { return m.id === cache.mixId; }) || (myMix || MIX_PRESETS[1]);
          var mixScore = Math.round(
            re.score * curMix.wRe +
            st.score * curMix.wSt +
            bt.score * curMix.wBt +
            50 * curMix.wCash
          );
          var mt = thermalTier(mixScore);
          var mixNote = mixScore <= 35
            ? '내 자산 비중 기준 시장이 꽤 차분하게 식어 있는 구간이에요.'
            : (mixScore >= 68 ? '내 자산 비중 기준 단기 열기가 다소 높은 편이라 리밸런싱을 점검해 보세요.' : '내 자산 비중 기준 과열도 침체도 아닌 균형 잡힌 온도예요.');
          return '<div class="vtg-mix-bar" aria-label="내 자산 비중별 오늘 체감 온도">' +
            '<div class="vtg-mix-top">' +
              '<span class="vtg-mix-lbl">🎯 내 자산 비중별 오늘 체감 온도</span>' +
              '<div class="vtg-mix-chips">' +
                allMix.map(function (m) {
                  return '<button type="button" class="vtg-mix-chip' + (m.id === curMix.id ? ' is-on' : '') + '" data-vtg-mix="' + m.id + '">' + esc(m.label) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div class="vtg-mix-res">' +
              '<div class="vtg-mix-left">' +
                '<strong class="vtg-mix-num ' + mt.cls + '">' + mixScore + '°C</strong>' +
                '<span class="vtg-badge ' + mt.cls + '">' + esc(mt.label) + '</span>' +
                '<span class="vtg-mix-note">' + esc(mixNote) + '</span>' +
              '</div>' +
              '<a class="vtg-mix-link" href="./portfolio.html">💼 내 실제 비중 입력 ›</a>' +
            '</div>' +
          '</div>';
        })() +

        buildMacroEasyHtml() +

        (cache.showMethod
          ? ('<div class="vtg-method">' +
              '<div><strong>• 부동산 온도</strong>: 전국 핵심 501개 단지 실거래 전고점 회복률(50%) + 평균 전세가율 밸류(30%) + 최근 변동 추세(20%) 합산</div>' +
              '<div><strong>• 주식 온도</strong>: 코스피·코스닥(50%) + S&amp;P500·나스닥(50%) 4대 대표 지수의 52주 최고·최저 대비 현재 위치(%)</div>' +
              '<div><strong>• 환율·금리 온도</strong>: 실시간 원/달러 환율 위치(60%, 1,220~1,480원) + 미 10년 국채금리 부담도(40%, 3.0~5.5%) 합산</div>' +
              '<div><strong>• 코인 온도</strong>: 글로벌 공포·탐욕 지수(80%) + 업비트·바이낸스 전종목 실시간 김치프리미엄 과열도(20%) 합산</div>' +
            '</div>')
          : '') +

        '<div class="vtg-disc">※ 공개 지수·실거래 회복률·공포탐욕 지수 기반의 참고 온도계이며, 특정 자산의 매수·매도 권유나 저점·고점 보장이 아닙니다.</div>' +
      '</section>';

    host.querySelectorAll('[data-vtg-act]').forEach(function (btn) {
      btn.onclick = function () {
        var act = btn.dataset.vtgAct;
        if (act === 'map') {
          var mEl = document.getElementById('valus-nationwide-map-mount');
          if (mEl) {
            mEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
          }
        }
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory(act);
      };
    });
    var mBtn = host.querySelector('#vtg-method-btn');
    if (mBtn) {
      mBtn.onclick = function () {
        cache.showMethod = !cache.showMethod;
        renderInto(host);
      };
    }
    var cpBtn = host.querySelector('#vtg-copy-btn');
    if (cpBtn) {
      cpBtn.onclick = function () {
        var snap = (cache.macro && cache.macro.snapshots) ? cache.macro.snapshots : {};
        var macroTail = (snap.usd_krw && snap.us_10y)
          ? ('\n• 📊 핵심 지표: 원/달러 ' + Math.round(snap.usd_krw).toLocaleString('ko-KR') + '원 · 100엔 ' + Math.round(snap.jpy100_krw || 0) + '원 · 미10년 ' + Number(snap.us_10y).toFixed(2) + '% · BTC심리 ' + (snap.btc_fng || '-'))
          : '';
        var txt = '[VALUS 오늘 4대 경제 온도계]\n' +
          '• 🏠 부동산: ' + re.score + '°C (' + thermalTier(re.score).label + ') — ' + (re.easy || '') + '\n' +
          '• 📈 주식: ' + st.score + '°C (' + thermalTier(st.score).label + ') — ' + (st.easy || '') + '\n' +
          '• 💱 환율·금리: ' + fx.score + '°C (' + thermalTier(fx.score).label + ') — ' + (fx.easy || '') + '\n' +
          '• ₿ 코인: ' + bt.score + '°C (' + thermalTier(bt.score).label + ') — ' + (bt.easy || '') + macroTail;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).catch(function () {});
        }
        cache.copied = true;
        renderInto(host);
        setTimeout(function () { cache.copied = false; refreshAll(); }, 1800);
      };
    }
    host.querySelectorAll('[data-vtg-mix]').forEach(function (mb) {
      mb.onclick = function () {
        cache.mixId = mb.getAttribute('data-vtg-mix') || 'balanced';
        renderInto(host);
      };
    });
    host.querySelectorAll('[data-vtg-fxamt]').forEach(function (fb) {
      fb.onclick = function () {
        cache.fxKrwAmt = Number(fb.getAttribute('data-vtg-fxamt')) || 1000000;
        renderInto(host);
      };
    });
  }

  function refreshAll() {
    var host = document.getElementById('valus-temp-gauges-mount');
    if (host) renderInto(host);
  }

  function hydrateData() {
    var t = Math.floor(Date.now() / 60000);
    fetch('./apartments_kr.json?v=690')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d) { cache.apts = d; refreshAll(); } })
      .catch(function () {});

    fetch('./market_quotes.json?t=' + t)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d) { cache.quotes = d; refreshAll(); } })
      .catch(function () {});

    fetch('./macro_pulse.json?t=' + t)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d) { cache.macro = d; refreshAll(); } })
      .catch(function () {});

    fetch('./coins_all/coins_master.json?t=' + t)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d) { cache.coins = d; refreshAll(); } })
      .catch(function () {});
  }

  function mount(target) {
    var el = typeof target === 'string' ? document.getElementById(target) : target;
    if (!el) return;
    renderInto(el);
  }

  window.ValusTempGauges = {
    mount: mount,
    refresh: refreshAll
  };

  window.addEventListener('valus:live-updated', function (ev) {
    if (ev && ev.detail) {
      cache.live = ev.detail;
      if (ev.detail.quotes) cache.quotes = ev.detail.quotes;
      refreshAll();
    }
  });

  window.addEventListener('DOMContentLoaded', function () {
    hydrateData();
    refreshAll();
    // 홈 피드가 리렌더될 때마다 온도계 마운트 포인트 자동 유지
    var feed = document.getElementById('vtoss-home-feed');
    if (feed && typeof MutationObserver !== 'undefined') {
      var mo = new MutationObserver(function () {
        var el = document.getElementById('valus-temp-gauges-mount');
        if (el && !el.querySelector('.vtg-wrap')) renderInto(el);
      });
      mo.observe(feed, { childList: true });
    }
  });
})();
