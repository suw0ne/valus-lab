/* VALUS LAB 2026 다중 부채 탈출 · 애벌랜치 vs 스노우볼 & 주담대 DSR 한도 회복 역산기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_debt_diet_planner_v1';

  var DEBT_PRESETS = {
    office3040: {
      label: '3040 직장인 4건 (마통·신용·할부·카드론)',
      debts: [
        { id: 'd1', name: '카드론', balanceMan: 800, ratePct: 14.5, minPayMan: 30 },
        { id: 'd2', name: '자동차 할부', balanceMan: 1500, ratePct: 5.9, minPayMan: 38 },
        { id: 'd3', name: '마이너스통장', balanceMan: 3000, ratePct: 6.2, minPayMan: 45 },
        { id: 'd4', name: '신용대출', balanceMan: 2500, ratePct: 5.4, minPayMan: 50 }
      ]
    },
    starter: {
      label: '사회초년생 3건 (학자금·신용·할부)',
      debts: [
        { id: 's1', name: '리볼빙·현금서비스', balanceMan: 350, ratePct: 16.8, minPayMan: 20 },
        { id: 's2', name: '비상금 마통', balanceMan: 1000, ratePct: 6.5, minPayMan: 25 },
        { id: 's3', name: '학자금 대출', balanceMan: 1800, ratePct: 1.7, minPayMan: 22 }
      ]
    },
    heavy: {
      label: '다중 고금리 집중 정리 4건',
      debts: [
        { id: 'h1', name: '2금융 카드론', balanceMan: 1200, ratePct: 15.9, minPayMan: 42 },
        { id: 'h2', name: '저축은행 신용', balanceMan: 1800, ratePct: 11.8, minPayMan: 48 },
        { id: 'h3', name: '마이너스통장', balanceMan: 2500, ratePct: 6.4, minPayMan: 40 },
        { id: 'h4', name: '1금융 신용대출', balanceMan: 3000, ratePct: 5.2, minPayMan: 58 }
      ]
    }
  };

  var ACTION_CHECKLIST = [
    { id: 'a1', title: '안 쓰는 마이너스통장 한도 즉시 축소 또는 해지', tip: 'DSR은 마통 실제 사용액이 아니라 약정 한도 전액(5년 분할)을 부채로 잡습니다.' },
    { id: 'a2', title: '카드론·현금서비스·리볼빙(14~19%) 최우선 완납', tip: '연 15% 부채 1,000만 원만 없애도 연 150만 원 세후 현금을 버는 것과 같습니다.' },
    { id: 'a3', title: '연 2회 은행 앱 금리인하요구권 비대면 신청', tip: '연봉 인상·승진·신용점수 상승·부채 감소 직후 신청 시 승인 확률이 높습니다.' },
    { id: 'a4', title: '신용대출 대환대출 플랫폼(0원 비교) 금리 점검', tip: '중도상환수수료 면제 시점 이후 0.5%p 이상 낮출 수 있으면 즉시 갈아타기 검토.' },
    { id: 'a5', title: '신용카드 결제일 14일(전월 1일~말일) 통일 & 할부 컷', tip: '무이자 할부도 매달 고정 현금흐름과 신용카드 이용률(30% 이하)을 갉아먹습니다.' },
    { id: 'a6', title: '주담대 실행 3개월 전 다중채무 건수 2건 이하로 통합', tip: '2금융권·카드론 잔액이 남아 있으면 1금융권 주담대 심사와 우대금리에 불리합니다.' },
    { id: 'a7', title: '비상금 3개월치(파킹통장) 확보 후 여유자금 전액 상환', tip: '비상금 없이 상환만 몰면 급전 생길 때 다시 고금리 카드론을 쓰는 악순환이 생깁니다.' },
    { id: 'a8', title: '완납한 계좌의 월 납입액을 다음 1순위 부채에 자동 합산', tip: '첫 빚을 갚고 남는 월 30만 원을 소비하지 말고 다음 빚에 얹어야 눈덩이가 굴러갑니다.' }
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

  function fmtMonths(m) {
    var mo = Math.max(0, Math.round(Number(m) || 0));
    var y = Math.floor(mo / 12);
    var rem = mo % 12;
    if (y === 0) return rem + '개월';
    if (rem === 0) return y + '년';
    return y + '년 ' + rem + '개월';
  }

  /**
   * 1) 다중 부채 월별 정밀 상환 시뮬레이터
   * mode: 'avalanche' (최고금리 우선) | 'snowball' (최소잔액 우선) | 'minimum' (추가상환 0)
   */
  function simulateDebtPayoff(debts, extraMonthlyMan, lumpSumMan, mode) {
    var items = [];
    var totalStartBal = 0;
    var totalMinPay = 0;

    for (var i = 0; i < debts.length; i++) {
      var d = debts[i];
      var bal = Math.max(0, Number(d.balanceMan) || 0);
      var rate = Math.max(0, Number(d.ratePct) || 0);
      var minPay = Math.max(1, Number(d.minPayMan) || 10);
      if (bal <= 0) continue;
      // 최소 납입액이 월 이자보다 작으면 원금 상환 불가 -> 최소 월이자+원금 1% 보정
      var monthlyIntFloor = bal * (rate / 100 / 12) + Math.max(1, bal * 0.005);
      var safeMin = Math.max(minPay, monthlyIntFloor);
      items.push({
        id: d.id || ('debt_' + i),
        name: d.name || ('부채 ' + (i + 1)),
        balance: bal,
        startBalance: bal,
        ratePct: rate,
        minPay: safeMin,
        paidOffMonth: null,
        interestPaid: 0
      });
      totalStartBal += bal;
      totalMinPay += safeMin;
    }

    if (items.length === 0) {
      return {
        mode: mode,
        months: 0,
        totalStartMan: 0,
        totalInterestMan: 0,
        firstPayoffMonth: 0,
        firstPayoffName: '-',
        curve: [{ month: 0, remainingMan: 0 }],
        order: []
      };
    }

    function sortTargets(arr) {
      return arr.slice().sort(function (a, b) {
        if (mode === 'snowball') {
          if (a.balance !== b.balance) return a.balance - b.balance;
          return b.ratePct - a.ratePct;
        }
        // avalanche & default: highest rate first
        if (b.ratePct !== a.ratePct) return b.ratePct - a.ratePct;
        return a.balance - b.balance;
      });
    }

    // 0개월차 목돈(성과급 등) 즉시 투입
    var lump = mode === 'minimum' ? 0 : Math.max(0, Number(lumpSumMan) || 0);
    if (lump > 0) {
      var initTargets = sortTargets(items);
      for (var li = 0; li < initTargets.length && lump > 0.001; li++) {
        var t0 = initTargets[li];
        var pay0 = Math.min(t0.balance, lump);
        t0.balance -= pay0;
        lump -= pay0;
        if (t0.balance <= 0.01) {
          t0.balance = 0;
          t0.paidOffMonth = 0;
        }
      }
    }

    var monthlyBudget = mode === 'minimum'
      ? totalMinPay
      : totalMinPay + Math.max(0, Number(extraMonthlyMan) || 0);

    var curve = [];
    var initRem = 0;
    for (var k0 = 0; k0 < items.length; k0++) initRem += items[k0].balance;
    curve.push({ month: 0, remainingMan: Math.round(initRem) });

    var month = 0;
    var maxMonths = 360;
    var totalInterest = 0;
    var payoffOrder = [];

    for (var p0 = 0; p0 < items.length; p0++) {
      if (items[p0].paidOffMonth === 0) {
        payoffOrder.push({
          name: items[p0].name,
          ratePct: items[p0].ratePct,
          startBalanceMan: Math.round(items[p0].startBalance),
          paidOffMonth: 0,
          interestMan: 0
        });
      }
    }

    while (month < maxMonths) {
      var active = items.filter(function (x) { return x.balance > 0.01; });
      if (active.length === 0) break;
      month += 1;

      // 1) 월 이자 가산 & 최소 상환액 지불
      var spent = 0;
      for (var a = 0; a < active.length; a++) {
        var it = active[a];
        var mInt = it.balance * (it.ratePct / 100 / 12);
        it.interestPaid += mInt;
        totalInterest += mInt;
        var due = it.balance + mInt;
        var pay = Math.min(due, it.minPay);
        it.balance = Math.max(0, due - pay);
        spent += pay;
        if (it.balance <= 0.01 && it.paidOffMonth === null) {
          it.balance = 0;
          it.paidOffMonth = month;
          payoffOrder.push({
            name: it.name,
            ratePct: it.ratePct,
            startBalanceMan: Math.round(it.startBalance),
            paidOffMonth: month,
            interestMan: Math.round(it.interestPaid)
          });
        }
      }

      // 2) 남은 월 예산(추가 상환액 + 완납 계좌 눈덩이 예산)을 우선순위 1위부터 집중 상환
      var leftover = mode === 'minimum' ? 0 : Math.max(0, monthlyBudget - spent);
      if (leftover > 0.01) {
        var ranked = sortTargets(items.filter(function (x) { return x.balance > 0.01; }));
        for (var r = 0; r < ranked.length && leftover > 0.01; r++) {
          var tgt = ranked[r];
          var extraPay = Math.min(tgt.balance, leftover);
          tgt.balance -= extraPay;
          leftover -= extraPay;
          if (tgt.balance <= 0.01 && tgt.paidOffMonth === null) {
            tgt.balance = 0;
            tgt.paidOffMonth = month;
            payoffOrder.push({
              name: tgt.name,
              ratePct: tgt.ratePct,
              startBalanceMan: Math.round(tgt.startBalance),
              paidOffMonth: month,
              interestMan: Math.round(tgt.interestPaid)
            });
          }
        }
      }

      var remSum = 0;
      for (var s = 0; s < items.length; s++) remSum += items[s].balance;
      curve.push({ month: month, remainingMan: Math.round(remSum) });
    }

    var first = payoffOrder.length > 0 ? payoffOrder[0] : { paidOffMonth: month, name: '-' };

    return {
      mode: mode,
      months: month,
      totalStartMan: Math.round(totalStartBal),
      totalMinPayMan: Math.round(totalMinPay),
      monthlyBudgetMan: Math.round(monthlyBudget),
      totalInterestMan: Math.round(totalInterest),
      firstPayoffMonth: first.paidOffMonth,
      firstPayoffName: first.name,
      curve: curve,
      order: payoffOrder
    };
  }

  /** 원리금균등 월 납입액 계수 (대출 1원당 연간 원리금 비율) */
  function annualAnnuityFactor(annualRatePct, years) {
    var r = Math.max(0.0001, (Number(annualRatePct) || 4.0) / 100 / 12);
    var n = Math.max(12, Math.round((Number(years) || 30) * 12));
    var pmt = (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    return pmt * 12;
  }

  /**
   * 2) 마통·신용·할부 정리 시 주담대 DSR 한도 즉시 회복 역산기
   * - 은행권 DSR 40% 기준 (스트레스 DSR 3단계 +1.5%p 가산 옵션)
   * - 마이너스통장/신용대출: 약정 한도·잔액을 5년 원리금균등으로 산정 (금융위 DSR 산정 기준)
   */
  function calcDsrRecovery(opts) {
    var annualIncomeMan = Math.max(2000, Number(opts.annualIncomeMan) || 7000);
    var dsrCapPct = 40;
    var maxAnnualDebtServiceMan = annualIncomeMan * (dsrCapPct / 100);

    var mtLimitMan = Math.max(0, Number(opts.mtLimitMan) || 0);
    var mtRatePct = Math.max(1, Number(opts.mtRatePct) || 6.2);
    var creditBalMan = Math.max(0, Number(opts.creditBalMan) || 0);
    var creditRatePct = Math.max(1, Number(opts.creditRatePct) || 5.5);
    var monthlyInstallMan = Math.max(0, Number(opts.monthlyInstallMan) || 0);

    var mortgageRatePct = Math.max(2, Number(opts.mortgageRatePct) || 4.2);
    var useStressDsr = opts.useStressDsr !== false;
    var stressAddPct = useStressDsr ? 1.5 : 0;
    var evalMortgageRate = mortgageRatePct + stressAddPct;
    var mortgageYears = Math.max(10, Math.min(40, Number(opts.mortgageYears) || 30));

    // 기존 부채별 연간 DSR 원리금 부담
    var mtAnnualDsr = mtLimitMan * annualAnnuityFactor(mtRatePct, 5);
    var creditAnnualDsr = creditBalMan * annualAnnuityFactor(creditRatePct, 5);
    var installAnnualDsr = monthlyInstallMan * 12;
    var existingAnnualDsr = mtAnnualDsr + creditAnnualDsr + installAnnualDsr;

    var mFactor = annualAnnuityFactor(evalMortgageRate, mortgageYears);

    var cleanMortgageLimitMan = maxAnnualDebtServiceMan / mFactor;
    var availAnnualForMortgage = Math.max(0, maxAnnualDebtServiceMan - existingAnnualDsr);
    var currentMortgageLimitMan = availAnnualForMortgage / mFactor;

    var recoverFromMtMan = mtAnnualDsr / mFactor;
    var recoverFromCreditMan = creditAnnualDsr / mFactor;
    var recoverFromInstallMan = installAnnualDsr / mFactor;
    var totalRecoverMan = Math.max(0, cleanMortgageLimitMan - currentMortgageLimitMan);

    var currentExistingDsrPct = annualIncomeMan > 0
      ? Number(((existingAnnualDsr / annualIncomeMan) * 100).toFixed(1))
      : 0;

    return {
      annualIncomeMan: annualIncomeMan,
      maxAnnualDebtServiceMan: Math.round(maxAnnualDebtServiceMan),
      evalMortgageRatePct: Number(evalMortgageRate.toFixed(2)),
      mortgageYears: mortgageYears,
      existingAnnualDsrMan: Math.round(existingAnnualDsr),
      currentExistingDsrPct: currentExistingDsrPct,
      currentMortgageLimitMan: Math.round(currentMortgageLimitMan),
      cleanMortgageLimitMan: Math.round(cleanMortgageLimitMan),
      totalRecoverMan: Math.round(totalRecoverMan),
      breakdown: [
        { label: '마이너스통장 (' + fmtMan(mtLimitMan) + ' 한도)', annualDsrMan: Math.round(mtAnnualDsr), recoverMan: Math.round(recoverFromMtMan) },
        { label: '신용대출 (' + fmtMan(creditBalMan) + ' 잔액)', annualDsrMan: Math.round(creditAnnualDsr), recoverMan: Math.round(recoverFromCreditMan) },
        { label: '할부·카드론 (월 ' + monthlyInstallMan + '만)', annualDsrMan: Math.round(installAnnualDsr), recoverMan: Math.round(recoverFromInstallMan) }
      ]
    };
  }

  var engine = {
    DEBT_PRESETS: DEBT_PRESETS,
    ACTION_CHECKLIST: ACTION_CHECKLIST,
    fmtMan: fmtMan,
    fmtMonths: fmtMonths,
    simulateDebtPayoff: simulateDebtPayoff,
    calcDsrRecovery: calcDsrRecovery
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusDebtDietEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function cloneDebts(list) {
    return list.map(function (d) {
      return { id: d.id, name: d.name, balanceMan: d.balanceMan, ratePct: d.ratePct, minPayMan: d.minPayMan };
    });
  }

  function loadState() {
    var defaults = {
      activeTab: 'payoff',
      debts: cloneDebts(DEBT_PRESETS.office3040.debts),
      extraMonthlyMan: 50,
      lumpSumMan: 500,
      annualIncomeMan: 8000,
      mtLimitMan: 4000,
      mtRatePct: 6.2,
      creditBalMan: 2000,
      creditRatePct: 5.5,
      monthlyInstallMan: 35,
      mortgageRatePct: 4.2,
      mortgageYears: 30,
      useStressDsr: true,
      checkedActions: {}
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

  function buildPayoffSvg(aval, snow, minOnly) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 600 220');
    svg.setAttribute('class', 'vddp-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '애벌랜치 vs 스노우볼 vs 최소상환 잔여 부채 감소 곡선');

    var padL = 52;
    var padR = 16;
    var padT = 18;
    var padB = 34;
    var chartW = 600 - padL - padR;
    var chartH = 220 - padT - padB;

    var maxMo = Math.max(aval.months, snow.months, minOnly.months, 12);
    var maxBal = Math.max(aval.totalStartMan, 100);

    for (var g = 0; g <= 3; g++) {
      var gy = padT + (chartH / 3) * g;
      var gVal = maxBal * (1 - g / 3);
      var line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', padL);
      line.setAttribute('x2', 600 - padR);
      line.setAttribute('y1', gy.toFixed(1));
      line.setAttribute('y2', gy.toFixed(1));
      line.setAttribute('stroke', '#e8eef5');
      line.setAttribute('stroke-width', '1');
      svg.appendChild(line);

      var yl = document.createElementNS(ns, 'text');
      yl.setAttribute('x', padL - 6);
      yl.setAttribute('y', (gy + 3.5).toFixed(1));
      yl.setAttribute('text-anchor', 'end');
      yl.setAttribute('font-size', '9.5');
      yl.setAttribute('fill', '#6b7684');
      yl.textContent = Math.round(gVal).toLocaleString('ko-KR') + '만';
      svg.appendChild(yl);
    }

    function toPts(curve) {
      return curve.map(function (pt) {
        var x = padL + (chartW * pt.month) / maxMo;
        var y = padT + chartH - (pt.remainingMan / maxBal) * chartH;
        return x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
    }

    // 최소 상환선 (회색 점선)
    var pMin = document.createElementNS(ns, 'polyline');
    pMin.setAttribute('fill', 'none');
    pMin.setAttribute('stroke', '#94a3b8');
    pMin.setAttribute('stroke-width', '2');
    pMin.setAttribute('stroke-dasharray', '5 4');
    pMin.setAttribute('points', toPts(minOnly.curve));
    svg.appendChild(pMin);

    // 스노우볼 (초록선)
    var pSnow = document.createElementNS(ns, 'polyline');
    pSnow.setAttribute('fill', 'none');
    pSnow.setAttribute('stroke', '#10b981');
    pSnow.setAttribute('stroke-width', '2.4');
    pSnow.setAttribute('points', toPts(snow.curve));
    svg.appendChild(pSnow);

    // 애벌랜치 (파란선)
    var pAval = document.createElementNS(ns, 'polyline');
    pAval.setAttribute('fill', 'none');
    pAval.setAttribute('stroke', '#1b64da');
    pAval.setAttribute('stroke-width', '3');
    pAval.setAttribute('points', toPts(aval.curve));
    svg.appendChild(pAval);

    // X축 눈금 4개
    for (var xIdx = 0; xIdx <= 4; xIdx++) {
      var mTick = Math.round((maxMo * xIdx) / 4);
      var xx = padL + (chartW * mTick) / maxMo;
      var xl = document.createElementNS(ns, 'text');
      xl.setAttribute('x', xx.toFixed(1));
      xl.setAttribute('y', padT + chartH + 18);
      xl.setAttribute('text-anchor', 'middle');
      xl.setAttribute('font-size', '10');
      xl.setAttribute('font-weight', '700');
      xl.setAttribute('fill', '#4e5968');
      xl.textContent = mTick + '개월';
      svg.appendChild(xl);
    }

    return svg;
  }

  function mountApp() {
    var container = document.getElementById('valusDebtDietApp');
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
      var wrap = el('div', 'vddp-field');
      var row = el('div', 'vddp-label-row');
      row.appendChild(el('label', 'vddp-label', label));
      row.appendChild(el('span', 'vddp-val-strong', valueText));
      wrap.appendChild(row);

      var input = document.createElement('input');
      input.type = 'range';
      input.className = 'vddp-range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(val);
      input.addEventListener('input', function (e) {
        onChange(Number(e.target.value));
      });
      wrap.appendChild(input);

      var hints = el('div', 'vddp-range-hints');
      hints.appendChild(el('span', '', minHint));
      hints.appendChild(el('span', '', maxHint));
      wrap.appendChild(hints);
      return wrap;
    }

    function render() {
      saveState(state);
      container.textContent = '';

      var shell = el('div', 'vddp-shell');

      var hero = el('section', 'vddp-hero');
      hero.appendChild(el('span', 'vddp-badge', '2026 다중 부채 탈출 · 주담대 DSR 한도 회복 (100% 로컬 0원)'));
      hero.appendChild(el('h1', 'vddp-hero-title', '내 빚 다이어트 순서기 & 마통 해지 DSR 한도 회복 계산기'));
      hero.appendChild(el('p', 'vddp-hero-desc', '신용대출·마이너스통장·카드론·자동차할부를 어떤 순서로 갚아야 이자를 가장 적게 내는지 비교하고, 마통·신용 정리 시 주담대 한도가 몇 억 회복되는지 1초 만에 역산합니다.'));
      shell.appendChild(hero);

      var tabs = el('div', 'vddp-tabs');
      tabs.setAttribute('role', 'tablist');
      [
        { id: 'payoff', label: '1. 부채 탈출 순서 비교' },
        { id: 'dsr', label: '2. 마통 해지 DSR 회복' },
        { id: 'guide', label: '3. 이자 절감 8대 수칙' }
      ].forEach(function (t) {
        var btn = el('button', 'vddp-tab-btn' + (state.activeTab === t.id ? ' is-active' : ''), t.label);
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

      if (state.activeTab === 'payoff') {
        shell.appendChild(renderPayoffTab());
      } else if (state.activeTab === 'dsr') {
        shell.appendChild(renderDsrTab());
      } else {
        shell.appendChild(renderGuideTab());
      }

      shell.appendChild(el('footer', 'vddp-disclaimer',
        '안내: 본 도구는 원리금균등 상환 공식 및 은행권 DSR 40%(신용·마통 5년 분할, 스트레스 DSR +1.5%p) 일반 기준을 바탕으로 한 교육·참고용 시뮬레이터입니다. 모든 부채 입력값은 브라우저 내부에만 저장되며 서버로 전송되지 않습니다. 실제 대출 한도와 중도상환수수료는 금융기관 심사에 따라 달라집니다.'));

      container.appendChild(shell);
    }

    function renderPayoffTab() {
      var aval = simulateDebtPayoff(state.debts, state.extraMonthlyMan, state.lumpSumMan, 'avalanche');
      var snow = simulateDebtPayoff(state.debts, state.extraMonthlyMan, state.lumpSumMan, 'snowball');
      var minOnly = simulateDebtPayoff(state.debts, 0, 0, 'minimum');
      var savedVsMin = Math.max(0, minOnly.totalInterestMan - aval.totalInterestMan);
      var monthsSaved = Math.max(0, minOnly.months - aval.months);
      var avalVsSnowSave = Math.max(0, snow.totalInterestMan - aval.totalInterestMan);

      var grid = el('div', 'vddp-grid');

      // 좌측 부채 입력
      var left = el('section', 'vddp-card');
      var head = el('div', 'vddp-card-head');
      head.appendChild(el('h2', 'vddp-card-title', '보유 부채 목록 & 추가 상환 예산'));
      var addBtn = el('button', 'vddp-btn-ghost', '+ 부채 추가');
      addBtn.type = 'button';
      addBtn.style.padding = '5px 10px';
      addBtn.style.fontSize = '0.76rem';
      addBtn.addEventListener('click', function () {
        state.debts.push({
          id: 'u_' + Date.now(),
          name: '추가 대출 ' + (state.debts.length + 1),
          balanceMan: 1000,
          ratePct: 7.5,
          minPayMan: 25
        });
        render();
      });
      head.appendChild(addBtn);
      left.appendChild(head);

      // 프리셋 칩
      var pChips = el('div', 'vddp-chip-row');
      Object.keys(DEBT_PRESETS).forEach(function (pk) {
        var b = el('button', 'vddp-chip', DEBT_PRESETS[pk].label);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.debts = cloneDebts(DEBT_PRESETS[pk].debts);
          render();
        });
        pChips.appendChild(b);
      });
      left.appendChild(pChips);

      // 부채 리스트
      var dList = el('div', 'vddp-debt-list');
      state.debts.forEach(function (d, idx) {
        var row = el('div', 'vddp-debt-row');
        var top = el('div', 'vddp-debt-top');
        var nameIn = document.createElement('input');
        nameIn.type = 'text';
        nameIn.className = 'vddp-name-input';
        nameIn.value = d.name;
        nameIn.addEventListener('change', function (e) {
          state.debts[idx].name = e.target.value.trim() || ('부채 ' + (idx + 1));
          render();
        });
        top.appendChild(nameIn);

        if (state.debts.length > 1) {
          var delBtn = el('button', 'vddp-del-btn', '삭제');
          delBtn.type = 'button';
          delBtn.addEventListener('click', function () {
            state.debts.splice(idx, 1);
            render();
          });
          top.appendChild(delBtn);
        }
        row.appendChild(top);

        var ins = el('div', 'vddp-debt-inputs');

        var f1 = el('div', 'vddp-mini-field');
        f1.appendChild(el('label', 'vddp-mini-label', '잔액 (만 원)'));
        var inBal = document.createElement('input');
        inBal.type = 'number';
        inBal.className = 'vddp-num-input';
        inBal.min = '0';
        inBal.step = '100';
        inBal.value = String(d.balanceMan);
        inBal.addEventListener('change', function (e) {
          state.debts[idx].balanceMan = Math.max(0, Number(e.target.value) || 0);
          render();
        });
        f1.appendChild(inBal);
        ins.appendChild(f1);

        var f2 = el('div', 'vddp-mini-field');
        f2.appendChild(el('label', 'vddp-mini-label', '연 금리 (%)'));
        var inRate = document.createElement('input');
        inRate.type = 'number';
        inRate.className = 'vddp-num-input';
        inRate.min = '0';
        inRate.max = '24';
        inRate.step = '0.1';
        inRate.value = String(d.ratePct);
        inRate.addEventListener('change', function (e) {
          state.debts[idx].ratePct = Math.max(0, Math.min(24, Number(e.target.value) || 0));
          render();
        });
        f2.appendChild(inRate);
        ins.appendChild(f2);

        var f3 = el('div', 'vddp-mini-field');
        f3.appendChild(el('label', 'vddp-mini-label', '월 최소납입(만)'));
        var inMin = document.createElement('input');
        inMin.type = 'number';
        inMin.className = 'vddp-num-input';
        inMin.min = '5';
        inMin.step = '5';
        inMin.value = String(d.minPayMan);
        inMin.addEventListener('change', function (e) {
          state.debts[idx].minPayMan = Math.max(5, Number(e.target.value) || 10);
          render();
        });
        f3.appendChild(inMin);
        ins.appendChild(f3);

        row.appendChild(ins);
        dList.appendChild(row);
      });
      left.appendChild(dList);

      left.appendChild(createRangeField(
        '매월 추가 상환 여력 (최소납입 외 추가)',
        '+월 ' + state.extraMonthlyMan.toLocaleString('ko-KR') + '만 원',
        0, 300, 10, state.extraMonthlyMan, '0원', '월 300만 원',
        function (v) { state.extraMonthlyMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '즉시 투입 가능한 목돈 (성과급·해지 자금)',
        fmtMan(state.lumpSumMan),
        0, 5000, 100, state.lumpSumMan, '0원', '5,000만 원',
        function (v) { state.lumpSumMan = v; render(); }
      ));

      grid.appendChild(left);

      // 우측 결과 카드
      var right = el('section', 'vddp-card');

      var conc = el('div', 'vddp-conclusion');
      conc.appendChild(el('div', 'vddp-conclusion-eyebrow', '1초 부채 탈출 결론'));
      var cp = el('p', 'vddp-conclusion-text');
      cp.appendChild(document.createTextNode('총 부채 ' + fmtMan(aval.totalStartMan) + '을 고금리 우선(애벌랜치)으로 갚으면 '));
      cp.appendChild(el('strong', '', fmtMonths(aval.months) + ' 만에 전액 완납'));
      cp.appendChild(document.createTextNode('하며, 최소 상환 대비 이자 '));
      cp.appendChild(el('strong', '', fmtMan(savedVsMin)));
      cp.appendChild(document.createTextNode('과 기간 ' + fmtMonths(monthsSaved) + '을 아낍니다.'));
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vddp-kpi-grid');
      var k1 = el('div', 'vddp-kpi is-accent');
      k1.appendChild(el('div', 'vddp-kpi-label', '애벌랜치(고금리 우선) 완납'));
      k1.appendChild(el('div', 'vddp-kpi-num', fmtMonths(aval.months)));
      k1.appendChild(el('div', 'vddp-kpi-sub', '총 이자 ' + fmtMan(aval.totalInterestMan)));
      kpis.appendChild(k1);

      var k2 = el('div', 'vddp-kpi is-safe');
      k2.appendChild(el('div', 'vddp-kpi-label', '최소 상환 대비 절감 이자'));
      k2.appendChild(el('div', 'vddp-kpi-num', fmtMan(savedVsMin)));
      k2.appendChild(el('div', 'vddp-kpi-sub', '스노우볼 대비 ' + fmtMan(avalVsSnowSave) + ' 추가 절약'));
      kpis.appendChild(k2);

      var k3 = el('div', 'vddp-kpi');
      k3.appendChild(el('div', 'vddp-kpi-label', '첫 번째 빚 완납 (스노우볼)'));
      k3.appendChild(el('div', 'vddp-kpi-num', fmtMonths(snow.firstPayoffMonth)));
      k3.appendChild(el('div', 'vddp-kpi-sub', snow.firstPayoffName + ' 가장 먼저 종료'));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      // SVG 잔여 원금 곡선
      var chartBox = el('div', 'vddp-chart-box');
      var ch = el('div', 'vddp-chart-head');
      ch.appendChild(el('span', 'vddp-chart-title', '월별 총 잔여 부채 감소 곡선'));
      var leg = el('span', 'vddp-legend');
      [
        { c: '#1b64da', t: '애벌랜치(최소이자)' },
        { c: '#10b981', t: '스노우볼(소액우선)' },
        { c: '#94a3b8', t: '최소상환' }
      ].forEach(function (l) {
        var sp = el('span', '');
        var dt = el('span', 'vddp-dot');
        dt.style.background = l.c;
        sp.appendChild(dt);
        sp.appendChild(document.createTextNode(l.t));
        leg.appendChild(sp);
      });
      ch.appendChild(leg);
      chartBox.appendChild(ch);
      chartBox.appendChild(buildPayoffSvg(aval, snow, minOnly));
      right.appendChild(chartBox);

      // 애벌랜치 추천 상환 순서표
      var tWrap = el('div', 'vddp-table-wrap');
      var tbl = el('table', 'vddp-table');
      var thead = el('thead');
      var hr = el('tr');
      ['추천 상환 순서 (고금리 우선)', '금리', '시작 원금', '완납 시점', '누적 이자'].forEach(function (h) {
        hr.appendChild(el('th', '', h));
      });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      aval.order.forEach(function (o, i) {
        var tr = el('tr', i === 0 ? 'is-highlight' : '');
        tr.appendChild(el('td', '', (i + 1) + '순위 · ' + o.name));
        tr.appendChild(el('td', '', o.ratePct.toFixed(1) + '%'));
        tr.appendChild(el('td', '', fmtMan(o.startBalanceMan)));
        tr.appendChild(el('td', '', o.paidOffMonth === 0 ? '즉시 완납' : fmtMonths(o.paidOffMonth)));
        tr.appendChild(el('td', '', fmtMan(o.interestMan)));
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      var acts = el('div', 'vddp-actions');
      var copyBtn = el('button', 'vddp-btn-primary', '부채 탈출 계획 복사');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', function () {
        var txt = '[VALUS LAB 다중 부채 탈출 계획]\n'
          + '- 총 부채: ' + fmtMan(aval.totalStartMan) + ' (월 추가상환 +' + state.extraMonthlyMan + '만 / 목돈 ' + fmtMan(state.lumpSumMan) + ')\n'
          + '- 고금리 우선(애벌랜치) 완납: ' + fmtMonths(aval.months) + ' / 총 이자 ' + fmtMan(aval.totalInterestMan) + '\n'
          + '- 최소 상환 대비 절감: 이자 ' + fmtMan(savedVsMin) + ' · 기간 ' + fmtMonths(monthsSaved) + ' 단축';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            setToast('부채 탈출 요약이 복사되었습니다.');
          }).catch(function () {
            setToast('복사 권한이 없어 수동 복사가 필요합니다.');
          });
        } else {
          setToast('이 브라우저는 자동 복사를 지원하지 않습니다.');
        }
      });
      acts.appendChild(copyBtn);

      var lRefi = el('a', 'vddp-btn-ghost', '주담대 갈아타기 손익 →');
      lRefi.href = './loan-refinance.html';
      acts.appendChild(lRefi);

      if (toastMsg) acts.appendChild(el('span', 'vddp-toast', toastMsg));
      right.appendChild(acts);

      grid.appendChild(right);
      return grid;
    }

    function renderDsrTab() {
      var dsr = calcDsrRecovery({
        annualIncomeMan: state.annualIncomeMan,
        mtLimitMan: state.mtLimitMan,
        mtRatePct: state.mtRatePct,
        creditBalMan: state.creditBalMan,
        creditRatePct: state.creditRatePct,
        monthlyInstallMan: state.monthlyInstallMan,
        mortgageRatePct: state.mortgageRatePct,
        mortgageYears: state.mortgageYears,
        useStressDsr: state.useStressDsr
      });

      var grid = el('div', 'vddp-grid');

      var left = el('section', 'vddp-card');
      left.appendChild(el('h2', 'vddp-card-title', '연 소득 & 기존 마통·신용·할부 입력'));

      left.appendChild(createRangeField(
        '세전 연 소득 (부부 합산 시 합산 입력)',
        fmtMan(state.annualIncomeMan),
        3000, 25000, 500, state.annualIncomeMan, '3,000만', '2.5억',
        function (v) { state.annualIncomeMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '마이너스통장 약정 한도 (잔액 0원이어도 전액 반영!)',
        fmtMan(state.mtLimitMan) + ' (연 ' + state.mtRatePct + '%)',
        0, 10000, 500, state.mtLimitMan, '0원', '1억 원',
        function (v) { state.mtLimitMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '신용대출 잔액 (DSR 5년 분할 적용)',
        fmtMan(state.creditBalMan) + ' (연 ' + state.creditRatePct + '%)',
        0, 10000, 500, state.creditBalMan, '0원', '1억 원',
        function (v) { state.creditBalMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '자동차 할부 · 카드론 월 납입액 합계',
        '월 ' + state.monthlyInstallMan.toLocaleString('ko-KR') + '만 원',
        0, 200, 5, state.monthlyInstallMan, '0원', '월 200만',
        function (v) { state.monthlyInstallMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '신규 주담대 예상 금리 (스트레스 가산 전)',
        '연 ' + state.mortgageRatePct.toFixed(1) + '%',
        3.0, 6.5, 0.1, state.mortgageRatePct, '3.0%', '6.5%',
        function (v) { state.mortgageRatePct = v; render(); }
      ));

      var optRow = el('div', 'vddp-chip-row');
      [
        { v: true, l: '스트레스 DSR 3단계 (+1.5%p) 적용' },
        { v: false, l: '스트레스 미적용 (기본)' }
      ].forEach(function (o) {
        var b = el('button', 'vddp-chip' + (state.useStressDsr === o.v ? ' is-active' : ''), o.l);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.useStressDsr = o.v;
          render();
        });
        optRow.appendChild(b);
      });
      left.appendChild(optRow);

      var yrRow = el('div', 'vddp-chip-row');
      [30, 40].forEach(function (y) {
        var b = el('button', 'vddp-chip' + (state.mortgageYears === y ? ' is-active' : ''), '주담대 ' + y + '년 만기');
        b.type = 'button';
        b.addEventListener('click', function () {
          state.mortgageYears = y;
          render();
        });
        yrRow.appendChild(b);
      });
      left.appendChild(yrRow);

      grid.appendChild(left);

      var right = el('section', 'vddp-card');

      var conc = el('div', 'vddp-conclusion');
      conc.appendChild(el('div', 'vddp-conclusion-eyebrow', '마통·신용 정리 시 주담대 한도 즉시 회복'));
      var cp = el('p', 'vddp-conclusion-text');
      cp.appendChild(document.createTextNode('현재 기존 부채가 연 소득의 ' + dsr.currentExistingDsrPct + '%를 잡아먹고 있습니다. 마통·신용·할부를 모두 정리하면 주담대 한도가 '));
      cp.appendChild(el('strong', '', '+' + fmtMan(dsr.totalRecoverMan)));
      cp.appendChild(document.createTextNode(' 늘어나 최대 ' + fmtMan(dsr.cleanMortgageLimitMan) + '까지 회복됩니다.'));
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vddp-kpi-grid');
      var k1 = el('div', 'vddp-kpi is-warn');
      k1.appendChild(el('div', 'vddp-kpi-label', '현재 주담대 최대 한도'));
      k1.appendChild(el('div', 'vddp-kpi-num', fmtMan(dsr.currentMortgageLimitMan)));
      k1.appendChild(el('div', 'vddp-kpi-sub', '심사금리 ' + dsr.evalMortgageRatePct + '% · ' + dsr.mortgageYears + '년'));
      kpis.appendChild(k1);

      var k2 = el('div', 'vddp-kpi is-accent');
      k2.appendChild(el('div', 'vddp-kpi-label', '부채 정리 후 회복 한도'));
      k2.appendChild(el('div', 'vddp-kpi-num', fmtMan(dsr.cleanMortgageLimitMan)));
      k2.appendChild(el('div', 'vddp-kpi-sub', '은행권 DSR 40% 풀활용'));
      kpis.appendChild(k2);

      var k3 = el('div', 'vddp-kpi is-safe');
      k3.appendChild(el('div', 'vddp-kpi-label', '즉시 회복되는 주담대 한도'));
      k3.appendChild(el('div', 'vddp-kpi-num', '+' + fmtMan(dsr.totalRecoverMan)));
      k3.appendChild(el('div', 'vddp-kpi-sub', '연간 원리금 여유 +' + fmtMan(dsr.existingAnnualDsrMan)));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var tWrap = el('div', 'vddp-table-wrap');
      var tbl = el('table', 'vddp-table');
      var thead = el('thead');
      var hr = el('tr');
      ['정리 대상 부채', '연간 DSR 차감액', '해지 시 주담대 회복 한도'].forEach(function (h) {
        hr.appendChild(el('th', '', h));
      });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      dsr.breakdown.forEach(function (b) {
        var tr = el('tr', b.recoverMan > 0 ? '' : '');
        tr.appendChild(el('td', '', b.label));
        tr.appendChild(el('td', '', fmtMan(b.annualDsrMan) + '/년'));
        tr.appendChild(el('td', '', '+' + fmtMan(b.recoverMan)));
        tbody.appendChild(tr);
      });
      var sumTr = el('tr', 'is-highlight');
      sumTr.appendChild(el('td', '', '전체 정리 시 총 회복 효과'));
      sumTr.appendChild(el('td', '', fmtMan(dsr.existingAnnualDsrMan) + '/년'));
      sumTr.appendChild(el('td', '', '+' + fmtMan(dsr.totalRecoverMan)));
      tbody.appendChild(sumTr);
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      var tip = el('div', 'vddp-alert is-warn');
      tip.textContent = '핵심 원리: 마이너스통장은 5년 만기로 DSR이 계산되고 주담대는 30년 만기로 계산됩니다. 그래서 마통 1,000만 원 한도를 줄일 때마다 주담대 한도는 약 3,000만 원(약 3배!) 가까이 회복됩니다.';
      right.appendChild(tip);

      var acts = el('div', 'vddp-actions');
      var lBudget = el('a', 'vddp-btn-primary', '회복된 한도로 살 수 있는 아파트 찾기 →');
      lBudget.href = './budget-finder.html';
      lBudget.style.textDecoration = 'none';
      acts.appendChild(lBudget);
      right.appendChild(acts);

      grid.appendChild(right);
      return grid;
    }

    function renderGuideTab() {
      var card = el('section', 'vddp-card');
      var done = 0;
      ACTION_CHECKLIST.forEach(function (a) {
        if (state.checkedActions[a.id]) done += 1;
      });
      var head = el('div', 'vddp-card-head');
      head.appendChild(el('h2', 'vddp-card-title', '이자 다이어트 & 신용점수 방어 8대 수칙 (' + done + '/' + ACTION_CHECKLIST.length + ')'));
      var rst = el('button', 'vddp-btn-ghost', '체크 초기화');
      rst.type = 'button';
      rst.addEventListener('click', function () {
        state.checkedActions = {};
        setToast('수칙 체크를 초기화했습니다.');
      });
      head.appendChild(rst);
      card.appendChild(head);

      ACTION_CHECKLIST.forEach(function (a) {
        var isDone = Boolean(state.checkedActions[a.id]);
        var row = el('label', 'vddp-check-item' + (isDone ? ' is-done' : ''));
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = isDone;
        cb.addEventListener('change', function (e) {
          state.checkedActions[a.id] = e.target.checked;
          render();
        });
        row.appendChild(cb);
        var box = el('div', '');
        box.appendChild(el('div', 'vddp-check-title', a.title));
        box.appendChild(el('div', 'vddp-check-tip', a.tip));
        row.appendChild(box);
        card.appendChild(row);
      });

      if (toastMsg) card.appendChild(el('div', 'vddp-toast', toastMsg));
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
