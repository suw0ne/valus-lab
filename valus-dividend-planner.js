/* VALUS LAB 2026 배당 월세 계산기 · 12개월 캘린더 · DRIP 눈덩이 (0원 로컬 연산 · 개별 종목 추천 0%) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_dividend_planner_v1';
  var PORTFOLIO_KEY = 'valus_networth_portfolio_v1';

  // 일반 자산군별 참고 배당률 프리셋 (개별 종목/ETF 매수 권유 아님)
  var YIELD_PRESETS = [
    { id: 'growth', label: '배당성장형 3.5%', yieldPct: 3.5, growthPct: 7.0, pricePct: 5.5 },
    { id: 'balanced', label: '균형 고배당 5.0%', yieldPct: 5.0, growthPct: 4.5, pricePct: 3.5 },
    { id: 'income', label: '월배당 인컴 7.0%', yieldPct: 7.0, growthPct: 1.5, pricePct: 1.5 },
    { id: 'safe', label: '채권·예금형 3.4%', yieldPct: 3.4, growthPct: 0.0, pricePct: 0.5 }
  ];

  // 12개월 배당 지급 주기 패턴 (합계 1.0)
  var SCHEDULE_PATTERNS = {
    monthly: {
      id: 'monthly',
      label: '매월 균등 (월배당형)',
      desc: '매달 비슷한 금액이 들어와 월세형 현금흐름에 가장 가깝습니다.',
      weights: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    },
    quarter_tri: {
      id: 'quarter_tri',
      label: '분기 3조합 (1·2·3월 분산)',
      desc: '1·4·7·10 / 2·5·8·11 / 3·6·9·12월 분기형 3종을 4:3:3으로 섞어 12개월 공백을 없앱니다.',
      weights: [4, 3, 3, 4, 3, 3, 4, 3, 3, 4, 3, 3]
    },
    mixed_core: {
      id: 'mixed_core',
      label: '혼합형 (월배당 50 + 분기 35 + 반기 15)',
      desc: '매월 기본 현금흐름에 3·6·9·12월 분기 보너스와 4월 결산 배당이 더해집니다.',
      weights: [4.2, 4.2, 12.9, 11.7, 4.2, 12.9, 4.2, 4.2, 12.9, 4.2, 4.2, 20.4]
    },
    kr_annual: {
      id: 'kr_annual',
      label: '국내 결산·반기 집중 (4월·8월)',
      desc: '4월 결산 배당 75% + 8월 반기 배당 25% 구조로, 나머지 10개월 공백이 발생합니다.',
      weights: [0, 0, 0, 75, 0, 0, 0, 25, 0, 0, 0, 0]
    }
  };

  /** 숫자 포맷 (만 원 단위 -> 억/만 원 표기) */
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

  function fmtManShort(man) {
    var v = Math.round(Number(man) || 0);
    var abs = Math.abs(v);
    var sign = v < 0 ? '-' : '';
    if (abs >= 10000) {
      return sign + (abs / 10000).toFixed(2).replace(/\.00$/, '') + '억';
    }
    return sign + abs.toLocaleString('ko-KR') + '만';
  }

  /**
   * 1) 월 목표 배당 역산 & 절세/금융소득종합과세(2,000만) 계산
   * @param {object} opts
   *   targetMonthlyNetMan: 목표 세후 월 배당금(만 원)
   *   yieldPct: 연 세전 배당률(%)
   *   taxShieldRatio: ISA·연금저축 등 절세 계좌 비중(0~100)
   *   isaTier: 'general' (비과세 200만) | 'seomin' (비과세 400만)
   *   otherInterestMan: 예적금 이자 등 기타 과세 금융소득(연, 만 원)
   *   currentAssetMan: 현재 보유 금융자산(만 원, 선택)
   *   monthlySaveMan: 매월 추가 적립금(만 원, 선택)
   */
  function calcDividendTarget(opts) {
    var targetMonthlyNetMan = Math.max(10, Number(opts.targetMonthlyNetMan) || 100);
    var yieldPct = Math.max(0.5, Math.min(15, Number(opts.yieldPct) || 5.0));
    var shieldPct = Math.max(0, Math.min(100, Number(opts.taxShieldRatio) || 0));
    var shieldRatio = shieldPct / 100;
    var generalRatio = 1 - shieldRatio;
    var isaFreeAnnualMan = opts.isaTier === 'seomin' ? 400 : 200; // ISA 만기 합산 비과세 기준 단순화(연 환산 참고)
    var otherInterestMan = Math.max(0, Number(opts.otherInterestMan) || 0);

    var targetAnnualNetMan = targetMonthlyNetMan * 12;

    // 일반 계좌 실효세율 15.4%, 절세 계좌(ISA 초과 9.9%·연금 과세이연) 단순 실효세율 추정
    // 정밀 계산: 이분 탐색으로 세후 연 배당이 targetAnnualNetMan에 도달하는 필요 원금(만 원) 산출
    function annualAfterTaxFromPrincipal(principalMan) {
      var grossTotal = principalMan * (yieldPct / 100);
      var grossGeneral = grossTotal * generalRatio;
      var grossShield = grossTotal * shieldRatio;

      var taxGeneral = grossGeneral * 0.154;
      // 절세 계좌: 연 환산 비과세 한도(일반 200만/서민 400만) 초과분 9.9% 분리과세 기준
      var shieldTaxable = Math.max(0, grossShield - isaFreeAnnualMan);
      var taxShield = shieldTaxable * 0.099;

      var netTotal = grossTotal - taxGeneral - taxShield;
      return {
        grossTotal: grossTotal,
        grossGeneral: grossGeneral,
        grossShield: grossShield,
        taxGeneral: taxGeneral,
        taxShield: taxShield,
        totalTax: taxGeneral + taxShield,
        netTotal: netTotal
      };
    }

    var lo = 0;
    var hi = Math.max(10000, (targetAnnualNetMan / (yieldPct / 100)) * 2.5);
    for (var i = 0; i < 44; i++) {
      var mid = (lo + hi) / 2;
      if (annualAfterTaxFromPrincipal(mid).netTotal < targetAnnualNetMan) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    var requiredPrincipalMan = hi;
    var res = annualAfterTaxFromPrincipal(requiredPrincipalMan);

    // 100% 일반 과세 계좌와 비교 (절세 효과 가시화)
    var pureGeneralPrincipalMan = targetAnnualNetMan / ((yieldPct / 100) * (1 - 0.154));
    var pureGeneralAnnualTax = pureGeneralPrincipalMan * (yieldPct / 100) * 0.154;
    var savedPrincipalMan = Math.max(0, pureGeneralPrincipalMan - requiredPrincipalMan);
    var savedAnnualTaxMan = Math.max(0, pureGeneralAnnualTax - res.totalTax);

    // 금융소득종합과세(연 2,000만 원) 판정 (일반 계좌 배당 + 기타 예적금 이자)
    var taxableFinancialIncomeMan = res.grossGeneral + otherInterestMan;
    var compTaxLimitMan = 2000;
    var compTaxExcessMan = Math.max(0, taxableFinancialIncomeMan - compTaxLimitMan);
    var compTaxStatus = taxableFinancialIncomeMan >= compTaxLimitMan
      ? 'danger'
      : (taxableFinancialIncomeMan >= 1600 ? 'warn' : 'safe');

    // 종합과세 회피를 위해 절세 계좌로 추가 이전해야 할 원금(만 원)
    var shiftToShieldMan = compTaxExcessMan > 0
      ? Math.ceil(compTaxExcessMan / (yieldPct / 100))
      : 0;

    // 3가지 시나리오 비교표 (일반 100% vs 현재 설정 vs 절세 100%)
    var shield100Lo = 0;
    var shield100Hi = pureGeneralPrincipalMan;
    for (var j = 0; j < 40; j++) {
      var m2 = (shield100Lo + shield100Hi) / 2;
      var g2 = m2 * (yieldPct / 100);
      var t2 = Math.max(0, g2 - isaFreeAnnualMan) * 0.099;
      if (g2 - t2 < targetAnnualNetMan) shield100Lo = m2;
      else shield100Hi = m2;
    }
    var shield100Gross = shield100Hi * (yieldPct / 100);
    var shield100Tax = Math.max(0, shield100Gross - isaFreeAnnualMan) * 0.099;

    // 보유 자산 대비 갭
    var currentAssetMan = Math.max(0, Number(opts.currentAssetMan) || 0);
    var gapPrincipalMan = Math.max(0, requiredPrincipalMan - currentAssetMan);
    var progressPct = requiredPrincipalMan > 0
      ? Math.min(100, (currentAssetMan / requiredPrincipalMan) * 100)
      : 0;

    return {
      targetMonthlyNetMan: targetMonthlyNetMan,
      targetAnnualNetMan: targetAnnualNetMan,
      yieldPct: yieldPct,
      shieldPct: shieldPct,
      requiredPrincipalMan: Math.round(requiredPrincipalMan),
      pureGeneralPrincipalMan: Math.round(pureGeneralPrincipalMan),
      savedPrincipalMan: Math.round(savedPrincipalMan),
      grossAnnualMan: Math.round(res.grossTotal),
      grossGeneralMan: Math.round(res.grossGeneral),
      grossShieldMan: Math.round(res.grossShield),
      annualTaxMan: Math.round(res.totalTax),
      savedAnnualTaxMan: Math.round(savedAnnualTaxMan),
      effectiveTaxPct: res.grossTotal > 0 ? Number(((res.totalTax / res.grossTotal) * 100).toFixed(1)) : 0,
      taxableFinancialIncomeMan: Math.round(taxableFinancialIncomeMan),
      compTaxExcessMan: Math.round(compTaxExcessMan),
      compTaxStatus: compTaxStatus,
      shiftToShieldMan: Math.round(shiftToShieldMan),
      currentAssetMan: Math.round(currentAssetMan),
      gapPrincipalMan: Math.round(gapPrincipalMan),
      progressPct: Number(progressPct.toFixed(1)),
      scenarios: [
        {
          name: '일반 계좌 100%',
          principalMan: Math.round(pureGeneralPrincipalMan),
          annualTaxMan: Math.round(pureGeneralAnnualTax),
          effTaxPct: 15.4,
          compRisk: (pureGeneralPrincipalMan * (yieldPct / 100) + otherInterestMan) >= 2000
        },
        {
          name: '현재 설정 (절세 ' + shieldPct + '%)',
          principalMan: Math.round(requiredPrincipalMan),
          annualTaxMan: Math.round(res.totalTax),
          effTaxPct: res.grossTotal > 0 ? Number(((res.totalTax / res.grossTotal) * 100).toFixed(1)) : 0,
          compRisk: compTaxStatus === 'danger',
          isCurrent: true
        },
        {
          name: '절세 계좌 100% (ISA·연금)',
          principalMan: Math.round(shield100Hi),
          annualTaxMan: Math.round(shield100Tax),
          effTaxPct: shield100Gross > 0 ? Number(((shield100Tax / shield100Gross) * 100).toFixed(1)) : 0,
          compRisk: otherInterestMan >= 2000
        }
      ]
    };
  }

  /**
   * 2) 12개월 월세형 배당 캘린더 계산
   */
  function calcMonthlyCalendar(annualNetMan, patternId) {
    var pat = SCHEDULE_PATTERNS[patternId] || SCHEDULE_PATTERNS.monthly;
    var sumW = 0;
    for (var i = 0; i < pat.weights.length; i++) sumW += pat.weights[i];
    var avg = annualNetMan / 12;
    var months = [];
    var peakVal = -1;
    var peakMonth = 1;
    var emptyMonths = 0;
    var varianceSum = 0;

    for (var m = 0; m < 12; m++) {
      var share = sumW > 0 ? pat.weights[m] / sumW : (1 / 12);
      var val = annualNetMan * share;
      if (val > peakVal) {
        peakVal = val;
        peakMonth = m + 1;
      }
      if (val < 0.5) emptyMonths += 1;
      varianceSum += Math.pow(val - avg, 2);
      months.push({
        month: m + 1,
        amountMan: Number(val.toFixed(1)),
        sharePct: Number((share * 100).toFixed(1))
      });
    }

    var stdDev = Math.sqrt(varianceSum / 12);
    var cv = avg > 0 ? stdDev / avg : 0;
    // 월세 안정도 점수 (CV 0 -> 100점, CV 2.0 이상 -> 15점)
    var stabilityScore = Math.max(15, Math.min(100, Math.round(100 - cv * 42)));

    return {
      pattern: pat,
      months: months,
      avgMonthlyMan: Number(avg.toFixed(1)),
      peakMonth: peakMonth,
      peakValMan: Number(peakVal.toFixed(1)),
      emptyMonths: emptyMonths,
      stabilityScore: stabilityScore
    };
  }

  /**
   * 3) 배당 재투자(DRIP) 5~20년 눈덩이 시뮬레이터
   */
  function calcDripSimulation(opts) {
    var initialMan = Math.max(0, Number(opts.initialMan) || 5000);
    var monthlyAddMan = Math.max(0, Number(opts.monthlyAddMan) || 100);
    var startYieldPct = Math.max(0.5, Math.min(12, Number(opts.startYieldPct) || 4.5));
    var divGrowthPct = Math.max(0, Math.min(15, Number(opts.divGrowthPct) || 6.0));
    var priceGrowthPct = Math.max(0, Math.min(12, Number(opts.priceGrowthPct) || 3.5));
    var years = Math.max(3, Math.min(25, Math.round(Number(opts.years) || 15)));
    var taxRate = opts.useTaxShield ? 0.05 : 0.154; // 절세(ISA/연금 과세이연 실효 ~5% 가정) vs 일반 15.4%

    var yRatePrice = priceGrowthPct / 100;
    var yRateDivG = divGrowthPct / 100;

    // DRIP(재투자) vs No-DRIP(현금수령)을 연 단위로 정밀 추적 (주식 수량 + 주당배당금 모델)
    var price = 100; // 기준 단가
    var dps = price * (startYieldPct / 100); // 연간 주당 세전 배당금

    var sharesDrip = initialMan / price;
    var sharesCash = initialMan / price;
    var cumInvested = initialMan;
    var cumCashReceived = 0;

    var timeline = [];
    var goldenCrossYear = null;

    for (var yr = 1; yr <= years; yr++) {
      var annualAdd = monthlyAddMan * 12;
      // 연중 분할 매수 효과 반영(평균 단가 근사)
      var midPrice = price * (1 + yRatePrice * 0.5);
      sharesDrip += annualAdd / midPrice;
      sharesCash += annualAdd / midPrice;
      cumInvested += annualAdd;

      // 해당 연도 배당 수령
      var grossDrip = sharesDrip * dps;
      var netDrip = grossDrip * (1 - taxRate);

      var grossCash = sharesCash * dps;
      var netCash = grossCash * (1 - taxRate);
      cumCashReceived += netCash;

      // 연말 주가 상승 반영 후 DRIP 재투자
      price = price * (1 + yRatePrice);
      sharesDrip += netDrip / price;

      var valDrip = sharesDrip * price;
      var valCash = sharesCash * price;
      var monthlyNetDrip = netDrip / 12;
      var monthlyNetCash = netCash / 12;

      if (goldenCrossYear === null && monthlyAddMan > 0 && monthlyNetDrip >= monthlyAddMan) {
        goldenCrossYear = yr;
      }

      var yocPct = cumInvested > 0 ? (grossDrip / cumInvested) * 100 : 0;

      timeline.push({
        year: yr,
        investedMan: Math.round(cumInvested),
        dripAssetMan: Math.round(valDrip),
        cashAssetMan: Math.round(valCash),
        cumCashDivMan: Math.round(cumCashReceived),
        dripMonthlyNetMan: Number(monthlyNetDrip.toFixed(1)),
        cashMonthlyNetMan: Number(monthlyNetCash.toFixed(1)),
        yocPct: Number(yocPct.toFixed(1))
      });

      // 다음 해 주당 배당금 성장
      dps = dps * (1 + yRateDivG);
    }

    var last = timeline[timeline.length - 1];
    return {
      years: years,
      timeline: timeline,
      finalInvestedMan: last.investedMan,
      finalDripAssetMan: last.dripAssetMan,
      finalCashTotalMan: last.cashAssetMan + last.cumCashDivMan,
      finalDripMonthlyMan: last.dripMonthlyNetMan,
      finalCashMonthlyMan: last.cashMonthlyNetMan,
      monthlyDiffMan: Number((last.dripMonthlyNetMan - last.cashMonthlyNetMan).toFixed(1)),
      finalYocPct: last.yocPct,
      goldenCrossYear: goldenCrossYear,
      taxRatePct: Number((taxRate * 100).toFixed(1))
    };
  }

  // Node 단위테스트 및 외부 참조용 엔진 공개
  var engine = {
    YIELD_PRESETS: YIELD_PRESETS,
    SCHEDULE_PATTERNS: SCHEDULE_PATTERNS,
    fmtMan: fmtMan,
    fmtManShort: fmtManShort,
    calcDividendTarget: calcDividendTarget,
    calcMonthlyCalendar: calcMonthlyCalendar,
    calcDripSimulation: calcDripSimulation
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusDividendEngine = engine;
  }

  // 브라우저 DOM 마운트
  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'target',
      targetMonthlyNetMan: 100,
      yieldPct: 5.0,
      taxShieldRatio: 40,
      isaTier: 'general',
      otherInterestMan: 200,
      currentAssetMan: 0,
      patternId: 'quarter_tri',
      dripInitialMan: 5000,
      dripMonthlyAddMan: 100,
      dripStartYieldPct: 4.5,
      dripDivGrowthPct: 6.0,
      dripPriceGrowthPct: 3.5,
      dripYears: 15,
      dripUseTaxShield: true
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
    } catch (e) {
      // ignore storage errors
    }
    return defaults;
  }

  function saveState(st) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch (e) {
      // ignore storage errors
    }
  }

  function readPortfolioFinancialAssetMan() {
    try {
      var raw = window.localStorage.getItem(PORTFOLIO_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      var total = 0;
      var keys = ['cash', 'stocks', 'etf', 'bonds', 'pension', 'isa', 'financial', 'krStock', 'usStock', 'deposit'];
      if (data && typeof data === 'object') {
        for (var i = 0; i < keys.length; i++) {
          var v = Number(data[keys[i]]);
          if (Number.isFinite(v) && v > 0) total += v;
        }
        if (total === 0 && Array.isArray(data.assets)) {
          for (var j = 0; j < data.assets.length; j++) {
            var item = data.assets[j];
            if (item && item.category !== 'real_estate' && Number(item.amount) > 0) {
              total += Number(item.amount);
            }
          }
        }
      }
      return total > 0 ? Math.round(total) : null;
    } catch (e) {
      return null;
    }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function buildSvgCalendar(calData) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 600 210');
    svg.setAttribute('class', 'vdiv-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '12개월 세후 예상 배당 캘린더 막대 그래프');

    var maxVal = Math.max(calData.peakValMan, calData.avgMonthlyMan * 1.25, 10);
    var padL = 42;
    var padR = 14;
    var padT = 22;
    var padB = 34;
    var chartW = 600 - padL - padR;
    var chartH = 210 - padT - padB;

    // 기준선 (월평균 점선)
    var avgY = padT + chartH - (calData.avgMonthlyMan / maxVal) * chartH;
    var avgLine = document.createElementNS(ns, 'line');
    avgLine.setAttribute('x1', padL);
    avgLine.setAttribute('x2', 600 - padR);
    avgLine.setAttribute('y1', avgY.toFixed(1));
    avgLine.setAttribute('y2', avgY.toFixed(1));
    avgLine.setAttribute('stroke', '#1b64da');
    avgLine.setAttribute('stroke-width', '1.3');
    avgLine.setAttribute('stroke-dasharray', '4 4');
    svg.appendChild(avgLine);

    var avgLbl = document.createElementNS(ns, 'text');
    avgLbl.setAttribute('x', 600 - padR);
    avgLbl.setAttribute('y', Math.max(13, avgY - 5).toFixed(1));
    avgLbl.setAttribute('text-anchor', 'end');
    avgLbl.setAttribute('font-size', '10');
    avgLbl.setAttribute('font-weight', '700');
    avgLbl.setAttribute('fill', '#1b64da');
    avgLbl.textContent = '월평균 ' + Math.round(calData.avgMonthlyMan).toLocaleString('ko-KR') + '만';
    svg.appendChild(avgLbl);

    // 바닥 축
    var baseLine = document.createElementNS(ns, 'line');
    baseLine.setAttribute('x1', padL);
    baseLine.setAttribute('x2', 600 - padR);
    baseLine.setAttribute('y1', padT + chartH);
    baseLine.setAttribute('y2', padT + chartH);
    baseLine.setAttribute('stroke', '#d5dce6');
    baseLine.setAttribute('stroke-width', '1');
    svg.appendChild(baseLine);

    var slotW = chartW / 12;
    var barW = Math.min(28, slotW * 0.62);

    calData.months.forEach(function (m, idx) {
      var cx = padL + slotW * idx + slotW / 2;
      var h = maxVal > 0 ? (m.amountMan / maxVal) * chartH : 0;
      var y = padT + chartH - h;
      var isPeak = m.month === calData.peakMonth && m.amountMan > 0;

      var rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', (cx - barW / 2).toFixed(1));
      rect.setAttribute('y', y.toFixed(1));
      rect.setAttribute('width', barW.toFixed(1));
      rect.setAttribute('height', Math.max(2, h).toFixed(1));
      rect.setAttribute('rx', '5');
      rect.setAttribute('fill', m.amountMan < 0.5 ? '#f3d5d5' : (isPeak ? '#1b64da' : '#6da3f8'));
      svg.appendChild(rect);

      if (m.amountMan >= 1) {
        var valTxt = document.createElementNS(ns, 'text');
        valTxt.setAttribute('x', cx.toFixed(1));
        valTxt.setAttribute('y', Math.max(12, y - 5).toFixed(1));
        valTxt.setAttribute('text-anchor', 'middle');
        valTxt.setAttribute('font-size', '9.5');
        valTxt.setAttribute('font-weight', '700');
        valTxt.setAttribute('fill', isPeak ? '#1b64da' : '#333d4b');
        valTxt.textContent = Math.round(m.amountMan).toLocaleString('ko-KR');
        svg.appendChild(valTxt);
      }

      var mTxt = document.createElementNS(ns, 'text');
      mTxt.setAttribute('x', cx.toFixed(1));
      mTxt.setAttribute('y', padT + chartH + 18);
      mTxt.setAttribute('text-anchor', 'middle');
      mTxt.setAttribute('font-size', '10.5');
      mTxt.setAttribute('font-weight', '700');
      mTxt.setAttribute('fill', '#4e5968');
      mTxt.textContent = m.month + '월';
      svg.appendChild(mTxt);
    });

    return svg;
  }

  function buildSvgDrip(simData) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 600 220');
    svg.setAttribute('class', 'vdiv-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '배당 재투자 DRIP vs 미재투자 월 세후 배당금 성장 곡선');

    var padL = 48;
    var padR = 18;
    var padT = 20;
    var padB = 34;
    var chartW = 600 - padL - padR;
    var chartH = 220 - padT - padB;

    var tl = simData.timeline;
    var maxMonthly = 10;
    for (var i = 0; i < tl.length; i++) {
      if (tl[i].dripMonthlyNetMan > maxMonthly) maxMonthly = tl[i].dripMonthlyNetMan;
    }
    maxMonthly = maxMonthly * 1.15;

    // 수평 격자 3단
    for (var g = 0; g <= 3; g++) {
      var gy = padT + (chartH / 3) * g;
      var gVal = maxMonthly * (1 - g / 3);
      var line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', padL);
      line.setAttribute('x2', 600 - padR);
      line.setAttribute('y1', gy.toFixed(1));
      line.setAttribute('y2', gy.toFixed(1));
      line.setAttribute('stroke', '#e8eef5');
      line.setAttribute('stroke-width', '1');
      svg.appendChild(line);

      var yLbl = document.createElementNS(ns, 'text');
      yLbl.setAttribute('x', padL - 6);
      yLbl.setAttribute('y', (gy + 3.5).toFixed(1));
      yLbl.setAttribute('text-anchor', 'end');
      yLbl.setAttribute('font-size', '9.5');
      yLbl.setAttribute('fill', '#6b7684');
      yLbl.textContent = Math.round(gVal) + '만';
      svg.appendChild(yLbl);
    }

    function ptsToStr(getter) {
      return tl.map(function (pt, idx) {
        var x = tl.length === 1 ? padL + chartW / 2 : padL + (chartW * idx) / (tl.length - 1);
        var y = padT + chartH - (getter(pt) / maxMonthly) * chartH;
        return x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
    }

    // 미재투자 선
    var cashPoly = document.createElementNS(ns, 'polyline');
    cashPoly.setAttribute('fill', 'none');
    cashPoly.setAttribute('stroke', '#94a3b8');
    cashPoly.setAttribute('stroke-width', '2.2');
    cashPoly.setAttribute('stroke-dasharray', '5 4');
    cashPoly.setAttribute('points', ptsToStr(function (p) { return p.cashMonthlyNetMan; }));
    svg.appendChild(cashPoly);

    // DRIP 재투자 면적 + 선
    var dripPts = ptsToStr(function (p) { return p.dripMonthlyNetMan; });
    var areaPath = document.createElementNS(ns, 'polygon');
    areaPath.setAttribute('fill', 'rgba(27, 100, 218, 0.11)');
    areaPath.setAttribute('points', padL + ',' + (padT + chartH) + ' ' + dripPts + ' ' + (600 - padR) + ',' + (padT + chartH));
    svg.appendChild(areaPath);

    var dripPoly = document.createElementNS(ns, 'polyline');
    dripPoly.setAttribute('fill', 'none');
    dripPoly.setAttribute('stroke', '#1b64da');
    dripPoly.setAttribute('stroke-width', '3');
    dripPoly.setAttribute('points', dripPts);
    svg.appendChild(dripPoly);

    // 주요 연차 X축 라벨 & 끝점 마커
    var step = tl.length <= 8 ? 1 : (tl.length <= 15 ? 3 : 4);
    tl.forEach(function (pt, idx) {
      var x = tl.length === 1 ? padL + chartW / 2 : padL + (chartW * idx) / (tl.length - 1);
      var y = padT + chartH - (pt.dripMonthlyNetMan / maxMonthly) * chartH;
      if (idx === 0 || idx === tl.length - 1 || (idx + 1) % step === 0) {
        var xl = document.createElementNS(ns, 'text');
        xl.setAttribute('x', x.toFixed(1));
        xl.setAttribute('y', padT + chartH + 18);
        xl.setAttribute('text-anchor', 'middle');
        xl.setAttribute('font-size', '10');
        xl.setAttribute('font-weight', '700');
        xl.setAttribute('fill', '#4e5968');
        xl.textContent = pt.year + '년차';
        svg.appendChild(xl);
      }
      if (idx === tl.length - 1) {
        var dot = document.createElementNS(ns, 'circle');
        dot.setAttribute('cx', x.toFixed(1));
        dot.setAttribute('cy', y.toFixed(1));
        dot.setAttribute('r', '4.5');
        dot.setAttribute('fill', '#1b64da');
        svg.appendChild(dot);

        var endLbl = document.createElementNS(ns, 'text');
        endLbl.setAttribute('x', (x - 4).toFixed(1));
        endLbl.setAttribute('y', Math.max(13, y - 9).toFixed(1));
        endLbl.setAttribute('text-anchor', 'end');
        endLbl.setAttribute('font-size', '10.5');
        endLbl.setAttribute('font-weight', '800');
        endLbl.setAttribute('fill', '#1b64da');
        endLbl.textContent = '월 ' + Math.round(pt.dripMonthlyNetMan).toLocaleString('ko-KR') + '만';
        svg.appendChild(endLbl);
      }
    });

    return svg;
  }

  function mountApp() {
    var container = document.getElementById('valusDividendPlannerApp');
    if (!container) return;

    var state = loadState();
    var marketQuotes = null;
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

    // market_quotes.json 비동기 참고 로드 (0원 로컬 파일)
    if (typeof window.fetch === 'function') {
      window.fetch('./market_quotes.json')
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (json) {
          if (json && json.indices) {
            marketQuotes = json;
            render();
          }
        })
        .catch(function () { /* silent fallback */ });
    }

    function createRangeField(label, valueText, min, max, step, val, minHint, maxHint, onChange) {
      var wrap = el('div', 'vdiv-field');
      var row = el('div', 'vdiv-label-row');
      row.appendChild(el('label', 'vdiv-label', label));
      row.appendChild(el('span', 'vdiv-val-strong', valueText));
      wrap.appendChild(row);

      var input = document.createElement('input');
      input.type = 'range';
      input.className = 'vdiv-range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(val);
      input.addEventListener('input', function (e) {
        onChange(Number(e.target.value));
      });
      wrap.appendChild(input);

      var hints = el('div', 'vdiv-range-hints');
      hints.appendChild(el('span', '', minHint));
      hints.appendChild(el('span', '', maxHint));
      wrap.appendChild(hints);
      return wrap;
    }

    function render() {
      saveState(state);
      container.textContent = '';

      var shell = el('div', 'vdiv-shell');

      // 1) 히어로 섹션
      var hero = el('section', 'vdiv-hero');
      var heroTop = el('div', 'vdiv-hero-top');
      heroTop.appendChild(el('span', 'vdiv-badge', '2026 배당 현금흐름 플래너 · 100% 로컬 0원'));
      hero.appendChild(heroTop);
      hero.appendChild(el('h1', 'vdiv-hero-title', '내 배당 월세 계산기 · 12개월 캘린더 & DRIP 눈덩이'));
      hero.appendChild(el('p', 'vdiv-hero-desc', '매달 세후 50만~300만 원 배당에 필요한 원금, ISA·연금 절세 효과, 2,000만 원 금융소득종합과세 경보, 12개월 배당 공백 점검까지 한 화면에서 바로 확인하세요.'));

      if (marketQuotes && marketQuotes.indices) {
        var strip = el('div', 'vdiv-market-strip');
        var showKeys = ['idx_kospi', 'idx_sp500', 'idx_nasdaq'];
        showKeys.forEach(function (key) {
          var q = marketQuotes.indices[key];
          if (!q || typeof q.price !== 'number') return;
          var pill = el('span', 'vdiv-mq-pill');
          pill.appendChild(el('span', '', q.name + ' ' + q.price.toLocaleString('ko-KR', { maximumFractionDigits: 1 })));
          var chg = Number(q.chg_pct) || 0;
          var chgSpan = el('span', chg >= 0 ? 'vdiv-mq-up' : 'vdiv-mq-down', (chg >= 0 ? '+' : '') + chg.toFixed(2) + '%');
          pill.appendChild(chgSpan);
          strip.appendChild(pill);
        });
        if (strip.childNodes.length > 0) hero.appendChild(strip);
      }
      shell.appendChild(hero);

      // 2) 3종 탭 바
      var tabs = el('div', 'vdiv-tabs');
      tabs.setAttribute('role', 'tablist');
      var tabDefs = [
        { id: 'target', label: '1. 목표 월배당 역산' },
        { id: 'calendar', label: '2. 12개월 배당 캘린더' },
        { id: 'drip', label: '3. DRIP 15년 눈덩이' }
      ];
      tabDefs.forEach(function (t) {
        var btn = el('button', 'vdiv-tab-btn' + (state.activeTab === t.id ? ' is-active' : ''), t.label);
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

      // 공통 목표 계산 결과
      var targetRes = calcDividendTarget({
        targetMonthlyNetMan: state.targetMonthlyNetMan,
        yieldPct: state.yieldPct,
        taxShieldRatio: state.taxShieldRatio,
        isaTier: state.isaTier,
        otherInterestMan: state.otherInterestMan,
        currentAssetMan: state.currentAssetMan
      });

      if (state.activeTab === 'target') {
        shell.appendChild(renderTargetTab(targetRes));
      } else if (state.activeTab === 'calendar') {
        shell.appendChild(renderCalendarTab(targetRes));
      } else {
        shell.appendChild(renderDripTab());
      }

      // 면책 고지
      var disc = el('footer', 'vdiv-disclaimer',
        '안내: 본 계산기는 2026년 일반적인 배당소득세(15.4%)·ISA 비과세(200만/400만, 초과 9.9%)·금융소득종합과세(연 2,000만 원) 기준을 바탕으로 한 교육·참고용 시뮬레이터입니다. 모든 입력값은 브라우저 내부에만 저장되며 서버로 전송되지 않습니다. 특정 종목·ETF 매수 권유가 아니며, 실제 세액은 배당 지급 시기·계좌 만기·건강보험 자격에 따라 달라질 수 있습니다.');
      shell.appendChild(disc);

      container.appendChild(shell);
    }

    function renderTargetTab(res) {
      var grid = el('div', 'vdiv-grid');

      // 좌측 입력 카드
      var left = el('section', 'vdiv-card');
      var head = el('div', 'vdiv-card-head');
      head.appendChild(el('h2', 'vdiv-card-title', '목표 월배당 · 절세 조건 설정'));
      var syncBtn = el('button', 'vdiv-sub-btn', '내 자산 불러오기');
      syncBtn.type = 'button';
      syncBtn.addEventListener('click', function () {
        var found = readPortfolioFinancialAssetMan();
        if (found !== null) {
          state.currentAssetMan = found;
          setToast('내 자산(' + fmtMan(found) + ')을 불러왔습니다.');
        } else {
          setToast('저장된 자산이 없어 직접 입력하거나 내 자산 탭에서 먼저 등록해 주세요.');
        }
      });
      head.appendChild(syncBtn);
      left.appendChild(head);

      // 목표 월배당 칩
      var goalChips = el('div', 'vdiv-chip-row');
      [
        { v: 50, l: '월 50만 (생활비)' },
        { v: 100, l: '월 100만 (제2월급)' },
        { v: 200, l: '월 200만 (준은퇴)' },
        { v: 300, l: '월 300만 (자유)' }
      ].forEach(function (g) {
        var c = el('button', 'vdiv-chip' + (state.targetMonthlyNetMan === g.v ? ' is-active' : ''), g.l);
        c.type = 'button';
        c.addEventListener('click', function () {
          state.targetMonthlyNetMan = g.v;
          render();
        });
        goalChips.appendChild(c);
      });
      left.appendChild(goalChips);

      left.appendChild(createRangeField(
        '목표 세후 월 배당금',
        '월 ' + state.targetMonthlyNetMan.toLocaleString('ko-KR') + '만 원 (연 ' + fmtManShort(state.targetMonthlyNetMan * 12) + ')',
        10, 600, 10, state.targetMonthlyNetMan, '10만 원', '600만 원',
        function (v) { state.targetMonthlyNetMan = v; render(); }
      ));

      // 자산군별 일반 배당률 프리셋
      var presetLabel = el('div', 'vdiv-label', '참고 자산군 배당률 선택 (일반 기준)');
      presetLabel.style.marginBottom = '6px';
      left.appendChild(presetLabel);

      var yChips = el('div', 'vdiv-chip-row');
      YIELD_PRESETS.forEach(function (p) {
        var c = el('button', 'vdiv-chip' + (Math.abs(state.yieldPct - p.yieldPct) < 0.05 ? ' is-active' : ''), p.label);
        c.type = 'button';
        c.addEventListener('click', function () {
          state.yieldPct = p.yieldPct;
          render();
        });
        yChips.appendChild(c);
      });
      left.appendChild(yChips);

      left.appendChild(createRangeField(
        '연 세전 배당률 가정',
        '연 ' + state.yieldPct.toFixed(1) + '%',
        1.5, 10.0, 0.1, state.yieldPct, '1.5%', '10.0%',
        function (v) { state.yieldPct = v; render(); }
      ));

      left.appendChild(createRangeField(
        'ISA·연금저축 절세 계좌 비중',
        state.taxShieldRatio + '% (일반 ' + (100 - state.taxShieldRatio) + '%)',
        0, 100, 5, state.taxShieldRatio, '일반 100%', '절세 100%',
        function (v) { state.taxShieldRatio = v; render(); }
      ));

      // ISA 유형 & 기타 금융소득 / 보유 금융자산
      var extraRow = el('div', 'vdiv-inline-inputs');

      var f1 = el('div', 'vdiv-field');
      f1.appendChild(el('label', 'vdiv-label', '예적금 등 기타 이자(연, 만 원)'));
      var inOther = document.createElement('input');
      inOther.type = 'number';
      inOther.className = 'vdiv-num-input';
      inOther.min = '0';
      inOther.max = '5000';
      inOther.step = '50';
      inOther.value = String(state.otherInterestMan);
      inOther.addEventListener('change', function (e) {
        state.otherInterestMan = Math.max(0, Number(e.target.value) || 0);
        render();
      });
      f1.appendChild(inOther);
      extraRow.appendChild(f1);

      var f2 = el('div', 'vdiv-field');
      f2.appendChild(el('label', 'vdiv-label', '현재 보유 금융자산(만 원, 선택)'));
      var inCur = document.createElement('input');
      inCur.type = 'number';
      inCur.className = 'vdiv-num-input';
      inCur.min = '0';
      inCur.max = '500000';
      inCur.step = '500';
      inCur.value = String(state.currentAssetMan);
      inCur.addEventListener('change', function (e) {
        state.currentAssetMan = Math.max(0, Number(e.target.value) || 0);
        render();
      });
      f2.appendChild(inCur);
      extraRow.appendChild(f2);
      left.appendChild(extraRow);

      // ISA 유형 토글
      var isaChips = el('div', 'vdiv-chip-row');
      isaChips.style.marginTop = '10px';
      [
        { id: 'general', label: 'ISA 일반형 (비과세 200만)' },
        { id: 'seomin', label: 'ISA 서민형 (비과세 400만)' }
      ].forEach(function (t) {
        var b = el('button', 'vdiv-chip' + (state.isaTier === t.id ? ' is-active' : ''), t.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.isaTier = t.id;
          render();
        });
        isaChips.appendChild(b);
      });
      left.appendChild(isaChips);

      grid.appendChild(left);

      // 우측 결과 카드
      var right = el('section', 'vdiv-card');

      // 토스식 한 문장 결론
      var conc = el('div', 'vdiv-conclusion');
      conc.appendChild(el('div', 'vdiv-conclusion-eyebrow', '1초 핵심 결론'));
      var concP = el('p', 'vdiv-conclusion-text');
      concP.appendChild(document.createTextNode('세후 월 ' + res.targetMonthlyNetMan.toLocaleString('ko-KR') + '만 원을 받으려면 연 ' + res.yieldPct.toFixed(1) + '% 기준 '));
      concP.appendChild(el('strong', '', fmtMan(res.requiredPrincipalMan)));
      concP.appendChild(document.createTextNode('이 필요합니다. '));
      if (res.savedPrincipalMan > 0) {
        concP.appendChild(document.createTextNode('절세 계좌 ' + res.shieldPct + '% 활용으로 일반 계좌 대비 필요 원금을 '));
        concP.appendChild(el('strong', '', fmtMan(res.savedPrincipalMan)));
        concP.appendChild(document.createTextNode(' 줄였습니다.'));
      } else {
        concP.appendChild(document.createTextNode('절세 계좌(ISA·연금) 비중을 높이면 세금과 필요 원금을 동시에 줄일 수 있습니다.'));
      }
      conc.appendChild(concP);
      right.appendChild(conc);

      // 3단 KPI
      var kpis = el('div', 'vdiv-kpi-grid');
      var k1 = el('div', 'vdiv-kpi is-accent');
      k1.appendChild(el('div', 'vdiv-kpi-label', '목표 달성 필요 원금'));
      k1.appendChild(el('div', 'vdiv-kpi-num', fmtMan(res.requiredPrincipalMan)));
      k1.appendChild(el('div', 'vdiv-kpi-sub', '세전 연 배당 ' + fmtMan(res.grossAnnualMan)));
      kpis.appendChild(k1);

      var k2 = el('div', 'vdiv-kpi');
      k2.appendChild(el('div', 'vdiv-kpi-label', '예상 연간 배당세 (실효 ' + res.effectiveTaxPct + '%)'));
      k2.appendChild(el('div', 'vdiv-kpi-num', fmtMan(res.annualTaxMan)));
      k2.appendChild(el('div', 'vdiv-kpi-sub', res.savedAnnualTaxMan > 0 ? ('연 ' + fmtMan(res.savedAnnualTaxMan) + ' 절세 중') : '일반 15.4% 전액 과세'));
      kpis.appendChild(k2);

      var k3 = el('div', 'vdiv-kpi ' + (res.compTaxStatus === 'danger' ? 'is-warn' : 'is-safe'));
      k3.appendChild(el('div', 'vdiv-kpi-label', '종합과세 대상 금융소득'));
      k3.appendChild(el('div', 'vdiv-kpi-num', fmtMan(res.taxableFinancialIncomeMan)));
      k3.appendChild(el('div', 'vdiv-kpi-sub', res.compTaxStatus === 'danger' ? '2,000만 초과 경보!' : ('한도까지 ' + fmtMan(2000 - res.taxableFinancialIncomeMan) + ' 여유')));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      // 2,000만 원 종합과세 경보 카드
      var alertBox = el('div', 'vdiv-alert ' + (res.compTaxStatus === 'danger' ? 'is-danger' : (res.compTaxStatus === 'warn' ? 'is-warn' : 'is-safe')));
      if (res.compTaxStatus === 'danger') {
        alertBox.appendChild(el('div', 'vdiv-alert-title', '금융소득종합과세(연 2,000만 원) 초과 경보 (+' + fmtMan(res.compTaxExcessMan) + ')'));
        alertBox.appendChild(el('div', '', '일반 계좌 배당(' + fmtMan(res.grossGeneralMan) + ') + 기타 이자(' + fmtMan(state.otherInterestMan) + ')가 2,000만 원을 넘어 종합소득세 합산 및 피부양자 탈락·건보료 인상 구간에 진입합니다. 약 ' + fmtMan(res.shiftToShieldMan) + ' 규모를 ISA·연금저축·IRP로 분산하면 2,000만 원 이하 안전 구간으로 내려옵니다.'));
      } else if (res.compTaxStatus === 'warn') {
        alertBox.appendChild(el('div', 'vdiv-alert-title', '금융소득종합과세 2,000만 원 근접 주의 (여유 ' + fmtMan(2000 - res.taxableFinancialIncomeMan) + ')'));
        alertBox.appendChild(el('div', '', '추가 적립이나 배당 성장으로 1~2년 안에 2,000만 원을 넘을 수 있습니다. 신규 매수는 ISA·연금 계좌에 우선 배치하는 편이 유리합니다.'));
      } else {
        alertBox.appendChild(el('div', 'vdiv-alert-title', '금융소득종합과세 안전 구간 (2,000만 원 이하)'));
        alertBox.appendChild(el('div', '', '현재 일반 계좌 과세 배당과 기타 이자 합계가 연 ' + fmtMan(res.taxableFinancialIncomeMan) + '으로 2,000만 원 분리과세 구간 안에 머뭅니다.'));
      }
      right.appendChild(alertBox);

      // 보유 자산 갭 카드 (입력 시)
      if (res.currentAssetMan > 0) {
        var gapBox = el('div', 'vdiv-gap-box');
        gapBox.textContent = '보유 금융자산 ' + fmtMan(res.currentAssetMan) + ' 기준 목표 달성률 ' + res.progressPct + '% · 남은 원금은 ' + fmtMan(res.gapPrincipalMan) + '입니다. (상단 3번 DRIP 탭에서 적립 기간을 바로 확인해 보세요)';
        right.appendChild(gapBox);
      }

      // 3가지 계좌 전략 비교표
      var tWrap = el('div', 'vdiv-table-wrap');
      var tbl = el('table', 'vdiv-table');
      var thead = el('thead');
      var hr = el('tr');
      ['계좌 전략', '필요 원금', '연 배당세', '실효세율', '종합과세'].forEach(function (h) {
        hr.appendChild(el('th', '', h));
      });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      res.scenarios.forEach(function (sc) {
        var tr = el('tr', sc.isCurrent ? 'is-highlight' : '');
        tr.appendChild(el('td', '', sc.name));
        tr.appendChild(el('td', '', fmtMan(sc.principalMan)));
        tr.appendChild(el('td', '', fmtMan(sc.annualTaxMan)));
        tr.appendChild(el('td', '', sc.effTaxPct + '%'));
        tr.appendChild(el('td', '', sc.compRisk ? '초과 주의' : '안전 구간'));
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      // 액션 버튼
      var acts = el('div', 'vdiv-actions');
      var copyBtn = el('button', 'vdiv-btn-primary', '계산 요약 복사');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', function () {
        var summary = '[VALUS LAB 배당 월세 계산]\n'
          + '- 목표 세후 월배당: 월 ' + res.targetMonthlyNetMan + '만 원 (연 ' + fmtMan(res.targetAnnualNetMan) + ')\n'
          + '- 배당률 ' + res.yieldPct.toFixed(1) + '% / 절세 비중 ' + res.shieldPct + '%\n'
          + '- 필요 원금: ' + fmtMan(res.requiredPrincipalMan) + ' (일반 계좌 대비 ' + fmtMan(res.savedPrincipalMan) + ' 절감)\n'
          + '- 연 예상 세금: ' + fmtMan(res.annualTaxMan) + ' (실효 ' + res.effectiveTaxPct + '%)\n'
          + '- 과세 금융소득: ' + fmtMan(res.taxableFinancialIncomeMan) + ' (' + (res.compTaxStatus === 'danger' ? '2,000만 초과 경보' : '안전 구간') + ')';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(summary).then(function () {
            setToast('요약이 클립보드에 복사되었습니다.');
          }).catch(function () {
            setToast('복사 권한이 없어 수동 복사가 필요합니다.');
          });
        } else {
          setToast('이 브라우저는 자동 복사를 지원하지 않습니다.');
        }
      });
      acts.appendChild(copyBtn);

      var linkTax = el('a', 'vdiv-btn-ghost', '절세 3종(ISA·연금) 시뮬 →');
      linkTax.href = './tax-shield-sim.html';
      acts.appendChild(linkTax);

      var linkRetire = el('a', 'vdiv-btn-ghost', '100세 은퇴 현금흐름 →');
      linkRetire.href = './retire-cashflow.html';
      acts.appendChild(linkRetire);

      if (toastMsg) acts.appendChild(el('span', 'vdiv-toast', toastMsg));
      right.appendChild(acts);

      grid.appendChild(right);
      return grid;
    }

    function renderCalendarTab(targetRes) {
      var cal = calcMonthlyCalendar(targetRes.targetAnnualNetMan, state.patternId);
      var grid = el('div', 'vdiv-grid');

      // 좌측 패턴 선택
      var left = el('section', 'vdiv-card');
      left.appendChild(el('h2', 'vdiv-card-title', '12개월 배당 지급 주기 조합'));
      var subP = el('p', '', '연간 세후 목표 배당금(' + fmtMan(targetRes.targetAnnualNetMan) + ')이 12개월에 어떻게 나뉘어 들어오는지 비교합니다.');
      subP.style.fontSize = '0.82rem';
      subP.style.color = '#4e5968';
      subP.style.margin = '6px 0 12px';
      left.appendChild(subP);

      Object.keys(SCHEDULE_PATTERNS).forEach(function (pid) {
        var pat = SCHEDULE_PATTERNS[pid];
        var box = el('button', 'vdiv-chip' + (state.patternId === pid ? ' is-active' : ''));
        box.type = 'button';
        box.style.display = 'block';
        box.style.width = '100%';
        box.style.textAlign = 'left';
        box.style.marginBottom = '8px';
        box.style.padding = '11px 12px';

        var t1 = el('div', '', pat.label);
        t1.style.fontWeight = '800';
        t1.style.marginBottom = '3px';
        var t2 = el('div', '', pat.desc);
        t2.style.fontSize = '0.75rem';
        t2.style.fontWeight = '500';
        t2.style.color = '#4e5968';
        box.appendChild(t1);
        box.appendChild(t2);
        box.addEventListener('click', function () {
          state.patternId = pid;
          render();
        });
        left.appendChild(box);
      });

      left.appendChild(createRangeField(
        '연간 세후 배당 기준 (월평균 연동)',
        '월평균 ' + state.targetMonthlyNetMan.toLocaleString('ko-KR') + '만 원 (연 ' + fmtManShort(state.targetMonthlyNetMan * 12) + ')',
        10, 600, 10, state.targetMonthlyNetMan, '월 10만', '월 600만',
        function (v) { state.targetMonthlyNetMan = v; render(); }
      ));

      grid.appendChild(left);

      // 우측 캘린더 시각화
      var right = el('section', 'vdiv-card');

      var kpis = el('div', 'vdiv-kpi-grid');
      var k1 = el('div', 'vdiv-kpi is-accent');
      k1.appendChild(el('div', 'vdiv-kpi-label', '월세 안정도 점수'));
      k1.appendChild(el('div', 'vdiv-kpi-num', cal.stabilityScore + '점 / 100'));
      k1.appendChild(el('div', 'vdiv-kpi-sub', cal.stabilityScore >= 85 ? '매월 고른 월세형' : (cal.stabilityScore >= 60 ? '분기 보너스형' : '특정월 편중 주의')));
      kpis.appendChild(k1);

      var k2 = el('div', 'vdiv-kpi');
      k2.appendChild(el('div', 'vdiv-kpi-label', '최고 수령월 (' + cal.peakMonth + '월)'));
      k2.appendChild(el('div', 'vdiv-kpi-num', Math.round(cal.peakValMan).toLocaleString('ko-KR') + '만 원'));
      k2.appendChild(el('div', 'vdiv-kpi-sub', '월평균 대비 ' + (cal.avgMonthlyMan > 0 ? (cal.peakValMan / cal.avgMonthlyMan).toFixed(1) : '1.0') + '배'));
      kpis.appendChild(k2);

      var k3 = el('div', 'vdiv-kpi ' + (cal.emptyMonths > 0 ? 'is-warn' : 'is-safe'));
      k3.appendChild(el('div', 'vdiv-kpi-label', '배당 공백월 (0원 달)'));
      k3.appendChild(el('div', 'vdiv-kpi-num', cal.emptyMonths + '개월'));
      k3.appendChild(el('div', 'vdiv-kpi-sub', cal.emptyMonths === 0 ? '1년 12달 모두 수령' : '분기 분산 시 공백 해소'));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var chartBox = el('div', 'vdiv-chart-box');
      var ch = el('div', 'vdiv-chart-head');
      ch.appendChild(el('span', 'vdiv-chart-title', '1월~12월 세후 배당금 흐름 (단위: 만 원)'));
      ch.appendChild(el('span', 'vdiv-legend', '파란 점선 = 월평균 ' + Math.round(cal.avgMonthlyMan).toLocaleString('ko-KR') + '만 원'));
      chartBox.appendChild(ch);
      chartBox.appendChild(buildSvgCalendar(cal));
      right.appendChild(chartBox);

      var mGrid = el('div', 'vdiv-month-grid');
      cal.months.forEach(function (m) {
        var cls = 'vdiv-month-cell' + (m.amountMan < 0.5 ? ' is-empty' : (m.month === cal.peakMonth ? ' is-peak' : ''));
        var cell = el('div', cls);
        cell.appendChild(el('div', 'vdiv-month-name', m.month + '월'));
        cell.appendChild(el('div', 'vdiv-month-val', m.amountMan < 0.5 ? '0만' : (Math.round(m.amountMan).toLocaleString('ko-KR') + '만')));
        mGrid.appendChild(cell);
      });
      right.appendChild(mGrid);

      var tip = el('div', 'vdiv-alert ' + (cal.emptyMonths > 0 ? 'is-warn' : 'is-safe'));
      tip.textContent = cal.emptyMonths > 0
        ? '공백월 점검: 현재 구조는 ' + cal.emptyMonths + '개월 동안 배당이 비어 있습니다. 분기 3조합(1·2·3월 시작) 또는 월배당 혼합으로 바꾸면 12개월 내내 생활비 흐름을 일정하게 맞출 수 있습니다.'
        : '12개월 풀 커버 달성: 매달 현금흐름이 끊기지 않습니다. 3번 DRIP 탭에서 이 배당을 재투자했을 때 10~20년 뒤 월 배당금이 얼마나 커지는지 확인해 보세요.';
      right.appendChild(tip);

      grid.appendChild(right);
      return grid;
    }

    function renderDripTab() {
      var sim = calcDripSimulation({
        initialMan: state.dripInitialMan,
        monthlyAddMan: state.dripMonthlyAddMan,
        startYieldPct: state.dripStartYieldPct,
        divGrowthPct: state.dripDivGrowthPct,
        priceGrowthPct: state.dripPriceGrowthPct,
        years: state.dripYears,
        useTaxShield: state.dripUseTaxShield
      });

      var grid = el('div', 'vdiv-grid');

      // 좌측 DRIP 입력
      var left = el('section', 'vdiv-card');
      left.appendChild(el('h2', 'vdiv-card-title', '배당 재투자(DRIP) 복리 조건'));

      var yrChips = el('div', 'vdiv-chip-row');
      yrChips.style.marginTop = '10px';
      [5, 10, 15, 20].forEach(function (y) {
        var b = el('button', 'vdiv-chip' + (state.dripYears === y ? ' is-active' : ''), y + '년 투자');
        b.type = 'button';
        b.addEventListener('click', function () {
          state.dripYears = y;
          render();
        });
        yrChips.appendChild(b);
      });
      left.appendChild(yrChips);

      left.appendChild(createRangeField(
        '초기 투자 원금',
        fmtMan(state.dripInitialMan),
        0, 50000, 500, state.dripInitialMan, '0원', '5억 원',
        function (v) { state.dripInitialMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '매월 추가 적립금',
        '월 ' + state.dripMonthlyAddMan.toLocaleString('ko-KR') + '만 원',
        0, 500, 10, state.dripMonthlyAddMan, '0원', '500만 원',
        function (v) { state.dripMonthlyAddMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '시작 연 배당률',
        '연 ' + state.dripStartYieldPct.toFixed(1) + '%',
        1.5, 9.0, 0.1, state.dripStartYieldPct, '1.5%', '9.0%',
        function (v) { state.dripStartYieldPct = v; render(); }
      ));

      left.appendChild(createRangeField(
        '연 배당성장률 (배당금 인상)',
        '연 ' + state.dripDivGrowthPct.toFixed(1) + '%',
        0.0, 10.0, 0.5, state.dripDivGrowthPct, '0% (고정)', '10% (고성장)',
        function (v) { state.dripDivGrowthPct = v; render(); }
      ));

      left.appendChild(createRangeField(
        '연평균 자산가격 상승 가정',
        '연 ' + state.dripPriceGrowthPct.toFixed(1) + '%',
        0.0, 8.0, 0.5, state.dripPriceGrowthPct, '0%', '8%',
        function (v) { state.dripPriceGrowthPct = v; render(); }
      ));

      var taxRow = el('div', 'vdiv-chip-row');
      [
        { v: true, l: '절세 계좌(ISA·연금) 과세이연' },
        { v: false, l: '일반 계좌 (배당세 15.4%)' }
      ].forEach(function (opt) {
        var b = el('button', 'vdiv-chip' + (state.dripUseTaxShield === opt.v ? ' is-active' : ''), opt.l);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.dripUseTaxShield = opt.v;
          render();
        });
        taxRow.appendChild(b);
      });
      left.appendChild(taxRow);

      grid.appendChild(left);

      // 우측 DRIP 결과
      var right = el('section', 'vdiv-card');

      var conc = el('div', 'vdiv-conclusion');
      conc.appendChild(el('div', 'vdiv-conclusion-eyebrow', sim.years + '년 뒤 눈덩이 결론'));
      var cp = el('p', 'vdiv-conclusion-text');
      cp.appendChild(document.createTextNode(sim.years + '년간 배당을 전액 재투자하면 '));
      cp.appendChild(el('strong', '', '세후 월 ' + Math.round(sim.finalDripMonthlyMan).toLocaleString('ko-KR') + '만 원'));
      cp.appendChild(document.createTextNode('을 받게 됩니다. 배당을 쓰지 않고 재투자한 효과만으로 미재투자 대비 월 '));
      cp.appendChild(el('strong', '', '+' + Math.round(sim.monthlyDiffMan).toLocaleString('ko-KR') + '만 원'));
      cp.appendChild(document.createTextNode('이 더 늘어납니다.'));
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vdiv-kpi-grid');
      var k1 = el('div', 'vdiv-kpi is-accent');
      k1.appendChild(el('div', 'vdiv-kpi-label', sim.years + '년차 세후 월 배당 (DRIP)'));
      k1.appendChild(el('div', 'vdiv-kpi-num', '월 ' + Math.round(sim.finalDripMonthlyMan).toLocaleString('ko-KR') + '만 원'));
      k1.appendChild(el('div', 'vdiv-kpi-sub', '미재투자 월 ' + Math.round(sim.finalCashMonthlyMan).toLocaleString('ko-KR') + '만 원'));
      kpis.appendChild(k1);

      var k2 = el('div', 'vdiv-kpi is-safe');
      k2.appendChild(el('div', 'vdiv-kpi-label', '원금 대비 배당률 (YOC)'));
      k2.appendChild(el('div', 'vdiv-kpi-num', '연 ' + sim.finalYocPct + '%'));
      k2.appendChild(el('div', 'vdiv-kpi-sub', '시작 ' + state.dripStartYieldPct.toFixed(1) + '% → 복리 상승'));
      kpis.appendChild(k2);

      var k3 = el('div', 'vdiv-kpi');
      k3.appendChild(el('div', 'vdiv-kpi-label', sim.years + '년차 예상 자산 (DRIP)'));
      k3.appendChild(el('div', 'vdiv-kpi-num', fmtManShort(sim.finalDripAssetMan)));
      k3.appendChild(el('div', 'vdiv-kpi-sub', '총 납입원금 ' + fmtManShort(sim.finalInvestedMan)));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      if (sim.goldenCrossYear !== null) {
        var gc = el('div', 'vdiv-alert is-safe');
        gc.appendChild(el('div', 'vdiv-alert-title', '배당 골든크로스 달성: ' + sim.goldenCrossYear + '년차!'));
        gc.appendChild(el('div', '', sim.goldenCrossYear + '년차부터 세후 월 배당금이 매월 넣는 적립금(' + state.dripMonthlyAddMan.toLocaleString('ko-KR') + '만 원)을 추월해 자산이 스스로 눈덩이처럼 커지기 시작합니다.'));
        right.appendChild(gc);
      }

      var chartBox = el('div', 'vdiv-chart-box');
      var ch = el('div', 'vdiv-chart-head');
      ch.appendChild(el('span', 'vdiv-chart-title', '연차별 세후 월 배당금 성장 곡선'));
      var leg = el('span', 'vdiv-legend');
      var l1 = el('span', '');
      var d1 = el('span', 'vdiv-dot');
      d1.style.background = '#1b64da';
      l1.appendChild(d1);
      l1.appendChild(document.createTextNode('배당 재투자(DRIP)'));
      var l2 = el('span', '');
      var d2 = el('span', 'vdiv-dot');
      d2.style.background = '#94a3b8';
      l2.appendChild(d2);
      l2.appendChild(document.createTextNode('배당 현금 수령'));
      leg.appendChild(l1);
      leg.appendChild(l2);
      ch.appendChild(leg);
      chartBox.appendChild(ch);
      chartBox.appendChild(buildSvgDrip(sim));
      right.appendChild(chartBox);

      // 마일스톤 표 (3~5개 핵심 연차)
      var tWrap = el('div', 'vdiv-table-wrap');
      var tbl = el('table', 'vdiv-table');
      var thead = el('thead');
      var hr = el('tr');
      ['연차', '누적 원금', 'DRIP 자산', 'DRIP 월배당', 'YOC'].forEach(function (h) {
        hr.appendChild(el('th', '', h));
      });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      sim.timeline.forEach(function (pt, idx) {
        var isPick = idx === 0 || idx === sim.timeline.length - 1 || pt.year % 5 === 0;
        if (!isPick) return;
        var tr = el('tr', idx === sim.timeline.length - 1 ? 'is-highlight' : '');
        tr.appendChild(el('td', '', pt.year + '년차'));
        tr.appendChild(el('td', '', fmtManShort(pt.investedMan)));
        tr.appendChild(el('td', '', fmtManShort(pt.dripAssetMan)));
        tr.appendChild(el('td', '', '월 ' + Math.round(pt.dripMonthlyNetMan).toLocaleString('ko-KR') + '만'));
        tr.appendChild(el('td', '', pt.yocPct + '%'));
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      grid.appendChild(right);
      return grid;
    }

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountApp);
  } else {
    mountApp();
  }
})(typeof window !== 'undefined' ? window : globalThis);
