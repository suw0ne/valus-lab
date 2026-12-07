/**
 * VALUS LAB v51.0 — 토스(Toss) 1:1 사용자 편의 · TDS 홈 피드 엔진 (valus-toss-ux.js)
 * 1. 토스 홈 최상단 "내 자산" 카드 + 👁️ 지하철 금액 숨기기(프라이버시 모드) + 1탭 미니 버튼
 * 2. 토스 1초 빠른 실행 4버튼 (호갱노노 지도 · 30초 DSR · 3D 역경매 · 3대 세금 PDF)
 * 3. 토스 시그니처 "1화면 1질문" 30초 내집마련 한도 마법사 (+1천만/+5천만/+1억 원터치 알약)
 * 4. 토스 "오늘 챙길 돈 되는 알림" (연말정산 마감 · 주담대 갈아타기 · 전세안전 진단 · FOMC 일정)
 * 5. 실시간 시장 시세 1줄 스캔 (원/달러 · 미국 10년물 · 비트코인 · 김치프리미엄)
 */
(function () {
  'use strict';

  if (window.ValusTossUX) return;

  var PRIVACY_KEY = 'valus_toss_hide_money_v1';
  var NW_KEY = 'valus_vsl_networth_v1';
  var DIV_KEY = 'valus_vsl_dividend_v1';

  var state = {
    hideMoney: false,
    macro: null,
    wizStep: 1,
    wizIncome: 9000,   // 연봉(만원)
    wizCash: 25000,    // 현금(만원)
    wizDebt: 0         // 기존 대출(만원)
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

  function getPortfolioSummary() {
    var nw = readJson(NW_KEY, {
      items: [
        { cat: 'estate', amt: 95000 },
        { cat: 'stock', amt: 8500 },
        { cat: 'cash', amt: 5500 },
        { cat: 'crypto', amt: 1500 },
        { cat: 'debt', amt: 44500 }
      ]
    });
    var sums = { estate: 0, stock: 0, cash: 0, crypto: 0, debt: 0 };
    (nw.items || []).forEach(function (it) {
      if (sums[it.cat] !== undefined) sums[it.cat] += Math.max(0, Number(it.amt) || 0);
    });
    var gross = sums.estate + sums.stock + sums.cash + sums.crypto;
    var net = gross - sums.debt;

    var div = readJson(DIV_KEY, {
      items: [
        { amt: 4000, yieldPct: 3.5 },
        { amt: 2500, yieldPct: 7.2 },
        { amt: 2000, yieldPct: 5.5 },
        { amt: 3000, yieldPct: 4.3 },
        { amt: 2000, yieldPct: 4.0 },
        { amt: 5000, yieldPct: 4.8 }
      ]
    });
    var annualDiv = 0;
    (div.items || []).forEach(function (it) {
      annualDiv += (Number(it.amt) || 0) * ((Number(it.yieldPct) || 0) / 100) * 0.846;
    });
    return {
      net: net,
      gross: gross,
      estate: sums.estate,
      invest: sums.stock + sums.crypto,
      cash: sums.cash,
      debt: sums.debt,
      monthlyDiv: Math.round((annualDiv / 12) * 10) / 10
    };
  }

  // 스트레스 DSR 3단계(+1.50%p) 기반 최대 주담대 역산 (30년 원리금균등)
  function calcSafeBuyPower(incomeMan, cashMan, existingDebtMan) {
    var stressRate = (4.2 + 1.5) / 100 / 12;
    var n = 360;
    var existingAnnual = existingDebtMan * 0.068; // 기존 대출 연 원리금 추정
    var maxAnnualPmt = Math.max(0, incomeMan * 0.40 - existingAnnual);
    var maxMonthly = maxAnnualPmt / 12;
    var factor = (stressRate * Math.pow(1 + stressRate, n)) / (Math.pow(1 + stressRate, n) - 1);
    var maxLoan = Math.round(maxMonthly / factor);
    var safeMaxPrice = Math.round((cashMan + maxLoan) * 0.96); // 취득세·복비 약 4% 예비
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
    bd.addEventListener('click', function (e) {
      if (e.target === bd) closeWizard();
    });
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
      b.onclick = function () {
        if (!inp) return;
        inp.value = Math.max(0, (Number(inp.value) || 0) + Number(b.dataset.add));
      };
    });
    box.querySelectorAll('[data-set]').forEach(function (b) {
      b.onclick = function () {
        if (!inp) return;
        inp.value = Number(b.dataset.set);
      };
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
        closeWizard();
        // DSR 계산기 입력값도 자동 동기화
        var cEl = document.getElementById('dsr-cash');
        var iEl = document.getElementById('dsr-income');
        if (cEl) cEl.value = state.wizCash;
        if (iEl) iEl.value = state.wizIncome;
        if (typeof window.calcDSR === 'function') window.calcDSR();
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory('map');
      };
    }
  }

  function openWizard() {
    state.wizStep = 1;
    renderWizard();
  }

  function renderFeed(host) {
    var pf = getPortfolioSummary();
    var m = state.macro && state.macro.snapshots ? state.macro.snapshots : null;
    var usdTxt = m && m.usd_krw ? Number(m.usd_krw).toLocaleString('ko-KR') + '원' : '1,318원';
    var us10Txt = m && m.us_10y ? m.us_10y + '%' : '5.08%';
    var btcTxt = m && m.btc_krw ? Math.round(m.btc_krw / 10000).toLocaleString('ko-KR') + '만원' : '6,318만원';
    var btcChg = m && m.btc_change_24h != null ? (m.btc_change_24h >= 0 ? '+' : '') + Number(m.btc_change_24h).toFixed(1) + '%' : '+9.5%';

    host.innerHTML =
      '<button type="button" class="vtoss-search-trigger" id="vtoss-search-btn">' +
        '<span>🔍 아파트·주식·청약·계산기 무엇이든 찾아보세요</span>' +
        '<span class="vtoss-search-kbd">Ctrl K</span>' +
      '</button>' +

      '<section class="vtoss-card" aria-label="내 자산 한눈에">' +
        '<div class="vtoss-card-head">' +
          '<h2 class="vtoss-card-title">내 자산 <span style="font-size:0.71rem;font-weight:700;color:#6b7684;">로컬 보호</span></h2>' +
          '<div style="display:flex;gap:6px;">' +
            '<button type="button" class="vtoss-ghost-btn" id="vtoss-privacy-btn">' + (state.hideMoney ? '👁️ 금액 보기' : '🙈 숨기기') + '</button>' +
            '<button type="button" class="vtoss-ghost-btn" id="vtoss-edit-nw">편집</button>' +
          '</div>' +
        '</div>' +
        '<div class="vtoss-nw-top">' +
          '<div class="vtoss-nw-amount">' + esc(maskMoney(fmtMan(pf.net) + '원')) + '</div>' +
          '<div class="vtoss-nw-sub">순자산 (총자산 ' + esc(maskMoney(fmtMan(pf.gross))) + ')</div>' +
        '</div>' +
        '<div class="vtoss-list">' +
          '<button type="button" class="vtoss-row" data-act="map">' +
            '<span class="vtoss-row-left"><span class="vtoss-ico" style="background:#f1efff;">🏢</span><span><span class="vtoss-row-lbl">부동산 · 내 집 시세</span><span class="vtoss-row-val">' + esc(maskMoney(fmtMan(pf.estate) + '원')) + '</span></span></span>' +
            '<span class="vtoss-mini-cta blue">지도 보기</span>' +
          '</button>' +
          '<button type="button" class="vtoss-row" data-act="kr">' +
            '<span class="vtoss-row-left"><span class="vtoss-ico" style="background:#ecfdf5;">📈</span><span><span class="vtoss-row-lbl">주식 · ETF · 크립토</span><span class="vtoss-row-val">' + esc(maskMoney(fmtMan(pf.invest) + '원')) + '</span></span></span>' +
            '<span class="vtoss-mini-cta">시세</span>' +
          '</button>' +
          '<button type="button" class="vtoss-row" data-act="vsl-div">' +
            '<span class="vtoss-row-left"><span class="vtoss-ico" style="background:#eff6ff;">💰</span><span><span class="vtoss-row-lbl">매달 들어오는 배당·현금</span><span class="vtoss-row-val">' + esc(maskMoney('월 ' + pf.monthlyDiv.toFixed(1) + '만원')) + '</span></span></span>' +
            '<span class="vtoss-mini-cta">캘린더</span>' +
          '</button>' +
          '<button type="button" class="vtoss-row" data-act="vsl-loan">' +
            '<span class="vtoss-row-left"><span class="vtoss-ico" style="background:#fff1f2;">🏦</span><span><span class="vtoss-row-lbl">보유 대출 · 갈아타기 점검</span><span class="vtoss-row-val">' + esc(maskMoney(fmtMan(pf.debt) + '원')) + '</span></span></span>' +
            '<span class="vtoss-mini-cta red">금리 낮추기</span>' +
          '</button>' +
        '</div>' +
      '</section>' +

      '<div class="vtoss-quick-grid" role="navigation" aria-label="1초 빠른 실행">' +
        '<button type="button" class="vtoss-quick-btn" data-act="map"><span class="vtoss-quick-ico" style="background:#f1efff;">🗺️</span><span class="vtoss-quick-txt">호갱노노 지도</span></button>' +
        '<button type="button" class="vtoss-quick-btn" data-act="wizard"><span class="vtoss-quick-ico" style="background:#e8f3ff;">⚡</span><span class="vtoss-quick-txt">30초 내 한도</span></button>' +
        '<button type="button" class="vtoss-quick-btn" data-act="platform"><span class="vtoss-quick-ico" style="background:#fff7ed;">🔨</span><span class="vtoss-quick-txt">3D·수수료 경매</span></button>' +
        '<button type="button" class="vtoss-quick-btn" data-act="calc"><span class="vtoss-quick-ico" style="background:#ecfdf5;">📄</span><span class="vtoss-quick-txt">3대 세금 PDF</span></button>' +
      '</div>' +

      '<button type="button" class="vtoss-wizard-banner" id="vtoss-wizard-open">' +
        '<div>' +
          '<div class="vtoss-wb-kicker">질문 3개 · 30초 끝 · 로그인 없음</div>' +
          '<div class="vtoss-wb-title">내 연봉·현금으로 얼마짜리 집까지 살 수 있을까?</div>' +
        '</div>' +
        '<span class="vtoss-wb-cta">바로 계산 ›</span>' +
      '</button>' +

      '<section class="vtoss-card" aria-label="오늘 챙겨야 할 돈 되는 알림">' +
        '<div class="vtoss-card-head">' +
          '<h2 class="vtoss-card-title">오늘 챙기면 이득이에요</h2>' +
          '<span style="font-size:0.74rem;font-weight:700;color:#3182f6;">4가지 체크</span>' +
        '</div>' +
        '<div class="vtoss-list">' +
          '<button type="button" class="vtoss-row" data-act="tax">' +
            '<span class="vtoss-row-left"><span class="vtoss-ico" style="background:#fffbeb;">🧾</span><span><span class="vtoss-row-lbl">12월 31일 마감 · 연금·IRP 900만 한도</span><span class="vtoss-row-val" style="font-size:0.9rem;">최대 148.5만원 환급액 확인하기</span></span></span>' +
            '<span class="vtoss-mini-cta blue">확인</span>' +
          '</button>' +
          '<button type="button" class="vtoss-row" data-act="platform">' +
            '<span class="vtoss-row-left"><span class="vtoss-ico" style="background:#fef2f2;">🛡️</span><span><span class="vtoss-row-lbl">전세 계약 전 필수 · HUG 126% 룰</span><span class="vtoss-row-val" style="font-size:0.9rem;">내 전셋집 안전도 10초 진단하기</span></span></span>' +
            '<span class="vtoss-mini-cta">진단</span>' +
          '</button>' +
          '<button type="button" class="vtoss-row" data-act="vsl-cal">' +
            '<span class="vtoss-row-left"><span class="vtoss-ico" style="background:#eff6ff;">🌐</span><span><span class="vtoss-row-lbl">미국 FOMC · CPI · 한국은행 금통위</span><span class="vtoss-row-val" style="font-size:0.9rem;">이번 달 핵심 경제 캘린더 D-Day</span></span></span>' +
            '<span class="vtoss-mini-cta">일정</span>' +
          '</button>' +
          '<button type="button" class="vtoss-row" data-act="btc">' +
            '<span class="vtoss-row-left"><span class="vtoss-ico" style="background:#f3e8ff;">₿</span><span><span class="vtoss-row-lbl">원/달러 ' + esc(usdTxt) + ' · 미10년 ' + esc(us10Txt) + ' · BTC ' + esc(btcChg) + '</span><span class="vtoss-row-val" style="font-size:0.9rem;">실시간 비트코인 ' + esc(btcTxt) + ' · 김프 차트</span></span></span>' +
            '<span class="vtoss-mini-cta">차트</span>' +
          '</button>' +
        '</div>' +
      '</section>';

    host.querySelector('#vtoss-search-btn').onclick = function () {
      if (typeof window.openCmdPalette === 'function') window.openCmdPalette();
      else if (window.valusSuperApp && window.valusSuperApp.open) window.valusSuperApp.open();
    };
    host.querySelector('#vtoss-privacy-btn').onclick = function () {
      state.hideMoney = !state.hideMoney;
      try { localStorage.setItem(PRIVACY_KEY, state.hideMoney ? '1' : '0'); } catch (e) {}
      renderFeed(host);
    };
    host.querySelector('#vtoss-edit-nw').onclick = function () {
      if (window.ValusSuperappLeaders && window.ValusSuperappLeaders.openTab) {
        window.ValusSuperappLeaders.openTab('networth');
      }
    };
    host.querySelector('#vtoss-wizard-open').onclick = openWizard;

    host.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.onclick = function () {
        var act = btn.dataset.act;
        if (act === 'wizard') openWizard();
        else if (act === 'vsl-div' && window.ValusSuperappLeaders) window.ValusSuperappLeaders.openTab('dividend');
        else if (act === 'vsl-loan' && window.ValusSuperappLeaders) window.ValusSuperappLeaders.openTab('loan');
        else if (act === 'vsl-cal' && window.ValusSuperappLeaders) window.ValusSuperappLeaders.openTab('calendar');
        else if (act === 'tax' && typeof window.jumpToSimulator === 'function') window.jumpToSimulator('tax');
        else if (typeof window.jumpToCategory === 'function') window.jumpToCategory(act);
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

    // 내 순자산 편집 시 홈 카드도 실시간 동기화
    window.addEventListener('storage', function () { renderFeed(host); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.ValusTossUX = {
    openWizard: openWizard,
    refresh: function () {
      var host = document.getElementById('vtoss-home-feed');
      if (host) renderFeed(host);
    }
  };
})();
