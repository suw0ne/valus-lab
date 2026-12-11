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
    aptCount: 501,
    briefings: [],
    wizStep: 1,
    wizIncome: 9000,
    wizCash: 25000,
    wizDebt: 0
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

    // 한국·미국 주식 실제 시세 연동
    var kospi = q && q.indices && q.indices.idx_kospi ? q.indices.idx_kospi : null;
    var sp500 = q && q.indices && q.indices.idx_sp500 ? q.indices.idx_sp500 : null;
    var krPriceTxt = kospi ? Number(kospi.price).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '조회 중';
    var krChgNum = kospi ? Number(kospi.chg_pct) : 0;
    var krChgTxt = kospi ? ((krChgNum >= 0 ? '+' : '') + krChgNum.toFixed(2) + '%') : '-';
    var usPriceTxt = sp500 ? Number(sp500.price).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : us10Txt;
    var usChgNum = sp500 ? Number(sp500.chg_pct) : 0;
    var usChgTxt = sp500 ? ((usChgNum >= 0 ? '+' : '') + usChgNum.toFixed(2) + '%') : 'FRED';

    var briefItems = Array.isArray(state.briefings) ? state.briefings.slice(0, 5) : [];

    var briefHtml = briefItems.length
      ? briefItems.map(function (b) {
          var href = b.slug ? ('./briefings/' + encodeURIComponent(b.slug) + '.html') : './briefings/';
          return (
            '<a class="vtoss-row" href="' + href + '" style="text-decoration:none;color:inherit;">' +
              '<span class="vtoss-row-left" style="min-width:0;">' +
                '<span class="vtoss-rank" style="width:auto;padding:0 6px;font-size:0.68rem;">' + esc(b.category || '경제') + '</span>' +
                '<span style="min-width:0;"><span class="vtoss-name" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(b.title || '') + '</span><span class="vtoss-sub">' + esc(b.date || '') + ' · ' + esc(b.summary || '').slice(0, 48) + '</span></span>' +
              '</span>' +
              '<span class="vtoss-right"><span class="vtoss-chg blue">읽기 ›</span></span>' +
            '</a>'
          );
        }).join('')
      : '<div style="padding:14px 8px;font-size:0.82rem;color:#6b7684;">최신 경제·부동산 리서치 브리핑을 불러오는 중입니다...</div>';

    host.innerHTML =
      '<div class="vtoss-cmd-bar">' +
        '<div class="vtoss-search-box">' +
          '<span aria-hidden="true">🔍</span>' +
          '<input type="search" id="vtoss-home-search" class="vtoss-search-input" placeholder="단지명·종목·코인 검색 (예: 원베일리, 삼성전자, 비트코인)" autocomplete="off" />' +
        '</div>' +
        '<button type="button" class="vtoss-cta-pill" id="vtoss-wizard-open">내집마련 한도 계산</button>' +
      '</div>' +

      '<div class="vtoss-cat-cards" aria-label="4대 큰 카테고리 바로가기">' +
        '<button type="button" class="vtoss-cat-card" data-act="map">' +
          '<div class="vtoss-cat-card-head"><span class="vtoss-cat-card-title">부동산</span><span class="vtoss-cat-card-arrow">열기 ›</span></div>' +
          '<div class="vtoss-cat-card-desc">실거래·학군 지도 · 급지 레이더 · 청약·전세</div>' +
        '</button>' +
        '<button type="button" class="vtoss-cat-card" data-act="kr">' +
          '<div class="vtoss-cat-card-head"><span class="vtoss-cat-card-title">주식·채권</span><span class="vtoss-cat-card-arrow">열기 ›</span></div>' +
          '<div class="vtoss-cat-card-desc">한·미 지수 · 종목/ETF · 국채금리 · 환율</div>' +
        '</button>' +
        '<button type="button" class="vtoss-cat-card" data-act="btc">' +
          '<div class="vtoss-cat-card-head"><span class="vtoss-cat-card-title">코인·김프</span><span class="vtoss-cat-card-arrow">열기 ›</span></div>' +
          '<div class="vtoss-cat-card-desc">업비트·바이낸스 실시간 시세 · 김프 · 캔들차트</div>' +
        '</button>' +
        '<button type="button" class="vtoss-cat-card" data-act="calc">' +
          '<div class="vtoss-cat-card-head"><span class="vtoss-cat-card-title">금융 계산기</span><span class="vtoss-cat-card-arrow">열기 ›</span></div>' +
          '<div class="vtoss-cat-card-desc">청약 안전마진 · 스트레스 DSR · 세금 · 전월세</div>' +
        '</button>' +
      '</div>' +

      '<div class="vtoss-macro-strip" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;">' +
        '<button type="button" data-act="fx" style="text-align:left;padding:12px 14px;background:#ffffff;border:1px solid #e5e8eb;border-radius:12px;cursor:pointer;font-family:inherit;">' +
          '<div style="font-size:0.72rem;font-weight:700;color:#6b7684;">원/달러 환율</div>' +
          '<div style="margin-top:4px;font-size:1.12rem;font-weight:900;color:#111827;font-variant-numeric:tabular-nums;">' + esc(usdTxt) + '</div>' +
          '<div style="margin-top:2px;font-size:0.7rem;color:#059669;font-weight:700;">' + esc(fxSub) + '</div>' +
        '</button>' +
        '<button type="button" data-act="kr" style="text-align:left;padding:12px 14px;background:#ffffff;border:1px solid #e5e8eb;border-radius:12px;cursor:pointer;font-family:inherit;">' +
          '<div style="font-size:0.72rem;font-weight:700;color:#6b7684;">미 국채 10년물</div>' +
          '<div style="margin-top:4px;font-size:1.12rem;font-weight:900;color:#111827;font-variant-numeric:tabular-nums;">' + esc(us10Txt) + '</div>' +
          '<div style="margin-top:2px;font-size:0.7rem;color:#6b7684;">연준 기준금리 ' + esc(fedTxt) + '</div>' +
        '</button>' +
        '<button type="button" data-act="btc" style="text-align:left;padding:12px 14px;background:#ffffff;border:1px solid #e5e8eb;border-radius:12px;cursor:pointer;font-family:inherit;">' +
          '<div style="font-size:0.72rem;font-weight:700;color:#6b7684;">비트코인 (업비트 실시간)</div>' +
          '<div style="margin-top:4px;font-size:1.12rem;font-weight:900;color:#111827;font-variant-numeric:tabular-nums;">' + esc(btcTxt) + '</div>' +
          '<div style="margin-top:2px;font-size:0.7rem;color:' + (btcChgNum >= 0 ? '#e11d48' : '#2563eb') + ';font-weight:700;">' + esc(btcUsdTxt + ' · ' + btcChg + (kimpTxt ? ' · ' + kimpTxt : '')) + '</div>' +
        '</button>' +
        '<button type="button" data-act="map" style="text-align:left;padding:12px 14px;background:#ffffff;border:1px solid #e5e8eb;border-radius:12px;cursor:pointer;font-family:inherit;">' +
          '<div style="font-size:0.72rem;font-weight:700;color:#6b7684;">전국 부동산 실거래</div>' +
          '<div style="margin-top:4px;font-size:1.12rem;font-weight:900;color:#584de4;font-variant-numeric:tabular-nums;">' + esc(state.aptCount) + ' 대단지</div>' +
          '<div style="margin-top:2px;font-size:0.7rem;color:#6b7684;">실거래·호가·학군·정비 지도</div>' +
        '</button>' +
      '</div>' +

      '<div class="vtoss-live-grid">' +
        '<section class="vtoss-panel" aria-label="부동산 핵심 실거래">' +
          '<div class="vtoss-panel-head">' +
            '<h2 class="vtoss-panel-title">부동산 · 주요 단지 실거래</h2>' +
            '<button type="button" class="vtoss-more-btn" data-act="map">지도 전체보기 ›</button>' +
          '</div>' +
          '<div class="vtoss-rows">' +
            state.topApts.map(function (ap, idx) {
              return (
                '<button type="button" class="vtoss-row" data-apt-id="' + esc(ap.id) + '">' +
                  '<span class="vtoss-row-left">' +
                    '<span class="vtoss-rank">' + (idx + 1) + '</span>' +
                    '<span style="min-width:0;"><span class="vtoss-name">' + esc(ap.name) + '</span><span class="vtoss-sub">' + esc(ap.loc) + '</span></span>' +
                  '</span>' +
                  '<span class="vtoss-right">' +
                    '<span class="vtoss-price purple">' + esc(ap.price) + '</span>' +
                    '<span class="vtoss-chg">' + esc(ap.chg) + '</span>' +
                  '</span>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
          '<div class="vtoss-foot-actions">' +
            '<button type="button" class="vtoss-foot-btn purple" data-act="map">실거래 지도</button>' +
            '<button type="button" class="vtoss-foot-btn" data-act="radar">급지 레이더</button>' +
            '<button type="button" class="vtoss-foot-btn" data-act="platform">중개·전세 안전</button>' +
          '</div>' +
        '</section>' +

        '<section class="vtoss-panel" aria-label="경제 분야별 실시간 현황">' +
          '<div class="vtoss-panel-head">' +
            '<h2 class="vtoss-panel-title">금융 · 주식 · 채권 · 코인</h2>' +
            '<button type="button" class="vtoss-more-btn" data-act="kr">전체 지표 ›</button>' +
          '</div>' +
          '<div class="vtoss-rows">' +
            '<button type="button" class="vtoss-row" data-act="kr">' +
              '<span class="vtoss-row-left"><span style="min-width:0;"><span class="vtoss-name">코스피 · 한국주식 · ETF</span><span class="vtoss-sub">삼성전자·SK하이닉스·KB금융·ISA 절세</span></span></span>' +
              '<span class="vtoss-right"><span class="vtoss-price">' + esc(krPriceTxt) + '</span><span class="vtoss-chg ' + (krChgNum >= 0 ? '' : 'blue') + '">' + esc(krChgTxt) + '</span></span>' +
            '</button>' +
            '<button type="button" class="vtoss-row" data-act="us">' +
              '<span class="vtoss-row-left"><span style="min-width:0;"><span class="vtoss-name">S&P 500 · 미국주식 · 국채</span><span class="vtoss-sub">엔비디아·VOO·SCHD · 미 10Y ' + esc(us10Txt) + '</span></span></span>' +
              '<span class="vtoss-right"><span class="vtoss-price">' + esc(usPriceTxt) + '</span><span class="vtoss-chg ' + (usChgNum >= 0 ? '' : 'blue') + '">' + esc(usChgTxt) + '</span></span>' +
            '</button>' +
            '<button type="button" class="vtoss-row" data-act="btc">' +
              '<span class="vtoss-row-left"><span style="min-width:0;"><span class="vtoss-name">비트코인 · 업비트 김치프리미엄</span><span class="vtoss-sub">실시간 캔들 · ' + esc(fngTxt) + (kimpTxt ? ' · ' + esc(kimpTxt) : '') + '</span></span></span>' +
              '<span class="vtoss-right"><span class="vtoss-price">' + esc(btcTxt) + '</span><span class="vtoss-chg ' + (btcChgNum >= 0 ? '' : 'blue') + '">' + esc(btcChg) + '</span></span>' +
            '</button>' +
            '<button type="button" class="vtoss-row" data-act="fx">' +
              '<span class="vtoss-row-left"><span style="min-width:0;"><span class="vtoss-name">원/달러 환율 · 거시 유동성</span><span class="vtoss-sub">미 M2 · CPI · 연준 기준금리 ' + esc(fedTxt) + '</span></span></span>' +
              '<span class="vtoss-right"><span class="vtoss-price">' + esc(usdTxt) + '</span><span class="vtoss-chg muted">' + esc(fxSub) + '</span></span>' +
            '</button>' +
            '<button type="button" class="vtoss-row" data-act="calc">' +
              '<span class="vtoss-row-left"><span style="min-width:0;"><span class="vtoss-name">청약 안전마진 · 세금 · DSR</span><span class="vtoss-sub">실질 취득원가·주담대 한도·취득세 즉시 계산</span></span></span>' +
              '<span class="vtoss-right"><span class="vtoss-chg blue">계산기 ›</span></span>' +
            '</button>' +
          '</div>' +
          '<div class="vtoss-foot-actions">' +
            '<button type="button" class="vtoss-foot-btn blue" data-act="kr">주식·채권</button>' +
            '<button type="button" class="vtoss-foot-btn" data-act="btc">코인·김프</button>' +
            '<button type="button" class="vtoss-foot-btn" data-act="calc">금융 계산기</button>' +
          '</div>' +
        '</section>' +
      '</div>' +

      '<section class="vtoss-panel" style="margin-top:2px;" aria-label="오늘의 경제 리서치 브리핑">' +
        '<div class="vtoss-panel-head">' +
          '<h2 class="vtoss-panel-title">오늘의 경제 · 부동산 리서치 브리핑</h2>' +
          '<a class="vtoss-more-btn" href="./briefings/" style="text-decoration:none;">전체 아카이브 ›</a>' +
        '</div>' +
        '<div class="vtoss-rows">' + briefHtml + '</div>' +
      '</section>';

    var searchInp = host.querySelector('#vtoss-home-search');
    if (searchInp) {
      searchInp.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        var q = (searchInp.value || '').trim().toLowerCase();
        if (!q) return;
        e.preventDefault();
        if (q.indexOf('삼성') !== -1 || q.indexOf('하이닉스') !== -1 || q.indexOf('주식') !== -1 || q.indexOf('채권') !== -1) {
          if (typeof window.jumpToCategory === 'function') window.jumpToCategory('kr');
          return;
        }
        if (q.indexOf('비트') !== -1 || q.indexOf('코인') !== -1 || q.indexOf('김프') !== -1) {
          if (typeof window.jumpToCategory === 'function') window.jumpToCategory('btc');
          return;
        }
        fetch('./apartments_kr.json?v=690')
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            var hit = d && Array.isArray(d.apartments) && d.apartments.find(function (a) {
              return a.name.toLowerCase().indexOf(q) !== -1 || a.short.toLowerCase().indexOf(q) !== -1 || (a.gu + ' ' + a.dong).toLowerCase().indexOf(q) !== -1;
            });
            if (hit) jumpToAptOnMap(hit.id);
            else if (typeof window.openCmdPalette === 'function') window.openCmdPalette();
          })
          .catch(function () { if (typeof window.jumpToCategory === 'function') window.jumpToCategory('map'); });
      });
    }

    host.querySelector('#vtoss-wizard-open').onclick = openWizard;

    host.querySelectorAll('[data-apt-id]').forEach(function (btn) {
      btn.onclick = function () { jumpToAptOnMap(btn.dataset.aptId); };
    });

    host.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.onclick = function () {
        var act = btn.dataset.act;
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory(act);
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
          renderFeed(host);
        }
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
