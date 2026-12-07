/**
 * VALUS LAB — 내 자금 프로필(2026 스트레스 DSR 3단계 실시간 판정) & 관심 단지 최대 3곳 비교 트레이
 * - 100% 브라우저 로컬(localStorage) 동작 · 개인정보 서버 전송 0% · 추가 비용 0원
 * - index.html 기존 로직과 충돌 없이 #map-detail-card DOM 변화를 감지해 자동 결합
 */
(function () {
  'use strict';

  var PROFILE_KEY = 'valus_user_finance_profile_v1';
  var COMPARE_KEY = 'valus_compare_items_v1';
  var MAX_COMPARE = 3;
  function getMaxCompare() {
    return window.valusIsProUnlocked ? 3 : 2;
  }

  var DEFAULT_PROFILE = {
    annualIncomeMan: 9000,   // 연봉(만 원)
    cashMan: 30000,          // 보유 현금(만 원)
    existingDebtMan: 0,      // 기존 신용·마통 한도(만 원)
    ratePct: 4.2,            // 예상 주담대 금리(%)
    configured: false
  };

  function safeParse(str, fallback) {
    try {
      var v = JSON.parse(str);
      return v && typeof v === 'object' ? v : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function loadProfile() {
    var raw = null;
    try { raw = window.localStorage.getItem(PROFILE_KEY); } catch (e) {}
    if (!raw) return Object.assign({}, DEFAULT_PROFILE);
    return Object.assign({}, DEFAULT_PROFILE, safeParse(raw, {}));
  }

  function saveProfile(prof) {
    try {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(prof));
      window.dispatchEvent(new CustomEvent('valus:profile-changed', { detail: prof }));
    } catch (e) {}
  }

  function loadCompare() {
    var raw = null;
    try { raw = window.localStorage.getItem(COMPARE_KEY); } catch (e) {}
    if (!raw) return [];
    var arr = safeParse(raw, []);
    return Array.isArray(arr) ? arr.slice(0, MAX_COMPARE) : [];
  }

  function saveCompare(items) {
    try {
      window.localStorage.setItem(COMPARE_KEY, JSON.stringify(items.slice(0, MAX_COMPARE)));
    } catch (e) {}
  }

  /**
   * 한국어 가격 문자열("60.0억 원", "6억 9,218만 원", "5.68억")을 만 원 정수로 파싱한다.
   */
  function parsePriceMan(text) {
    var s = String(text || '').replace(/,/g, '').trim();
    if (!s) return 0;
    var mEokMan = s.match(/(\d+(?:\.\d+)?)\s*억\s*(\d+)?\s*만?/);
    if (mEokMan) {
      var eok = parseFloat(mEokMan[1]) || 0;
      var man = mEokMan[2] ? parseFloat(mEokMan[2]) : 0;
      return Math.round(eok * 10000 + man);
    }
    var mManOnly = s.match(/(\d+(?:\.\d+)?)\s*만/);
    if (mManOnly) {
      return Math.round(parseFloat(mManOnly[1]) || 0);
    }
    return 0;
  }

  function fmtUk(man) {
    var sign = man < 0 ? '-' : '';
    var abs = Math.abs(Math.round(man));
    if (abs >= 10000) {
      return sign + (abs / 10000).toFixed(2).replace(/\.00$/, '') + '억';
    }
    return sign + abs.toLocaleString('ko-KR') + '만';
  }

  /**
   * 30년(360개월) 원리금균등 월 상환액(만 원)
   */
  function calcMonthlyPmtMan(loanMan, annualRatePct, years) {
    if (loanMan <= 0) return 0;
    var n = (years || 30) * 12;
    var r = (annualRatePct / 100) / 12;
    if (r <= 0) return Math.round(loanMan / n);
    var pow = Math.pow(1 + r, n);
    return Math.round(loanMan * (r * pow) / (pow - 1));
  }

  /**
   * 2026 스트레스 DSR 3단계(+1.5%p 가산, DSR 40%, 30년) + LTV 70% 기반 자금 판정
   */
  function evaluateAffordability(targetPriceMan, profile) {
    var income = Math.max(0, Number(profile.annualIncomeMan) || 0);
    var cash = Math.max(0, Number(profile.cashMan) || 0);
    var debt = Math.max(0, Number(profile.existingDebtMan) || 0);
    var baseRate = Math.max(1.5, Math.min(10, Number(profile.ratePct) || 4.2));

    // 기존 신용·마통 한도는 연 20% 원리금(5년 만기+금리 5.5% 근사)으로 연 상환액 차감
    var annualDsrCap = income * 0.40;
    var existingAnnualPmt = debt * 0.23;
    var availAnnualPmt = Math.max(0, annualDsrCap - existingAnnualPmt);

    // 스트레스 DSR 3단계 (+1.5%p 가산금리, 30년 원리금균등 역산)
    var stressRate = baseRate + 1.5;
    var rm = (stressRate / 100) / 12;
    var n = 360;
    var pow = Math.pow(1 + rm, n);
    var maxLoanByDsr = availAnnualPmt > 0
      ? Math.round((availAnnualPmt / 12) * (pow - 1) / (rm * pow))
      : 0;

    // LTV 70% 상한 (취득세·복비 약 3.5% 부대비용 여유 있게 반영)
    var ltvCap = targetPriceMan > 0 ? Math.round(targetPriceMan * 0.70) : maxLoanByDsr;
    var maxLoan = Math.min(maxLoanByDsr, ltvCap);

    // 부대비용(취득세+복비 근사: 6억 이하 1.6%, 6~9억 2.8%, 9억 초과 3.8%)
    var extraRate = targetPriceMan <= 60000 ? 0.016 : (targetPriceMan <= 90000 ? 0.028 : 0.038);
    var extraCostMan = Math.round(targetPriceMan * extraRate);
    var totalNeedMan = targetPriceMan + extraCostMan;

    var maxBudgetMan = cash + maxLoanByDsr;
    var neededLoanMan = Math.max(0, totalNeedMan - cash);
    var actualLoanMan = Math.min(neededLoanMan, maxLoan);
    var gapMan = (cash + maxLoan) - totalNeedMan; // >= 0 이면 여유, < 0 이면 현금 부족
    var monthlyPmtMan = calcMonthlyPmtMan(actualLoanMan, baseRate, 30);

    var status = 'pass';
    if (gapMan < 0) status = 'short';
    else if (gapMan < 5000) status = 'tight';

    return {
      status: status,
      targetPriceMan: targetPriceMan,
      totalNeedMan: totalNeedMan,
      maxLoanByDsr: maxLoanByDsr,
      maxLoan: maxLoan,
      actualLoanMan: actualLoanMan,
      gapMan: gapMan,
      monthlyPmtMan: monthlyPmtMan,
      maxBudgetMan: maxBudgetMan,
      baseRate: baseRate,
      stressRate: stressRate
    };
  }

  function readCurrentCardSnapshot() {
    var nameEl = document.getElementById('md-name');
    var saleEl = document.getElementById('md-sale');
    var regionEl = document.getElementById('md-region');
    var platEl = document.getElementById('md-platform');
    var marginEl = document.getElementById('md-margin');
    var costEl = document.getElementById('md-cost');
    if (!nameEl || !saleEl) return null;

    var name = (nameEl.textContent || '').trim();
    var saleText = (saleEl.textContent || '').trim();
    if (!name || name === '-' || name.indexOf('선택해 주세요') !== -1) return null;

    var priceMan = parsePriceMan(saleText);
    if (!priceMan && costEl) priceMan = parsePriceMan(costEl.textContent);

    return {
      id: name.replace(/\s+/g, '_').slice(0, 48),
      name: name,
      platform: platEl ? (platEl.textContent || '').trim() : '',
      region: regionEl ? (regionEl.textContent || '').trim() : '',
      saleText: saleText,
      marginText: marginEl ? (marginEl.textContent || '').trim() : '',
      priceMan: priceMan
    };
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var state = {
    profile: loadProfile(),
    compare: loadCompare(),
    formOpen: false,
    modalOpen: false
  };

  function ensureContainer() {
    var detailCard = document.getElementById('map-detail-card');
    if (!detailCard) return null;

    var root = document.getElementById('vc-detail-companion');
    if (!root) {
      root = document.createElement('section');
      root.id = 'vc-detail-companion';
      root.className = 'vc-root';
      root.setAttribute('aria-label', '내 자금 DSR 진단 및 관심 단지 비교');

      var extraSlot = document.getElementById('md-extra-slot');
      if (extraSlot && extraSlot.parentNode) {
        extraSlot.parentNode.insertBefore(root, extraSlot);
      } else {
        detailCard.appendChild(root);
      }
    }
    return root;
  }

  function ensureTrayAndModal() {
    var tray = document.getElementById('vc-compare-tray');
    if (!tray) {
      tray = document.createElement('div');
      tray.id = 'vc-compare-tray';
      tray.className = 'vc-root vc-compare-tray';
      tray.hidden = true;
      tray.setAttribute('role', 'region');
      tray.setAttribute('aria-label', '관심 단지 비교함');
      document.body.appendChild(tray);
    }

    var modal = document.getElementById('vc-compare-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'vc-compare-modal';
      modal.className = 'vc-root vc-modal-backdrop';
      modal.hidden = true;
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-label', '관심 단지 나란히 비교');
      modal.addEventListener('click', function (ev) {
        if (ev.target === modal) {
          state.modalOpen = false;
          renderModal();
        }
      });
      document.body.appendChild(modal);
    }
    return { tray: tray, modal: modal };
  }

  function renderDetailCompanion() {
    var root = ensureContainer();
    if (!root) return;

    var snap = readCurrentCardSnapshot();
    var prof = state.profile;
    var isAdded = snap ? state.compare.some(function (x) { return x.id === snap.id; }) : false;

    var verdictHtml = '';
    if (snap && snap.priceMan > 0) {
      var ev = evaluateAffordability(snap.priceMan, prof);
      var statusCls = ev.status === 'pass' ? 'is-pass' : (ev.status === 'tight' ? 'is-tight' : 'is-short');
      var headText = '';
      if (!prof.configured) {
        headText = '예시 조건(연봉 9천 · 현금 3억) 기준: ' + (ev.gapMan >= 0 ? '매수 가능 (' + fmtUk(ev.gapMan) + ' 여유)' : '현금 부족 (' + fmtUk(ev.gapMan) + ')');
      } else if (ev.status === 'pass') {
        headText = '내 조건 매수 가능 · 부대비용 포함 여유 ' + fmtUk(ev.gapMan);
      } else if (ev.status === 'tight') {
        headText = '내 조건 빠듯함 · 잔금 버퍼 ' + fmtUk(ev.gapMan) + ' 수준';
      } else {
        headText = '내 조건 현금 부족 ' + fmtUk(ev.gapMan) + ' (DSR 3단계 기준)';
      }

      verdictHtml =
        '<div class="vc-verdict ' + statusCls + '">' +
          '<div class="vc-verdict-main">' + escapeHtml(headText) + '</div>' +
          '<div class="vc-verdict-metrics">' +
            '<div class="vc-metric-cell"><span class="vc-metric-k">최대 주담대</span><span class="vc-metric-v">' + escapeHtml(fmtUk(ev.maxLoan)) + '</span></div>' +
            '<div class="vc-metric-cell"><span class="vc-metric-k">예상 월상환</span><span class="vc-metric-v">' + escapeHtml(ev.monthlyPmtMan.toLocaleString('ko-KR') + '만') + '</span></div>' +
            '<div class="vc-metric-cell"><span class="vc-metric-k">총필요(세금포함)</span><span class="vc-metric-v">' + escapeHtml(fmtUk(ev.totalNeedMan)) + '</span></div>' +
          '</div>' +
          '<p class="vc-verdict-note">스트레스 DSR 3단계(+' + (ev.stressRate - ev.baseRate).toFixed(1) + '%p, 30년) · LTV 70% 참고 산식이며 금융기관 실제 심사와 다를 수 있습니다.</p>' +
        '</div>';
    }

    var summaryLine = prof.configured
      ? '연봉 ' + fmtUk(prof.annualIncomeMan) + ' · 현금 ' + fmtUk(prof.cashMan) + ' · 기존대출 ' + fmtUk(prof.existingDebtMan) + ' · 금리 ' + Number(prof.ratePct).toFixed(1) + '%'
      : '연봉·현금을 1번만 저장하면 지도 모든 단지의 DSR 통과 여부를 바로 계산해요 (브라우저 로컬 저장).';

    var curMax = getMaxCompare();
    var compareBtnHtml = snap
      ? '<div class="vc-compare-row">' +
          '<button type="button" class="vc-compare-btn' + (isAdded ? ' is-added' : '') + '" id="vc-toggle-compare-btn">' +
            (isAdded ? '✓ 비교함 담김 (' + state.compare.length + '/' + curMax + ')' : '+ 관심 단지 비교 담기 (' + state.compare.length + '/' + curMax + (curMax < 3 ? ' · PRO 3곳' : '') + ')') +
          '</button>' +
        '</div>' +
        (snap.priceMan > 0
          ? '<div class="vc-pipe-row">' +
              '<button type="button" class="vc-pipe-btn" id="vc-pipe-dsr-btn">🧮 이 가격 DSR 정밀계산</button>' +
              '<button type="button" class="vc-pipe-btn" id="vc-pipe-tu-btn">🔁 갈아타기 취득세·복비</button>' +
            '</div>'
          : '')
      : '';

    root.innerHTML =
      '<div class="vc-profile-box">' +
        '<div class="vc-profile-head">' +
          '<span class="vc-profile-title">내 자금 프로필 <span class="vc-profile-pill">' + (prof.configured ? '적용 중' : '미설정') + '</span></span>' +
          '<button type="button" class="vc-btn-ghost" id="vc-open-form-btn">' + (state.formOpen ? '접기' : (prof.configured ? '조건 수정' : '10초 설정')) + '</button>' +
        '</div>' +
        '<p class="vc-profile-sub">' + escapeHtml(summaryLine) + '</p>' +
        '<form class="vc-form" id="vc-profile-form"' + (state.formOpen ? '' : ' hidden') + '>' +
          '<div class="vc-field"><label for="vc-inp-income">부부합산 연봉 (만 원)</label><input id="vc-inp-income" type="number" min="1000" max="200000" step="100" value="' + escapeHtml(prof.annualIncomeMan) + '" /></div>' +
          '<div class="vc-field"><label for="vc-inp-cash">보유 현금 (만 원)</label><input id="vc-inp-cash" type="number" min="0" max="500000" step="500" value="' + escapeHtml(prof.cashMan) + '" /></div>' +
          '<div class="vc-field"><label for="vc-inp-debt">기존 신용·마통 (만 원)</label><input id="vc-inp-debt" type="number" min="0" max="100000" step="100" value="' + escapeHtml(prof.existingDebtMan) + '" /></div>' +
          '<div class="vc-field"><label for="vc-inp-rate">예상 주담대 금리 (%)</label><input id="vc-inp-rate" type="number" min="2.0" max="9.0" step="0.1" value="' + escapeHtml(prof.ratePct) + '" /></div>' +
          '<div class="vc-form-actions">' +
            '<button type="submit" class="vc-btn-primary">내 브라우저에 저장 · 즉시 판정</button>' +
            '<button type="button" class="vc-btn-ghost" id="vc-reset-prof-btn">초기화</button>' +
          '</div>' +
        '</form>' +
        verdictHtml +
      '</div>' +
      compareBtnHtml;

    var openBtn = document.getElementById('vc-open-form-btn');
    if (openBtn) {
      openBtn.onclick = function () {
        state.formOpen = !state.formOpen;
        renderDetailCompanion();
      };
    }

    var formEl = document.getElementById('vc-profile-form');
    if (formEl) {
      formEl.onsubmit = function (ev) {
        ev.preventDefault();
        state.profile = {
          annualIncomeMan: Math.max(0, Number(document.getElementById('vc-inp-income').value) || 0),
          cashMan: Math.max(0, Number(document.getElementById('vc-inp-cash').value) || 0),
          existingDebtMan: Math.max(0, Number(document.getElementById('vc-inp-debt').value) || 0),
          ratePct: Math.max(1.5, Math.min(10, Number(document.getElementById('vc-inp-rate').value) || 4.2)),
          configured: true
        };
        saveProfile(state.profile);
        state.formOpen = false;
        renderAll();
        if (typeof window.showValusToast === 'function') {
          window.showValusToast('내 자금 프로필이 브라우저에 저장되었습니다.');
        }
      };
    }

    var resetBtn = document.getElementById('vc-reset-prof-btn');
    if (resetBtn) {
      resetBtn.onclick = function () {
        state.profile = Object.assign({}, DEFAULT_PROFILE);
        saveProfile(state.profile);
        state.formOpen = false;
        renderAll();
      };
    }

    var pipeDsrBtn = document.getElementById('vc-pipe-dsr-btn');
    if (pipeDsrBtn && snap) {
      pipeDsrBtn.onclick = function () {
        if (typeof window.pipeApartmentToCalc === 'function') {
          window.pipeApartmentToCalc('dsr', snap, state.profile);
        }
      };
    }
    var pipeTuBtn = document.getElementById('vc-pipe-tu-btn');
    if (pipeTuBtn && snap) {
      pipeTuBtn.onclick = function () {
        if (typeof window.pipeApartmentToCalc === 'function') {
          window.pipeApartmentToCalc('tradeup', snap, state.profile);
        }
      };
    }

    var cmpBtn = document.getElementById('vc-toggle-compare-btn');
    if (cmpBtn && snap) {
      cmpBtn.onclick = function () {
        var idx = state.compare.findIndex(function (x) { return x.id === snap.id; });
        if (idx >= 0) {
          state.compare.splice(idx, 1);
          saveCompare(state.compare);
          renderAll();
          if (typeof window.showValusToast === 'function') {
            window.showValusToast('비교함에서 제외했습니다.');
          }
          return;
        }
        var limit = getMaxCompare();
        if (state.compare.length >= limit) {
          if (limit < 3 && typeof window.openValusPaywallModal === 'function') {
            if (typeof window.showValusToast === 'function') {
              window.showValusToast('무료는 2곳까지 비교할 수 있어요. PRO 해제 시 최대 3곳 동시 비교가 열립니다.');
            }
            window.openValusPaywallModal('관심 단지 3곳 동시 비교 · PRO 전체 해제');
            return;
          }
          if (typeof window.showValusToast === 'function') {
            window.showValusToast('최대 ' + limit + '곳까지 비교할 수 있습니다. 기존 항목을 1개 빼주세요.');
          }
          state.modalOpen = true;
          renderModal();
          return;
        }
        state.compare.push(snap);
        saveCompare(state.compare);
        renderAll();
        if (typeof window.showValusToast === 'function') {
          window.showValusToast(snap.name + '을(를) 비교함에 담았습니다 (' + state.compare.length + '/' + limit + ')');
        }
      };
    }
  }

  function isMapViewActive() {
    var bodyView = document.body ? document.body.getAttribute('data-active-view') : '';
    if (bodyView) return bodyView === 'map';
    var mapSec = document.getElementById('slide-map');
    return !!(mapSec && mapSec.classList.contains('view-active'));
  }

  function renderTray() {
    var els = ensureTrayAndModal();
    var tray = els.tray;
    if (!state.compare.length || !isMapViewActive()) {
      tray.hidden = true;
      return;
    }
    tray.hidden = false;
    var chips = state.compare.map(function (it) {
      return '<span class="vc-tray-chip" title="' + escapeHtml(it.name) + '">' + escapeHtml(it.name.replace(/\s*\([^)]*\)/g, '')) + '</span>';
    }).join('');

    var limit = getMaxCompare();
    tray.innerHTML =
      '<div class="vc-tray-chips">' + chips + '</div>' +
      '<button type="button" class="vc-tray-open" id="vc-tray-open-btn">나란히 비교 (' + state.compare.length + '/' + limit + ')</button>' +
      '<button type="button" class="vc-tray-clear" id="vc-tray-clear-btn" aria-label="비교함 비우기">비우기</button>';

    document.getElementById('vc-tray-open-btn').onclick = function () {
      state.modalOpen = true;
      renderModal();
    };
    document.getElementById('vc-tray-clear-btn').onclick = function () {
      state.compare = [];
      saveCompare(state.compare);
      state.modalOpen = false;
      renderAll();
    };
  }

  function renderModal() {
    var els = ensureTrayAndModal();
    var modal = els.modal;
    if (!state.modalOpen || !state.compare.length) {
      modal.hidden = true;
      return;
    }
    modal.hidden = false;

    var bestIdx = -1;
    var bestGap = -Infinity;
    var evalList = state.compare.map(function (it, idx) {
      var ev = it.priceMan > 0 ? evaluateAffordability(it.priceMan, state.profile) : null;
      if (ev && state.compare.length >= 2 && ev.gapMan > bestGap) {
        bestGap = ev.gapMan;
        bestIdx = idx;
      }
      return ev;
    });

    var cols = state.compare.map(function (it, idx) {
      var ev = evalList[idx];
      var dsrLabel = ev
        ? (ev.gapMan >= 0 ? '가능 (' + fmtUk(ev.gapMan) + ' 여유)' : '부족 (' + fmtUk(ev.gapMan) + ')')
        : '가격 정보 없음';
      var dsrColor = ev
        ? (ev.gapMan >= 0 ? '#065f46' : '#991b1b')
        : '#4e5968';
      var bestBadge = '';
      if (idx === bestIdx && ev) {
        bestBadge = bestGap >= 0
          ? '<span class="vc-best-badge">✓ 예산 여유 1위</span>'
          : '<span class="vc-best-badge is-neutral">현금 부담 최소</span>';
      }

      return (
        '<article class="vc-compare-col">' +
          '<div class="vc-compare-col-head">' +
            '<div>' +
              '<div class="vc-compare-col-name">' + escapeHtml(it.name) + bestBadge + '</div>' +
              '<div class="vc-compare-col-sub">' + escapeHtml(it.platform || it.region) + '</div>' +
            '</div>' +
            '<button type="button" class="vc-compare-rm" data-rm-idx="' + idx + '" aria-label="삭제">×</button>' +
          '</div>' +
          '<dl class="vc-compare-dl">' +
            '<div><dt>기준 가격</dt><dd>' + escapeHtml(it.saleText || '-') + '</dd></div>' +
            '<div><dt>총 필요(세금포함)</dt><dd>' + escapeHtml(ev ? fmtUk(ev.totalNeedMan) : '-') + '</dd></div>' +
            '<div><dt>핵심 지표</dt><dd>' + escapeHtml(it.marginText || '-') + '</dd></div>' +
            '<div><dt>내 DSR 판정</dt><dd style="color:' + dsrColor + ';">' + escapeHtml(dsrLabel) + '</dd></div>' +
            '<div><dt>최대 주담대</dt><dd>' + escapeHtml(ev ? fmtUk(ev.maxLoan) : '-') + '</dd></div>' +
            '<div><dt>예상 월상환</dt><dd>' + escapeHtml(ev ? ev.monthlyPmtMan.toLocaleString('ko-KR') + '만 원' : '-') + '</dd></div>' +
          '</dl>' +
          (it.priceMan > 0
            ? '<button type="button" class="vc-pipe-btn" data-cmp-dsr="' + idx + '" style="width:100%;margin-top:8px;">🧮 이 단지 DSR 정밀계산 →</button>'
            : '') +
        '</article>'
      );
    }).join('');

    modal.innerHTML =
      '<div class="vc-modal-sheet">' +
        '<div class="vc-modal-head">' +
          '<h3>관심 단지 최대 3곳 나란히 비교</h3>' +
          '<div style="display:flex;align-items:center;gap:6px;">' +
            '<button type="button" class="vc-btn-ghost" id="vc-copy-compare-btn">📋 비교표 요약 복사</button>' +
            '<button type="button" class="vc-modal-close" id="vc-modal-close-btn" aria-label="닫기">×</button>' +
          '</div>' +
        '</div>' +
        '<div class="vc-compare-grid">' + cols + '</div>' +
        '<p class="vc-modal-foot">' +
          '적용 프로필: 연봉 ' + escapeHtml(fmtUk(state.profile.annualIncomeMan)) +
          ' · 보유 현금 ' + escapeHtml(fmtUk(state.profile.cashMan)) +
          ' · 기존대출 ' + escapeHtml(fmtUk(state.profile.existingDebtMan)) +
          ' · 금리 ' + escapeHtml(Number(state.profile.ratePct).toFixed(1)) + '% (스트레스 DSR 3단계 +1.5%p 참고 산식 · 매수/청약 권유 아님 · 서버 저장 0%)' +
        '</p>' +
      '</div>';

    var copyCmpBtn = document.getElementById('vc-copy-compare-btn');
    if (copyCmpBtn) {
      copyCmpBtn.onclick = function () {
        var lines = ['[밸루스 랩 관심 단지 비교 요약]'];
        state.compare.forEach(function (it, i) {
          var ev = evalList[i];
          var star = (i === bestIdx && ev) ? (bestGap >= 0 ? ' ★예산 여유 1위' : ' ★현금 부담 최소') : '';
          var dsrTxt = ev ? (ev.gapMan >= 0 ? '가능(' + fmtUk(ev.gapMan) + ' 여유)' : '부족(' + fmtUk(ev.gapMan) + ')') : '-';
          var pmtTxt = ev ? (ev.monthlyPmtMan.toLocaleString('ko-KR') + '만원/월') : '-';
          lines.push((i + 1) + '. ' + it.name + star + ' | ' + (it.saleText || '-') + ' | DSR: ' + dsrTxt + ' | 월상환 ' + pmtTxt);
        });
        lines.push('※ 적용 조건: 연봉 ' + fmtUk(state.profile.annualIncomeMan) + ' · 현금 ' + fmtUk(state.profile.cashMan) + ' · 금리 ' + Number(state.profile.ratePct).toFixed(1) + '%');
        var text = lines.join('\n');
        var done = function () {
          copyCmpBtn.textContent = '✓ 복사 완료';
          if (typeof window.showValusToast === 'function') window.showValusToast('관심 단지 비교 요약이 복사되었습니다.');
          setTimeout(function () { copyCmpBtn.textContent = '📋 비교표 요약 복사'; }, 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () { window.prompt('비교 요약을 복사해 주세요:', text); });
        } else {
          window.prompt('비교 요약을 복사해 주세요:', text);
        }
      };
    }

    modal.querySelectorAll('[data-cmp-dsr]').forEach(function (btn) {
      btn.onclick = function () {
        var i = Number(btn.getAttribute('data-cmp-dsr'));
        var target = state.compare[i];
        state.modalOpen = false;
        renderModal();
        if (target && typeof window.pipeApartmentToCalc === 'function') {
          window.pipeApartmentToCalc('dsr', target, state.profile);
        }
      };
    });

    document.getElementById('vc-modal-close-btn').onclick = function () {
      state.modalOpen = false;
      renderModal();
    };
    modal.querySelectorAll('[data-rm-idx]').forEach(function (btn) {
      btn.onclick = function () {
        var i = Number(btn.getAttribute('data-rm-idx'));
        state.compare.splice(i, 1);
        saveCompare(state.compare);
        if (!state.compare.length) state.modalOpen = false;
        renderAll();
      };
    });
  }

  function renderAll() {
    renderDetailCompanion();
    renderTray();
    renderModal();
  }

  function init() {
    var nameEl = document.getElementById('md-name');
    var saleEl = document.getElementById('md-sale');
    var compEl = document.getElementById('md-comp');
    renderAll();

    var obsTargets = [nameEl, saleEl, compEl].filter(Boolean);
    if (obsTargets.length && typeof window.MutationObserver === 'function') {
      var timer = null;
      var observer = new MutationObserver(function () {
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(renderDetailCompanion, 40);
      });
      obsTargets.forEach(function (el) {
        observer.observe(el, { childList: true, characterData: true, subtree: true });
      });
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && state.modalOpen) {
        state.modalOpen = false;
        renderModal();
      }
    });
  }

  // 외부 연동·디버그용 경량 API 노출 (v15.0 컨트롤타워 표준: window.ValusCompanion.refresh)
  var api = {
    parsePriceMan: parsePriceMan,
    evaluateAffordability: evaluateAffordability,
    refresh: renderAll
  };
  window.ValusCompanion = api;
  window.ValusUserCompanion = api;

  window.addEventListener('valus:pro-changed', function () {
    renderAll();
  });
  window.addEventListener('valus:view-changed', function () {
    renderTray();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
