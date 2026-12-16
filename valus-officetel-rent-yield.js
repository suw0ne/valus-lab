/**
 * VALUS LAB — 2026 상가·오피스텔·꼬마빌딩 수익률 · 대출 레버리지 · RTI · 공실 스트레스 1초 계산기
 * 100% 브라우저 로컬 연산 (외부 API 0원 · 개인정보 서버 미전송)
 */
(function (root) {
  "use strict";

  var PRESETS = [
    {
      id: "seoul_officetel_250",
      label: "역세권 오피스텔 2.5억",
      sub: "보증 2천/월 115 · LTV 60%",
      assetType: "officetel",
      bizType: "exempt",
      priceMan: 25000,
      depositMan: 2000,
      monthlyRentMan: 115,
      ltvPct: 60,
      loanRatePct: 4.5,
      monthlyExpenseMan: 8,
      vacancyMonths: 0,
      buildingRatioPct: 55
    },
    {
      id: "newtown_shop_600",
      label: "1층 구분상가 6억",
      sub: "보증 5천/월 280 · 부가세 환급",
      assetType: "shop",
      bizType: "general_vat",
      priceMan: 60000,
      depositMan: 5000,
      monthlyRentMan: 280,
      ltvPct: 60,
      loanRatePct: 4.7,
      monthlyExpenseMan: 18,
      vacancyMonths: 1,
      buildingRatioPct: 50
    },
    {
      id: "small_building_20eok",
      label: "서울 꼬마빌딩 20억",
      sub: "보증 2억/월 780 · LTV 65%",
      assetType: "building",
      bizType: "general_vat",
      priceMan: 200000,
      depositMan: 20000,
      monthlyRentMan: 780,
      ltvPct: 65,
      loanRatePct: 4.6,
      monthlyExpenseMan: 55,
      vacancyMonths: 1,
      buildingRatioPct: 35
    },
    {
      id: "reverse_lev_trap",
      label: "고분양가 역레버리지 함정",
      sub: "분양 7억 · 월 200 · 금리 5.2%",
      assetType: "shop",
      bizType: "general_vat",
      priceMan: 70000,
      depositMan: 3000,
      monthlyRentMan: 200,
      ltvPct: 70,
      loanRatePct: 5.2,
      monthlyExpenseMan: 25,
      vacancyMonths: 2,
      buildingRatioPct: 50
    }
  ];

  function clamp(v, min, max) {
    var n = Number(v);
    if (!isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  /**
   * 상가·오피스텔·꼬마빌딩 핵심 수익률·레버리지·RTI·공실 스트레스 계산 엔진
   */
  function calculateRentYield(input) {
    var assetType = input.assetType || "officetel";
    var bizType = input.bizType === "general_vat" ? "general_vat" : "exempt";
    var priceMan = clamp(input.priceMan, 5000, 1000000);
    var depositMan = clamp(input.depositMan, 0, Math.round(priceMan * 0.7));
    var monthlyRentMan = clamp(input.monthlyRentMan, 10, 10000);
    var ltvPct = clamp(input.ltvPct, 0, 80);
    var loanRatePct = clamp(input.loanRatePct, 1.5, 10.0);
    var monthlyExpenseMan = clamp(input.monthlyExpenseMan, 0, 1000);
    var vacancyMonths = clamp(input.vacancyMonths, 0, 6);
    var buildingRatioPct = clamp(input.buildingRatioPct, 10, 80);

    // 1. 취득세(4.6%) + 등기·수수료(0.6% 간이) + 일반임대 부가세 환급
    var acqTaxMan = Math.round(priceMan * 0.046);
    var miscFeeMan = Math.round(priceMan * 0.006);
    var vatRefundMan =
      bizType === "general_vat"
        ? Math.round(priceMan * (buildingRatioPct / 100) * 0.1)
        : 0;

    // 2. 대출 원금 & 이자
    var loanMan = Math.round(priceMan * (ltvPct / 100));
    var annualInterestMan = Math.round(loanMan * (loanRatePct / 100));
    var monthlyInterestMan = round1(annualInterestMan / 12);

    // 3. 실투자금 (매매가 + 취득세 + 부대비용 - 보증금 - 대출금 - 부가세 환급)
    var totalBuyCostMan = priceMan + acqTaxMan + miscFeeMan - vatRefundMan;
    var realEquityMan = Math.max(100, totalBuyCostMan - depositMan - loanMan);

    // 4. 연 임대수익 & 순현금흐름
    var fullAnnualRentMan = monthlyRentMan * 12;
    var effAnnualRentMan = Math.round(monthlyRentMan * (12 - vacancyMonths));
    var annualExpenseMan = Math.round(monthlyExpenseMan * 12);
    var noiMan = effAnnualRentMan - annualExpenseMan;
    var netAnnualCashflowMan = noiMan - annualInterestMan;
    var netMonthlyCashflowMan = round1(netAnnualCashflowMan / 12);

    // 5. 3대 핵심 수익률
    var baseNoLoanDenom = Math.max(100, priceMan - depositMan);
    var grossYieldPct = round2((fullAnnualRentMan / baseNoLoanDenom) * 100);
    var netCapRatePct = round2((noiMan / Math.max(100, totalBuyCostMan - depositMan)) * 100);
    var leveredRoePct = round2((netAnnualCashflowMan / realEquityMan) * 100);

    // 6. 레버리지 스프레드 & 방향 판정 (실질 Cap Rate - 대출금리)
    var leverageSpreadPct = round2(netCapRatePct - loanRatePct);
    var isPositiveLeverage = ltvPct === 0 || leverageSpreadPct >= 0;

    // 7. 은행 상업용 대출 RTI (임대업이자상환비율)
    // 비주택·상가 1.50배 이상 / 주택임대(주거용 오피스텔) 1.25배 이상
    var rtiMinReq = assetType === "officetel" ? 1.25 : 1.5;
    var rtiRatio =
      annualInterestMan > 0 ? round2(fullAnnualRentMan / annualInterestMan) : 9.99;
    var rtiPass = rtiRatio >= rtiMinReq;

    // 8. 손익분기 공실 한계(최대 버틸 수 있는 월 공실 수)
    var maxVacancyMonths =
      monthlyRentMan > 0
        ? round1(
            Math.max(
              0,
              (fullAnnualRentMan - annualExpenseMan - annualInterestMan) / monthlyRentMan
            )
          )
        : 0;

    // 9. 공실·금리 4단계 스트레스 테스트
    var scenarios = [
      { label: "만실 (공실 0개월)", vac: 0, rateDelta: 0 },
      { label: "공실 2개월 발생", vac: 2, rateDelta: 0 },
      { label: "공실 4개월 장기화", vac: 4, rateDelta: 0 },
      { label: "공실 2개월 + 금리 +1%p", vac: 2, rateDelta: 1.0 }
    ].map(function (sc) {
      var rent = Math.round(monthlyRentMan * (12 - sc.vac));
      var intAnn = Math.round(loanMan * ((loanRatePct + sc.rateDelta) / 100));
      var cfAnn = rent - annualExpenseMan - intAnn;
      var cfMon = round1(cfAnn / 12);
      var roe = round2((cfAnn / realEquityMan) * 100);
      return {
        label: sc.label,
        annualCashflowMan: cfAnn,
        monthlyCashflowMan: cfMon,
        roePct: roe,
        isDeficit: cfAnn < 0
      };
    });

    // 10. 종합 신호등 등급
    var grade = "A";
    var gradeLabel = "우량 현금흐름";
    var gradeTone = "good";
    if (netAnnualCashflowMan < 0 || !isPositiveLeverage) {
      grade = netAnnualCashflowMan < 0 ? "D" : "C";
      gradeLabel =
        netAnnualCashflowMan < 0 ? "월 적자·역레버리지 위험" : "역레버리지 주의 (금리 > 수익률)";
      gradeTone = netAnnualCashflowMan < 0 ? "danger" : "warn";
    } else if (leveredRoePct >= 7.0 && rtiPass) {
      grade = "S";
      gradeLabel = "정(+)레버리지 · RTI 통과";
      gradeTone = "good";
    } else if (!rtiPass) {
      grade = "B";
      gradeLabel = "수익 양호 · RTI 한도 주의";
      gradeTone = "warn";
    }

    return {
      assetType: assetType,
      bizType: bizType,
      priceMan: priceMan,
      depositMan: depositMan,
      monthlyRentMan: monthlyRentMan,
      ltvPct: ltvPct,
      loanRatePct: loanRatePct,
      monthlyExpenseMan: monthlyExpenseMan,
      vacancyMonths: vacancyMonths,
      buildingRatioPct: buildingRatioPct,
      acqTaxMan: acqTaxMan,
      miscFeeMan: miscFeeMan,
      vatRefundMan: vatRefundMan,
      loanMan: loanMan,
      annualInterestMan: annualInterestMan,
      monthlyInterestMan: monthlyInterestMan,
      realEquityMan: realEquityMan,
      fullAnnualRentMan: fullAnnualRentMan,
      effAnnualRentMan: effAnnualRentMan,
      annualExpenseMan: annualExpenseMan,
      noiMan: noiMan,
      netAnnualCashflowMan: netAnnualCashflowMan,
      netMonthlyCashflowMan: netMonthlyCashflowMan,
      grossYieldPct: grossYieldPct,
      netCapRatePct: netCapRatePct,
      leveredRoePct: leveredRoePct,
      leverageSpreadPct: leverageSpreadPct,
      isPositiveLeverage: isPositiveLeverage,
      rtiRatio: rtiRatio,
      rtiMinReq: rtiMinReq,
      rtiPass: rtiPass,
      maxVacancyMonths: maxVacancyMonths,
      scenarios: scenarios,
      grade: grade,
      gradeLabel: gradeLabel,
      gradeTone: gradeTone
    };
  }

  function formatMan(man) {
    var n = Math.round(Number(man) || 0);
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    var eok = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (eok > 0 && rem > 0) {
      return sign + eok + "억 " + rem.toLocaleString("ko-KR") + "만 원";
    }
    if (eok > 0) {
      return sign + eok + "억 원";
    }
    return sign + rem.toLocaleString("ko-KR") + "만 원";
  }

  var api = {
    PRESETS: PRESETS,
    calculateRentYield: calculateRentYield,
    formatMan: formatMan
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ValusOfficetelRentYieldEngine = api;
  }

  if (typeof document === "undefined") return;

  function mount() {
    var container = document.getElementById("valusRentYieldRoot");
    if (!container) return;

    var state = Object.assign({}, PRESETS[0]);
    var activePresetId = PRESETS[0].id;

    function buildShareText(res) {
      var kindMap = { officetel: "오피스텔", shop: "상가", building: "꼬마빌딩" };
      var kind = kindMap[res.assetType] || "수익형 부동산";
      return [
        "[" + kind + " 수익률·레버리지 1초 진단]",
        "1) 매매가 " + formatMan(res.priceMan) + " · 보증 " + formatMan(res.depositMan) + " / 월 " + res.monthlyRentMan + "만",
        "2) 실투자금 " + formatMan(res.realEquityMan) + " (LTV " + res.ltvPct + "% · 금리 " + res.loanRatePct.toFixed(1) + "%)",
        "3) 표면 " + res.grossYieldPct + "% → 실질 Cap " + res.netCapRatePct + "% → 레버리지 ROE " + res.leveredRoePct + "%",
        "4) 세전 월 순수익 " + (res.netMonthlyCashflowMan >= 0 ? "+" : "") + res.netMonthlyCashflowMan + "만 · RTI " + res.rtiRatio + "배 (" + (res.rtiPass ? "통과" : "기준 미달") + ")"
      ].join("\n");
    }

    function render() {
      var res = calculateRentYield(state);
      var presetHtml = PRESETS.map(function (p) {
        var act = p.id === activePresetId ? " is-active" : "";
        return (
          '<button type="button" class="vory-preset-btn' + act + '" data-preset="' + p.id + '">' +
            '<span class="vory-preset-title">' + p.label + "</span>" +
            '<span class="vory-preset-sub">' + p.sub + "</span>" +
          "</button>"
        );
      }).join("");

      var scenRows = res.scenarios
        .map(function (sc) {
          var cls = sc.isDeficit ? "vory-neg" : "vory-pos";
          var status = sc.isDeficit ? "월 적자 전환" : "흑자 유지";
          return (
            "<tr>" +
              "<td><strong>" + sc.label + "</strong></td>" +
              '<td class="' + cls + '">' + (sc.monthlyCashflowMan >= 0 ? "+" : "") + sc.monthlyCashflowMan + "만 원</td>" +
              '<td class="' + cls + '">' + (sc.annualCashflowMan >= 0 ? "+" : "") + formatMan(sc.annualCashflowMan) + "</td>" +
              '<td class="' + cls + '"><strong>' + sc.roePct + "%</strong></td>" +
              '<td><span class="vory-mini-pill ' + (sc.isDeficit ? "is-bad" : "is-good") + '">' + status + "</span></td>" +
            "</tr>"
          );
        })
        .join("");

      container.innerHTML =
        '<section class="vory-hero">' +
          '<div class="vory-hero-top">' +
            '<span class="vory-badge">2026 상가·오피스텔 수익률</span>' +
            '<span class="vory-grade is-' + res.gradeTone + '">' + res.grade + "등급 · " + res.gradeLabel + "</span>" +
          "</div>" +
          '<h1 class="vory-title">상가·오피스텔·꼬마빌딩,<br />대출 이자·취득세·공실 빼면 진짜 수익률은?</h1>' +
          '<p class="vory-subtitle">매매가·월세·대출 금리만 넣으면 취득세 4.6%·부가세 환급·정(+) vs 역(-) 레버리지·은행 RTI 심사·공실 4단계 적자선까지 1초 만에 계산합니다.</p>' +
          '<div class="vory-presets">' + presetHtml + "</div>" +
        "</section>" +

        '<section class="vory-kpi-grid" aria-label="핵심 수익률 지표">' +
          '<article class="vory-kpi-card is-primary">' +
            '<div class="vory-kpi-label">레버리지 실투자 수익률 (ROE)</div>' +
            '<div class="vory-kpi-val vory-val-strong">' + res.leveredRoePct + "%</div>" +
            '<div class="vory-kpi-sub">실투자금 ' + formatMan(res.realEquityMan) + " 기준</div>" +
          "</article>" +
          '<article class="vory-kpi-card">' +
            '<div class="vory-kpi-label">세전 월 순현금흐름</div>' +
            '<div class="vory-kpi-val vory-val-strong ' + (res.netMonthlyCashflowMan >= 0 ? "vory-pos" : "vory-neg") + '">' +
              (res.netMonthlyCashflowMan >= 0 ? "+" : "") + res.netMonthlyCashflowMan + "만 원" +
            "</div>" +
            '<div class="vory-kpi-sub">월세 ' + res.monthlyRentMan + "만 - 이자 " + res.monthlyInterestMan + "만 - 비용 " + res.monthlyExpenseMan + "만</div>" +
          "</article>" +
          '<article class="vory-kpi-card">' +
            '<div class="vory-kpi-label">표면 vs 실질 Cap Rate</div>' +
            '<div class="vory-kpi-val vory-val-strong">' + res.grossYieldPct + "% → " + res.netCapRatePct + "%</div>" +
            '<div class="vory-kpi-sub">' + (res.isPositiveLeverage ? "정(+)레버리지 +" + res.leverageSpreadPct + "%p" : "역(-)레버리지 " + res.leverageSpreadPct + "%p") + "</div>" +
          "</article>" +
          '<article class="vory-kpi-card">' +
            '<div class="vory-kpi-label">은행 대출 RTI 심사</div>' +
            '<div class="vory-kpi-val vory-val-strong ' + (res.rtiPass ? "vory-pos" : "vory-neg") + '">' + res.rtiRatio + "배</div>" +
            '<div class="vory-kpi-sub">요구 기준 ' + res.rtiMinReq + "배 (" + (res.rtiPass ? "통과" : "대출 축소 주의") + ")</div>" +
          "</article>" +
        "</section>" +

        '<div class="vory-main-grid">' +
          '<section class="vory-panel" aria-label="투자 조건 입력">' +
            '<h2 class="vory-panel-title">1. 매물·대출·공실 조건 설정</h2>' +
            '<div class="vory-seg-grid">' +
              renderSeg("assetType", "물건 유형", state.assetType, [["officetel", "오피스텔"], ["shop", "구분상가"], ["building", "꼬마빌딩"]]) +
              renderSeg("bizType", "임대사업자 (부가세)", state.bizType, [["exempt", "면세·주거"], ["general_vat", "일반(환급)"]]) +
            "</div>" +
            '<div class="vory-slider-list">' +
              renderSlider("priceMan", "매매가 / 분양가", state.priceMan, 5000, 300000, 1000, formatMan(state.priceMan)) +
              renderSlider("depositMan", "임대 보증금", state.depositMan, 0, Math.min(100000, Math.round(state.priceMan * 0.6)), 500, formatMan(state.depositMan)) +
              renderSlider("monthlyRentMan", "월 임대료 (부가세 별도)", state.monthlyRentMan, 20, 1500, 5, state.monthlyRentMan + "만 원") +
              renderSlider("ltvPct", "대출 비율 (LTV)", state.ltvPct, 0, 75, 5, state.ltvPct + "% (" + formatMan(res.loanMan) + ")") +
              renderSlider("loanRatePct", "대출 금리", state.loanRatePct, 2.5, 8.0, 0.1, state.loanRatePct.toFixed(1) + "%") +
              renderSlider("monthlyExpenseMan", "월 유지비·재산세 환산", state.monthlyExpenseMan, 0, 200, 2, state.monthlyExpenseMan + "만 원") +
              renderSlider("vacancyMonths", "연간 예상 공실 기간", state.vacancyMonths, 0, 6, 1, state.vacancyMonths + "개월") +
              (state.bizType === "general_vat"
                ? renderSlider("buildingRatioPct", "건물분 비율 (부가세 10% 환급)", state.buildingRatioPct, 20, 70, 5, state.buildingRatioPct + "% (" + formatMan(res.vatRefundMan) + ")")
                : "") +
            "</div>" +
          "</section>" +

          '<section class="vory-panel" aria-label="실투자금 및 레버리지 해부">' +
            '<h2 class="vory-panel-title">2. 실투자금 &amp; 레버리지 해부</h2>' +
            '<div class="vory-breakdown">' +
              renderRow("매매가 / 분양가", formatMan(res.priceMan), false) +
              renderRow("취득세 (오피스텔·상가 4.6%)", "+" + formatMan(res.acqTaxMan), false) +
              renderRow("등기·수수료 부대비용 (0.6% 간이)", "+" + formatMan(res.miscFeeMan), false) +
              renderRow("일반임대 건물분 부가세 환급", res.vatRefundMan > 0 ? "-" + formatMan(res.vatRefundMan) : "0원", false) +
              renderRow("임대 보증금 + 대출금 차감", "-" + formatMan(res.depositMan + res.loanMan), false) +
              renderRow("최종 필요 실투자금", formatMan(res.realEquityMan), true) +
              renderRow("연간 순현금흐름 (세전)", (res.netAnnualCashflowMan >= 0 ? "+" : "") + formatMan(res.netAnnualCashflowMan), true) +
              renderRow("적자 버팀 한계 공실 기간", "연 최대 " + res.maxVacancyMonths + "개월", false) +
            "</div>" +

            '<div class="vory-callout ' + (res.isPositiveLeverage ? "is-good" : "is-warn") + '">' +
              (res.isPositiveLeverage
                ? "<strong>정(+)의 레버리지 구간!</strong> 실질 Cap Rate(" + res.netCapRatePct + "%)가 대출금리(" + res.loanRatePct.toFixed(1) + "%)보다 +" + res.leverageSpreadPct + "%p 높아 대출이 수익률을 끌어올립니다."
                : "<strong>역(-)의 레버리지 경보!</strong> 대출금리(" + res.loanRatePct.toFixed(1) + "%)가 실질 수익률(" + res.netCapRatePct + "%)보다 높아 대출을 늘릴수록 수익률이 급락합니다.") +
            "</div>" +

            (state.bizType === "general_vat"
              ? '<div class="vory-vat-note">※ 일반임대 부가세 환급(' + formatMan(res.vatRefundMan) + ")은 10년 내 주거용 전환·면세 전환·폐업 시 잔여기간 비율만큼 추징되니 유의하세요.</div>"
              : "") +

            '<div class="vory-actions">' +
              '<button type="button" class="vory-btn-primary" id="voryCopyBtn">스레드·카톡 공유용 요약 복사</button>' +
              '<a class="vory-btn-ghost" href="./auction-yield-sim.html">경매 수익률 비교 →</a>' +
            "</div>" +
            '<div class="vory-toast" id="voryToast" aria-live="polite"></div>' +
          "</section>" +
        "</div>" +

        '<section class="vory-panel vory-table-panel" aria-label="공실·금리 4단계 스트레스 테스트">' +
          '<div class="vory-table-head">' +
            '<h2 class="vory-panel-title">3. 공실 · 금리 +1%p 4단계 스트레스 테스트</h2>' +
            '<span class="vory-hint">표면 수익률에 속지 말고 공실 2~4개월 버팀력을 꼭 확인하세요</span>' +
          "</div>" +
          '<div class="vory-table-scroll">' +
            '<table class="vory-table">' +
              "<thead><tr><th>시나리오</th><th>세전 월 순수익</th><th>연 순현금흐름</th><th>실투자 ROE</th><th>판정</th></tr></thead>" +
              "<tbody>" + scenRows + "</tbody>" +
            "</table>" +
          "</div>" +
        "</section>";

      bindEvents(res);
    }

    function renderSeg(field, label, current, options) {
      var btns = options
        .map(function (opt) {
          var act = String(current) === String(opt[0]) ? " is-active" : "";
          return '<button type="button" class="vory-seg-btn' + act + '" data-seg="' + field + '" data-val="' + opt[0] + '">' + opt[1] + "</button>";
        })
        .join("");
      return '<div class="vory-seg-item"><span class="vory-field-label">' + label + '</span><div class="vory-seg">' + btns + "</div></div>";
    }

    function renderSlider(field, label, val, min, max, step, displayVal) {
      return (
        '<div class="vory-slider-item">' +
          '<div class="vory-slider-head"><label for="vory_' + field + '">' + label + '</label><span class="vory-val-strong">' + displayVal + "</span></div>" +
          '<input id="vory_' + field + '" type="range" class="vory-range" data-range="' + field + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" />' +
        "</div>"
      );
    }

    function renderRow(label, val, strong) {
      return (
        '<div class="vory-bd-row' + (strong ? " is-strong" : "") + '">' +
          "<span>" + label + "</span>" +
          '<strong class="vory-val-strong">' + val + "</strong>" +
        "</div>"
      );
    }

    function bindEvents(res) {
      container.querySelectorAll("[data-preset]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-preset");
          var found = PRESETS.find(function (x) { return x.id === id; });
          if (found) {
            activePresetId = found.id;
            state = Object.assign({}, found);
            render();
          }
        });
      });

      container.querySelectorAll("[data-seg]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var f = btn.getAttribute("data-seg");
          var v = btn.getAttribute("data-val");
          activePresetId = "";
          state[f] = v;
          render();
        });
      });

      container.querySelectorAll("[data-range]").forEach(function (inp) {
        inp.addEventListener("input", function () {
          var f = inp.getAttribute("data-range");
          activePresetId = "";
          state[f] = Number(inp.value);
          render();
        });
      });

      var copyBtn = document.getElementById("voryCopyBtn");
      var toast = document.getElementById("voryToast");
      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          var txt = buildShareText(res);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
              if (toast) toast.textContent = "수익률 진단 요약을 클립보드에 복사했습니다.";
            }).catch(function () {
              if (toast) toast.textContent = "복사 권한이 없어 직접 복사해 주세요.";
            });
          } else if (toast) {
            toast.textContent = "이 브라우저에서는 수동 복사를 지원합니다.";
          }
        });
      }
    }

    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})(typeof window !== "undefined" ? window : globalThis);
