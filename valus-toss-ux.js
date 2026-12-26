/**
 * VALUS LAB v55.0 — 진짜 올인원: 홍보문구 0줄 · 0.3초 실시간 라이브 홈 (valus-toss-ux.js)
 * - 최상단 즉시 검색창(아파트 입력 엔터 → 지도 비행 + 올인원 상세 바로 오픈!) + ⚡ 30초 내 한도
 * - 좌측 실시간 인기 아파트 5곳(클릭 시 지도+시세+세금+DSR+수수료+전세안전 올인원 즉시 오픈)
 * - 우측 실시간 주식·비트코인·환율·내 순자산(🙈 숨기기 토글)
 */
(function () {
  'use strict';

  if (window.ValusTossUX) return;

  var PRIVACY_KEY = 'valus_toss_hide_money_v1';
  var NW_KEY = 'valus_vsl_networth_v1';

  var TOP_APTS_PREVIEW = [
    { id: 'gn_onebailey_ref', name: '래미안 원베일리', loc: '서초 반포 · 2,990세대', price: '46.5억', chg: '+5.4%' },
    { id: 'gn_dh_firstier', name: '디에이치 퍼스티어 아이파크', loc: '강남 개포 · 6,702세대', price: '36.2억', chg: '+4.7%' },
    { id: 'gn_jamsil_elss', name: '잠실 엘스', loc: '송파 잠실 · 5,678세대', price: '28.4억', chg: '+3.4%' },
    { id: 'gn_olympic_f', name: '올림픽파크포레온', loc: '강동 둔촌 · 12,032세대', price: '24.8억', chg: '+4.3%' },
    { id: 'mp_maraepu', name: '마포 래미안 푸르지오', loc: '마포 아현 · 3,885세대', price: '21.8억', chg: '+3.3%' }
  ];

  var state = {
    hideMoney: false,
    macro: null,
    live: null,
    quotes: null,
    topApts: TOP_APTS_PREVIEW.slice(),
    regionalApts: [],
    newhighApts: [],
    dropApts: [],
    aptTab: 'capital',    // 'capital' | 'regional' | 'newhigh' | 'drop'
    assetTab: 'core',     // 'core' | 'kr' | 'us' | 'coin'
    topCoins: [],
    aptCount: 501,
    stockCount: 16537,
    coinCount: 700,
    briefings: [],
    wizStep: 1,
    wizIncome: 9000,
    wizCash: 25000,
    wizDebt: 0,
    marketTab: 'summary', // 'summary' | 'gauges' | 'pulse'
    moreTab: 'tools',     // 'tools' | 'brief' | 'dwell'
    toolGroup: 'season'   // 'season' | 'estate' | 'wealth'
  };

  function esc(v) {
    if (window.ValusSecurity && typeof window.ValusSecurity.escHtml === 'function') {
      return window.ValusSecurity.escHtml(v);
    }
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function readJson(key, fallback) {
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

  function fmtMan(v) {
    var n = Math.round(Number(v) || 0);
    var sign = n < 0 ? '-' : '';
    var a = Math.abs(n);
    if (a >= 10000) {
      var eok = Math.floor(a / 10000);
      var rem = a % 10000;
      return sign + eok.toLocaleString('ko-KR') + '억' + (rem > 0 ? ' ' + rem.toLocaleString('ko-KR') + '만' : '');
    }
    return sign + a.toLocaleString('ko-KR') + '만';
  }

  function maskMoney(txt) {
    return state.hideMoney ? '금액 숨김' : txt;
  }

  function getNetWorthMan() {
    var nw = readJson(NW_KEY, {
      items: [
        { cat: 'estate', amt: 95000 },
        { cat: 'stock', amt: 8500 },
        { cat: 'cash', amt: 5500 },
        { cat: 'crypto', amt: 1500 },
        { cat: 'debt', amt: 44500 }
      ]
    });
    var gross = 0, debt = 0;
    (nw.items || []).forEach(function (it) {
      var a = Math.max(0, Number(it.amt) || 0);
      if (it.cat === 'debt') debt += a;
      else gross += a;
    });
    return gross - debt;
  }

  function calcSafeBuyPower(incomeMan, cashMan, existingDebtMan) {
    var stressRate = (4.2 + 1.5) / 100 / 12;
    var n = 360;
    var existingAnnual = existingDebtMan * 0.068;
    var maxAnnualPmt = Math.max(0, incomeMan * 0.40 - existingAnnual);
    var maxMonthly = maxAnnualPmt / 12;
    var factor = (stressRate * Math.pow(1 + stressRate, n)) / (Math.pow(1 + stressRate, n) - 1);
    var maxLoan = Math.round(maxMonthly / factor);
    var safeMaxPrice = Math.round((cashMan + maxLoan) * 0.96);
    return { maxLoan: maxLoan, safeMaxPrice: safeMaxPrice };
  }

  function ensureWizardModal() {
    var bd = document.getElementById('vtoss-modal-bd');
    if (bd) return bd;
    bd = document.createElement('div');
    bd.id = 'vtoss-modal-bd';
    bd.className = 'vtoss-modal-bd';
    bd.setAttribute('role', 'dialog');
    bd.setAttribute('aria-modal', 'true');
    bd.setAttribute('aria-label', '30초 내집마련 한도 마법사');
    bd.innerHTML = '<div class="vtoss-modal" id="vtoss-modal"></div>';
    bd.addEventListener('click', function (e) { if (e.target === bd) closeWizard(); });
    document.body.appendChild(bd);
    return bd;
  }

  function closeWizard() {
    var bd = document.getElementById('vtoss-modal-bd');
    if (bd) bd.classList.remove('open');
  }

  function renderWizard() {
    var bd = ensureWizardModal();
    var box = document.getElementById('vtoss-modal');
    if (!box) return;

    var step = state.wizStep;
    var pct = step === 1 ? 33 : (step === 2 ? 66 : (step === 3 ? 90 : 100));

    if (step === 1) {
      box.innerHTML =
        '<div class="vtoss-progress"><div class="vtoss-progress-bar" style="width:' + pct + '%"></div></div>' +
        '<h3 class="vtoss-step-q">세전 연봉(부부 합산)이<br/>얼마인가요?</h3>' +
        '<p class="vtoss-step-hint">입력값은 서버로 전송되지 않고 이 기기에서만 계산돼요.</p>' +
        '<div class="vtoss-big-input-wrap">' +
          '<input type="number" id="vt-wiz-inp" class="vtoss-big-input" value="' + state.wizIncome + '" step="500" min="0" inputmode="numeric" />' +
          '<span class="vtoss-big-unit">만원</span>' +
        '</div>' +
        '<div class="vtoss-add-pills">' +
          '<button type="button" class="vtoss-pill-add" data-add="1000">+1,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-add="3000">+3,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-set="6000">6,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-set="12000">1.2억</button>' +
        '</div>' +
        '<div class="vtoss-modal-actions">' +
          '<button type="button" class="vtoss-btn-sub" id="vt-wiz-close">닫기</button>' +
          '<button type="button" class="vtoss-btn-primary" id="vt-wiz-next">다음</button>' +
        '</div>';
    } else if (step === 2) {
      box.innerHTML =
        '<div class="vtoss-progress"><div class="vtoss-progress-bar" style="width:' + pct + '%"></div></div>' +
        '<h3 class="vtoss-step-q">지금 바로 쓸 수 있는<br/>현금은 얼마인가요?</h3>' +
        '<p class="vtoss-step-hint">예·적금, 주식, 현재 전세 보증금 회수액을 합산해 보세요.</p>' +
        '<div class="vtoss-big-input-wrap">' +
          '<input type="number" id="vt-wiz-inp" class="vtoss-big-input" value="' + state.wizCash + '" step="1000" min="0" inputmode="numeric" />' +
          '<span class="vtoss-big-unit">만원</span>' +
        '</div>' +
        '<div class="vtoss-add-pills">' +
          '<button type="button" class="vtoss-pill-add" data-add="5000">+5,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-add="10000">+1억</button>' +
          '<button type="button" class="vtoss-pill-add" data-set="20000">2억</button>' +
          '<button type="button" class="vtoss-pill-add" data-set="40000">4억</button>' +
        '</div>' +
        '<div class="vtoss-modal-actions">' +
          '<button type="button" class="vtoss-btn-sub" id="vt-wiz-prev">이전</button>' +
          '<button type="button" class="vtoss-btn-primary" id="vt-wiz-next">다음</button>' +
        '</div>';
    } else if (step === 3) {
      box.innerHTML =
        '<div class="vtoss-progress"><div class="vtoss-progress-bar" style="width:' + pct + '%"></div></div>' +
        '<h3 class="vtoss-step-q">유지할 기존 신용·마통<br/>대출이 있나요?</h3>' +
        '<p class="vtoss-step-hint">없다면 0만원 그대로 두고 바로 결과를 확인하세요.</p>' +
        '<div class="vtoss-big-input-wrap">' +
          '<input type="number" id="vt-wiz-inp" class="vtoss-big-input" value="' + state.wizDebt + '" step="500" min="0" inputmode="numeric" />' +
          '<span class="vtoss-big-unit">만원</span>' +
        '</div>' +
        '<div class="vtoss-add-pills">' +
          '<button type="button" class="vtoss-pill-add" data-set="0">없음 (0원)</button>' +
          '<button type="button" class="vtoss-pill-add" data-add="3000">+3,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-add="5000">+5,000만</button>' +
          '<button type="button" class="vtoss-pill-add" data-set="10000">1억</button>' +
        '</div>' +
        '<div class="vtoss-modal-actions">' +
          '<button type="button" class="vtoss-btn-sub" id="vt-wiz-prev">이전</button>' +
          '<button type="button" class="vtoss-btn-primary" id="vt-wiz-next">내 한도 확인하기</button>' +
        '</div>';
    } else {
      var res = calcSafeBuyPower(state.wizIncome, state.wizCash, state.wizDebt);
      box.innerHTML =
        '<div class="vtoss-progress"><div class="vtoss-progress-bar" style="width:100%;background:#027a48;"></div></div>' +
        '<div style="font-size:0.78rem;font-weight:800;color:#3182f6;margin-bottom:6px;">2026 스트레스 DSR 3단계 기준</div>' +
        '<h3 class="vtoss-step-q">최대 <span style="color:#3182f6;">' + fmtMan(res.safeMaxPrice) + '원</span><br/>아파트까지 안전해요</h3>' +
        '<p class="vtoss-step-hint">취득세·중개비(약 4%)를 따로 빼둔 안전한 매수 상한가예요.</p>' +
        '<div style="background:#f9fafb;border-radius:16px;padding:14px 16px;margin-bottom:18px;display:flex;flex-direction:column;gap:8px;font-size:0.86rem;">' +
          '<div style="display:flex;justify-content:space-between;"><span style="color:#6b7684;">내 보유 현금</span><strong>' + fmtMan(state.wizCash) + '원</strong></div>' +
          '<div style="display:flex;justify-content:space-between;"><span style="color:#6b7684;">DSR 주담대 최대 한도</span><strong style="color:#3182f6;">+' + fmtMan(res.maxLoan) + '원</strong></div>' +
          '<div style="display:flex;justify-content:space-between;padding-top:8px;border-top:1px solid #e5e8eb;"><span style="color:#191f28;font-weight:800;">안전 매수 상한가</span><strong style="color:#027a48;font-size:1rem;">' + fmtMan(res.safeMaxPrice) + '원</strong></div>' +
        '</div>' +
        '<div class="vtoss-modal-actions">' +
          '<button type="button" class="vtoss-btn-sub" id="vt-wiz-reset">다시 입력</button>' +
          '<button type="button" class="vtoss-btn-primary" id="vt-wiz-go-map">이 예산 아파트 지도 보기 →</button>' +
        '</div>';
    }

    bd.classList.add('open');
    var inp = box.querySelector('#vt-wiz-inp');
    box.querySelectorAll('[data-add]').forEach(function (b) {
      b.onclick = function () { if (inp) inp.value = Math.max(0, (Number(inp.value) || 0) + Number(b.dataset.add)); };
    });
    box.querySelectorAll('[data-set]').forEach(function (b) {
      b.onclick = function () { if (inp) inp.value = Number(b.dataset.set); };
    });
    var closeBtn = box.querySelector('#vt-wiz-close');
    if (closeBtn) closeBtn.onclick = closeWizard;
    var prevBtn = box.querySelector('#vt-wiz-prev');
    if (prevBtn) prevBtn.onclick = function () { state.wizStep = Math.max(1, step - 1); renderWizard(); };
    var nextBtn = box.querySelector('#vt-wiz-next');
    if (nextBtn) {
      nextBtn.onclick = function () {
        var val = Math.max(0, Number(inp && inp.value) || 0);
        if (step === 1) state.wizIncome = val;
        else if (step === 2) state.wizCash = val;
        else if (step === 3) state.wizDebt = val;
        state.wizStep = step + 1;
        renderWizard();
      };
    }
    var resetBtn = box.querySelector('#vt-wiz-reset');
    if (resetBtn) resetBtn.onclick = function () { state.wizStep = 1; renderWizard(); };
    var goMapBtn = box.querySelector('#vt-wiz-go-map');
    if (goMapBtn) {
      goMapBtn.onclick = function () {
        var r = calcSafeBuyPower(state.wizIncome, state.wizCash, state.wizDebt);
        var uk = Math.max(2, Math.round((r.safeMaxPrice / 10000) * 10) / 10);
        try { localStorage.setItem('valus_my_budget_uk', String(uk)); } catch (e) {}
        closeWizard();
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory('map');
        setTimeout(function () {
          try { window.dispatchEvent(new CustomEvent('valus:budget-updated', { detail: { budgetUk: uk, enable: true } })); } catch (e) {}
          if (window.ValusHogangnonoAll && window.ValusHogangnonoAll.setBudgetFilter) {
            window.ValusHogangnonoAll.setBudgetFilter(uk, true);
          }
        }, 260);
      };
    }
  }

  function openWizard() {
    state.wizStep = 1;
    renderWizard();
  }

  function jumpToAptOnMap(aptId) {
    if (typeof window.jumpToCategory === 'function') window.jumpToCategory('map');
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (window.ValusHogangnonoAll && window.ValusHogangnonoAll.getCount && window.ValusHogangnonoAll.getCount() > 0) {
        clearInterval(t);
        window.ValusHogangnonoAll.openApt(aptId, true);
      } else if (tries > 25) {
        clearInterval(t);
      }
    }, 180);
  }

  function renderFeed(host) {
    var m = state.macro && state.macro.snapshots ? state.macro.snapshots : null;
    var lv = state.live || (window.ValusLiveFeed && window.ValusLiveFeed.getSnapshot ? window.ValusLiveFeed.getSnapshot() : null);
    var q = state.quotes || (lv && lv.quotes) || null;

    var fxVal = (lv && lv.fx && lv.fx.usdKrw > 500) ? lv.fx.usdKrw : (m && m.usd_krw ? Number(m.usd_krw) : 1319.3);
    var usdTxt = Number(fxVal).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '원';
    var fxSub = (lv && lv.sourcesOk && lv.sourcesOk.fx && lv.lastSyncKst) ? ('실시간 · ' + lv.lastSyncKst.slice(0, 5)) : '실시간 공개 환율';

    var us10Txt = m && m.us_10y ? Number(m.us_10y).toFixed(2) + '%' : '5.01%';
    var fedTxt = m && m.fed_funds ? Number(m.fed_funds).toFixed(2) + '%' : '3.88%';

    var btcKrwVal = (lv && lv.crypto && lv.crypto.BTC && lv.crypto.BTC.krw > 0) ? lv.crypto.BTC.krw : (m && m.btc_krw ? Number(m.btc_krw) : 62930249);
    var btcUsdVal = (lv && lv.crypto && lv.crypto.BTC && lv.crypto.BTC.usd > 0) ? lv.crypto.BTC.usd : (m && m.btc_usd ? Number(m.btc_usd) : 47618);
    var btcChgNum = (lv && lv.crypto && lv.crypto.BTC && lv.sourcesOk && lv.sourcesOk.upbit) ? lv.crypto.BTC.chgKrw : (m && m.btc_change_24h != null ? Number(m.btc_change_24h) : 0);
    var kimpVal = (lv && lv.crypto && lv.crypto.BTC && isFinite(lv.crypto.BTC.kimpPct)) ? lv.crypto.BTC.kimpPct : null;

    var btcTxt = Math.round(btcKrwVal / 10000).toLocaleString('ko-KR') + '만원';
    var btcUsdTxt = '$' + Math.round(btcUsdVal).toLocaleString('en-US');
    var btcChg = (btcChgNum >= 0 ? '+' : '') + Number(btcChgNum).toFixed(2) + '%';
    var kimpTxt = kimpVal != null ? ('김프 ' + (kimpVal >= 0 ? '+' : '') + kimpVal.toFixed(2) + '%') : '';
    var fngVal = (lv && lv.fng && lv.fng.value != null) ? lv.fng.value : (m && m.btc_fng != null ? m.btc_fng : 5);
    var fngTxt = '공포·탐욕 ' + fngVal;

    // 한국·미국 주식 및 대표 5대 자산 실제 시세 연동 (중복 0%)
    var kospi = q && q.indices && q.indices.idx_kospi ? q.indices.idx_kospi : null;
    var sp500 = q && q.indices && q.indices.idx_sp500 ? q.indices.idx_sp500 : null;
    var nasdaq = q && q.indices && q.indices.idx_nasdaq ? q.indices.idx_nasdaq : null;
    var krPriceTxt = kospi ? Number(kospi.price).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '-';
    var krChgNum = kospi ? Number(kospi.chg_pct) : 0;
    var krChgTxt = kospi ? ((krChgNum >= 0 ? '+' : '') + krChgNum.toFixed(2) + '%') : '';
    var spPriceTxt = sp500 ? Number(sp500.price).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '-';
    var spChgNum = sp500 ? Number(sp500.chg_pct) : 0;
    var spChgTxt = sp500 ? ((spChgNum >= 0 ? '+' : '') + spChgNum.toFixed(2) + '%') : '';
    var nqPriceTxt = nasdaq ? Number(nasdaq.price).toLocaleString('ko-KR', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : '-';
    var nqChgNum = nasdaq ? Number(nasdaq.chg_pct) : 0;
    var nqChgTxt = nasdaq ? ((nqChgNum >= 0 ? '+' : '') + nqChgNum.toFixed(2) + '%') : '';

    var assetsMap = (q && q.assets) ? q.assets : {};
    function pickAsset(id, fallbackName, fallbackSub, act, isUsd, sym) {
      var a = assetsMap[id];
      var priceStr = '-';
      var chgNum = 0;
      var chgStr = '시세 조회';
      if (a && a.price != null) {
        priceStr = isUsd
          ? ('$' + Number(a.price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
          : (Math.round(Number(a.price)).toLocaleString('ko-KR') + '원');
        chgNum = Number(a.chg_pct || 0);
        chgStr = (chgNum >= 0 ? '+' : '') + chgNum.toFixed(2) + '%';
      }
      return { name: (a && a.name) || fallbackName, sub: fallbackSub, price: priceStr, chgNum: chgNum, chgStr: chgStr, act: act, sym: sym || '' };
    }
    var marketRows = [
      pickAsset('kr_005930', '삼성전자', '한국주식 · 반도체 대장', 'kr', false, '005930'),
      pickAsset('kr_000660', 'SK하이닉스', '한국주식 · HBM · AI', 'kr', false, '000660'),
      pickAsset('us_nvda', '엔비디아 (NVDA)', '미국주식 · AI 반도체', 'us', true, 'NVDA'),
      pickAsset('us_voo', 'S&P 500 ETF (VOO)', '미국지수 · 장기 적립', 'us', true, 'VOO'),
      {
        name: '비트코인 (BTC)',
        sub: (kimpTxt ? (kimpTxt + ' · ') : '시세 갱신중 · ') + fngTxt,
        price: btcTxt,
        chgNum: btcChgNum,
        chgStr: btcChg,
        act: 'btc',
        sym: 'BTC'
      }
    ];
    var krTopRows = [
      pickAsset('kr_005930', '삼성전자', 'KOSPI · 반도체 대장', 'kr', false, '005930'),
      pickAsset('kr_000660', 'SK하이닉스', 'KOSPI · HBM · AI', 'kr', false, '000660'),
      pickAsset('kr_005380', '현대차', 'KOSPI · 자동차·로보틱스', 'kr', false, '005380'),
      pickAsset('kr_105560', 'KB금융', 'KOSPI · 밸류업 배당', 'kr', false, '105560'),
      pickAsset('kr_035420', 'NAVER', 'KOSPI · AI·플랫폼', 'kr', false, '035420')
    ];
    var usTopRows = [
      pickAsset('us_nvda', '엔비디아 (NVDA)', 'NASDAQ · AI 반도체', 'us', true, 'NVDA'),
      pickAsset('us_aapl', '애플 (AAPL)', 'NASDAQ · 글로벌 빅테크', 'us', true, 'AAPL'),
      pickAsset('us_msft', '마이크로소프트 (MSFT)', 'NASDAQ · 클라우드·AI', 'us', true, 'MSFT'),
      pickAsset('us_tsla', '테슬라 (TSLA)', 'NASDAQ · 전기차·자율주행', 'us', true, 'TSLA'),
      pickAsset('us_qqq', '나스닥 100 (QQQ)', '미국 ETF · 기술주 대표', 'us', true, 'QQQ')
    ];
    var activeMarketRows = state.assetTab === 'kr'
      ? krTopRows
      : (state.assetTab === 'us'
        ? usTopRows
        : (state.assetTab === 'coin' && state.topCoins.length ? state.topCoins : marketRows));

    var briefItems = Array.isArray(state.briefings) ? state.briefings.slice(0, 4) : [];

    var briefHtml = briefItems.length
      ? briefItems.map(function (b) {
          var href = b.slug ? ('./briefings/' + encodeURIComponent(b.slug) + '.html') : './briefings/';
          return (
            '<a class="vtoss-row" href="' + href + '" style="text-decoration:none;color:inherit;">' +
              '<span class="vtoss-row-left" style="min-width:0;">' +
                '<span class="vtoss-rank" style="width:auto;padding:0 6px;font-size:0.66rem;">' + esc(b.category || '경제') + '</span>' +
                '<span style="min-width:0;"><span class="vtoss-name" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(b.title || '') + '</span><span class="vtoss-sub">' + esc(b.date || '') + ' · ' + esc(b.summary || '').slice(0, 40) + '</span></span>' +
              '</span>' +
              '<span class="vtoss-right"><span class="vtoss-chg blue">읽기 ›</span></span>' +
            '</a>'
          );
        }).join('')
      : '<div style="padding:14px 8px;font-size:0.82rem;color:#6b7684;">최신 경제·부동산 리서치 브리핑을 불러오는 중입니다...</div>';

    var savedNetWorthTxt = '';
    var savedComplexCnt = 0;
    try {
      var nwRaw = localStorage.getItem('valus_networth_portfolio_v1');
      if (nwRaw) {
        var nwArr = JSON.parse(nwRaw);
        if (Array.isArray(nwArr) && nwArr.length) {
          var tAsset = 0, tDebt = 0;
          nwArr.forEach(function (it) {
            var v = Number(it && it.value_man) || 0;
            if (it && it.cat === 'debt') tDebt += v;
            else tAsset += v;
          });
          var netMan = Math.round(tAsset - tDebt);
          var absN = Math.abs(netMan);
          var ukN = Math.floor(absN / 10000);
          var remN = absN % 10000;
          savedNetWorthTxt = (netMan < 0 ? '-' : '') + (ukN > 0 ? (ukN + '억' + (remN > 0 ? ' ' + remN.toLocaleString('ko-KR') + '만' : '')) : (remN.toLocaleString('ko-KR') + '만')) + '원';
        }
      }
      var wcRaw = localStorage.getItem('valus_saved_complexes_v1');
      if (wcRaw) {
        var wcArr = JSON.parse(wcRaw);
        if (Array.isArray(wcArr)) savedComplexCnt = wcArr.length;
      }
    } catch (e) {}

    var fxEasyNote = fxVal < 1350
      ? ('원/달러 환율이 ' + usdTxt + '으로 평소보다 부담이 덜한 편이에요.')
      : (fxVal > 1420
        ? ('원/달러 환율이 ' + usdTxt + '으로 높은 편이라 해외 환전·투자는 분할이 안전해요.')
        : ('원/달러 환율은 ' + usdTxt + '으로 무난한 흐름이에요.'));
    var rateEasyNote = Number(m && m.us_10y) >= 4.5
      ? ('대출금리 기준(미 10년 국채 ' + us10Txt + ')은 아직 높아 월 이자 한도를 꼭 먼저 계산하세요.')
      : ('대출금리 기준(미 10년 국채 ' + us10Txt + ')은 비교적 안정적인 수준이에요.');
    var fngNum = Number(fngVal || 20);
    var sentEasyNote = fngNum <= 25
      ? ('코인 심리는 ' + fngNum + '점(극단 공포)으로 크게 식어 있어 여유자금 분할 외 무리한 진입은 주의하세요.')
      : (fngNum >= 75
        ? ('코인 심리가 ' + fngNum + '점(과열)이라 단기 변동성에 대비해 현금 비중을 챙겨두세요.')
        : ('코인 심리는 ' + fngNum + '점(보통)으로 차분한 흐름입니다.'));

    var staticTop = host.querySelector('#vtoss-static-top');
    var dynBody = host.querySelector('#vtoss-dynamic-body');
    var isFirstMount = !staticTop;
    if (isFirstMount) {
      host.innerHTML =
        '<div id="vtoss-static-top" class="vtoss-feed">' +
          /* 1. 최상단: 군더더기 없는 통합 검색 1줄 + 단일 계산기 모음 서랍 버튼 (1회 고정 마운트 · 리렌더 시 보존) */
          '<section class="vtoss-hero-clean" aria-label="전국 실거래가·전종목 주식·전종목 코인 통합 검색">' +
            '<div class="vtoss-cmd-bar">' +
              '<div class="vtoss-search-box">' +
                '<span class="vtoss-search-ico" aria-hidden="true">🔍</span>' +
                '<input type="search" id="vtoss-home-search" class="vtoss-search-input" placeholder="전국 43,973 아파트 · 한·미 16,537 주식 · 업비트/바이낸스 코인 검색  ( / )" autocomplete="off" />' +
              '</div>' +
              '<button type="button" class="vtoss-cta-pill vtoss-all-tools-trigger" id="vtoss-open-all17">' +
                '<span class="vtoss-cta-full">🧮 계산기 모음</span><span class="vtoss-cta-short">🧮 계산기</span>' +
              '</button>' +
            '</div>' +
            '<div id="valus-memory-ribbon-mount"></div>' +
          '</section>' +
          /* 2. 메인 주인공: 전국 43,973개 모든 아파트 실거래가 지도 (1회 고정 마운트 · WebGL 4중 재생성 원천 차단) */
          '<section class="vtoss-panel vtoss-hero-map-card" aria-label="전국 모든 아파트 실거래가 지도">' +
            '<div class="vtoss-panel-head vtoss-head-wrap">' +
              '<div class="vtoss-head-title-col">' +
                '<h2 class="vtoss-panel-title">전국 모든 아파트 실거래가 지도</h2>' +
                '<span class="vtoss-head-meta">국토부 공식 공공데이터 · 전국 252개 시군구 43,973개 전 단지 실시간 조회</span>' +
              '</div>' +
              '<div class="vtoss-map-head-acts">' +
                '<a class="vtoss-inline-link is-blue" href="./nationwide-trades.html">목록으로 검색 ›</a>' +
                '<a class="vtoss-inline-link" href="./compare-rankings.html">1:1 비교 ›</a>' +
              '</div>' +
            '</div>' +
            '<div id="valus-nationwide-map-mount" class="vtoss-hero-map-stage">' +
              '<div class="vtoss-map-loading">전국 43,973개 아파트 실거래가 지도를 불러오는 중입니다...</div>' +
            '</div>' +
          '</section>' +
        '</div>' +
        '<div id="vtoss-dynamic-body" class="vtoss-feed"></div>';
      staticTop = host.querySelector('#vtoss-static-top');
      dynBody = host.querySelector('#vtoss-dynamic-body');
    }

    var eqAvgChg = (krChgNum + spChgNum) / 2;
    var stockTempCls = eqAvgChg >= 0.8 ? 'hot' : (eqAvgChg <= -0.8 ? 'cool' : 'mid');
    var stockTempLbl = eqAvgChg >= 0.8 ? '상승 온기' : (eqAvgChg <= -0.8 ? '조정 · 분할' : '중립 흐름');
    var fxTempCls = fxVal > 1420 ? 'hot' : (fxVal < 1350 ? 'cool' : 'mid');
    var fxTempLbl = fxVal > 1420 ? '고환율 주의' : (fxVal < 1350 ? '환전 유리' : '보통 구간');
    var coinTempCls = fngNum >= 70 ? 'hot' : (fngNum <= 25 ? 'cool' : 'mid');
    var coinTempLbl = fngNum >= 70 ? ('과열 ' + fngNum) : (fngNum <= 25 ? ('극단공포 ' + fngNum) : ('보통 ' + fngNum));
    var reTempCls = Number(m && m.us_10y) >= 4.7 ? 'mid' : 'hot';
    var reTempLbl = Number(m && m.us_10y) >= 4.7 ? '관망 · 선별' : '강보합 온기';

    dynBody.innerHTML =
      /* 3. 오늘의 4대 경제 한눈에 (부동산 · 주식 · 환율/금리 · 코인) */
      '<section class="vtoss-panel vtoss-market-card" aria-label="오늘의 4대 경제 한눈에">' +
        '<div class="vtoss-panel-head vtoss-head-wrap">' +
          '<div class="vtoss-head-title-col">' +
            '<h2 class="vtoss-panel-title">오늘의 4대 경제</h2>' +
            '<span class="vtoss-head-meta">어려운 지표 대신 핵심 숫자와 쉬운 해석만</span>' +
          '</div>' +
          '<div class="vtoss-seg" role="tablist" aria-label="시장 보기 전환">' +
            '<button type="button" class="vtoss-seg-btn' + (state.marketTab === 'summary' ? ' is-on' : '') + '" role="tab" aria-selected="' + (state.marketTab === 'summary') + '" data-vt-mtab="summary">한눈에 요약</button>' +
            '<button type="button" class="vtoss-seg-btn' + (state.marketTab === 'gauges' ? ' is-on' : '') + '" role="tab" aria-selected="' + (state.marketTab === 'gauges') + '" data-vt-mtab="gauges">과열·저평가 온도계</button>' +
          '</div>' +
        '</div>' +

        '<div class="vtoss-tab-pane"' + (state.marketTab === 'summary' ? '' : ' hidden') + '>' +
          '<div class="vtoss-kpi4">' +
            '<button type="button" class="vtoss-kpi-cell" data-act="kr">' +
              '<span class="vtoss-kpi-lbl">코스피</span>' +
              '<strong class="vtoss-kpi-val">' + esc(krPriceTxt) + '</strong>' +
              '<span class="vtoss-kpi-chg ' + (krChgNum >= 0 ? 'up' : 'dn') + '"><span class="vtoss-dir-badge ' + (krChgNum >= 0 ? 'up' : 'dn') + '" aria-hidden="true">' + (krChgNum >= 0 ? '↑' : '↓') + '</span> ' + esc(krChgTxt || '-') + '</span>' +
            '</button>' +
            '<button type="button" class="vtoss-kpi-cell" data-act="us">' +
              '<span class="vtoss-kpi-lbl">S&amp;P 500</span>' +
              '<strong class="vtoss-kpi-val">' + esc(spPriceTxt) + '</strong>' +
              '<span class="vtoss-kpi-chg ' + (spChgNum >= 0 ? 'up' : 'dn') + '"><span class="vtoss-dir-badge ' + (spChgNum >= 0 ? 'up' : 'dn') + '" aria-hidden="true">' + (spChgNum >= 0 ? '↑' : '↓') + '</span> ' + esc(spChgTxt || '-') + '</span>' +
            '</button>' +
            '<button type="button" class="vtoss-kpi-cell" data-act="fx">' +
              '<span class="vtoss-kpi-lbl">원/달러 환율</span>' +
              '<strong class="vtoss-kpi-val">' + esc(usdTxt) + '</strong>' +
              '<span class="vtoss-kpi-chg ' + (fxVal < 1350 ? 'dn' : (fxVal > 1420 ? 'up' : 'muted')) + '"><span class="vtoss-tag-mini">' + (fxVal < 1350 ? '평소보다 싼 편' : (fxVal > 1420 ? '다소 높은 편' : '보통 수준')) + '</span></span>' +
            '</button>' +
            '<button type="button" class="vtoss-kpi-cell" data-act="btc">' +
              '<span class="vtoss-kpi-lbl">비트코인 <span class="vtoss-tag-mini">심리 ' + fngNum + '</span></span>' +
              '<strong class="vtoss-kpi-val">' + esc(btcTxt) + '</strong>' +
              '<span class="vtoss-kpi-chg ' + (btcChgNum >= 0 ? 'up' : 'dn') + '"><span class="vtoss-dir-badge ' + (btcChgNum >= 0 ? 'up' : 'dn') + '" aria-hidden="true">' + (btcChgNum >= 0 ? '↑' : '↓') + '</span> ' + esc(kimpTxt ? (btcChg + ' · ' + kimpTxt) : btcChg) + '</span>' +
            '</button>' +
          '</div>' +
          '<div class="vtoss-temp-strip" aria-label="4대 자산 과열·저평가 한줄 온도">' +
            '<button type="button" class="vtoss-temp-pill is-' + reTempCls + '" data-vt-mtab="gauges"><span class="vtoss-temp-dot"></span><span>부동산</span><strong>' + esc(reTempLbl) + '</strong></button>' +
            '<button type="button" class="vtoss-temp-pill is-' + stockTempCls + '" data-vt-mtab="gauges"><span class="vtoss-temp-dot"></span><span>주식</span><strong>' + esc(stockTempLbl) + '</strong></button>' +
            '<button type="button" class="vtoss-temp-pill is-' + fxTempCls + '" data-vt-mtab="gauges"><span class="vtoss-temp-dot"></span><span>환율</span><strong>' + esc(fxTempLbl) + '</strong></button>' +
            '<button type="button" class="vtoss-temp-pill is-' + coinTempCls + '" data-vt-mtab="gauges"><span class="vtoss-temp-dot"></span><span>코인</span><strong>' + esc(coinTempLbl) + '</strong></button>' +
          '</div>' +
          '<div class="vtoss-easy-summary">' +
            '<div class="vtoss-easy-lines">' +
              '<p><strong>쉬운 해석</strong> ' + esc(fxEasyNote) + ' ' + esc(rateEasyNote) + '</p>' +
              '<p class="vtoss-easy-sub">' + esc(sentEasyNote) + '</p>' +
            '</div>' +
            '<div class="vtoss-easy-acts">' +
              '<button type="button" class="vtoss-inline-link" id="vtoss-copy-easy-summary">📋 요약 복사</button>' +
              '<button type="button" class="vtoss-inline-link is-blue" data-vt-mtab="gauges">온도계 보기 ›</button>' +
            '</div>' +
          '</div>' +
          '<div class="vtoss-qjump-bar" aria-label="4대 경제 1클릭 바로 탐색">' +
            '<span class="vtoss-qjump-lbl">🧭 바로 탐색</span>' +
            '<div class="vtoss-qjump-chips">' +
              '<button type="button" class="vtoss-qjump-btn" data-vt-qjump="map_drop">🏠 -15%↓ 급락 아파트</button>' +
              '<button type="button" class="vtoss-qjump-btn" data-vt-qjump="stock_cashcow">📈 영업이익률 12%+ 우량주</button>' +
              '<button type="button" class="vtoss-qjump-btn" data-vt-qjump="coin_kimp">₿ 김프 · 24h 변동 코인</button>' +
              '<button type="button" class="vtoss-qjump-btn" data-vt-qjump="fx_macro">💱 어려운 지표 쉬운 번역</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="vtoss-tab-pane vtoss-embed-clean"' + (state.marketTab === 'gauges' ? '' : ' hidden') + '>' +
          '<div id="valus-temp-gauges-mount" aria-label="부동산·주식·비트코인 실시간 과열 및 저평가 온도계"></div>' +
        '</div>' +

        '<div class="vtoss-tab-pane vtoss-embed-clean"' + (state.marketTab === 'pulse' ? '' : ' hidden') + '>' +
          '<div id="valus-daily-pulse-mount" aria-label="오늘 10초 3줄 쉬운 경제 요약 및 연속 출석 현황"></div>' +
        '</div>' +
      '</section>' +

      /* 3. 핵심 실거래 · 실시간 시세 2열 깔끔한 리스트 */
      '<div class="vtoss-live-grid">' +
        '<section class="vtoss-panel" aria-label="인기 아파트 실거래">' +
          '<div class="vtoss-panel-head">' +
            '<h2 class="vtoss-panel-title">인기 아파트 실거래' + (savedComplexCnt > 0 ? (' <a class="vtoss-saved-badge" href="./watchlist-briefing.html">★ 관심 ' + savedComplexCnt + '</a>') : '') + '</h2>' +
            '<button type="button" class="vtoss-more-btn" id="vtoss-scroll-heromap-top">전국 지도 보기 ↑</button>' +
          '</div>' +
          '<div class="vtoss-apt-tabs" role="tablist" aria-label="지역 및 실거래 구분">' +
            '<button type="button" class="vtoss-apt-tab' + (state.aptTab === 'capital' ? ' is-on' : '') + '" data-vt-atab="capital">수도권 대표</button>' +
            '<button type="button" class="vtoss-apt-tab' + (state.aptTab === 'regional' ? ' is-on' : '') + '" data-vt-atab="regional">지방광역시 TOP 5</button>' +
            '<button type="button" class="vtoss-apt-tab' + (state.aptTab === 'newhigh' ? ' is-on' : '') + '" data-vt-atab="newhigh">🔥 신고가 TOP 5</button>' +
            '<button type="button" class="vtoss-apt-tab' + (state.aptTab === 'drop' ? ' is-on' : '') + '" data-vt-atab="drop">📉 급락 TOP 5</button>' +
          '</div>' +
          '<div class="vtoss-rows">' +
            (function () {
              var activeApts = state.aptTab === 'regional'
                ? (state.regionalApts.length ? state.regionalApts : state.topApts)
                : (state.aptTab === 'newhigh'
                  ? (state.newhighApts.length ? state.newhighApts : state.topApts)
                  : (state.aptTab === 'drop'
                    ? (state.dropApts.length ? state.dropApts : state.topApts)
                    : state.topApts));
              return activeApts.map(function (ap, idx) {
                var isBlue = ap.chg && ap.chg.indexOf('-') === 0;
                return (
                  '<button type="button" class="vtoss-row" data-apt-id="' + esc(ap.id || '') + '" data-apt-lawd="' + esc(ap.lawd || '') + '" data-apt-name="' + esc(ap.name) + '" data-apt-dong="' + esc(ap.dong || '') + '">' +
                    '<span class="vtoss-row-left">' +
                      '<span class="vtoss-rank">' + (idx + 1) + '</span>' +
                      '<span style="min-width:0;"><span class="vtoss-name">' + esc(ap.name) + '</span><span class="vtoss-sub">' + esc(ap.loc) + '</span></span>' +
                    '</span>' +
                    '<span class="vtoss-right">' +
                      '<span class="vtoss-price">' + esc(ap.price) + '</span>' +
                      '<span class="vtoss-chg' + (isBlue ? ' blue' : '') + '">' + esc(ap.chg) + '</span>' +
                    '</span>' +
                  '</button>'
                );
              }).join('');
            })() +
          '</div>' +
          '<div class="vtoss-calm-foot">' +
            '<button type="button" class="vtoss-calm-btn is-accent" id="vtoss-scroll-heromap">전국 실거래 지도 ↑</button>' +
            '<a class="vtoss-calm-btn" href="./nationwide-trades.html">전국 4.4만 조회</a>' +
            '<a class="vtoss-calm-btn" href="./compare-rankings.html" id="vtoss-open-compare">1:1 비교</a>' +
          '</div>' +
        '</section>' +

        '<section class="vtoss-panel" aria-label="주요 주식 · ETF · 코인">' +
          '<div class="vtoss-panel-head">' +
            '<h2 class="vtoss-panel-title">주요 주식 · ETF · 코인</h2>' +
            '<button type="button" class="vtoss-more-btn vtoss-open-allstocks-btn" id="vtoss-open-allstocks-top">전종목 ' + Number(state.stockCount || 16537).toLocaleString('ko-KR') + ' ›</button>' +
          '</div>' +
          '<div class="vtoss-apt-tabs" role="tablist" aria-label="자산 분야별 TOP 5">' +
            '<button type="button" class="vtoss-apt-tab' + (state.assetTab === 'core' ? ' is-on' : '') + '" data-vt-mtoptab="core">대표 5종</button>' +
            '<button type="button" class="vtoss-apt-tab' + (state.assetTab === 'kr' ? ' is-on' : '') + '" data-vt-mtoptab="kr">🇰🇷 국내 TOP 5</button>' +
            '<button type="button" class="vtoss-apt-tab' + (state.assetTab === 'us' ? ' is-on' : '') + '" data-vt-mtoptab="us">🇺🇸 미국 TOP 5</button>' +
            '<button type="button" class="vtoss-apt-tab' + (state.assetTab === 'coin' ? ' is-on' : '') + '" data-vt-mtoptab="coin">₿ 코인 TOP 5</button>' +
          '</div>' +
          '<div class="vtoss-rows">' +
            activeMarketRows.map(function (mr) {
              return (
                '<button type="button" class="vtoss-row" data-act="' + esc(mr.act) + '" data-sym="' + esc(mr.sym || '') + '">' +
                  '<span class="vtoss-row-left"><span style="min-width:0;"><span class="vtoss-name">' + esc(mr.name) + '</span><span class="vtoss-sub">' + esc(mr.sub) + '</span></span></span>' +
                  '<span class="vtoss-right"><span class="vtoss-price">' + esc(mr.price) + '</span><span class="vtoss-chg ' + (mr.chgNum >= 0 ? '' : 'blue') + '">' + esc(mr.chgStr) + '</span></span>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
          '<div class="vtoss-calm-foot">' +
            '<button type="button" class="vtoss-calm-btn is-accent vtoss-open-allstocks-btn" id="vtoss-open-allstocks">주식 전종목 ' + Number(state.stockCount || 16537).toLocaleString('ko-KR') + '</button>' +
            '<button type="button" class="vtoss-calm-btn" id="vtoss-open-allcoins" data-act="btc">코인 ' + Number(state.coinCount || 701).toLocaleString('ko-KR') + ' · 김프</button>' +
            '<button type="button" class="vtoss-calm-btn" id="vtoss-open-stocksim">예상수익 계산</button>' +
          '</div>' +
        '</section>' +
      '</div>' +

      /* 5. 하단 미니멀 유틸리티 바: 계산기 40종 서랍 + 오늘의 경제 브리핑 (메인 다이어트) */
      '<section class="vtoss-panel vtoss-minimal-foot" aria-label="계산기 모음 및 경제 브리핑">' +
        '<div class="vtoss-minimal-row">' +
          '<button type="button" class="vtoss-minimal-card vtoss-all-tools-trigger">' +
            '<span class="vtoss-minimal-ico">🧮</span>' +
            '<span class="vtoss-minimal-body"><strong>세금 · 대출 · 청약 · 은퇴 계산기 모음</strong><span>필요한 계산기 40종을 한 서랍에서 초성 검색으로 바로 열기</span></span>' +
            '<span class="vtoss-minimal-arrow">열기 ›</span>' +
          '</button>' +
          '<a class="vtoss-minimal-card" href="./briefings/">' +
            '<span class="vtoss-minimal-ico">📰</span>' +
            '<span class="vtoss-minimal-body"><strong>오늘의 경제 · 부동산 리서치 브리핑</strong><span>금리·환율·실거래 핵심 분석 ' + (briefItems.length ? ('최신 ' + briefItems.length + '건 포함 전체') : '아카이브') + ' 보기</span></span>' +
            '<span class="vtoss-minimal-arrow">읽기 ›</span>' +
          '</a>' +
        '</div>' +
      '</section>';

    var copySumBtn = host.querySelector('#vtoss-copy-easy-summary');
    if (copySumBtn) {
      copySumBtn.onclick = function () {
        var txt = '[VALUS 오늘의 시장 3줄 요약]\n• 코스피 ' + krPriceTxt + ' (' + (krChgTxt || '-') + ') · S&P500 ' + spPriceTxt + ' (' + (spChgTxt || '-') + ')\n• ' + fxEasyNote + ' ' + rateEasyNote + '\n• ' + sentEasyNote;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).catch(function () {});
        }
        copySumBtn.textContent = '✓ 복사됨';
        setTimeout(function () { if (copySumBtn) copySumBtn.textContent = '📋 요약 복사'; }, 1800);
      };
    }

    host.querySelectorAll('[data-vt-qjump]').forEach(function (qbtn) {
      qbtn.onclick = function () {
        var qk = qbtn.getAttribute('data-vt-qjump');
        if (qk === 'map_drop') {
          var mEl = document.getElementById('valus-nationwide-map-mount');
          if (mEl) {
            mEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            var dropBtn = mEl.querySelector('[data-vnm-preset="drop15"], #vnmChipDrop15');
            if (dropBtn && !dropBtn.classList.contains('is-on')) dropBtn.click();
          }
        } else if (qk === 'stock_cashcow') {
          if (typeof window.jumpToCategory === 'function') window.jumpToCategory('kr');
          window.__valusStockTab = 'allstocks';
          if (typeof window.setStockWorkspaceTab === 'function') window.setStockWorkspaceTab('allstocks');
          setTimeout(function () {
            var sEl = document.getElementById('valus-all-stocks-mount');
            if (sEl) {
              var ccBtn = sEl.querySelector('[data-vas-preset="cashcow"]');
              if (ccBtn && !ccBtn.classList.contains('is-on')) ccBtn.click();
              sEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }, 220);
        } else if (qk === 'coin_kimp') {
          if (typeof window.jumpToCategory === 'function') window.jumpToCategory('btc');
          setTimeout(function () {
            var cEl = document.getElementById('valus-all-coins-mount');
            if (cEl) cEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 220);
        } else if (qk === 'fx_macro') {
          var gTab = host.querySelector('[data-vt-mtab="gauges"]');
          if (gTab) gTab.click();
          setTimeout(function () {
            var mb = document.querySelector('.vtg-macro-box');
            if (mb) mb.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 160);
        }
      };
    });

    host.querySelectorAll('[data-vt-mtab]').forEach(function (btn) {
      btn.onclick = function () {
        var nextTab = btn.getAttribute('data-vt-mtab') || 'summary';
        state.marketTab = nextTab;
        host.querySelectorAll('[data-vt-mtab]').forEach(function (b) {
          var on = b.getAttribute('data-vt-mtab') === nextTab;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        var mCard = host.querySelector('.vtoss-market-card');
        if (mCard) {
          var panes = mCard.querySelectorAll('.vtoss-tab-pane');
          if (panes[0]) panes[0].hidden = (nextTab !== 'summary');
          if (panes[1]) panes[1].hidden = (nextTab !== 'gauges');
          if (nextTab === 'gauges') {
            var tg = mCard.querySelector('#valus-temp-gauges-mount');
            if (tg && window.ValusTempGauges && typeof window.ValusTempGauges.mount === 'function') {
              window.ValusTempGauges.mount(tg);
            }
          }
        }
      };
    });
    host.querySelectorAll('[data-vt-btab]').forEach(function (btn) {
      btn.onclick = function () {
        state.moreTab = btn.getAttribute('data-vt-btab') || 'tools';
        renderFeed(host);
      };
    });
    host.querySelectorAll('[data-vt-tgrp]').forEach(function (btn) {
      btn.onclick = function () {
        state.toolGroup = btn.getAttribute('data-vt-tgrp') || 'season';
        renderFeed(host);
      };
    });
    host.querySelectorAll('.vtoss-all-tools-trigger').forEach(function (btn) {
      btn.onclick = function () {
        if (window.ValusNextJourney && typeof window.ValusNextJourney.openSheet === 'function') {
          window.ValusNextJourney.openSheet();
        } else {
          window.location.href = './decision-board.html';
        }
      };
    });

    if (isFirstMount) {
      var nmMount = staticTop.querySelector('#valus-nationwide-map-mount');
      var triggerDeepLinkMap = function () {
        try {
          var sp = new URLSearchParams(window.location.search || '');
          var ml = sp.get('mapLawd') || '';
          var ma = sp.get('mapApt') || '';
          var md = sp.get('mapDong') || '';
          if (ml && ma && window.ValusNationwideMap && typeof window.ValusNationwideMap.focusComplex === 'function') {
            setTimeout(function () {
              window.ValusNationwideMap.focusComplex(ml, ma, md);
              var mEl = document.getElementById('valus-nationwide-map-mount');
              if (mEl) mEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 650);
          }
        } catch (e) {}
      };
      if (nmMount) {
        if (window.ValusNationwideMap && typeof window.ValusNationwideMap.mount === 'function') {
          window.ValusNationwideMap.mount(nmMount);
          triggerDeepLinkMap();
        } else {
          setTimeout(function () {
            var retryEl = document.getElementById('valus-nationwide-map-mount');
            if (retryEl && window.ValusNationwideMap && typeof window.ValusNationwideMap.mount === 'function') {
              window.ValusNationwideMap.mount(retryEl);
              triggerDeepLinkMap();
            }
          }, 450);
        }
      }
    }

    var tgMount = dynBody.querySelector('#valus-temp-gauges-mount');
    if (state.marketTab === 'gauges' && tgMount && window.ValusTempGauges && typeof window.ValusTempGauges.mount === 'function') {
      window.ValusTempGauges.mount(tgMount);
    }
    var dpMount = dynBody.querySelector('#valus-daily-pulse-mount');
    if (state.marketTab === 'pulse' && dpMount && window.ValusDailyPulse && typeof window.ValusDailyPulse.mount === 'function') {
      window.ValusDailyPulse.mount(dpMount);
    }
    var dwMount = dynBody.querySelector('#valus-dwell-mount');
    if (state.moreTab === 'dwell' && dwMount && window.ValusDwellEngine && typeof window.ValusDwellEngine.mount === 'function') {
      window.ValusDwellEngine.mount(dwMount);
    }

    var searchInp = staticTop.querySelector('#vtoss-home-search');
    var memMount = staticTop.querySelector('#valus-memory-ribbon-mount');
    if (isFirstMount && window.ValusSpotlight) {
      if (typeof window.ValusSpotlight.renderMemoryRibbon === 'function' && memMount) {
        window.ValusSpotlight.renderMemoryRibbon(memMount, jumpToAptOnMap);
      }
      if (typeof window.ValusSpotlight.attach === 'function' && searchInp) {
        window.ValusSpotlight.attach({
          input: searchInp,
          cmdBar: staticTop.querySelector('.vtoss-cmd-bar'),
          jumpAptFn: jumpToAptOnMap
        });
      }
    }
    if (isFirstMount && searchInp) {
      searchInp.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        var q = (searchInp.value || '').trim().toLowerCase();
        if (!q) return;
        e.preventDefault();
        if (q.indexOf('삼성') !== -1 || q.indexOf('하이닉스') !== -1 || q.indexOf('주식') !== -1 || q.indexOf('채권') !== -1 || q.indexOf('voo') !== -1 || q.indexOf('schd') !== -1 || q.indexOf('엔비디아') !== -1 || q.indexOf('테슬라') !== -1 || q.indexOf('애플') !== -1 || q.indexOf('나스닥') !== -1 || q.indexOf('배당') !== -1) {
          if (typeof window.jumpToCategory === 'function') window.jumpToCategory('kr');
          setTimeout(function () {
            var sEl = document.getElementById('valus-stock-sim-mount');
            if (sEl) sEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 220);
          return;
        }
        if (q.indexOf('비트') !== -1 || q.indexOf('코인') !== -1 || q.indexOf('김프') !== -1) {
          if (typeof window.jumpToCategory === 'function') window.jumpToCategory('btc');
          return;
        }
        var rawQ = (searchInp.value || '').trim();
        if (window.ValusNationwideMap && typeof window.ValusNationwideMap.focusByName === 'function') {
          window.ValusNationwideMap.focusByName(rawQ, '').then(function (ok) {
            if (ok) {
              var mEl = document.getElementById('valus-nationwide-map-mount');
              if (mEl) mEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
              return;
            }
            fetch('./apartments_kr.json?v=690')
              .then(function (r) { return r.ok ? r.json() : null; })
              .then(function (d) {
                var hit = d && Array.isArray(d.apartments) && d.apartments.find(function (a) {
                  return a.name.toLowerCase().indexOf(q) !== -1 || a.short.toLowerCase().indexOf(q) !== -1 || (a.gu + ' ' + a.dong).toLowerCase().indexOf(q) !== -1;
                });
                if (hit) jumpToAptOnMap(hit.id);
                else {
                  if (typeof window.jumpToCategory === 'function') window.jumpToCategory('map');
                  setTimeout(function () {
                    if (window.ValusHogangnonoAll && window.ValusHogangnonoAll.openNationwide) {
                      window.ValusHogangnonoAll.openNationwide(rawQ);
                    }
                  }, 350);
                }
              })
              .catch(function () { if (typeof window.jumpToCategory === 'function') window.jumpToCategory('map'); });
          });
          return;
        }
        fetch('./apartments_kr.json?v=690')
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            var hit = d && Array.isArray(d.apartments) && d.apartments.find(function (a) {
              return a.name.toLowerCase().indexOf(q) !== -1 || a.short.toLowerCase().indexOf(q) !== -1 || (a.gu + ' ' + a.dong).toLowerCase().indexOf(q) !== -1;
            });
            if (hit) jumpToAptOnMap(hit.id);
            else {
              if (typeof window.jumpToCategory === 'function') window.jumpToCategory('map');
              setTimeout(function () {
                if (window.ValusHogangnonoAll && window.ValusHogangnonoAll.openNationwide) {
                  window.ValusHogangnonoAll.openNationwide(rawQ);
                }
              }, 350);
            }
          })
          .catch(function () { if (typeof window.jumpToCategory === 'function') window.jumpToCategory('map'); });
      });
    }

    var wizBtn = host.querySelector('#vtoss-wizard-open');
    if (wizBtn) wizBtn.onclick = openWizard;
    host.querySelectorAll('.vtoss-open-allstocks-btn').forEach(function (allStocksBtn) {
      allStocksBtn.onclick = function () {
        window.__valusStockTab = 'allstocks';
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory('kr');
        if (typeof window.setStockWorkspaceTab === 'function') window.setStockWorkspaceTab('allstocks');
        if (typeof window.renderCategorySubnav === 'function') window.renderCategorySubnav('kr', 'allstocks');
        setTimeout(function () {
          var el = document.getElementById('valus-all-stocks-mount');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 180);
      };
    });
    var stockSimBtn = host.querySelector('#vtoss-open-stocksim');
    if (stockSimBtn) {
      stockSimBtn.onclick = function () {
        window.__valusStockTab = 'sim';
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory('kr');
        if (typeof window.setStockWorkspaceTab === 'function') window.setStockWorkspaceTab('sim');
        if (typeof window.renderCategorySubnav === 'function') window.renderCategorySubnav('kr', 'stocksim');
      };
    }
    var nw33kBtn = host.querySelector('#vtoss-open-nw33k');
    if (nw33kBtn) {
      nw33kBtn.onclick = function () {
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory('map');
        setTimeout(function () {
          if (window.ValusHogangnonoAll && window.ValusHogangnonoAll.openNationwide) {
            window.ValusHogangnonoAll.openNationwide('');
          }
        }, 320);
      };
    }

    var scrollMapBtns = [host.querySelector('#vtoss-scroll-heromap'), host.querySelector('#vtoss-scroll-heromap-top')];
    scrollMapBtns.forEach(function (b) {
      if (b) {
        b.onclick = function () {
          var mEl = document.getElementById('valus-nationwide-map-mount');
          if (mEl) mEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          else if (typeof window.jumpToCategory === 'function') window.jumpToCategory('map');
        };
      }
    });

    host.querySelectorAll('[data-vt-atab]').forEach(function (btn) {
      btn.onclick = function () {
        state.aptTab = btn.getAttribute('data-vt-atab') || 'capital';
        renderFeed(host);
      };
    });

    host.querySelectorAll('[data-vt-mtoptab]').forEach(function (btn) {
      btn.onclick = function () {
        state.assetTab = btn.getAttribute('data-vt-mtoptab') || 'core';
        renderFeed(host);
      };
    });

    host.querySelectorAll('[data-apt-id]').forEach(function (btn) {
      btn.onclick = function () {
        var lw = btn.dataset.aptLawd || '';
        var nm = btn.dataset.aptName || '';
        var dg = btn.dataset.aptDong || '';
        if (lw && nm && window.ValusNationwideMap && typeof window.ValusNationwideMap.focusComplex === 'function') {
          window.ValusNationwideMap.focusComplex(lw, nm, dg);
          var mEl = document.getElementById('valus-nationwide-map-mount');
          if (mEl) mEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (nm && window.ValusNationwideMap && typeof window.ValusNationwideMap.focusByName === 'function') {
          window.ValusNationwideMap.focusByName(nm, dg).then(function (ok) {
            if (ok) {
              var mEl2 = document.getElementById('valus-nationwide-map-mount');
              if (mEl2) mEl2.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else {
              jumpToAptOnMap(btn.dataset.aptId);
            }
          });
        } else {
          jumpToAptOnMap(btn.dataset.aptId);
        }
      };
    });

    host.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.onclick = function () {
        var act = btn.dataset.act;
        var sym = btn.dataset.sym || '';
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory(act);
        if (sym && (act === 'kr' || act === 'us')) {
          window.__valusStockTab = 'allstocks';
          if (typeof window.setStockWorkspaceTab === 'function') window.setStockWorkspaceTab('allstocks');
          setTimeout(function () {
            if (window.ValusAllStocks && typeof window.ValusAllStocks.focusStock === 'function') {
              window.ValusAllStocks.focusStock(sym);
            } else if (window.ValusAllStocks && typeof window.ValusAllStocks.search === 'function') {
              if (act === 'us' && typeof window.ValusAllStocks.setMarketTab === 'function') {
                window.ValusAllStocks.setMarketTab('us_all');
              }
              window.ValusAllStocks.search(sym);
            }
            var sEl = document.getElementById('valus-all-stocks-mount');
            if (sEl) sEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 220);
        } else if (act === 'btc') {
          setTimeout(function () {
            if (sym && window.ValusAllCoins && typeof window.ValusAllCoins.focusCoin === 'function') {
              window.ValusAllCoins.focusCoin(sym);
            }
            var cEl = document.getElementById('valus-all-coins-mount');
            if (cEl) cEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 220);
        }
      };
    });

    host.querySelectorAll('[data-tool-jump]').forEach(function (btn) {
      btn.onclick = function () {
        var tk = btn.dataset.toolJump;
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory('calc');
        setTimeout(function () {
          if (tk === 'cheongyak84') {
            var el84 = document.getElementById('valus-cheongyak-score-mount');
            if (el84) el84.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else if (tk === 'loan') {
            var elLoan = document.getElementById('valus-loan-compare-mount');
            if (elLoan) elLoan.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else if (window.ValusCalcStudio && typeof window.ValusCalcStudio.openTab === 'function') {
            window.ValusCalcStudio.openTab(tk);
          }
          if (typeof window.renderCategorySubnav === 'function') {
            window.renderCategorySubnav('calc', tk);
          }
        }, 120);
      };
    });
  }

  function init() {
    var stage = document.querySelector('#slide-cover .cover-stage');
    if (!stage || document.getElementById('vtoss-home-feed')) return;

    try { state.hideMoney = localStorage.getItem(PRIVACY_KEY) === '1'; } catch (e) {}

    var host = document.createElement('div');
    host.id = 'vtoss-home-feed';
    host.className = 'vtoss-feed';
    stage.insertBefore(host, stage.firstChild);
    renderFeed(host);

    fetch('./macro_pulse.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d) {
          state.macro = d;
          var searchInp = host.querySelector('#vtoss-home-search');
          if (searchInp && state.stockCount && state.coinCount) {
            searchInp.placeholder = '전국 43,973 아파트 · 한·미 ' + state.stockCount.toLocaleString('ko-KR') + ' 주식 · 코인 ' + state.coinCount.toLocaleString('ko-KR') + '종 검색  ( / )';
          }
          renderFeed(host);
        }
      })
      .catch(function () {});

    fetch('./briefings.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var arr = d && Array.isArray(d.items) ? d.items : (Array.isArray(d) ? d : []);
        if (arr.length) {
          state.briefings = arr;
          var searchInp = host.querySelector('#vtoss-home-search');
          if (searchInp && state.stockCount && state.coinCount) {
            searchInp.placeholder = '전국 43,973 아파트 · 한·미 ' + state.stockCount.toLocaleString('ko-KR') + ' 주식 · 코인 ' + state.coinCount.toLocaleString('ko-KR') + '종 검색  ( / )';
          }
          renderFeed(host);
        }
      })
      .catch(function () {});

    fetch('./apartments_kr.json?v=690')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !Array.isArray(d.apartments) || !d.apartments.length) return;
        state.aptCount = d.apartments.length;
        var ids = ['gn_onebailey_ref', 'gn_dh_firstier', 'gn_jamsil_elss', 'gn_olympic_f', 'mp_maraepu'];
        var picked = ids.map(function (id) {
          return d.apartments.find(function (a) { return a.id === id; });
        }).filter(Boolean);
        if (picked.length < 5) picked = d.apartments.slice(0, 5);
        state.topApts = picked.map(function (a) {
          var p34 = Number(a.price_uk || 0);
          var chgNum = Number(a.chg_pct || 0);
          var uCnt = Number(a.units || 0);
          return {
            id: a.id,
            name: a.name,
            dong: a.dong || '',
            loc: [a.gu, a.dong].filter(Boolean).join(' ') + (uCnt ? (' · ' + uCnt.toLocaleString('ko-KR') + '세대') : ''),
            price: p34 ? (p34.toFixed(1).replace(/\.0$/, '') + '억') : '-',
            chg: (chgNum >= 0 ? '+' : '') + chgNum.toFixed(1) + '%'
          };
        });
        renderFeed(host);
      })
      .catch(function () {});

    fetch('./market_quotes.json?t=' + Math.floor(Date.now() / 60000))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (q) {
        if (q) {
          state.quotes = q;
          var searchInp = host.querySelector('#vtoss-home-search');
          if (searchInp && state.stockCount && state.coinCount) {
            searchInp.placeholder = '전국 43,973 아파트 · 한·미 ' + state.stockCount.toLocaleString('ko-KR') + ' 주식 · 코인 ' + state.coinCount.toLocaleString('ko-KR') + '종 검색  ( / )';
          }
          renderFeed(host);
        }
      })
      .catch(function () {});

    fetch('./stocks_all/index.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (sm) {
        var gt = Number(sm && sm.counts && sm.counts.grand_total);
        if (gt > 1000) {
          state.stockCount = gt;
          var searchInp = host.querySelector('#vtoss-home-search');
          if (searchInp && state.stockCount && state.coinCount) {
            searchInp.placeholder = '전국 43,973 아파트 · 한·미 ' + state.stockCount.toLocaleString('ko-KR') + ' 주식 · 코인 ' + state.coinCount.toLocaleString('ko-KR') + '종 검색  ( / )';
          }
          renderFeed(host);
        }
      })
      .catch(function () {});

    fetch('./coins_all/coins_master.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (cm) {
        var cList = (cm && Array.isArray(cm.items)) ? cm.items : [];
        var ct = Number((cm && cm.total) || cList.length || 0);
        if (cList.length) {
          var top5 = cList.filter(function (c) { return c && c.pk > 0 && c.s && c.s !== 'USDT' && c.s !== 'USDC'; })
            .slice()
            .sort(function (a, b) { return (Number(b.vk) || 0) - (Number(a.vk) || 0); })
            .slice(0, 5);
          state.topCoins = top5.map(function (c) {
            var pk = Number(c.pk || 0);
            var pStr = pk >= 1000000 ? (Math.round(pk / 10000).toLocaleString('ko-KR') + '만원')
              : (pk >= 100 ? (Math.round(pk).toLocaleString('ko-KR') + '원') : (pk.toFixed(2) + '원'));
            var ch = Number(c.ch || 0);
            var kpTxt = (c.kp != null && isFinite(Number(c.kp))) ? ('김프 ' + (Number(c.kp) >= 0 ? '+' : '') + Number(c.kp).toFixed(1) + '%') : '글로벌 시세';
            var volTxt = Number(c.vk) >= 1e8 ? ('거래 ' + Math.round(Number(c.vk) / 1e8).toLocaleString('ko-KR') + '억') : '업비트 KRW';
            return {
              name: (c.ko || c.s) + ' (' + c.s + ')',
              sub: volTxt + ' · ' + kpTxt,
              price: pStr,
              chgNum: ch,
              chgStr: (ch >= 0 ? '+' : '') + ch.toFixed(2) + '%',
              act: 'btc',
              sym: c.s
            };
          });
        }
        if (ct > 100) {
          state.coinCount = ct;
          var searchInp = host.querySelector('#vtoss-home-search');
          if (searchInp && state.stockCount && state.coinCount) {
            searchInp.placeholder = '전국 43,973 아파트 · 한·미 ' + state.stockCount.toLocaleString('ko-KR') + ' 주식 · 코인 ' + state.coinCount.toLocaleString('ko-KR') + '종 검색  ( / )';
          }
          renderFeed(host);
        }
      })
      .catch(function () {});

    fetch('./real_trades_kr/nationwide_rankings.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rk) {
        if (!rk || !rk.rankings) return;
        var fmtUk = function (man) {
          var n = Number(man || 0);
          return n >= 10000 ? ((n / 10000).toFixed(1).replace(/\.0$/, '') + '억') : (Math.round(n).toLocaleString('ko-KR') + '만');
        };
        var metroCodes = { '26': 1, '27': 1, '29': 1, '30': 1, '31': 1, '36': 1 };
        var pool = (rk.rankings.newhigh || []).concat(rk.rankings.volume || []);
        var seenSido = Object.create(null);
        var regPick = [];
        pool.forEach(function (x) {
          var sc = String(x.lawd_cd || '').slice(0, 2);
          if (!metroCodes[sc] || seenSido[sc] || !(Number(x.latest_price_man) > 0)) return;
          seenSido[sc] = 1;
          regPick.push({
            id: '',
            lawd: String(x.lawd_cd || ''),
            name: x.apt || '',
            dong: x.dong || '',
            loc: [x.sido_name ? x.sido_name.replace(/(광역시|특별자치시)$/, '') : '', x.sigungu_name, x.dong].filter(Boolean).join(' '),
            price: fmtUk(x.latest_price_man),
            chg: x.trade_count ? ('1년 ' + x.trade_count + '건') : '실거래'
          });
        });
        if (regPick.length < 5) {
          pool.forEach(function (x) {
            var sc = String(x.lawd_cd || '').slice(0, 2);
            if (sc === '11' || sc === '41' || sc === '28' || seenSido[sc] || !(Number(x.latest_price_man) > 0)) return;
            if (regPick.length >= 5) return;
            seenSido[sc] = 1;
            regPick.push({
              id: '',
              lawd: String(x.lawd_cd || ''),
              name: x.apt || '',
              dong: x.dong || '',
              loc: [x.sigungu_name, x.dong].filter(Boolean).join(' '),
              price: fmtUk(x.latest_price_man),
              chg: x.trade_count ? ('1년 ' + x.trade_count + '건') : '실거래'
            });
          });
        }
        state.regionalApts = regPick.slice(0, 5);
        state.newhighApts = (rk.rankings.newhigh || []).slice(0, 5).map(function (x) {
          return {
            id: '',
            lawd: String(x.lawd_cd || ''),
            name: x.apt || '',
            dong: x.dong || '',
            loc: [x.sigungu_name, x.dong].filter(Boolean).join(' ') + (x.trade_count ? (' · 1년 ' + x.trade_count + '건') : ''),
            price: fmtUk(x.latest_price_man),
            chg: '🔥 신고가'
          };
        });
        state.dropApts = (rk.rankings.drop || []).slice(0, 5).map(function (x) {
          var dp = Number(x.same_area_drop_pct || 0);
          return {
            id: '',
            lawd: String(x.lawd_cd || ''),
            name: x.apt || '',
            dong: x.dong || '',
            loc: [x.sigungu_name, x.dong].filter(Boolean).join(' ') + (x.same_area_peak_man ? (' · 최고 ' + fmtUk(x.same_area_peak_man)) : ''),
            price: fmtUk(x.latest_price_man),
            chg: dp ? (dp.toFixed(1) + '%') : '급락'
          };
        });
        renderFeed(host);
      })
      .catch(function () {});

    window.addEventListener('valus:live-updated', function (ev) {
      if (ev && ev.detail) {
        state.live = ev.detail;
        if (ev.detail.macro) state.macro = ev.detail.macro;
        if (ev.detail.quotes) state.quotes = ev.detail.quotes;
        renderFeed(host);
      }
    });

    window.addEventListener('storage', function () { renderFeed(host); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.ValusTossUX = {
    openWizard: openWizard,
    jumpToApt: jumpToAptOnMap,
    refresh: function () {
      var host = document.getElementById('vtoss-home-feed');
      if (host) renderFeed(host);
    }
  };
})();
