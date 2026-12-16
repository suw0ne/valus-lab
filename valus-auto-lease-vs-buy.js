/* VALUS LAB 2026 자동차 현금 vs 할부 vs 장기렌트 vs 리스 5년 TCO·DSR 승부 계산기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_auto_tco_v1';

  var CAR_PRESETS = [
    { label: '준중형·소형 SUV (2,800만)', priceMan: 2800, carType: 'normal', insMan: 95, taxMan: 28 },
    { label: '중형 SUV·세단 (4,500만)', priceMan: 4500, carType: 'normal', insMan: 115, taxMan: 52 },
    { label: '전기차 감면 (5,200만)', priceMan: 5200, carType: 'ev', insMan: 130, taxMan: 13 },
    { label: '프리미엄·수입 (6,800만)', priceMan: 6800, carType: 'normal', insMan: 165, taxMan: 65 }
  ];

  var AUTO_CHECKLIST = [
    { id: 'v1', title: '장기렌트·리스 견적서 "선수금(소멸)" vs "보증금(환급)" 반드시 구분', tip: '월 납입금이 유독 싸 보이면 만기 때 돌려받지 못하는 선수금 30%가 숨겨진 경우가 많습니다.' },
    { id: 'v2', title: '현금·할부 일시불 결제 시 카드사 오토캐시백(1.5~2.0%) 챙기기', tip: '4,500만 원 차량을 카드 일시불 오토캐시백으로 결제하면 70~90만 원을 현금으로 돌려받습니다.' },
    { id: 'v3', title: '주택 매수 예정이라면 할부·운용리스 DSR 한도 차감 사전 점검', tip: '자동차 할부와 운용리스는 금융부채로 잡혀 월 60만 납입 시 주담대 한도가 약 1억 원 줄어듭니다.' },
    { id: 'v4', title: '장기렌트 3년 이상 이용 시 개인 자동차보험 무사고 경력 단절 확인', tip: '3년 넘게 본인 명의 보험을 끊으면 추후 자차 구매 시 신규 요율로 보험료가 급등할 수 있습니다.' },
    { id: 'v5', title: '렌트·리스 중도해지 위약금(잔여 납입료 30~35%) & 약정 주행거리 확인', tip: '연 2만 km 초과 시 km당 추가 요금이 붙고, 중도 해지 시 수백만 원 위약금이 발생합니다.' },
    { id: 'v6', title: '개인·법인 사업자 경비처리 연 1,500만(감가 800 + 유지비 700) 한도 체크', tip: '업무용 승용차 운행일지 미작성 시 연 1,500만 원까지만 경비 인정되며 초과분은 부인됩니다.' },
    { id: 'v7', title: '할부 금리 3곳(제조사 파이낸셜·카드 다이렉트·은행 오토론) 비교', tip: '1금융 은행 오토론이 캐피탈보다 1~2%p 낮고 신용점수 방어에도 유리한 경우가 많습니다.' },
    { id: 'v8', title: '자동차세 1월 연납 신청(약 4.5% 할인) & 하이패스·경차/전기차 감면 활용', tip: '매년 1월 위택스 연납으로 자동차세를 아끼고, 경차(75만)·전기차(140만) 취득세 감면을 챙기세요.' }
  ];

  function fmtMan(man) {
    var v = Math.round(Number(man) || 0);
    var sign = v < 0 ? '-' : '';
    var abs = Math.abs(v);
    if (abs >= 10000) {
      var eok = Math.floor(abs / 10000);
      var rem = abs % 10000;
      if (rem === 0) return sign + eok.toLocaleString('ko-KR') + '억 원';
      return sign + eok.toLocaleString('ko-KR') + '억 ' + rem.toLocaleString('ko-KR') + '만 원';
    }
    return sign + abs.toLocaleString('ko-KR') + '만 원';
  }

  function calcMonthlyPmt(principalMan, annualRatePct, months) {
    var p = Math.max(0, Number(principalMan) || 0);
    var n = Math.max(12, Math.round(Number(months) || 60));
    var r = Math.max(0.0001, (Number(annualRatePct) || 5.5) / 100 / 12);
    return p * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  }

  /** 취등록세 계산 (비영업용 승용차 7% 기준 + 전기차 140만/경차 75만 감면) */
  function calcAutoAcqTax(priceMan, carType) {
    var base = priceMan * 0.07;
    if (carType === 'ev') return Math.max(0, Math.round(base - 140));
    if (carType === 'compact') return Math.max(0, Math.round(base - 75));
    return Math.round(base);
  }

  /**
   * 1) 자동차 4종 구매방식(현금·할부·장기렌트·리스) N년 TCO 비교 엔진
   */
  function calcAutoTcoCompare(opts) {
    var priceMan = Math.max(1000, Number(opts.priceMan) || 4500);
    var carType = opts.carType || 'normal'; // 'normal' | 'ev' | 'compact'
    var years = Math.max(3, Math.min(5, Math.round(Number(opts.years) || 5)));
    var months = years * 12;
    var residualPct = Math.max(25, Math.min(70, Number(opts.residualPct) || (years === 5 ? 48 : (years === 4 ? 55 : 62))));
    var downPct = Math.max(0, Math.min(60, Number(opts.downPct) || 20));
    var loanRatePct = Math.max(2.0, Math.min(12.0, Number(opts.loanRatePct) || 5.8));
    var oppReturnPct = Math.max(0, Math.min(8.0, Number(opts.oppReturnPct) || 3.5));
    var annualInsMan = Math.max(30, Number(opts.annualInsMan) || 115);
    var annualTaxMan = Math.max(10, Number(opts.annualTaxMan) || (carType === 'ev' ? 13 : 52));
    var isBusiness = Boolean(opts.isBusiness);
    var bizTaxRatePct = isBusiness ? Math.max(6, Math.min(45, Number(opts.bizTaxRatePct) || 24)) : 0;

    var acqTaxMan = calcAutoAcqTax(priceMan, carType);
    var resaleMan = Math.round(priceMan * (residualPct / 100));
    var insAndTaxTotal = (annualInsMan + annualTaxMan) * years;

    // 사업자 경비처리 절세액 (연 1,500만 한도 x N년 x 한계세율, 단순 참고 추정)
    function calcBizTaxSave(annualExpenseMan) {
      if (!isBusiness) return 0;
      var deductibleAnnual = Math.min(1500, annualExpenseMan);
      return Math.round(deductibleAnnual * years * (bizTaxRatePct / 100));
    }

    // (1) 현금 일시불 (오토캐시백 1.5% 반영)
    var cashInit = priceMan + acqTaxMan;
    var cashBack = Math.round(priceMan * 0.015);
    // 기회비용: 잔존가치+초기투입 평균 묶인 자금의 세후 연수익(15.4% 세후)
    var cashOppCost = Math.round(cashInit * (oppReturnPct / 100) * 0.846 * years * 0.65);
    var cashBizSave = calcBizTaxSave(800 + annualInsMan + annualTaxMan);
    var cashNetCost = Math.round(cashInit - cashBack + insAndTaxTotal + cashOppCost - resaleMan - cashBizSave);

    // (2) 자동차 할부 (선수금 + 원리금균등)
    var downMan = Math.round(priceMan * (downPct / 100));
    var loanPrincipal = Math.max(0, priceMan - downMan);
    var loanMonthly = loanPrincipal > 0 ? calcMonthlyPmt(loanPrincipal, loanRatePct, months) : 0;
    var loanTotalPay = Math.round(loanMonthly * months);
    var loanInterest = Math.max(0, loanTotalPay - loanPrincipal);
    var loanBizSave = calcBizTaxSave(800 + annualInsMan + annualTaxMan + (loanInterest / years));
    var loanNetCost = Math.round(downMan + acqTaxMan + loanTotalPay + insAndTaxTotal - resaleMan - loanBizSave);
    // 주담대 30년(5.7% 스트레스 DSR 기준) 한도 축소액
    var dsrMortgageFactor = (0.057 / 12 * Math.pow(1 + 0.057 / 12, 360)) / (Math.pow(1 + 0.057 / 12, 360) - 1) * 12;
    var loanDsrHitMan = Math.round((loanMonthly * 12) / dsrMortgageFactor);

    // (3) 장기렌트 (무보증·보험·자동차세·취득세 포함, 5년 월 차량가 1.65% / 4년 1.85% / 3년 2.15% 시세 기준)
    var rentRateFactor = years === 5 ? 0.0165 : (years === 4 ? 0.0185 : 0.0215);
    var rentMonthly = Math.round(priceMan * rentRateFactor * 10) / 10;
    var rentTotalPay = Math.round(rentMonthly * months);
    var rentBizSave = calcBizTaxSave(rentMonthly * 12);
    var rentNetCost = Math.round(rentTotalPay - rentBizSave);

    // (4) 운용리스 (무보증·보험 본인부담, 5년 월 차량가 1.38% / 4년 1.58% / 3년 1.85% 시세 기준, DSR 반영)
    var leaseRateFactor = years === 5 ? 0.0138 : (years === 4 ? 0.0158 : 0.0185);
    var leaseMonthly = Math.round(priceMan * leaseRateFactor * 10) / 10;
    var leaseTotalPay = Math.round(leaseMonthly * months) + (annualInsMan * years);
    var leaseBizSave = calcBizTaxSave(leaseMonthly * 12 + annualInsMan);
    var leaseNetCost = Math.round(leaseTotalPay - leaseBizSave);
    var leaseDsrHitMan = Math.round((leaseMonthly * 12) / dsrMortgageFactor);

    var modes = [
      {
        id: 'cash',
        name: '현금 일시불',
        initMan: cashInit - cashBack,
        monthlyMan: Number(((annualInsMan + annualTaxMan) / 12).toFixed(1)),
        resaleMan: resaleMan,
        bizSaveMan: cashBizSave,
        netCostMan: cashNetCost,
        monthlyNetMan: Number((cashNetCost / months).toFixed(1)),
        dsrNote: 'DSR 영향 0원'
      },
      {
        id: 'loan',
        name: '자동차 할부 (' + years + '년)',
        initMan: downMan + acqTaxMan,
        monthlyMan: Number((loanMonthly + (annualInsMan + annualTaxMan) / 12).toFixed(1)),
        resaleMan: resaleMan,
        bizSaveMan: loanBizSave,
        netCostMan: loanNetCost,
        monthlyNetMan: Number((loanNetCost / months).toFixed(1)),
        dsrNote: '주담대 -' + fmtMan(loanDsrHitMan)
      },
      {
        id: 'rent',
        name: '장기렌트 (보험포함)',
        initMan: 0,
        monthlyMan: rentMonthly,
        resaleMan: 0,
        bizSaveMan: rentBizSave,
        netCostMan: rentNetCost,
        monthlyNetMan: Number((rentNetCost / months).toFixed(1)),
        dsrNote: 'DSR 미반영 (유리)'
      },
      {
        id: 'lease',
        name: '운용리스 (보험별도)',
        initMan: 0,
        monthlyMan: Number((leaseMonthly + annualInsMan / 12).toFixed(1)),
        resaleMan: 0,
        bizSaveMan: leaseBizSave,
        netCostMan: leaseNetCost,
        monthlyNetMan: Number((leaseNetCost / months).toFixed(1)),
        dsrNote: '주담대 -' + fmtMan(leaseDsrHitMan)
      }
    ];

    var sorted = modes.slice().sort(function (a, b) { return a.netCostMan - b.netCostMan; });
    var best = sorted[0];
    var worst = sorted[sorted.length - 1];
    best.isBest = true;

    return {
      priceMan: priceMan,
      years: years,
      acqTaxMan: acqTaxMan,
      resaleMan: resaleMan,
      loanInterestMan: loanInterest,
      loanDsrHitMan: loanDsrHitMan,
      isBusiness: isBusiness,
      modes: modes,
      best: best,
      worst: worst,
      maxSaveGapMan: Math.max(0, worst.netCostMan - best.netCostMan)
    };
  }

  /**
   * 2) 연봉별 적정 차값(연봉 50% 룰) & 주담대 DSR 타격 진단
   */
  function calcIncomeCarFit(opts) {
    var annualIncomeMan = Math.max(2500, Number(opts.annualIncomeMan) || 7000);
    var priceMan = Math.max(1000, Number(opts.priceMan) || 4500);
    var downPct = Math.max(0, Math.min(80, Number(opts.downPct) || 20));
    var loanMonths = Math.max(24, Math.min(60, Number(opts.loanMonths) || 60));
    var loanRatePct = Math.max(2.0, Math.min(12.0, Number(opts.loanRatePct) || 5.8));
    var fuelMonthlyMan = Math.max(5, Number(opts.fuelMonthlyMan) || 22);

    var ratioPct = Number(((priceMan / annualIncomeMan) * 100).toFixed(1));
    var recommendedMaxMan = Math.round(annualIncomeMan * 0.5);
    var principal = Math.round(priceMan * (1 - downPct / 100));
    var monthlyLoan = principal > 0 ? calcMonthlyPmt(principal, loanRatePct, loanMonths) : 0;
    var monthlyMaint = 14 + fuelMonthlyMan; // 보험·세금·정비(월 14만) + 유류비
    var totalMonthlyCar = monthlyLoan + monthlyMaint;
    var estMonthlyNetIncome = (annualIncomeMan * 0.83) / 12;
    var incomeSharePct = Number(((totalMonthlyCar / estMonthlyNetIncome) * 100).toFixed(1));

    var dsrMortgageFactor = (0.057 / 12 * Math.pow(1 + 0.057 / 12, 360)) / (Math.pow(1 + 0.057 / 12, 360) - 1) * 12;
    var mortgageHitMan = Math.round((monthlyLoan * 12) / dsrMortgageFactor);

    var grade = ratioPct <= 50 && incomeSharePct <= 18
      ? 'safe'
      : (ratioPct <= 75 && incomeSharePct <= 28 ? 'warn' : 'danger');

    return {
      annualIncomeMan: annualIncomeMan,
      priceMan: priceMan,
      ratioPct: ratioPct,
      recommendedMaxMan: recommendedMaxMan,
      monthlyLoanMan: Number(monthlyLoan.toFixed(1)),
      totalMonthlyCarMan: Number(totalMonthlyCar.toFixed(1)),
      incomeSharePct: incomeSharePct,
      mortgageHitMan: mortgageHitMan,
      grade: grade
    };
  }

  var engine = {
    CAR_PRESETS: CAR_PRESETS,
    AUTO_CHECKLIST: AUTO_CHECKLIST,
    fmtMan: fmtMan,
    calcAutoAcqTax: calcAutoAcqTax,
    calcAutoTcoCompare: calcAutoTcoCompare,
    calcIncomeCarFit: calcIncomeCarFit
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusAutoTcoEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'tco',
      priceMan: 4500,
      carType: 'normal',
      years: 5,
      residualPct: 48,
      downPct: 20,
      loanRatePct: 5.8,
      oppReturnPct: 3.5,
      annualInsMan: 115,
      annualTaxMan: 52,
      isBusiness: false,
      bizTaxRatePct: 24,
      annualIncomeMan: 7000,
      loanMonths: 60,
      fuelMonthlyMan: 22,
      checkedIds: {}
    };
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        for (var k in parsed) {
          if (Object.prototype.hasOwnProperty.call(defaults, k)) {
            defaults[k] = parsed[k];
          }
        }
      }
    } catch (e) { /* ignore */ }
    return defaults;
  }

  function saveState(st) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch (e) { /* ignore */ }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function buildTcoSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 580 215');
    svg.setAttribute('class', 'valb-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '현금 vs 할부 vs 장기렌트 vs 리스 5년 실질 순비용 비교');

    var maxV = 100;
    res.modes.forEach(function (m) {
      if (m.netCostMan > maxV) maxV = m.netCostMan;
    });
    maxV = maxV * 1.22;

    res.modes.forEach(function (m, idx) {
      var y = 20 + idx * 48;
      var lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', '6');
      lbl.setAttribute('y', String(y));
      lbl.setAttribute('font-size', '11.5');
      lbl.setAttribute('font-weight', '700');
      lbl.setAttribute('fill', m.isBest ? '#1b64da' : '#333d4b');
      lbl.textContent = m.name + (m.isBest ? ' ★최저' : '');
      svg.appendChild(lbl);

      var barW = Math.max(14, (Math.max(0, m.netCostMan) / maxV) * 390);
      var rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', '6');
      rect.setAttribute('y', String(y + 7));
      rect.setAttribute('width', barW.toFixed(1));
      rect.setAttribute('height', '22');
      rect.setAttribute('rx', '6');
      rect.setAttribute('fill', m.isBest ? '#1b64da' : (idx === 1 ? '#6da3f8' : '#94a3b8'));
      svg.appendChild(rect);

      var vTxt = document.createElementNS(ns, 'text');
      vTxt.setAttribute('x', (14 + barW).toFixed(1));
      vTxt.setAttribute('y', String(y + 22));
      vTxt.setAttribute('font-size', '11.5');
      vTxt.setAttribute('font-weight', '800');
      vTxt.setAttribute('fill', m.isBest ? '#1b64da' : '#4e5968');
      vTxt.textContent = fmtMan(m.netCostMan) + ' (월 ' + m.monthlyNetMan + '만)';
      svg.appendChild(vTxt);
    });

    return svg;
  }

  function mountApp() {
    var container = document.getElementById('valusAutoTcoApp');
    if (!container) return;

    var state = loadState();
    var toastMsg = '';

    function setToast(msg) {
      toastMsg = msg;
      render();
      window.setTimeout(function () {
        if (toastMsg === msg) {
          toastMsg = '';
          render();
        }
      }, 2600);
    }

    function createRangeField(label, valueText, min, max, step, val, minHint, maxHint, onChange) {
      var wrap = el('div', 'valb-field');
      var row = el('div', 'valb-label-row');
      row.appendChild(el('label', 'valb-label', label));
      row.appendChild(el('span', 'valb-val-strong', valueText));
      wrap.appendChild(row);

      var input = document.createElement('input');
      input.type = 'range';
      input.className = 'valb-range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(val);
      input.addEventListener('input', function (e) {
        onChange(Number(e.target.value));
      });
      wrap.appendChild(input);

      var hints = el('div', 'valb-range-hints');
      hints.appendChild(el('span', '', minHint));
      hints.appendChild(el('span', '', maxHint));
      wrap.appendChild(hints);
      return wrap;
    }

    function render() {
      saveState(state);
      container.textContent = '';

      var shell = el('div', 'valb-shell');

      var hero = el('section', 'valb-hero');
      hero.appendChild(el('span', 'valb-badge', '2026 자동차 4종 5년 TCO·DSR 승부 (로컬 0원)'));
      hero.appendChild(el('h1', 'valb-hero-title', '자동차 현금 vs 할부 vs 장기렌트 vs 리스 5년 총비용(TCO) 계산기'));
      hero.appendChild(el('p', 'valb-hero-desc', '월 납입금 착시에 속지 않도록 취등록세·보험·자동차세·잔존가치 회수·사업자 경비 절세·주담대 DSR 타격까지 4종 방식을 한 화면에서 1초 비교합니다.'));
      shell.appendChild(hero);

      var tabs = el('div', 'valb-tabs');
      tabs.setAttribute('role', 'tablist');
      [
        { id: 'tco', label: '1. 4종 방식 5년 TCO 승부' },
        { id: 'fit', label: '2. 연봉별 적정 차값·DSR' },
        { id: 'check', label: '3. 계약 함정 8대 체크표' }
      ].forEach(function (t) {
        var btn = el('button', 'valb-tab-btn' + (state.activeTab === t.id ? ' is-active' : ''), t.label);
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', state.activeTab === t.id ? 'true' : 'false');
        btn.addEventListener('click', function () {
          state.activeTab = t.id;
          render();
        });
        tabs.appendChild(btn);
      });
      shell.appendChild(tabs);

      if (state.activeTab === 'tco') {
        shell.appendChild(renderTcoTab());
      } else if (state.activeTab === 'fit') {
        shell.appendChild(renderFitTab());
      } else {
        shell.appendChild(renderCheckTab());
      }

      shell.appendChild(el('footer', 'valb-disclaimer',
        '안내: 본 계산기는 2026년 비영업용 승용차 취등록세(7%, 전기차 140만·경차 75만 감면), 업무용 승용차 경비 한도(연 1,500만), 평균 렌트·리스 요율 기준의 참고용 시뮬레이터입니다. 실제 견적은 차종·신용도·프로모션·중고 시세에 따라 달라질 수 있습니다.'));

      container.appendChild(shell);
    }

    function renderTcoTab() {
      var res = calcAutoTcoCompare(state);
      var grid = el('div', 'valb-grid');

      var left = el('section', 'valb-card');
      left.appendChild(el('h2', 'valb-card-title', '차량 · 보유기간 · 사업자 조건'));

      var pChips = el('div', 'valb-chip-row');
      pChips.style.marginTop = '10px';
      CAR_PRESETS.forEach(function (pr) {
        var b = el('button', 'valb-chip' + (state.priceMan === pr.priceMan && state.carType === pr.carType ? ' is-active' : ''), pr.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.priceMan = pr.priceMan;
          state.carType = pr.carType;
          state.annualInsMan = pr.insMan;
          state.annualTaxMan = pr.taxMan;
          render();
        });
        pChips.appendChild(b);
      });
      left.appendChild(pChips);

      // 직장인 vs 사업자
      var bizRow = el('div', 'valb-chip-row');
      [
        { v: false, l: '직장인 · 비사업자' },
        { v: true, l: '개인·법인 사업자 (연 1,500만 경비처리)' }
      ].forEach(function (bz) {
        var b = el('button', 'valb-chip' + (state.isBusiness === bz.v ? ' is-active' : ''), bz.l);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.isBusiness = bz.v;
          render();
        });
        bizRow.appendChild(b);
      });
      left.appendChild(bizRow);

      var yrRow = el('div', 'valb-chip-row');
      [3, 4, 5].forEach(function (y) {
        var b = el('button', 'valb-chip' + (state.years === y ? ' is-active' : ''), y + '년 보유 기준');
        b.type = 'button';
        b.addEventListener('click', function () {
          state.years = y;
          state.residualPct = y === 5 ? 48 : (y === 4 ? 55 : 62);
          render();
        });
        yrRow.appendChild(b);
      });
      left.appendChild(yrRow);

      left.appendChild(createRangeField(
        '신차 출고가 (옵션 포함)',
        fmtMan(state.priceMan),
        1500, 12000, 100, state.priceMan, '1,500만', '1.2억',
        function (v) { state.priceMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        state.years + '년 후 예상 중고 잔존가치율',
        state.residualPct + '% (' + fmtMan(res.resaleMan) + ' 회수)',
        25, 68, 1, state.residualPct, '25%', '68%',
        function (v) { state.residualPct = v; render(); }
      ));

      left.appendChild(createRangeField(
        '할부 선수금 비율 / 할부 금리 (' + state.loanRatePct.toFixed(1) + '%)',
        '선수 ' + state.downPct + '% (' + fmtMan(state.priceMan * state.downPct / 100) + ')',
        0, 60, 5, state.downPct, '0% (전액할부)', '60%',
        function (v) { state.downPct = v; render(); }
      ));

      left.appendChild(createRangeField(
        '자동차 할부 연 금리',
        '연 ' + state.loanRatePct.toFixed(1) + '%',
        2.5, 10.5, 0.1, state.loanRatePct, '2.5%', '10.5%',
        function (v) { state.loanRatePct = v; render(); }
      ));

      left.appendChild(createRangeField(
        '연간 개인 자동차보험료 (렌트 시 0원)',
        fmtMan(state.annualInsMan) + '/년',
        40, 260, 5, state.annualInsMan, '40만', '260만',
        function (v) { state.annualInsMan = v; render(); }
      ));

      grid.appendChild(left);

      // 우측 결과
      var right = el('section', 'valb-card');

      var conc = el('div', 'valb-conclusion');
      conc.appendChild(el('div', 'valb-conclusion-eyebrow', res.years + '년 실질 총비용(TCO) 1초 승부 결론'));
      var cp = el('p', 'valb-conclusion-text');
      cp.appendChild(document.createTextNode(fmtMan(res.priceMan) + ' (' + res.years + '년 · ' + (res.isBusiness ? '사업자' : '직장인') + ') 기준 최저 순비용은 '));
      cp.appendChild(el('strong', '', res.best.name + ' (' + fmtMan(res.best.netCostMan) + ' · 월 ' + res.best.monthlyNetMan + '만)'));
      cp.appendChild(document.createTextNode('이며, 가장 비싼 ' + res.worst.name + ' 대비 '));
      cp.appendChild(el('strong', '', fmtMan(res.maxSaveGapMan)));
      cp.appendChild(document.createTextNode('을 아낍니다.'));
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'valb-kpi-grid');
      var k1 = el('div', 'valb-kpi is-accent');
      k1.appendChild(el('div', 'valb-kpi-label', '최저 순비용 우승'));
      k1.appendChild(el('div', 'valb-kpi-num', res.best.name));
      k1.appendChild(el('div', 'valb-kpi-sub', fmtMan(res.best.netCostMan) + ' (월 ' + res.best.monthlyNetMan + '만)'));
      kpis.appendChild(k1);

      var k2 = el('div', 'valb-kpi is-safe');
      k2.appendChild(el('div', 'valb-kpi-label', '최고·최저 방식 격차'));
      k2.appendChild(el('div', 'valb-kpi-num', fmtMan(res.maxSaveGapMan)));
      k2.appendChild(el('div', 'valb-kpi-sub', '취등록세 ' + fmtMan(res.acqTaxMan) + ' 반영'));
      kpis.appendChild(k2);

      var k3 = el('div', 'valb-kpi is-warn');
      k3.appendChild(el('div', 'valb-kpi-label', '할부 시 주담대 DSR 타격'));
      k3.appendChild(el('div', 'valb-kpi-num', '-' + fmtMan(res.loanDsrHitMan)));
      k3.appendChild(el('div', 'valb-kpi-sub', '장기렌트는 DSR 미반영'));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var chartBox = el('div', 'valb-chart-box');
      chartBox.appendChild(el('div', 'valb-chart-title', res.years + '년 실질 순비용(TCO) 4종 비교 (낮을수록 유리)'));
      chartBox.appendChild(buildTcoSvg(res));
      right.appendChild(chartBox);

      var tWrap = el('div', 'valb-table-wrap');
      var tbl = el('table', 'valb-table');
      var thead = el('thead');
      var hr = el('tr');
      ['구매 방식', '초기 투입', '월 평균지출', '만기 회수', res.years + '년 순비용', 'DSR 영향'].forEach(function (h) {
        hr.appendChild(el('th', '', h));
      });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      res.modes.forEach(function (m) {
        var tr = el('tr', m.isBest ? 'is-highlight' : '');
        tr.appendChild(el('td', '', m.name));
        tr.appendChild(el('td', '', fmtMan(m.initMan)));
        tr.appendChild(el('td', '', '월 ' + m.monthlyMan + '만'));
        tr.appendChild(el('td', '', m.resaleMan > 0 ? ('+' + fmtMan(m.resaleMan)) : '0원'));
        tr.appendChild(el('td', '', fmtMan(m.netCostMan)));
        tr.appendChild(el('td', '', m.dsrNote));
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      var acts = el('div', 'valb-actions');
      var copyBtn = el('button', 'valb-btn-primary', '자동차 TCO 비교 복사');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', function () {
        var txt = '[VALUS LAB 자동차 4종 TCO 비교]\n'
          + '- 차값 ' + fmtMan(res.priceMan) + ' / ' + res.years + '년 보유 (' + (res.isBusiness ? '사업자' : '직장인') + ')\n'
          + '- 최저 순비용: ' + res.best.name + ' (' + fmtMan(res.best.netCostMan) + ', 월 ' + res.best.monthlyNetMan + '만)\n'
          + '- 최고 대비 절감: ' + fmtMan(res.maxSaveGapMan) + ' / 할부 시 주담대 DSR -' + fmtMan(res.loanDsrHitMan);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            setToast('자동차 TCO 요약이 복사되었습니다.');
          }).catch(function () {
            setToast('복사 권한이 없어 수동 복사가 필요합니다.');
          });
        } else {
          setToast('이 브라우저는 자동 복사를 지원하지 않습니다.');
        }
      });
      acts.appendChild(copyBtn);

      var lDsr = el('a', 'valb-btn-ghost', '마통·할부 DSR 회복 계산 →');
      lDsr.href = './debt-diet-planner.html';
      acts.appendChild(lDsr);

      if (toastMsg) acts.appendChild(el('span', 'valb-toast', toastMsg));
      right.appendChild(acts);

      grid.appendChild(right);
      return grid;
    }

    function renderFitTab() {
      var fit = calcIncomeCarFit(state);
      var grid = el('div', 'valb-grid');

      var left = el('section', 'valb-card');
      left.appendChild(el('h2', 'valb-card-title', '내 연봉 대비 적정 차값 & 주담대 영향'));

      left.appendChild(createRangeField(
        '세전 연봉',
        fmtMan(state.annualIncomeMan),
        2500, 20000, 500, state.annualIncomeMan, '2,500만', '2억',
        function (v) { state.annualIncomeMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '구매 희망 차량가',
        fmtMan(state.priceMan),
        1500, 12000, 100, state.priceMan, '1,500만', '1.2억',
        function (v) { state.priceMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '월 평균 유류비·충전비',
        '월 ' + state.fuelMonthlyMan + '만 원',
        5, 60, 1, state.fuelMonthlyMan, '5만', '60만',
        function (v) { state.fuelMonthlyMan = v; render(); }
      ));

      var moRow = el('div', 'valb-chip-row');
      [36, 48, 60].forEach(function (m) {
        var b = el('button', 'valb-chip' + (state.loanMonths === m ? ' is-active' : ''), '할부 ' + m + '개월');
        b.type = 'button';
        b.addEventListener('click', function () { state.loanMonths = m; render(); });
        moRow.appendChild(b);
      });
      left.appendChild(moRow);

      grid.appendChild(left);

      var right = el('section', 'valb-card');

      var conc = el('div', 'valb-conclusion');
      conc.appendChild(el('div', 'valb-conclusion-eyebrow', '연봉 50% 안전선 & 카푸어 판정'));
      var cp = el('p', 'valb-conclusion-text');
      cp.appendChild(document.createTextNode('연봉 ' + fmtMan(fit.annualIncomeMan) + '의 안전 권장 차값은 ' + fmtMan(fit.recommendedMaxMan) + '입니다. 현재 희망 차값은 연봉의 '));
      cp.appendChild(el('strong', '', fit.ratioPct + '% (' + (fit.grade === 'safe' ? '안전 구간' : (fit.grade === 'warn' ? '주의 구간' : '무리한 과소비 구간')) + ')'));
      cp.appendChild(document.createTextNode('이며, 매달 유지비+할부로 월 실수령의 ' + fit.incomeSharePct + '%가 빠져나갑니다.'));
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'valb-kpi-grid');
      var k1 = el('div', 'valb-kpi ' + (fit.grade === 'safe' ? 'is-safe' : 'is-warn'));
      k1.appendChild(el('div', 'valb-kpi-label', '연봉 대비 차값 비율'));
      k1.appendChild(el('div', 'valb-kpi-num', fit.ratioPct + '%'));
      k1.appendChild(el('div', 'valb-kpi-sub', '안전선 50% (' + fmtMan(fit.recommendedMaxMan) + ')'));
      kpis.appendChild(k1);

      var k2 = el('div', 'valb-kpi is-accent');
      k2.appendChild(el('div', 'valb-kpi-label', '월 총 차량 지출 (할부+유지)'));
      k2.appendChild(el('div', 'valb-kpi-num', '월 ' + fit.totalMonthlyCarMan + '만 원'));
      k2.appendChild(el('div', 'valb-kpi-sub', '할부 ' + fit.monthlyLoanMan + '만 + 유지비'));
      kpis.appendChild(k2);

      var k3 = el('div', 'valb-kpi is-warn');
      k3.appendChild(el('div', 'valb-kpi-label', '주담대 DSR 한도 축소'));
      k3.appendChild(el('div', 'valb-kpi-num', '-' + fmtMan(fit.mortgageHitMan)));
      k3.appendChild(el('div', 'valb-kpi-sub', '30년 스트레스 DSR 기준'));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var tip = el('div', 'valb-alert ' + (fit.grade === 'safe' ? 'is-safe' : 'is-warn'));
      tip.textContent = fit.mortgageHitMan >= 8000
        ? '내 집 마련 경보: 이 차량을 할부로 뽑으면 주담대 한도가 ' + fmtMan(fit.mortgageHitMan) + ' 바로 깎입니다. 2~3년 안에 아파트 매수 계획이 있다면 현금 비중을 높이거나 중고차·경차로 주담대 한도를 지키는 편이 유리합니다.'
        : '안정 범위: 차량 월 지출과 주담대 한도 영향이 관리 가능한 구간입니다. 현금 오토캐시백(1.5~2%)과 1월 자동차세 연납으로 추가 비용을 더 줄여 보세요.';
      right.appendChild(tip);

      grid.appendChild(right);
      return grid;
    }

    function renderCheckTab() {
      var card = el('section', 'valb-card');
      var done = 0;
      AUTO_CHECKLIST.forEach(function (c) { if (state.checkedIds[c.id]) done += 1; });

      var head = el('div', 'valb-card-head');
      head.appendChild(el('h2', 'valb-card-title', '자동차 구매 · 렌트 · 리스 계약 함정 8대 체크표 (' + done + '/' + AUTO_CHECKLIST.length + ')'));
      var rst = el('button', 'valb-btn-ghost', '초기화');
      rst.type = 'button';
      rst.style.padding = '5px 10px';
      rst.style.fontSize = '0.76rem';
      rst.addEventListener('click', function () {
        state.checkedIds = {};
        setToast('체크리스트를 초기화했습니다.');
      });
      head.appendChild(rst);
      card.appendChild(head);

      AUTO_CHECKLIST.forEach(function (c) {
        var isDone = Boolean(state.checkedIds[c.id]);
        var row = el('label', 'valb-check-item' + (isDone ? ' is-done' : ''));
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = isDone;
        cb.addEventListener('change', function (e) {
          state.checkedIds[c.id] = e.target.checked;
          render();
        });
        row.appendChild(cb);
        var box = el('div', '');
        box.appendChild(el('div', 'valb-check-title', c.title));
        box.appendChild(el('div', 'valb-check-tip', c.tip));
        row.appendChild(box);
        card.appendChild(row);
      });

      if (toastMsg) card.appendChild(el('div', 'valb-toast', toastMsg));
      return card;
    }

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountApp);
  } else {
    mountApp();
  }
})(typeof window !== 'undefined' ? window : globalThis);
