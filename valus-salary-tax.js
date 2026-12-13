/**
 * VALUS LAB: 2026 직장인 연봉 실수령액 · 4대보험 · 연말정산 환급 예측 & 금융소득종합과세(2천만) 진단기 (.vst-*)
 *
 * - 0원 · 100% 브라우저 로컬 연산 (개인정보 서버 전송 0바이트) · CSP 'self' · XSS 이스케이프 100%
 * - 2026 현행 소득세법 8단계 누진세율표 + 국민연금/건보/장기요양/고용보험 + 금융소득종합과세(2,000만 기준)
 */
(function (global) {
  "use strict";

  var SALARY_PRESETS = [
    { label: "연봉 3,600만", salary: 3600 },
    { label: "연봉 5,000만", salary: 5000 },
    { label: "연봉 7,500만", salary: 7500 },
    { label: "연봉 1억", salary: 10000 },
    { label: "연봉 1.5억", salary: 15000 }
  ];

  function escHtml(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatWon(won) {
    var n = Math.round(Number(won) || 0);
    return n.toLocaleString("ko-KR") + "원";
  }

  function formatMan(man) {
    var n = Math.round(Number(man) || 0);
    if (n === 0) return "0원";
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    var uk = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (uk > 0 && rem > 0) return sign + uk.toLocaleString("ko-KR") + "억 " + rem.toLocaleString("ko-KR") + "만";
    if (uk > 0) return sign + uk.toLocaleString("ko-KR") + "억";
    return sign + rem.toLocaleString("ko-KR") + "만";
  }

  /* 2026 종합소득세 8단계 누진세율 (원 단위) */
  function calcProgressiveIncomeTaxWon(taxBaseWon) {
    var b = Math.max(0, Number(taxBaseWon) || 0);
    var rate = 0.06;
    var ded = 0;
    if (b <= 14000000) { rate = 0.06; ded = 0; }
    else if (b <= 50000000) { rate = 0.15; ded = 1260000; }
    else if (b <= 88000000) { rate = 0.24; ded = 5760000; }
    else if (b <= 150000000) { rate = 0.35; ded = 15440000; }
    else if (b <= 300000000) { rate = 0.38; ded = 19940000; }
    else if (b <= 500000000) { rate = 0.40; ded = 25940000; }
    else if (b <= 1000000000) { rate = 0.42; ded = 35940000; }
    else { rate = 0.45; ded = 65940000; }
    return { tax: Math.max(0, Math.round(b * rate - ded)), marginalPct: Math.round(rate * 100) };
  }

  /* 근로소득공제 (원) */
  function calcEarnedIncomeDeductionWon(grossWon) {
    var g = Math.max(0, grossWon);
    var d = 0;
    if (g <= 5000000) d = g * 0.70;
    else if (g <= 15000000) d = 3500000 + (g - 5000000) * 0.40;
    else if (g <= 45000000) d = 7500000 + (g - 15000000) * 0.15;
    else if (g <= 100000000) d = 12000000 + (g - 45000000) * 0.05;
    else d = 14750000 + (g - 100000000) * 0.02;
    return Math.min(20000000, Math.round(d));
  }

  /* 2026 연봉 실수령액 & 연말정산 추가 절세 환급 계산 */
  function calcPayrollAndRefund(cfg) {
    var salaryMan = Math.max(1200, Number(cfg.salaryMan) || 5000);
    var nonTaxMonthlyMan = Math.max(0, Math.min(50, Number(cfg.nonTaxMonthlyMan) || 20));
    var dependents = Math.max(1, Math.min(7, Math.round(Number(cfg.dependents) || 1)));
    var cardSpendMan = Math.max(0, Number(cfg.cardSpendMan) || 0);
    var pensionMan = Math.max(0, Math.min(900, Number(cfg.pensionMan) || 0));
    var monthlyRentMan = Math.max(0, Number(cfg.monthlyRentMan) || 0);

    var grossAnnualWon = salaryMan * 10000;
    var taxableAnnualWon = Math.max(0, grossAnnualWon - nonTaxMonthlyMan * 12 * 10000);
    var monthlyGrossWon = Math.round(grossAnnualWon / 12);
    var monthlyTaxableWon = Math.round(taxableAnnualWon / 12);

    // 4대보험 (근로자 부담분, 2026 기준)
    var npsBase = Math.min(6170000, Math.max(390000, monthlyTaxableWon));
    var npsMonthly = Math.round(npsBase * 0.045);
    var healthMonthly = Math.round(monthlyTaxableWon * 0.03545);
    var ltcMonthly = Math.round(healthMonthly * 0.1295);
    var empMonthly = Math.round(monthlyTaxableWon * 0.009);
    var insMonthlyTotal = npsMonthly + healthMonthly + ltcMonthly + empMonthly;

    // 기본 연 근로소득세 (특별공제 전 원천징수 추정)
    var earnedDed = calcEarnedIncomeDeductionWon(taxableAnnualWon);
    var earnedIncome = Math.max(0, taxableAnnualWon - earnedDed);
    var personalDed = dependents * 1500000;
    var insAnnualDed = (npsMonthly + healthMonthly + ltcMonthly + empMonthly) * 12;
    var baseTaxBase = Math.max(0, earnedIncome - personalDed - insAnnualDed);
    var progBase = calcProgressiveIncomeTaxWon(baseTaxBase);
    // 근로소득세액공제 (간이 한도 반영)
    var earnedTaxCredit = progBase.tax <= 1300000 ? progBase.tax * 0.55 : 715000 + (progBase.tax - 1300000) * 0.30;
    var creditCap = taxableAnnualWon <= 33000000 ? 740000 : (taxableAnnualWon <= 70000000 ? 660000 : 500000);
    earnedTaxCredit = Math.min(creditCap, Math.round(earnedTaxCredit));
    var baseAnnualIncomeTax = Math.max(0, progBase.tax - earnedTaxCredit - 130000);
    var baseAnnualLocalTax = Math.round(baseAnnualIncomeTax * 0.1);
    var monthlyIncomeTax = Math.round(baseAnnualIncomeTax / 12);
    var monthlyLocalTax = Math.round(baseAnnualLocalTax / 12);

    var monthlyDeduction = insMonthlyTotal + monthlyIncomeTax + monthlyLocalTax;
    var monthlyNetWon = monthlyGrossWon - monthlyDeduction;

    // 연말정산 추가 절세 환급 추정 (신용카드 25% 초과분 15% 소득공제 + 연금/IRP 13.2~16.5% + 월세 세액공제)
    var cardThresholdWon = taxableAnnualWon * 0.25;
    var cardExcessWon = Math.max(0, cardSpendMan * 10000 - cardThresholdWon);
    var cardIncomeDed = Math.min(taxableAnnualWon <= 70000000 ? 3000000 : 2500000, Math.round(cardExcessWon * 0.15));
    var cardTaxSaveWon = Math.round(cardIncomeDed * (progBase.marginalPct / 100) * 1.1);

    var penRate = taxableAnnualWon <= 55000000 ? 0.165 : 0.132;
    var penTaxSaveWon = Math.round(pensionMan * 10000 * penRate);

    var rentTaxSaveWon = 0;
    if (monthlyRentMan > 0 && taxableAnnualWon <= 80000000) {
      var rentRate = taxableAnnualWon <= 55000000 ? 0.17 : 0.15;
      rentTaxSaveWon = Math.round(Math.min(10000000, monthlyRentMan * 12 * 10000) * rentRate * 1.1);
    }

    var maxRefundableWon = baseAnnualIncomeTax + baseAnnualLocalTax;
    var estRefundWon = Math.min(maxRefundableWon, cardTaxSaveWon + penTaxSaveWon + rentTaxSaveWon);

    return {
      monthlyGrossWon: monthlyGrossWon,
      monthlyNetWon: monthlyNetWon,
      annualNetMan: Math.round((monthlyNetWon * 12) / 10000),
      npsMonthly: npsMonthly,
      healthMonthly: healthMonthly,
      ltcMonthly: ltcMonthly,
      empMonthly: empMonthly,
      insMonthlyTotal: insMonthlyTotal,
      monthlyIncomeTax: monthlyIncomeTax,
      monthlyLocalTax: monthlyLocalTax,
      monthlyDeduction: monthlyDeduction,
      effectiveDedPct: Math.round((monthlyDeduction / Math.max(1, monthlyGrossWon)) * 1000) / 10,
      marginalPct: progBase.marginalPct,
      baseTaxBaseWon: baseTaxBase,
      cardTaxSaveWon: cardTaxSaveWon,
      penTaxSaveWon: penTaxSaveWon,
      rentTaxSaveWon: rentTaxSaveWon,
      estRefundWon: estRefundWon
    };
  }

  /* 금융소득종합과세(연 2,000만 원 초과) & 직장인 보수외 건보료 경보 진단 */
  function evaluateFinancialTax(salaryMan, taxableFinMan, shieldFinMan) {
    var payroll = calcPayrollAndRefund({ salaryMan: salaryMan, nonTaxMonthlyMan: 20, dependents: 1, cardSpendMan: 0, pensionMan: 0, monthlyRentMan: 0 });
    var finWon = Math.max(0, Number(taxableFinMan) || 0) * 10000;
    var shieldWon = Math.max(0, Number(shieldFinMan) || 0) * 10000;
    var threshold = 20000000;
    var isOver = finWon > threshold;
    var overWon = Math.max(0, finWon - threshold);
    var remainBufferMan = Math.max(0, Math.round((threshold - finWon) / 10000));

    // 기존 분리과세 15.4% (지방세 포함)
    var withheldWon = Math.round(finWon * 0.154);

    // 초과분은 근로 과세표준에 합산되어 누진세율 적용 (비교과세: 14% 원천징수 vs 종합과세 중 큰 값)
    var extraIncomeTaxWon = 0;
    var combinedMarginalPct = payroll.marginalPct;
    if (isOver) {
      var baseOnly = calcProgressiveIncomeTaxWon(payroll.baseTaxBaseWon);
      var withOver = calcProgressiveIncomeTaxWon(payroll.baseTaxBaseWon + overWon);
      combinedMarginalPct = withOver.marginalPct;
      var diffNational = Math.max(0, withOver.tax - baseOnly.tax);
      var alreadyNational = Math.round(overWon * 0.14);
      extraIncomeTaxWon = Math.max(0, Math.round((diffNational - alreadyNational) * 1.1));
    }

    // 직장가입자 보수외소득 월액보험료: 연간 보수외소득 2,000만 초과분에 약 7.09% + 장기요양(12.95%) ≈ 8.01%
    var extraHealthWon = isOver ? Math.round(overWon * 0.0709 * 1.1295) : 0;

    // 절세 계좌(ISA·연금)로 옮겼을 때 피한 추정 세금
    var shieldSavedWon = Math.round(shieldWon * 0.154);

    return {
      isOver: isOver,
      overMan: Math.round(overWon / 10000),
      remainBufferMan: remainBufferMan,
      withheldMan: Math.round(withheldWon / 10000),
      extraTaxMan: Math.round(extraIncomeTaxWon / 10000),
      extraHealthMan: Math.round(extraHealthWon / 10000),
      totalExtraBurdenMan: Math.round((extraIncomeTaxWon + extraHealthWon) / 10000),
      combinedMarginalPct: combinedMarginalPct,
      shieldSavedMan: Math.round(shieldSavedWon / 10000)
    };
  }

  function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return;

    var state = {
      tab: "salary",
      salaryMan: 6000,
      nonTaxMonthlyMan: 20,
      dependents: 1,
      cardSpendMan: 2200,
      pensionMan: 600,
      monthlyRentMan: 0,
      // Tab 2: 금융소득종합과세
      taxableFinMan: 1400,
      shieldFinMan: 400
    };

    function render() {
      var body = state.tab === "salary" ? renderSalaryTab() : renderFinTaxTab();

      root.innerHTML =
        '<div class="vst-root">' +
          '<section class="vst-hero">' +
            '<span class="vst-kicker">2026 현행 4대보험·소득세법 반영 · 0원 브라우저 로컬 연산 · PII 0%</span>' +
            '<h1>내 연봉 실수령액 · 연말정산 환급 · 금융소득 2천만 경보</h1>' +
            '<p class="vst-hero-sub">매달 통장에 찍히는 진짜 실수령액과 연봉 1,000만 원 올랐을 때 체감 월급, 연말정산 환급액, 배당·이자 2,000만 원 종합과세 추가 세금까지 1초 만에 판정합니다.</p>' +
            '<div class="vst-tabs" role="tablist">' +
              '<button type="button" role="tab" aria-selected="' + (state.tab === "salary") + '" class="vst-tab ' + (state.tab === "salary" ? "is-active" : "") + '" data-tab="salary">2026 연봉 실수령액 &amp; 연말정산</button>' +
              '<button type="button" role="tab" aria-selected="' + (state.tab === "fintax") + '" class="vst-tab ' + (state.tab === "fintax" ? "is-active" : "") + '" data-tab="fintax">배당·이자 금융소득 2,000만 진단</button>' +
            '</div>' +
          '</section>' +
          body +
          '<div class="vst-disclaimer">' +
            '※ 본 계산기는 2026년 현행 4대보험 요율(국민연금 4.5%·건보 3.545%·장기요양 12.95%·고용 0.9%) 및 소득세법 8단계 누진세율표 기준 참고 시뮬레이션입니다(서버 전송 0바이트 · 세무 대리 아님). 실제 급여·연말정산·종합소득세 신고 시 회사 원천징수 영수증과 국세청 홈택스를 확인하세요.' +
          '</div>' +
        '</div>';

      bindEvents();
    }

    function renderSalaryTab() {
      var p = calcPayrollAndRefund(state);
      var pPlus = calcPayrollAndRefund(Object.assign({}, state, { salaryMan: state.salaryMan + 1000 }));
      var raiseMonthlyNetWon = pPlus.monthlyNetWon - p.monthlyNetWon;

      var netPct = Math.round((p.monthlyNetWon / Math.max(1, p.monthlyGrossWon)) * 100);
      var insPct = Math.round((p.insMonthlyTotal / Math.max(1, p.monthlyGrossWon)) * 100);
      var taxPct = Math.max(0, 100 - netPct - insPct);

      return (
        '<div class="vst-layout">' +
          '<aside class="vst-card">' +
            '<h2 class="vst-card-title"><span>1. 연봉 · 연말정산 입력</span><span class="vst-badge vst-badge-indigo">한계세율 ' + p.marginalPct + '%</span></h2>' +
            '<div class="vst-presets">' +
              SALARY_PRESETS.map(function (pr) {
                var act = state.salaryMan === pr.salary ? " is-active" : "";
                return '<button type="button" class="vst-chip' + act + '" data-sal="' + pr.salary + '">' + escHtml(pr.label) + '</button>';
              }).join("") +
            '</div>' +
            '<div class="vst-grid-2">' +
              '<div><label class="vst-label" for="vstSalary"><span>세전 연봉(만원)</span><span class="vst-val">' + escHtml(formatMan(state.salaryMan)) + '</span></label><input id="vstSalary" class="vst-input" type="number" step="100" value="' + state.salaryMan + '" /></div>' +
              '<div><label class="vst-label" for="vstNonTax"><span>비과세 식대(월만)</span><span class="vst-val">' + state.nonTaxMonthlyMan + '만</span></label><input id="vstNonTax" class="vst-input" type="number" step="5" min="0" max="50" value="' + state.nonTaxMonthlyMan + '" /></div>' +
            '</div>' +
            '<div class="vst-grid-2">' +
              '<div><label class="vst-label" for="vstDep"><span>부양가족(본인포함)</span><span class="vst-val">' + state.dependents + '명</span></label><input id="vstDep" class="vst-input" type="number" min="1" max="7" value="' + state.dependents + '" /></div>' +
              '<div><label class="vst-label" for="vstCard"><span>연 카드사용(만원)</span><span class="vst-val">' + escHtml(formatMan(state.cardSpendMan)) + '</span></label><input id="vstCard" class="vst-input" type="number" step="100" min="0" value="' + state.cardSpendMan + '" /></div>' +
            '</div>' +
            '<div class="vst-grid-2">' +
              '<div><label class="vst-label" for="vstPen"><span>연금·IRP 납입(만)</span><span class="vst-val">' + state.pensionMan + '만</span></label><input id="vstPen" class="vst-input" type="number" step="50" min="0" max="900" value="' + state.pensionMan + '" /></div>' +
              '<div><label class="vst-label" for="vstRent"><span>월세(만원/월)</span><span class="vst-val">' + state.monthlyRentMan + '만</span></label><input id="vstRent" class="vst-input" type="number" step="5" min="0" max="300" value="' + state.monthlyRentMan + '" /></div>' +
            '</div>' +
          '</aside>' +
          '<section style="min-width:0;">' +
            '<div class="vst-verdict">' +
              '<span class="vst-badge vst-badge-indigo">월 실수령액 1초 계산 (실효 공제율 ' + p.effectiveDedPct + '%)</span>' +
              '<div class="vst-verdict-main">매달 통장에 ' + escHtml(formatWon(p.monthlyNetWon)) + ' 들어와요</div>' +
              '<p class="vst-verdict-sub">연봉이 지금보다 <strong>1,000만 원</strong> 올라도 세금·4대보험을 빼면 실제 월 실수령액은 <strong>+' + escHtml(formatWon(raiseMonthlyNetWon)) + '</strong> 늘어납니다. 입력하신 카드·연금·월세 기준 연말정산 예상 환급액은 <strong>약 ' + escHtml(formatWon(p.estRefundWon)) + '</strong>입니다.</p>' +
            '</div>' +
            '<div class="vst-kpi-grid">' +
              '<div class="vst-kpi is-best">' +
                '<div class="vst-kpi-label">연간 총 실수령액</div>' +
                '<div class="vst-kpi-num" style="color:#4338ca;">' + escHtml(formatMan(p.annualNetMan)) + '</div>' +
                '<div class="vst-kpi-note">세전 ' + escHtml(formatMan(state.salaryMan)) + ' 기준</div>' +
              '</div>' +
              '<div class="vst-kpi">' +
                '<div class="vst-kpi-label">월 공제액 (4대보험+세금)</div>' +
                '<div class="vst-kpi-num" style="color:#dc2626;">-' + escHtml(formatWon(p.monthlyDeduction)) + '</div>' +
                '<div class="vst-kpi-note">보험 ' + escHtml(formatWon(p.insMonthlyTotal)) + '</div>' +
              '</div>' +
              '<div class="vst-kpi">' +
                '<div class="vst-kpi-label">예상 연말정산 환급</div>' +
                '<div class="vst-kpi-num" style="color:#15803d;">+' + escHtml(formatWon(p.estRefundWon)) + '</div>' +
                '<div class="vst-kpi-note">연금 ' + escHtml(formatWon(p.penTaxSaveWon)) + ' 포함</div>' +
              '</div>' +
            '</div>' +
            '<div class="vst-card" style="margin-bottom:16px;">' +
              '<h3 class="vst-card-title"><span>내 월급 구성 비율</span></h3>' +
              '<div class="vst-bar-stack">' +
                '<div style="width:' + netPct + '%;background:#4f46e5;"></div>' +
                '<div style="width:' + insPct + '%;background:#f59e0b;"></div>' +
                '<div style="width:' + taxPct + '%;background:#ef4444;"></div>' +
              '</div>' +
              '<div class="vst-legend">' +
                '<span><i class="vst-dot" style="background:#4f46e5;"></i>실수령 ' + netPct + '%</span>' +
                '<span><i class="vst-dot" style="background:#f59e0b;"></i>4대보험 ' + insPct + '%</span>' +
                '<span><i class="vst-dot" style="background:#ef4444;"></i>소득세·지방세 ' + taxPct + '%</span>' +
              '</div>' +
            '</div>' +
            '<div class="vst-card">' +
              '<h3 class="vst-card-title"><span>월 급여명세서 상세 공제 내역</span></h3>' +
              '<div class="vst-table-wrap">' +
                '<table class="vst-table">' +
                  '<tbody>' +
                    '<tr><td>월 세전 급여 (연봉 ÷ 12)</td><td class="num">' + escHtml(formatWon(p.monthlyGrossWon)) + '</td></tr>' +
                    '<tr><td>(-) 국민연금 (4.5%, 월 상한 617만)</td><td class="num">-' + escHtml(formatWon(p.npsMonthly)) + '</td></tr>' +
                    '<tr><td>(-) 건강보험 (3.545%) + 장기요양 (12.95%)</td><td class="num">-' + escHtml(formatWon(p.healthMonthly + p.ltcMonthly)) + '</td></tr>' +
                    '<tr><td>(-) 고용보험 (0.9%)</td><td class="num">-' + escHtml(formatWon(p.empMonthly)) + '</td></tr>' +
                    '<tr><td>(-) 근로소득세 + 지방소득세 (10%)</td><td class="num">-' + escHtml(formatWon(p.monthlyIncomeTax + p.monthlyLocalTax)) + '</td></tr>' +
                    '<tr class="is-total"><td>월 예상 실수령액</td><td class="num" style="color:#4338ca;">' + escHtml(formatWon(p.monthlyNetWon)) + '</td></tr>' +
                  '</tbody>' +
                '</table>' +
              '</div>' +
              '<div class="vst-footer-links">' +
                '<a class="vst-link-pill" href="./tax-shield-sim.html">연금·IRP·ISA 10년 절세 복리 →</a>' +
                '<a class="vst-link-pill" href="./money-checkup.html">내 월급 30초 종합 건강검진 →</a>' +
                '<a class="vst-link-pill" href="./budget-finder.html">이 연봉으로 살 수 있는 전국 집 →</a>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>'
      );
    }

    function renderFinTaxTab() {
      var ft = evaluateFinancialTax(state.salaryMan, state.taxableFinMan, state.shieldFinMan);

      return (
        '<div class="vst-layout">' +
          '<aside class="vst-card">' +
            '<h2 class="vst-card-title"><span>1. 배당·이자 금융소득 입력</span><span class="vst-badge vst-badge-amber">기준 2,000만</span></h2>' +
            '<div class="vst-field">' +
              '<label class="vst-label" for="vstSalary"><span>연간 근로소득(세전, 만)</span><span class="vst-val">' + escHtml(formatMan(state.salaryMan)) + '</span></label>' +
              '<input id="vstSalary" class="vst-input" type="number" step="100" value="' + state.salaryMan + '" />' +
            '</div>' +
            '<div class="vst-field">' +
              '<label class="vst-label" for="vstTaxableFin"><span>일반 계좌 연 이자·배당(만원)</span><span class="vst-val">' + escHtml(formatMan(state.taxableFinMan)) + '</span></label>' +
              '<input id="vstTaxableFin" class="vst-input" type="number" step="100" min="0" value="' + state.taxableFinMan + '" />' +
            '</div>' +
            '<div class="vst-field">' +
              '<label class="vst-label" for="vstShieldFin"><span>ISA·연금 절세 계좌 배당(만)</span><span class="vst-val">' + escHtml(formatMan(state.shieldFinMan)) + '</span></label>' +
              '<input id="vstShieldFin" class="vst-input" type="number" step="100" min="0" value="' + state.shieldFinMan + '" />' +
            '</div>' +
          '</aside>' +
          '<section style="min-width:0;">' +
            '<div class="vst-verdict ' + (ft.isOver ? "is-warn" : "is-good") + '">' +
              '<span class="vst-badge ' + (ft.isOver ? "vst-badge-red" : "vst-badge-green") + '">' + (ft.isOver ? "금융소득종합과세 초과 경보!" : "분리과세(15.4%) 안전 구간") + '</span>' +
              '<div class="vst-verdict-main">' +
                (ft.isOver
                  ? "2,000만 초과분 " + formatMan(ft.overMan) + " 합산 → 추가 세금·건보료 약 " + formatMan(ft.totalExtraBurdenMan)
                  : "2,000만 원까지 여유 한도 " + formatMan(ft.remainBufferMan) + " 남았어요") +
              '</div>' +
              '<p class="vst-verdict-sub">' +
                (ft.isOver
                  ? "근로소득과 합산되어 최고 누진세율 <strong>" + ft.combinedMarginalPct + "%</strong> 구간이 적용되며, 초과분에 대해 5월 종합소득세 추가 납부(약 " + formatMan(ft.extraTaxMan) + ")와 직장가입자 보수외 건보료(약 " + formatMan(ft.extraHealthMan) + ")가 함께 발생할 수 있습니다."
                  : "일반 계좌 이자·배당이 연 2,000만 원 이하라 15.4% 원천징수로 세금이 깔끔하게 끝납니다. 배당 자산을 늘릴 땐 ISA·연금저축·IRP에 먼저 담아 2,000만 원 벽을 피하세요.") +
              '</p>' +
            '</div>' +
            '<div class="vst-kpi-grid">' +
              '<div class="vst-kpi">' +
                '<div class="vst-kpi-label">기본 원천징수 (15.4%)</div>' +
                '<div class="vst-kpi-num">' + escHtml(formatMan(ft.withheldMan)) + '</div>' +
                '<div class="vst-kpi-note">일반 계좌 배당·이자 기준</div>' +
              '</div>' +
              '<div class="vst-kpi">' +
                '<div class="vst-kpi-label">5월 추가 종소세 + 건보료</div>' +
                '<div class="vst-kpi-num" style="color:' + (ft.isOver ? "#dc2626" : "#15803d") + ';">' + escHtml(formatMan(ft.totalExtraBurdenMan)) + '</div>' +
                '<div class="vst-kpi-note">세금 ' + escHtml(formatMan(ft.extraTaxMan)) + ' + 건보 ' + escHtml(formatMan(ft.extraHealthMan)) + '</div>' +
              '</div>' +
              '<div class="vst-kpi is-best">' +
                '<div class="vst-kpi-label">절세 계좌 분리 방어액</div>' +
                '<div class="vst-kpi-num" style="color:#4338ca;">' + escHtml(formatMan(ft.shieldSavedMan)) + '</div>' +
                '<div class="vst-kpi-note">ISA·연금은 2천만 합산 제외!</div>' +
              '</div>' +
            '</div>' +
            '<div class="vst-card">' +
              '<h3 class="vst-card-title"><span>금융소득 2,000만 원 벽을 피하는 합법 절세 3원칙</span></h3>' +
              '<div class="vst-table-wrap">' +
                '<table class="vst-table">' +
                  '<tbody>' +
                    '<tr><td><strong>1. 중개형 ISA 활용</strong></td><td>비과세 한도 초과분도 9.9% 분리과세로 끝나 2,000만 원 합산에 안 잡힙니다.</td></tr>' +
                    '<tr><td><strong>2. 연금저축 · IRP 활용</strong></td><td>운용 중 배당·이자에 과세이연되며 55세 이후 연금 수령 시 합산 제외됩니다.</td></tr>' +
                    '<tr><td><strong>3. 증여·분산 설계</strong></td><td>배우자(10년 6억 공제) 계좌 분산 시 인별 2,000만 원 기준이 각각 적용됩니다.</td></tr>' +
                  '</tbody>' +
                '</table>' +
              '</div>' +
              '<div class="vst-footer-links">' +
                '<a class="vst-link-pill" href="./tax-shield-sim.html">ISA·연금저축·IRP 10년 절세 계산 →</a>' +
                '<a class="vst-link-pill" href="./retire-cashflow.html">100세 은퇴 월 현금흐름 →</a>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>'
      );
    }

    function bindEvents() {
      Array.prototype.forEach.call(root.querySelectorAll(".vst-tab"), function (btn) {
        btn.addEventListener("click", function () {
          state.tab = btn.getAttribute("data-tab");
          render();
        });
      });

      Array.prototype.forEach.call(root.querySelectorAll("[data-sal]"), function (chip) {
        chip.addEventListener("click", function () {
          state.salaryMan = Number(chip.getAttribute("data-sal"));
          render();
        });
      });

      var fields = [
        ["#vstSalary", "salaryMan"],
        ["#vstNonTax", "nonTaxMonthlyMan"],
        ["#vstDep", "dependents"],
        ["#vstCard", "cardSpendMan"],
        ["#vstPen", "pensionMan"],
        ["#vstRent", "monthlyRentMan"],
        ["#vstTaxableFin", "taxableFinMan"],
        ["#vstShieldFin", "shieldFinMan"]
      ];
      fields.forEach(function (pair) {
        var el = root.querySelector(pair[0]);
        if (!el) return;
        el.addEventListener("change", function () {
          var v = Number(el.value);
          if (!isNaN(v) && v >= 0) {
            state[pair[1]] = v;
            render();
          }
        });
      });
    }

    render();
  }

  global.ValusSalaryTax = {
    mount: mount,
    calcPayrollAndRefund: calcPayrollAndRefund,
    evaluateFinancialTax: evaluateFinancialTax
  };

  document.addEventListener("DOMContentLoaded", function () {
    var el = document.getElementById("valusSalaryTaxApp");
    if (el) mount(el);
  });
})(window);
